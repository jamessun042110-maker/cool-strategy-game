import type { Int, PersonId, PlaceId } from '@holds/contracts';
import { move, quartersOf, worth } from './herds.ts';
import { sorted, tell } from './numbers.ts';
import { craftsOf } from './crafts.ts';
import type { Camp, City, Good, Dispute, DisputeId, Month, Quarter, QuarterId, Craft, CraftId } from './types.ts';

/*
 * Two named people want what only one can have. Somebody in the camp can settle it, in their own manner. It reaches the ruler only if one of six things is
 * true, and even then it is settled without a word from there on the day that was named. Whoever settles it changes something that can be seen.
 */
const MONTH = 43200, YEAR = 518400;
type Side = { who: PersonId; of: QuarterId | CraftId };
const quarter = (q: Quarter): Side => ({ who: q.speaker, of: q.id }), trade = (t: Craft): Side => ({ who: t.head, of: t.id });
const kindOf = (s: City, of: QuarterId | CraftId): string => (of[0] === 'q' ? s.quarters[of as QuarterId]!.kind : s.crafts[of as CraftId]!.kind);

/**
 * Why a case is above everybody in the camp, asked in this order. 5: it touches the ruler's own house. 1: whoever should decide is a side in it. 4: the ruler
 * has never judged such a case, so the answer will be the custom. 2: both have a fair claim and lose by it. Three like rulings of the ruler settle the next.
 */
function gate(kind: string, sides: Side[], falls: PersonId, s: City, m: Month): Dispute['gate'] {
  const like = s.rulings.filter((r) => r.kind === kind && r.at >= 0 && r.by === m.ruler);
  if (like.length >= 3 && like.slice(-3).every((r) => r.forKind === like.at(-1)!.forKind)) return 0;
  if (sides.some((x) => kindOf(s, x.of) === 'house')) return 5;
  if (sides.some((x) => x.who === falls)) return 1;
  if (!s.rulings.some((r) => r.kind === kind && r.at >= 0)) return 4;
  return kind === 'hunger' || (kind === 'loan' && worth(s.quarters[sides[1]!.of as QuarterId]!.herd, m.content) < s.quarters[sides[1]!.of as QuarterId]!.tents * 90) ? 2 : 0;
}
function open(camp: Camp, s: City, m: Month, kind: string, sides: Side[], falls: PersonId, why: Dispute['why'], days: Int): void {
  const id: DisputeId = `i:${kind}@${camp.at}`;
  // What has been settled this year stays settled, or nobody would ever get to their work.
  if (s.disputes[id] || sides[0]!.who === sides[1]!.who || s.rulings.some((r) => r.kind === kind && m.at - r.at < YEAR - MONTH)) return;
  const g = gate(kind, sides, falls, s, m);
  s.disputes[id] = { id, at: camp.at, kind, sides, falls, until: m.at + days * 1440, gate: g, why: [] };
  s.disputes[id].why = tell(m, { what: 'quarrel', who: sides[0]!.who, about: id, n: g, word: kind }, why);
}

export function disputes(camp: Camp, s: City, m: Month): void {
  const all = quartersOf(camp.at, s), c = m.content, steward = m.officer(camp.at, 'stores');
  // Who gives animals after a bad winter? Somebody is hungry, and somebody else keeps back what they have.
  const poor = all.filter((q) => q.rung >= 2 && q.tents > 4).sort((a, b) => b.rung - a.rung || (a.id < b.id ? -1 : 1))[0], rich = all.filter((q) => worth(q.herd, c) > q.tents * 130 && q !== poor).sort((a, b) => worth(b.herd, c) - worth(a.herd, c) || (a.id < b.id ? -1 : 1))[0];
  if (poor && rich) open(camp, s, m, 'hunger', [quarter(poor), quarter(rich)], steward, poor.why, 20);
  // October. Who has lent animals wants them back when the grass is short or the animals are thin. They are theirs, and the others live on them.
  if (m.month === 8) for (const q of all) {
    const by = q.lent && s.quarters[q.lent.by]; if (!q.lent || !by || q.tents < 5) continue;
    if (camp.fat < 2 || camp.why.winter) { const why = tell(m, { what: 'asked-back', who: by.speaker, about: q.id, n: q.lent.sheep }, camp.why.fat ?? camp.why.winter); open(camp, s, m, 'loan', [quarter(by), quarter(q)], steward, why, 20); break; }
  }
  // October: who takes the good winter grass? There is room on it for two circles, and the old families have always had it.
  if (m.month === 8) {
    const holder = all.find((q) => q.good && q.kind !== 'house'), asks = all.filter((q) => !q.good && q.kind !== 'house' && q.tents > 20).sort((a, b) => b.raisedBy.length - a.raisedBy.length || c.quarters[a.kind]!.first - c.quarters[b.kind]!.first || (a.id < b.id ? -1 : 1))[0];
    if (holder && asks && (camp.fat < 2 || camp.why.winter)) open(camp, s, m, 'grass', [quarter(holder), quarter(asks)], m.officer(camp.at, 'herds'), camp.why.fat ?? camp.why.winter ?? [], 25);
  }
  // July: newcomers need ground to put their tents on, and somebody's animals have always stood there.
  if (m.month === 5 && camp.why.came) { const n = all.find((q) => q.kind === 'newcomers'), o = all.find((q) => q.kind === 'circle'); if (n && o) open(camp, s, m, 'ground', [quarter(n), quarter(o)], steward, camp.why.came, 30); delete camp.why.came; }
  // October: the traders brought less iron than both fires want. Arrowheads, or bits and knives?
  const iron = craftsOf(camp.at, s).filter((t) => c.crafts[t.kind]!.steps.some((p) => p.needs?.iron));
  if (m.month === 8 && camp.why.iron && iron[0] && iron[1]) open(camp, s, m, 'iron', [trade(iron[0]), trade(iron[1])], m.officer(camp.at, 'workshops'), camp.why.iron, 30);
  // May: two masters want the same learner.
  const want = m.month === 3 ? craftsOf(camp.at, s).filter((t) => t.learners.at(-1) === m.at + 4 * YEAR) : [];
  if (want[0] && want[1] && m.dice.chance(400, 'pupil', camp.at)) open(camp, s, m, 'pupil', [trade(want[0]), trade(want[1])], m.officer(camp.at, 'workshops'), want[0].why, 30);
}
/** The day that was named has come, and the ruler has said nothing. Whoever it falls to decides, in their own manner. */
export function ripe(at: PlaceId, s: City, m: Month): void {
  for (const x of sorted(s.disputes)) if (x.at === at && x.until <= m.at) settle(x, x.sides.find((d) => d.who === m.leans(x.falls, x.sides.map((e) => e.who)))!, x.falls, s, m);
}

/** What a word changes. The same for whoever says it: the officer, or the ruler. */
export function settle(x: Dispute, to: Side, by: PersonId, s: City, m: Month): void {
  const c = m.content, other = x.sides.find((d) => d !== to)!, f = tell(m, { what: 'settled', who: by, about: to.of, word: x.kind }, x.why);
  s.rulings = [...s.rulings.filter((r) => m.at - r.at < 10 * YEAR), { kind: x.kind, forKind: kindOf(s, to.of), by, at: m.at }].slice(-24);
  delete s.disputes[x.id];
  const q = (d: Side): Quarter => s.quarters[d.of as QuarterId]!, t = (d: Side): Craft => s.crafts[d.of as CraftId]!, raise = (a: Quarter): void => { a.raisedBy = [...a.raisedBy, f[0]!].slice(-8); };
  if (x.kind === 'hunger') {
    const poor = q(x.sides[0]!), rich = q(x.sides[1]!); if (to.of !== poor.id) return;
    const went = move(rich, poor, { sheep: Math.min(Math.floor(rich.herd.sheep / 10), poor.tents * 12), cattle: Math.min(Math.floor(rich.herd.cattle / 12), poor.tents), horses: 0 });
    poor.food += poor.tents * 10; poor.lent ??= { by: rich.id, ...went, since: m.at, why: f }; raise(poor);
  } else if (x.kind === 'loan') {
    const by = q(x.sides[0]!), has = q(x.sides[1]!);
    if (to.of === by.id && has.lent) { move(has, by, { sheep: has.lent.sheep, cattle: has.lent.cattle, horses: has.lent.horses }); delete has.lent; if (has.why.length === 0) has.why = f; } else raise(has);
  } else if (x.kind === 'grass') {
    const holder = q(x.sides[0]!), asks = q(x.sides[1]!); if (to.of === asks.id) { holder.good = false; asks.good = true; raise(asks); }
  } else if (x.kind === 'ground') {
    if (to.of === x.sides[0]!.of) raise(q(to));
  } else if (x.kind === 'iron') {
    // The other fire goes without a pair of hands for the rest of the year: they go where the iron is.
    const a = t(other), b = t(to), i = c.crafts[a.kind]!.steps.findIndex((p) => p.needs?.iron), j = c.crafts[b.kind]!.steps.findIndex((p) => p.needs?.iron);
    if (a.hands[i]! > 1) { a.hands[i]!--; b.hands[j]!++; }
  } else if (x.kind === 'pupil') { const a = t(other); a.learners.pop(); if (a.why.length === 0) a.why = f; }
}
