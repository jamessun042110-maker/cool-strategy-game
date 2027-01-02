import type { FactId, Fact, Goal, Int, Place, PlaceId, PowerId, State, Stock, Tie } from '@holds/contracts';
import { mender } from '../../usages/tie.ts';
import { inSheep } from '../numbers.ts';
import { DAY, monthOf, YEAR } from '../calendar.ts';
import { homeOf } from '../travel.ts';
import { daysBetween, FAR, fromOne, ways } from '../ways.ts';
import { forAll, leastSilver, months, recent, type Asking } from './asking.ts';

type Found = Pick<Tie, 'firm' | 'carrier' | 'rests' | 'ending'>;

export const isMarket = (p: Place, households: Int): boolean => p.kind === 'harbour' || p.gift === 'crossing' || p.households >= households;
/** The places one link away, and the place itself. */
export function nextTo(s: Readonly<State>, at: PlaceId): PlaceId[] {
  const w = ways(s.slices.land), i = w.at[at];
  return i === undefined ? [at] : [at, ...w.next[i]!.map((l) => w.ids[l.to]!)];
}

/** Somebody else came to rob the place or to take it: by a raid, a siege, a storm, or a field against this power's men. */
function attacker(f: Fact, to: PowerId): boolean {
  const of = (f.data as { of?: PowerId | null } | null)?.of;
  if (f.kind === 'field.won' || f.kind === 'field.lost') return of === to;
  return f.kind === 'gate.opened' ? false : of !== to;
}
/** Raided here or next door, and this power came. Or raiders are near, and it has promised. */
function safety(x: Asking): Found | null {
  const thin = months(x, x.n.safeThinMonths), firm = months(x, x.n.safeFirmMonths), near = nextTo(x.s, x.at.id);
  // Whoever attacked the place has not saved it.
  const raids = near.flatMap((p) => recent(x.s, p, thin, 'raid.done', 'siege.set', 'gate.opened', 'field.won', 'field.lost')).filter((f) => attacker(f, x.to) && x.knows(f)).sort((a, b) => b.at - a.at);
  let best: Found | null = null;
  for (const raid of raids) {
    const until = raid.at + x.n.cameWithinDays * DAY;
    const came = near.flatMap((p) => recent(x.s, p, raid.at, 'band.arrived', 'field.won')).find((f) => f.data.of === x.to && f.at <= until && x.knows(f));
    if (!came || !came.by) continue;
    const quiet = raid.at < x.now - 9 * 30 * DAY;
    best = { firm: raid.at >= firm ? 2 : 1, carrier: came.by, rests: [raid.id, came.id], ending: quiet ? raid.id : null };
    break;
  }
  if (best?.firm === 2 || !x.head) return best;
  const vow = Object.values(x.s.slices.court.vows).find((v) => v.state === 'open' && v.by === x.head && v.to.includes(x.who)
    && v.words.give.some((g) => g.that === 'holds' && (g.who === x.at.id || g.what === x.at.id)));
  if (!vow || best) return best;
  const w = ways(x.s.slices.land), { powers } = x.s.slices.rivals;
  for (const id in powers) {
    if (id === x.to || daysBetween(w, powers[id as PowerId]!.seat, x.at.id) > x.n.raidersDays) continue;
    const raid = recent(x.s, id as PowerId, thin, 'raid.done').find((f) => f.data.of === id && x.knows(f));
    if (raid) return { firm: 1, carrier: x.head, rests: [raid.id], ending: null };
  }
  return null;
}

/** The way to market without this power's places. */
function passage(x: Asking): Found | null {
  const { places, city } = x.s.slices.land, w = ways(x.s.slices.land), start = w.at[x.at.id];
  // On the grassland there are many ways round everybody.
  if (city || start === undefined || isMarket(x.at, x.n.marketHouseholds)) return null;
  const theirs = w.ids.map((id) => id !== x.at.id && (mender(x.s, places[id]!) ?? places[id]!.answersTo) === x.to);
  const markets = w.ids.map((id) => isMarket(places[id]!, x.n.marketHouseholds));
  const nearest = (days: Int[], open: (i: Int) => boolean): Int => days.reduce((least, d, i) => (markets[i] && open(i) && d < least ? d : least), FAR);
  const now = nearest(w.days[start]!, () => true);
  const without = nearest(fromOne(w.next, start, (i) => !theirs[i]), (i) => !theirs[i]);
  const longer = without - now;
  if (now >= FAR || longer < x.n.wayThinDays) return null;
  // The gate is the first of this power's places on the way.
  const gate = w.ids.filter((_, i) => theirs[i]).sort((a, b) => w.days[start]![w.at[a]!]! - w.days[start]![w.at[b]!]! || (a < b ? -1 : 1))[0]!;
  return { firm: longer >= x.n.wayFirmDays ? 2 : 1, carrier: gate, rests: [], ending: null };
}

/** Where a share came from: the store it was given out of. */
export const source = (f: Fact): PlaceId | null => {
  const about = f.act?.say?.about;
  if (f.act?.verb === 'share') return f.act.at;
  return about?.startsWith('l:') ? (about as PlaceId) : null;
};
const given = (f: Fact, what: 's:grain' | 's:silver', at: PlaceId): Int =>
  (f.act?.give ?? []).reduce((sum, g) => sum + (g.what === what && (g.who === at || g.who.startsWith('p:')) ? g.n ?? 0 : 0), 0) + (what === 's:grain' ? f.act?.say?.means.stock.grain ?? 0 : 0);
/** What went out with an order, such as "feed them with forty sheep". */
const sent = (f: Fact): Goal[] => Object.entries(f.act?.say?.means.stock ?? {}).map(([stock, n]) => ({ that: 'gets', who: f.where ?? 'l:road', what: `s:${stock as Stock}`, n }));
/** What this power gave out here, from a store that is not the place's own. */
function gifts(x: Asking, since: Int): { f: Fact; silver: Int }[] {
  return recent(x.s, x.at.id, since, 'shared').flatMap((f) => {
    const from = source(f) ?? x.power?.seat;
    if (!from || from === x.at.id || forAll(f) || x.s.slices.land.places[from]?.answersTo !== x.to || !x.knows(f)) return [];
    if (x.s.slices.land.city) return [{ f, silver: inSheep(f.act?.give ?? [], (who) => who === x.at.id || who.startsWith('p:')) + inSheep(sent(f)) }];
    return [{ f, silver: given(f, 's:silver', x.at.id) + Math.floor(given(f, 's:grain', x.at.id) / x.n.sacksPerSilver) }];
  });
}

/** Their grain came in a month when the larders were short. */
function bread(x: Asking): Found | null {
  const month = monthOf(x.now), cut = x.now - (((month - 8 + 12) % 12) * 30 + (Math.floor(x.now / DAY) % 30)) * DAY;
  const least = leastSilver(x);
  for (const { f, silver } of gifts(x, cut - YEAR)) {
    if (silver < least) continue;
    const short = recent(x.s, x.at.id, f.at - 31 * DAY, 'store.short').find((o) => o.at <= f.at + 31 * DAY);
    if (short) return { firm: f.at >= cut ? 2 : 1, carrier: x.power?.seat ?? x.at.id, rests: [short.id, f.id], ending: null };
  }
  return null;
}
/** One hand in ten has been paid here in each of the last three months. */
function pay(x: Asking): Found | null {
  const months3: (FactId | null)[] = [null, null, null], silver = [0, 0, 0];
  for (const f of recent(x.s, x.at.id, months(x, 3), 'stock.drawn')) {
    if (f.data.to !== x.at.id || f.data.stock !== 'silver' || x.s.slices.land.places[f.data.from]?.answersTo !== x.to) continue;
    const m = Math.min(2, Math.floor((x.now - f.at) / (30 * DAY)));
    silver[m]! += f.data.n;
    months3[m] = f.id;
  }
  const paid = silver.map((n) => n * x.n.payHands >= x.at.households), rests = months3.filter((id): id is FactId => id !== null);
  if (!paid.some(Boolean)) return null;
  return { firm: paid.every(Boolean) ? 2 : 1, carrier: x.power?.seat ?? x.at.id, rests, ending: null };
}
/** A share of what a field, a raid or a taken place brought in. */
function spoils(x: Asking): Found | null {
  const firm = months(x, x.n.spoilsFirmMonths), least = leastSilver(x);
  for (const { f, silver } of gifts(x, months(x, 2 * x.n.spoilsFirmMonths))) {
    if (silver < least) continue;
    const won = recent(x.s, x.to, f.at - YEAR, 'field.won', 'raid.done').find((o) => o.data.of === x.to && o.at <= f.at);
    if (won) return { firm: f.at >= firm ? 2 : 1, carrier: x.head ?? x.at.id, rests: [won.id, f.id], ending: null };
  }
  return null;
}

/** They took these people's herds onto their own grass, or some of their families live there, and in October they will have to ask again. */
function grass(x: Asking): Found | null {
  const last = recent(x.s, x.at.id, months(x, 18), 'camp.grass-given', 'camp.grass-found').find((f) => x.knows(f) && f.data.about !== f.data.word);
  const host = last && (last.data.word?.startsWith('l:') ? x.s.slices.land.places[last.data.word as PlaceId] : x.s.slices.land.places[last.who[0] ? homeOf(x.s, last.who[0]) ?? 'l:road' : 'l:road']);
  if (!last || !host || host.id === x.at.id || host.answersTo !== x.to) return null;
  return { firm: last.at >= months(x, 10) ? 2 : 1, carrier: host.holder ?? host.id, rests: [last.id], ending: null };
}

/** Something they live on would stop without this power. The firmest reason stands for all of them. */
export function need(x: Asking): Tie | null {
  let best: Found | null = null;
  for (const one of x.s.slices.land.city ? [grass, safety, bread, spoils] : [safety, passage, bread, pay, spoils]) {
    const found = one(x);
    if (found && found.firm > (best?.firm ?? 0)) best = found;
    if (best?.firm === 2) break;
  }
  return best && { kind: 'need', to: x.to, ...best };
}
