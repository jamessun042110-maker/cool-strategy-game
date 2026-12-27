/** What a ruler could do about each place they know, with what it takes. The best six are tried forward. */
import type { BandId, FactId, Int, Minute, PersonId, PlaceId, PowerId, Sentence, Stock } from '@holds/contracts';
import { base, byId, DAY, MONTH, sentence, YEAR, type C } from '../half.ts';
import { grip, type Idea, type Known } from './know.ts';
import { names, so, wishes, type Wish } from './want.ts';

export type Kind = 'take' | 'win' | 'need' | 'wait';
export interface Plan {
  kind: Kind;
  at: PlaceId;
  say: Sentence;
  carrier: PersonId;
  /** The least number of days from now until the blow, and on the way after it. */
  ready: Int;
  days: Int;
  /** Men it is done with. With `call` they first have to be called. */
  men: Int;
  call: boolean;
  /** What it costs beside: silver, and hands that will be missing at the cut. */
  silver: Int;
  hands: Int;
  /** The news it rests on, the newest first. */
  rests: FactId[];
  /** In eighths of a point. At first the quick score, and after trying it forward the full one. */
  points: Int;
}

/** What it would take to storm a place, as this ruler reckons. */
export function toStorm(c: C, i: Pick<Idea, 'households' | 'wall'>, men: Int): Int {
  const inside = men + Math.floor((i.households * c.tune('rivals.onWall')) / 100);
  return Math.floor((inside * c.tune(i.wall === 2 ? 'rivals.storm.stone' : i.wall === 1 ? 'rivals.storm.bank' : 'rivals.storm.open')) / 100) + 1;
}
/** Bands of their own that stand at the seat, and the men in them. */
export function atHome(k: Known): { bands: BandId[]; men: Int } {
  const here = k.troops.filter((t) => t.whose === k.power.id && t.at === k.power.seat && t.id.startsWith('b:') && k.v.bands.some((b) => b.id === t.id)).sort(byId);
  return { bands: here.map((t) => t.id as BandId), men: here.reduce((n, t) => n + t.men, 0) };
}
/** Who of those at home would carry it: whoever has the post for it, or else the first who is there. */
export function carrierOf(aim: Sentence['aim'], k: Known, c: C): PersonId | null {
  const { posts } = c.s.slices.court, near = (p: PersonId): boolean => k.here.includes(p);
  if (aim === 'take' || aim === 'raid' || aim === 'burn') {
    const bands = atHome(k).bands.map((id) => c.s.slices.war.bands[id]).filter((b) => b && b.captain !== k.head && near(b.captain));
    return bands[0]?.captain ?? null;
  }
  const table = k.power.council.filter(near), can = Object.values(posts).filter((p) => p.of === k.power.id && p.who && table.includes(p.who)).sort(byId);
  return can.find((p) => c.content.posts.find((x) => x.id === p.job)?.aims.includes(aim))?.who ?? table[aim === 'win-over' ? 0 : aim === 'feed' ? 1 : table.length - 1] ?? table[0] ?? null;
}

/** Hands under arms are missed if the cut falls into the time they are away. */
function atTheCut(now: Minute, days: Int): boolean {
  const day = Math.floor((((now % YEAR) + YEAR) % YEAR) / DAY);
  return day < 210 && day + days > 180;
}

/** One plan about one place, or null if it cannot be done as this ruler sees things. */
export function plan(kind: Kind, i: Idea, k: Known, c: C): Plan | null {
  const mine = i.whose === k.power.id, me = k.power.id, days = i.days ?? 99, stock = (s: Stock): Int => k.v.stocks[s]?.value ?? 0;
  const make = (x: Pick<Plan, 'say'> & Partial<Plan>): Plan | null => {
    const carrier = carrierOf(x.say.aim, k, c);
    return carrier && { kind, at: i.id, carrier, ready: c.tune('rivals.notice'), days, men: 0, call: false, silver: 0, hands: 0, rests: i.rests, points: 0, ...x };
  };
  if (i.days === null) return null;
  switch (kind) {
    case 'take': {
      if (mine || bound(k, i.whose)) return null;
      const need = toStorm(c, i, i.men), guard = atHome(k), say = sentence({ aim: 'take', about: i.id, at: i.id, means: { stock: {}, bands: guard.bands, people: [] }, tellMe: 'when-done' });
      if (guard.men >= need) return make({ say, men: guard.men });
      const men = guard.men + c.ask.war.wouldCome(me, say, c.s).reduce((n, x) => n + x.men, 0);
      return men >= need ? make({ say, men, call: true, ready: c.tune('rivals.notice') + 10, hands: atTheCut(k.now, days + 40) ? men - guard.men : 0 }) : null;
    }
    case 'win': {
      // Whoever answers in full does not come over for an oath, and whoever has just said no is not asked again this year.
      if (mine || (i.tried['win-over'] ?? -YEAR) > k.now - YEAR || grip(k, i, c) > 1 || (!i.holder && !i.voice) || (i.whose !== null && bound(k, i.whose))) return null;
      const hungry = i.short !== null && i.short > k.now - 8 * MONTH, gift = Math.floor(i.households / 8) + 1;
      const stocks: Sentence['means']['stock'] = hungry && stock('grain') > 8 * gift ? { grain: 4 * gift } : stock('silver') > 3 * gift ? { silver: gift } : {};
      return make({ say: sentence({ aim: 'win-over', about: i.id, at: i.id, means: { stock: stocks, bands: [], people: [] }, tellMe: 'when-done' }), silver: stocks.silver ?? 0 });
    }
    case 'need': {
      const hungry = i.short !== null && i.short > k.now - 8 * MONTH, grain = Math.min(Math.floor(stock('grain') / 4), i.households);
      if (i.id === k.power.seat || !hungry || grain < Math.floor(i.households / 2)) return null;
      return make({ say: sentence({ aim: 'feed', about: i.id, at: i.id, means: { stock: { grain }, bands: [], people: [] }, tellMe: 'when-done' }), ready: 2, silver: Math.floor(grain / 4) });
    }
    case 'wait': return mine ? null : make({ say: sentence({ aim: 'find-out', about: i.id, at: i.id, tellMe: 'when-done' }), ready: 0 });
  }
}
/** Whether an open treaty stands between the two. */
export const bound = (k: Known, other: PowerId | null): boolean =>
  other !== null && k.v.vows.some(({ vow, state }) => vow.kind === 'treaty' && state.value === 'open' && [vow.by, ...vow.to].includes(k.heads.get(other) ?? 'p:') && [vow.by, ...vow.to].includes(k.head));

/** What it is worth at first sight, in eighths: serves the want 3, answers the fear 2, brings a place 1, leaves a margin below 0 with this ruler as nearest door 3. */
function glance(p: Plan, i: Idea, wants: readonly Wish[], k: Known, c: C): Int {
  const after = { whose: (at: PlaceId): PowerId | null => (at === p.at && (p.kind === 'take' || p.kind === 'win') ? k.power.id : k.of(at)?.whose ?? null), made: [] };
  const before = { ...after, whose: (at: PlaceId): PowerId | null => k.of(at)?.whose ?? null };
  let n = p.kind === 'take' || p.kind === 'win' ? 8 : 0;
  wants.forEach((w, at) => {
    const now = so(w.goal, before, k, c), then = so(w.goal, after, k, c);
    if (w.points > 0 && then && !now) n += at === 0 ? 24 : 12;
    if (w.points < 0 && names(w.goal, p.at)) n += 16;
    if (p.kind === 'wait' && w.points > 0 && names(w.goal, p.at)) n += 8;
  });
  if (p.kind === 'need') n += i.whose === k.power.id ? 16 : 8;
  if (p.kind !== 'wait' && i.whose !== k.power.id && grip(k, i, c) <= 0) n += 24;
  return n - price(p);
}
/** A point for each 30 days, 100 silver, or 100 hands away at the cut. */
export const price = (p: Plan): Int => Math.floor((8 * (p.ready + p.days)) / 30) + Math.floor((8 * p.silver) / 100) + Math.floor((8 * p.hands) / 100);

const KINDS: readonly Kind[] = ['take', 'win', 'need', 'wait'];
/** The `keep` best at first sight. To wait and look is always among them. */
export function search(k: Known, c: C, keep: Int): { plans: Plan[]; wants: Wish[] } {
  const wants = wishes(k, c), all: Plan[] = [];
  for (const i of k.near) for (const kind of KINDS) {
    const p = plan(kind, i, k, c);
    if (p) all.push({ ...p, points: glance(p, i, wants, k, c) });
  }
  all.sort(best);
  const wait = all.find((p) => p.kind === 'wait'), top = all.filter((p) => p !== wait).slice(0, wait ? keep - 1 : keep);
  return { plans: wait ? [...top, wait] : top, wants };
}
export const best = (a: Plan, b: Plan): Int => b.points - a.points || (a.at < b.at ? -1 : a.at > b.at ? 1 : 0) || KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind);
export const same = (a: Pick<Plan, 'kind' | 'at'>, b: Pick<Plan, 'kind' | 'at'>): boolean => a.kind === b.kind && base(a.at) === base(b.at);
