import type { Card, FactId, Goal, Int, PersonId, Tie, Vow } from '@holds/contracts';
import { inSheep } from '../numbers.ts';
import { DAY, YEAR } from '../calendar.ts';
import { keeps } from '../../usages/common.ts';
import { homeOf } from '../travel.ts';
import { runningWater, widowsYear, type Held } from '../../usages/tie.ts';
import { forAll, lives, recent, stormed, years, type Asking } from './asking.ts';

const AGAINST: Partial<Record<Goal['that'], Goal['that'][]>> = { loses: ['holds', 'gets'], dies: ['stays', 'holds'], 'is-away': ['stays', 'returns'], breaks: ['holds'], comes: ['holds'] };
const GOOD: ReadonlySet<Goal['that']> = new Set<Goal['that']>(['holds', 'gets', 'returns', 'stays', 'marries', 'is-asked', 'comes']);
const same = (a: Goal, b: Goal): boolean => a.that === b.that && a.who === b.who && a.what === b.what && !a.not === !b.not;
/** Something is given or done. That all stays as it is can be sworn to anybody, and it holds nobody firmly. */
const done = (g: Goal): boolean => !g.not && g.that !== 'holds' && g.that !== 'stays';
/** Does this do something about what they want, fear or protect? An oath about nothing that matters to them holds nobody. */
export function serves(g: Goal, card: Card | undefined): boolean {
  if (!card) return true;
  const f = card.fear;
  if (same(g, card.want) || same(g, card.settlesFor)) return true;
  if (g.who === f.who && g.what === f.what && (g.that === f.that ? !g.not !== !f.not : !!AGAINST[f.that]?.includes(g.that))) return true;
  return card.protects !== null && !g.not && GOOD.has(g.that) && (g.who === card.protects || g.what === card.protects);
}

/** What the ruler's side owes under a vow between the two, whoever of them spoke the words. */
const owedBy = (v: Vow, who: PersonId): Goal[] => (v.by === who ? v.words.want : v.words.give);

/** An oath, a kept promise, a marriage or a foster child between the two houses. */
export function word(x: Asking): Tie | null {
  const { court, mind } = x.s.slices, card = mind.cards[x.who], head = x.head;
  let best: Tie | null = null;
  const found = (firm: 1 | 2, carrier: PersonId, rests: FactId[], ending: FactId | null = null): void => {
    if (firm > (best?.firm ?? 0)) best = { kind: 'word', to: x.to, carrier, firm, rests, ending };
  };
  const old = (who: PersonId): FactId | null => {
    const p = court.people[who];
    return p && x.now - p.born > 62 * YEAR ? recent(x.s, who, x.now - YEAR)[0]?.id ?? null : null;
  };

  // The one who gave the word may be dead, and this person has not heard it yet.
  const speaksFor = (p: PersonId): boolean => (p === head || (court.people[p]?.dead !== null && homeOf(x.s, p) === x.power?.seat)) && lives(x, p);
  const vows = recent(x.s, x.who, -40 * YEAR, 'vow.made').flatMap((fact) => { const v = court.vows[fact.data.vow]; return v ? [{ fact, v }] : []; });
  const had = vows.flatMap(({ v }) => (v.state === 'kept' ? owedBy(v, x.who) : []));
  for (const { fact, v } of vows) {
    if (v.kind !== 'oath' && v.kind !== 'promise') continue;
    const ruler = v.by === x.who ? v.to.find(speaksFor) : v.to.includes(x.who) && speaksFor(v.by) ? v.by : undefined;
    if (!ruler || v.state === 'released') continue;
    if (v.state === 'broken' && recent(x.s, x.who, years(x, 3), 'vow.broken').some((f) => f.data.vow === v.id && x.knows(f))) continue;
    // What is older than the game was given for a good reason.
    if (!(fact.at < 0 || owedBy(v, x.who).some((g) => serves(g, card)))) continue;
    if (v.kind === 'promise') {
      const kept = v.state === 'kept' && recent(x.s, x.who, years(x, x.n.oathYears), 'vow.kept').find((f) => f.data.vow === v.id);
      if (kept) found(1, ruler, [kept.id]);
      continue;
    }
    const fresh = fact.at > years(x, x.n.oathYears) && v.words.venue !== 'letter';
    // What they have been given once is no longer something to wait for.
    const owes = v.state === 'open' && v.due !== null && v.due > x.now && v.due <= fact.at + x.n.owedYears * YEAR && owedBy(v, x.who).some((g) => done(g) && !had.some((h) => same(g, h)));
    // Among some peoples it matters where an oath was sworn.
    const most = keeps(x.s, x.person?.people, 'running-water') ? runningWater(x.s, v, fact) : 2;
    if (most > 0) found(fresh && owes && most > 1 ? 2 : 1, ruler, [fact.id], old(ruler));
  }
  if (!head || !x.person) return best;
  // They have just come in, and whoever took them in has not had time to do anything yet.
  const joined = recent(x.s, x.at.id, x.now - x.n.joinedDays * DAY, 'place.left', 'place.joined').find((f) => f.where === x.at.id);
  if (joined?.data.to === x.to && !stormed(x.s, joined)) found(1, head, [joined.id]);

  const house = (who: PersonId): Set<PersonId> =>
    new Set([who, ...(court.people[who]?.kin ?? []).filter((k) => k.as === 'child' || k.as === 'sibling' || k.as === 'parent').map((k) => k.who)]);
  const theirs = house(head);
  for (const mine of house(x.who)) for (const k of court.people[mine]?.kin ?? []) {
    if (!lives(x, mine) || !lives(x, k.who)) continue;
    const since = recent(x.s, mine, -40 * YEAR, k.as === 'spouse' ? 'person.married' : 'person.fostered').find((f) => f.by === k.who || f.who.includes(k.who));
    if (k.as === 'spouse' && theirs.has(k.who)) {
      // It outlives the ruler who made it, but it binds less.
      const named = recent(x.s, head, -40 * YEAR, 'ruler.named')[0];
      found(named && since && since.at < named.at && k.who !== head ? 1 : 2, k.who, since ? [since.id] : [], old(k.who));
    }
    if (k.as === 'foster' && k.who === head && x.power && homeOf(x.s, mine) === x.power.seat) {
      const evening = recent(x.s, mine, x.now - x.n.fosterEveningDays * DAY, 'met').some((f) => f.data?.evening === true && (f.by === head || f.who.includes(head)));
      found(evening ? 2 : 1, mine, since ? [since.id] : []);
    }
  }
  return best;
}

/** People from here have paid posts that this power put into their hands. It takes years to count. */
export function office(x: Asking): Tie | null {
  const { posts, people } = x.s.slices.court;
  // A post taken without a judgement starts the years again for everybody here.
  const purge = recent(x.s, x.at.id, years(x, x.n.officeFirmYears), 'post.taken').find((f) => f.data.judged === null && x.knows(f))?.at ?? null;
  const held: Held[] = [];
  for (const id in posts) {
    const j = posts[id as keyof typeof posts]!;
    if (j.of !== x.to || !j.who || j.handedOver === null || j.unpaid > 0) continue;
    if (j.who !== x.who && homeOf(x.s, j.who) !== x.at.id) continue;
    held.push({ who: j.who, long: x.now - Math.max(j.handedOver, purge ?? j.handedOver) });
  }
  if (keeps(x.s, x.person?.people, 'widows-year')) held.push(...widowsYear(x.s, x.at, x.to, recent(x.s, x.at.id, -40 * YEAR, 'post.given')).filter((h) => !held.some((o) => o.who === h.who)));
  held.sort((a, b) => b.long - a.long || (a.who < b.who ? -1 : 1));
  const mine = held.find((h) => h.who === x.who)?.long ?? 0, locals = held.filter((h) => h.who !== x.who);
  const firmFrom = x.n.officeFirmYears * YEAR, thinFrom = x.n.officeThinYears * YEAR;
  let firm = mine >= firmFrom || (locals[1]?.long ?? 0) >= firmFrom ? 2 : (held[0]?.long ?? 0) >= thinFrom ? 1 : 0;
  if (firm === 0) return null;
  // Somebody else has promised to leave the posts alone.
  for (const id in x.s.slices.court.vows) {
    const v = x.s.slices.court.vows[id as Vow['id']]!;
    if (v.state === 'open' && v.by !== x.head && v.to.includes(x.who) && v.words.give.some((g) => g.that === 'stays' && g.what?.startsWith('j:'))) { firm--; break; }
  }
  if (firm === 0) return null;
  const carrier = (firm === 2 && mine >= firmFrom ? x.who : held[0]!.who);
  const given = recent(x.s, carrier, -40 * YEAR, 'post.given').at(-1);
  return { kind: 'office', to: x.to, carrier, firm: firm as 1 | 2, rests: given ? [given.id] : [], ending: null };
}

/** Deeds of the last three years for something this person shares with the ruler: a people, a cause, a field their men were in. */
export function deeds(x: Asking, by: PersonId): FactId[] {
  const { people } = x.s.slices.court, { places } = x.s.slices.land, { powers } = x.s.slices.rivals, since = years(x, x.n.deedYears);
  const ours = x.person?.people, home = (p: PersonId): boolean => p !== by && homeOf(x.s, p) === x.at.id;
  const foreign = (id: keyof typeof powers | null | undefined): boolean => { const h = id && powers[id]?.head; return !!h && people[h]?.people !== ours; };
  // Once no stranger rules over any of them, nobody is thanked for driving strangers out.
  const strangers = (): boolean => people[by]?.people === ours && Object.values(places).some((p) => p.people === ours && foreign(p.answersTo));
  const got: FactId[] = [];
  for (const f of recent(x.s, by, since, 'field.won', 'field.lost', 'shared', 'work.done')) {
    if (!x.knows(f)) continue;
    // Whoever has lost begins again.
    if (f.kind === 'field.lost') break;
    if (f.kind === 'field.won') {
      const [own, foe] = f.data.men ?? [1, 1];
      if (foe * 100 < own * x.n.deedOdds) continue;
      const cause = f.cause.map((id) => x.s.facts[id]).find((c) => c?.kind === 'war.called')?.act?.say?.about;
      if (f.who.some(home) || (cause && (cause === ours || cause === x.at.id)) || (foreign(f.data.over) && strangers())) got.push(f.id);
    } else if (f.where && f.where !== x.power?.seat && places[f.where]?.people === ours && (f.where === x.at.id || f.seenBy.includes(x.who))) {
      // Whoever gives to their people, stranger or not, but only if they saw it.
      const silver = x.s.slices.land.city ? inSheep(f.act?.give ?? []) : (f.act?.give ?? []).reduce((sum, g) => sum + (g.what === 's:silver' ? g.n ?? 0 : g.what === 's:grain' ? Math.floor((g.n ?? 0) / x.n.sacksPerSilver) : 0), 0);
      if (f.kind === 'work.done' || (forAll(f) && silver >= x.n.deedSilver)) got.push(f.id);
    }
  }
  return got;
}
export function name(x: Asking): Tie | null {
  if (!x.head || x.head === x.who || !lives(x, x.head)) return null;
  const done = deeds(x, x.head);
  if (done.length === 0) return null;
  const { powers } = x.s.slices.rivals, { people } = x.s.slices.court;
  for (const id in powers) {
    const other = powers[id as keyof typeof powers]!.head;
    if (id !== x.to && other && people[other]?.people === x.person?.people && deeds(x, other).length > done.length) return null;
  }
  return { kind: 'name', to: x.to, carrier: x.head, firm: done.length > 1 ? 2 : 1, rests: done, ending: old62(x) };
}
const old62 = (x: Asking): FactId | null => {
  const p = x.head ? x.s.slices.court.people[x.head] : undefined;
  return p && x.now - p.born > 62 * YEAR ? recent(x.s, x.head, x.now - YEAR)[0]?.id ?? null : null;
};
