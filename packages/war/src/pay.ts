/** What the paid guard costs, how many they are, and what their captain does when nobody pays them. War.md, section 13. */
import type { Act, Band, BandId, Fact, Form, Int, PersonId, Place, PlaceId, Power, PowerId, Stock } from '@holds/contracts';
import { grows, outfit, rides } from './riders.ts';
import { watchOf } from './road.ts';
import { act, bandsOf, type C, DAY, due, form, here, isFree, lately, leaderOf, nothing, type Out, placeAt, placeOf, powerOf, say, seatOf, standsAt, YEAR } from './world.ts';

const MONTH = 30 * DAY, MOST = 1500, GROWS = 30, GUARD = 7, FOLLOWS = 12;
const guardIn = (w: PowerId): BandId => `b:guard-${w.slice(2)}`;
/** One man for seven households of the seat, or for twelve tents, and no fewer than forty. */
export const guardOf = (w: Power, c: C): Int => Math.max(40, Math.floor((placeAt(w.seat, c.s)?.households ?? 300) / (rides(c) ? FOLLOWS : GUARD)));
export function raises(w: Power, captain: PersonId, men: Int, c: C): void {
  const id = guardIn(w.id), seat = placeAt(w.seat, c.s), kit = seat && outfit(seat, w.id, men, true, c);
  c.mine.bands[id] = { id, of: w.id, captain, from: null, men, ...(kit ? { kit } : { mounted: false }), at: w.seat, homeBy: null, food: 10 * men, unpaid: 0 };
}
/** Who could lead the guard of a power: whoever has its watch, or the captain it had at first. */
const keeper = (w: Power, c: C): PersonId | null => [watchOf(w.id, c), `p:captain-${w.id.slice(2)}` as PersonId].find((p) => isFree(p, c.s) && placeOf(p, c.s) === w.seat && p !== leaderOf(c.s)) ?? null;
/** The guard follows its post. Whoever has the watch leads it as soon as both are at the seat. */
export function posted(c: C): void {
  for (const w of Object.values(c.s.slices.rivals.powers)) { const b = c.mine.bands[guardIn(w.id)], watch = watchOf(w.id, c); if (b && watch && b.of === w.id && standsAt(b) === w.seat && keeper(w, c) === watch) b.captain = watch; }
}
/** The last evening of the month, before the store is counted. */
export const payday = (now: number): Out['dues'][number] => due('pay', (Math.floor((now + 120) / MONTH) + 1) * MONTH - 120);

export function pays(c: C): Out {
  const out = nothing(c), left = new Map<string, Int>();
  out.dues.push(payday(c.s.slices.time.now + 120));
  const has = (p: Place, x: Stock): Int => left.get(`${p.id} ${x}`) ?? p.stock[x] ?? 0;
  for (const b of bandsOf(c, (x) => x.from === null)) {
    const seat = placeAt(seatOf(b.of, c.s) ?? 'l:', c.s), goal = wanted(b, c);
    if (!seat) continue;
    // Whoever rides with a khan eats at his fires and wears what he gives him. Nobody counts out money to them.
    if (b.kit) { const n = goal === null ? 0 : Math.min(GROWS, goal - b.men); if (n > 0) grows(b, b.men + n, outfit(seat, b.of, n, true, c)); continue; }
    let short = false;
    for (const [stock, owed] of [['silver', b.men * (b.homeBy === null ? 1 : 2)], ['grain', b.men]] as const) {
      const n = Math.min(owed, has(seat, stock));
      left.set(`${seat.id} ${stock}`, has(seat, stock) - n);
      if (10 * n < 9 * owed) short = true;
      if (n > 0) out.facts.push({ ...here(c.s, seat.id, b.captain, last(b, c), { seenBy: isFree(b.captain, c.s) ? [b.captain] : [] }), kind: 'stock.drawn', data: { from: seat.id, stock, n, to: null } });
    }
    b.unpaid = short ? b.unpaid + 1 : 0;
    if (short) out.acts.push(...complains(b, c)); else if (goal !== null && goal > b.men) b.men += Math.min(GROWS, goal - b.men);
  }
  return out;
}
const last = (b: Band, c: C): Fact['id'][] => { for (const f of lately(c.s, b.captain, 0, 'order.given', 'post.given', 'band.arrived', 'band.left')) return [f.id]; return []; };

/** After a month their captain says so. After three he has thought about it. */
function complains(b: Band, c: C): Act[] {
  const head = c.s.slices.rivals.powers[b.of]?.head, at = placeOf(b.captain, c.s);
  if (!head || !at || head === b.captain || !isFree(b.captain, c.s)) return [];
  const asks = (): Act => act({ by: b.captain, verb: 'ask', venue: placeOf(head, c.s) === at ? 'hall' : 'letter', to: [head], at, about: b.id, want: [{ that: 'pays', who: head, what: b.id }] });
  if (b.unpaid < 3) return b.unpaid === 1 ? [asks()] : [];
  const { does } = c.ask.mind.decide(b.captain, act({ by: head, verb: 'ask', to: [b.captain], at, about: b.id, want: [{ that: 'stays', who: b.id, what: seatOf(b.of, c.s) ?? at }] }), c.s);
  if (does === 'asks-for' || does === 'stalls') return [asks()];
  if (does !== 'refuses' && does !== 'leaves') return [];
  // Elsewhere is where somebody would open to him. Otherwise they go their ways, and he goes home.
  const door = c.ask.land.doors(b.captain, c.s).find((w) => w !== b.of && seatOf(w, c.s)), seat = door ? seatOf(door, c.s) : null;
  if (!door || !seat || standsAt(b) !== at) { delete c.mine.bands[b.id]; return []; }
  Object.assign(b, { of: door, unpaid: 0 });
  return [act({ by: b.captain, verb: 'go', venue: 'road', at: seat, about: seat, say: say({ aim: 'hold', about: seat, means: { stock: {}, bands: [b.id], people: [] } }) })];
}

// ------------------------------------------------------------------ how many

const isSize = (f: Fact, b: Band, c: C): boolean => f.kind === 'order.given' && f.act?.say?.aim === 'spend' && [b.id, ...(b.from === null ? [seatOf(b.of, c.s)] : [])].some((x) => x === (f.act!.say!.about ?? f.act!.about)) && sizeIn(f.act) !== null;
const sizeIn = (a: Act): Int | null => a.want.find((g) => g.that === 'holds' && g.what === 's:hands' && g.n !== undefined)?.n ?? null;
function wanted(b: Band, c: C): Int | null {
  // Whoever leads them now has taken over the number with them.
  const head = c.s.slices.rivals.powers[b.of]?.head;
  if (head) for (const f of lately(c.s, head, c.s.slices.time.now - 2 * YEAR, 'order.given')) if (f.by === head && isSize(f, b, c)) return Math.min(MOST, sizeIn(f.act!)!);
  return null;
}
/** Whoever is sent home goes at once, with the pay of the month. More of them come by thirty a month. */
export function sized(f: Fact, c: C): Out {
  const id = f.act?.say?.about ?? f.act?.about, own = f.by ? powerOf(f.by, c.s) : null, out = nothing(c);
  // There is no guard any more. The first thirty come at once.
  if (own && id === own.seat && !c.mine.bands[guardIn(own.id)] && f.act?.say?.aim === 'spend') { const n0 = sizeIn(f.act), who = keeper(own, c); if (n0 && who && f.act.to.includes(who)) raises(own, who, Math.min(GROWS, n0), c); return out; }
  const b = id?.startsWith('b:') ? c.mine.bands[id as Band['id']] : undefined, n = f.act && sizeIn(f.act), seat = b && placeAt(seatOf(b.of, c.s) ?? 'l:', c.s);
  if (!b || !seat || b.from !== null || !n || !isSize(f, b, c) || !f.by || powerOf(f.by, c.s)?.id !== b.of || n >= b.men) return out;
  const pay = b.kit ? 0 : Math.min(b.men - n, seat.stock.silver);
  grows(b, n);
  if (pay > 0) out.facts.push({ ...here(c.s, seat.id, b.captain, [f.id], { seenBy: [b.captain] }), kind: 'stock.drawn', data: { from: seat.id, stock: 'silver', n: pay, to: null } });
  return out;
}
/** A word to the captain about how many there should be. */
export function can(who: PersonId, c: C): Form[] {
  const own = powerOf(who, c.s), at = placeOf(who, c.s), talk = c.s.slices.affairs.meeting;
  if (!own || !at || c.mine.field) return [];
  const near = (p: PersonId): boolean => p !== who && isFree(p, c.s) && (talk && who === leaderOf(c.s) ? talk.who.includes(p) : placeOf(p, c.s) === at);
  const list = bandsOf(c, (b) => b.of === own.id && b.from === null).map((b): { id: BandId | PlaceId; captain: PersonId } => ({ id: b.id, captain: b.captain })), first = c.mine.bands[guardIn(own.id)] ? null : keeper(own, c);
  // A guard that does not exist yet has no name. He is asked to keep one at the seat.
  if (first && own.seat) list.push({ id: own.seat, captain: first });
  return list.filter((b) => near(b.captain))
    .map((b) => form({ verb: 'order', at: talk?.at ?? at, venue: talk?.venue ?? 'table', to: [b.captain], upTo: 1, about: [b.id], aims: ['spend'], parts: ['aim', 'about'], goals: { want: [{ that: 'holds', who: b.id, what: 's:hands', n: MOST }] }, seenBy: talk ? talk.who.filter((p) => p !== b.captain) : [] }));
}
