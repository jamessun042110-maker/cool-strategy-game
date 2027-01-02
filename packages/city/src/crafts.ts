import type { Int } from '@holds/contracts';
import { HERDING } from './herds.ts';
import { between, div, sorted, sum, tell, up } from './numbers.ts';
import type { Camp, City, Craft, CraftKind, Good, Month, Narrow, Quarter, Step, Why } from './types.ts';

/*
 * One pattern for every trade: steps in a row, and at any time one thing that holds the whole trade back. Nobody stores more than stock, hands and masters.
 * The narrow place is told only when it moves, so "why are there no arrows?" always has one newest answer.
 */
const YEAR = 518400;
export const craftsOf = (at: string, s: City): Craft[] => sorted(s.crafts).filter((t) => t.at === at);
export const tentsOf = (at: string, s: City): Int => Object.values(s.quarters).reduce((n, q) => n + (q.at === at ? q.tents : 0), 0);
/** One tent, one family, one rider. */
export const ridersOf = (at: string, s: City): Int => tentsOf(at, s);

/** How many of its goods a camp would like to have and has not. Felt is counted from the tents themselves. */
function wants(kind: CraftKind, camp: Camp, s: City, m: Month): Int {
  if (kind.good === 'felt') return div(tentsOf(camp.at, s), 5) + Object.values(s.quarters).reduce((n, q) => n + (q.at === camp.at ? q.bare : 0), 0);
  const want = div(ridersOf(camp.at, s) * (kind.want?.riders ?? 0), 100) + div(tentsOf(camp.at, s) * (kind.want?.tents ?? 0), 100) + div(m.realm(camp.at) * (kind.want?.realm ?? 0), 100);
  return Math.max(0, want - (camp.store[kind.good] ?? 0));
}
/** Who wants the same good, other than this trade. */
export const rivals = (good: Good, t: Craft, s: City, m: Month): Craft[] => craftsOf(t.at, s).filter((x) => x !== t && m.content.crafts[x.kind]!.steps.some((p) => p.needs?.[good]));

interface Done { n: Int; what: Narrow }
function work(t: Craft, i: Int, p: Step, share: Int, want: Int, camp: Camp, s: City, m: Month): Done {
  const kind = m.content.crafts[t.kind]!, home = Object.values(s.quarters).find((q) => q.at === t.at && q.kind === kind.home), away = home ? m.away(home) : { riders: 0, craftsmen: false, why: [] };
  const all = home ? Math.max(1, home.tents) : 1, gone = away.craftsmen ? between(div(away.riders * kind.ride, all), 0, 100) : 0, stay = (x: Int): Int => x - div(x * gone + 50, 100);
  const hands = stay(up(t.hands[i]! * share, 100)), before = i > 0 && !kind.steps[i - 1]!.makes, of = p.of ?? 10, much = p.much ?? 0;
  const limits: [Narrow, Int][] = [];
  if (p.all) limits.push(['hands', div(Math.max(0, ridersOf(t.at, s) - m.riders(t.at)) * much, 10)]);
  if (p.led) limits.push(['masters', stay(t.masters) * p.led * much]);
  // Nobody brings wood and charcoal down from the forest while the carts are with the army.
  if (!p.all) limits.push(['hands', div(hands * much * (p.carted && gone > 0 ? 50 : 100), 100)]);
  limits.push(['enough', p.makes ? up(Math.max(0, div((p.keep ?? 0) * tentsOf(t.at, s), 100) - (camp.store[p.makes] ?? 0)), p.gives ?? 1) : want]);
  if (before) limits.push(['before', t.stock[i]!]);
  for (const g of Object.keys(p.needs ?? {}).sort() as Good[]) {
    // Iron comes once a year, in September, and the smiths make it last.
    const have = camp.store[g] ?? 0, now = g === 'iron' ? up(have * 3, 2 * ((19 - m.month) % 12 || 12)) : have;
    limits.push([g, div(now * of, p.needs![g]!)]);
  }
  const [what, n] = limits.reduce((a, b) => (b[1] < a[1] ? b : a));
  for (const g of Object.keys(p.needs ?? {}).sort() as Good[]) camp.store[g] = Math.max(0, (camp.store[g] ?? 0) - up(n * p.needs![g]!, of));
  return { n, what };
}

/** The fact that explains what is missing, for a chain of three to five links. */
function reason(t: Craft, what: Narrow, camp: Camp, home: Quarter | undefined, m: Month): (Why | undefined)[] {
  return what === 'hands' || what === 'masters' ? [home ? m.away(home).why : undefined, what === 'masters' ? t.why : undefined, home?.why] : what === 'before' || what === 'enough' ? [] : [camp.why[what]];
}

export function crafts(camp: Camp, s: City, m: Month): void {
  const c = m.content, tents = tentsOf(camp.at, s), all = craftsOf(camp.at, s);
  // A man and a woman for each tent. The herds take theirs first, by season, then the army, and the trades get the rest.
  const gone = Object.values(s.quarters).reduce((n, q) => n + (q.at === camp.at ? m.away(q).riders : 0), 0), free = Math.max(0, div(tents * 2 * (100 - HERDING[m.month]!), 100) - gone);
  const open = (p: Step): boolean => !p.rest && (!p.months || p.months.includes(m.month)), asked = all.reduce((n, t) => n + sum(t.hands.filter((_, i) => open(c.crafts[t.kind]!.steps[i]!))), 0), share = Math.min(100, div(free * 100, Math.max(1, asked)));
  for (const t of all) {
    const kind = c.crafts[t.kind]!, steps = kind.steps, home = Object.values(s.quarters).find((q) => q.at === t.at && q.kind === kind.home); let made = 0, worst: { step: Int; what: Narrow } | null = null;
    const ahead = (i: Int): Int => t.stock.reduce((n, x, j) => n + (j > i ? x : 0), 0) + (t.lying.length > 0 && i < steps.findIndex((p) => p.rest) ? sum(t.lying) : 0);
    steps.forEach((p, i) => {
      if (!open(p)) return;
      const { n, what } = work(t, i, p, share, Math.max(0, wants(kind, camp, s, m) - ahead(i)), camp, s, m), good = p.fails ? n - div(n, p.fails) : n;
      if (p.makes) { camp.store[p.makes] = (camp.store[p.makes] ?? 0) + n * (p.gives ?? 1); if (what !== 'enough') worst ??= { step: i, what }; return; }
      if (i > 0 && !steps[i - 1]!.makes) t.stock[i]! -= n;
      const next = steps[i + 1];
      if (next?.rest) t.lying[next.rest - 1]! += good; else if (next) t.stock[i + 1]! += good; else { made = good; if (kind.good !== 'felt') camp.store[kind.good] = (camp.store[kind.good] ?? 0) + good; else dress(camp, s, good); }
      // The trade is held back by the step that sends the least, and a step that waits for the one before it is not the reason.
      if (what !== 'before' && what !== 'enough' && !(p.all && what === 'hands')) worst = worst && worst.what !== 'hands' ? worst : { step: i, what };
    });
    if (t.lying.length > 0) { const dry = steps.findIndex((p) => p.rest); t.stock[dry + 1]! += t.lying.shift()!; t.lying.push(0); }
    t.made = [...t.made, made].slice(-12);
    narrow(t, worst ?? { step: steps.length - 1, what: wants(kind, camp, s, m) <= 0 ? 'enough' : t.narrow.what }, camp, home, m);
  }
  if (m.month === 12) wear(camp, all, s, m);
}

/**
 * Every year the birch runs out in spring and the forge grows cold in summer. Whoever walks there can see it, and nobody sends for the ruler because of it.
 * It is news when a trade lacks something that it did not lack in the same month a year ago, and when it has enough again.
 */
function narrow(t: Craft, now: { step: Int; what: Narrow }, camp: Camp, home: Quarter | undefined, m: Month): void {
  const have = camp.store[now.what as Good], gone = have !== undefined && have < 5, key = `${now.step}:${now.what}${gone ? '!' : ''}`, usual = t.usual[m.month - 1];
  const same = now.step === t.narrow.step && now.what === t.narrow.what && gone === (t.narrow.gone ?? false);
  t.usual[m.month - 1] = key;
  if (!same) t.narrow = { ...now, since: m.at, ...(gone ? { gone } : {}) };
  if (now.what === 'enough') { t.why = []; return; }
  // There may be a new reason for the same lack: the chest was always empty in summer, but this year nobody filled it.
  const from = camp.why[now.what as Good]?.[0], fresh = gone && from !== undefined && !t.why.includes(from);
  if (!fresh && (key === usual || (same && t.why.length > 0))) return;
  t.why = tell(m, { what: 'narrow', who: t.head, about: t.id, word: `${m.content.crafts[t.kind]!.steps[now.step]!.id}:${now.what}${gone ? ':gone' : ''}` }, ...reason(t, now.what, camp, home, m));
}

/** A land without workshops: every family makes its own bows, arrows and carts, and mends its own tent. What has been lost is made good in a year or so. */
export function byHand(camp: Camp, s: City, m: Month): void {
  const tents = tentsOf(camp.at, s), here = Math.max(0, tents - m.riders(camp.at));
  for (const g of sorted2(m.content.byHand)) { const want = div(m.content.byHand[g]! * tents, 100), have = camp.store[g] ?? 0; camp.store[g] = have < want ? Math.min(want, have + up(want * here, 12 * Math.max(1, tents))) : have - div(have - want, 24); }
  const fifth = div(tents, 5); camp.felt = [tents - 4 * fifth, fifth, fifth, fifth, fifth];
  for (const q of Object.values(s.quarters)) if (q.at === camp.at) q.bare = 0;
}
const sorted2 = (x: Partial<Record<Good, Int>>): Good[] => (Object.keys(x) as Good[]).sort();

/** New felt: tents that have none first, then the oldest. */
function dress(camp: Camp, s: City, n: Int): void {
  let left = n;
  for (const q of sorted(s.quarters)) if (q.at === camp.at) { const x = Math.min(left, q.bare); q.bare -= x; camp.felt[0] += x; left -= x; }
  for (let k = 4; k > 0 && left > 0; k--) { const x = Math.min(left, camp.felt[k]!); camp.felt[k]! -= x; camp.felt[0] += x; left -= x; }
}
function wear(camp: Camp, all: Craft[], s: City, m: Month): void {
  const [a, b, c, d, e] = camp.felt; camp.felt = [0, a, b, c, d + e];
  let more = sum(camp.felt) + Object.values(s.quarters).reduce((n, q) => n + (q.at === camp.at ? q.bare : 0), 0) - tentsOf(camp.at, s);
  for (let k = 4; k > 0 && more > 0; k--) { const x = Math.min(more, camp.felt[k]!); camp.felt[k]! -= x; more -= x; }
  if (more < 0) camp.felt[4] -= more;
  for (const t of all) { const k = m.content.crafts[t.kind]!; if (k.good === 'felt') continue; const have = camp.store[k.good] ?? 0; camp.store[k.good] = Math.max(0, have - (k.wears ? div(have, k.wears) : 0) - div(ridersOf(camp.at, s) * (k.used ?? 0), 100)); }
  // Burnt, rotten, given to guests, traded for salt and tea.
  for (const g of ['wool', 'hides', 'sinew', 'horn', 'wood', 'charcoal'] as const) camp.store[g] = (camp.store[g] ?? 0) - div(camp.store[g] ?? 0, 4);
}

/**
 * Skill is the slowest thing in the camp. Masters die, each teaches, and a learner needs four years. Once a year the head of a trade does what anybody
 * would do without an order: takes a learner where masters are missing, and another pair of hands where hands are.
 */
export function skill(camp: Camp, s: City, m: Month): void {
  for (const t of craftsOf(camp.at, s)) {
    const ready = t.learners.filter((x) => x <= m.at).length;
    if (ready > 0) { t.learners = t.learners.filter((x) => x > m.at); t.masters += ready; tell(m, { what: 'master-new', who: t.head, about: t.id, n: t.masters }, t.why); }
    if (m.month !== 3) continue;
    const steps = m.content.crafts[t.kind]!.steps, led = steps.map((p, i) => (p.led ? up(t.hands[i]!, p.led) : 0)), need = Math.max(1, ...led), home = Object.values(s.quarters).find((q) => q.at === t.at && q.kind === m.content.crafts[t.kind]!.home);
    if (t.masters > 0 && m.dice.chance(t.masters * 33, 'master', t.id)) { t.masters--; t.why = tell(m, { what: 'master-dead', who: t.head, about: t.id, n: t.masters }); }
    // When the last master is dead, somebody who has watched for years begins to try at night. It takes longer, and the first pieces break.
    if (t.masters === 0 && t.learners.length === 0) { t.learners.push(m.at + 6 * YEAR); tell(m, { what: 'learner', who: t.head, about: t.id, n: 1, word: 'alone' }, t.why); }
    if (t.masters > 0 && t.learners.length < t.masters * 3 && t.masters + t.learners.length <= need) { t.learners.push(m.at + 4 * YEAR); tell(m, { what: 'learner', who: t.head, about: t.id, n: t.learners.length }, t.why); }
    if (t.narrow.what === 'hands' && m.at - t.narrow.since > YEAR / 4 && home && sum(t.hands) * 3 < home.tents * 2) { t.hands[t.narrow.step]!++; tell(m, { what: 'hands', who: t.head, about: t.id, n: t.hands[t.narrow.step]! }, t.why); }
  }
}
