/** What a band of riders has with it: where it comes from, and what the days do to men and horses. Everything is counted. */
import type { Band, BandId, Int, Outfit, Place, PlaceId, PowerId, Riding } from '@holds/contracts';
import { bandsOf, base, type C, DAWN, DAY, placeAt, standsAt } from './world.ts';

/** Everybody rides in a country whose lands say what their riders bring. */
export const rides = (c: Pick<C, 'ask'>): boolean => c.ask.land.brings !== undefined;
/** The same question for whoever has only the State. */
export const inSaddle = ({ bands }: Pick<C['mine'], 'bands'>): boolean => { for (const id in bands) if (bands[id as BandId]!.kit) return true; return false; };
const MONTH = 30 * DAY;
/** What a hundred of a khan's own guard have. They ride together all year, and his smiths and bow makers work for them first. */
const GUARD = { bows: 100, arrows: 6000, lances: 40, armour: 30, horses: 300 } as const, TOGETHER = 12;
/** Everybody hunts with his neighbours each winter, so nobody is new to it. What they learn beyond that fades by one month in three. */
const HUNTS = 3, FADES = 3, MOST = 24;
/** How fat horses are by month, from March: thin after the winter, and fat from September to November. */
const FLESH = [1, 1, 2, 2, 2, 2, 3, 3, 3, 2, 2, 1] as const;

export const monthOf = (now: Int): Int => (Math.floor(now / MONTH) % 12) + 1;
export const trained = (place: Place, c: C): Int => { const x = c.mine.trained?.[place.id]; return Math.min(MOST, HUNTS + (x ? Math.max(0, x.months - Math.floor((c.s.slices.time.now - x.at) / (FADES * MONTH))) : 0)); };

/** What so many men of one land bring with them. `guard`: they are paid, and live at the seat. */
export function outfit(place: Place, of: PowerId, men: Int, guard: boolean, c: C): Outfit | null {
  const has = guard ? GUARD : c.ask.land.brings?.(place.id, c.s), { now } = c.s.slices.time;
  if (!has || !rides(c)) return null;
  const n = (x: Int): Int => Math.floor((men * x) / 100), home = c.s.slices.rivals.powers[of]?.seat, main = home ? placeAt(home, c.s)?.people : null;
  return {
    lots: [{ people: place.people, men, since: now, proven: guard || place.people === main }],
    bows: Math.min(men, n(has.bows)), arrows: n(has.arrows), lances: Math.min(men, n(has.lances)), armour: Math.min(men, n(has.armour)), horses: n(has.horses),
    flesh: FLESH[monthOf(now) - 1]!, worn: 0, drilled: guard ? TOGETHER : trained(place, c), under: now,
  };
}
/** More men of the same kind come to a band, or some of them go. What they have goes with them. */
export function grows(b: Band, men: Int, more: Outfit | null = null): void {
  const kit = b.kit, was = Math.max(1, b.men);
  b.men = men;
  if (!kit) return;
  const n = more ? was : Math.min(was, men);
  for (const k of ['bows', 'arrows', 'lances', 'armour', 'horses'] as const) kit[k] = Math.floor((kit[k] * n) / was) + (more?.[k] ?? 0);
  kit.lots = [...kit.lots.map((x) => ({ ...x, men: Math.floor((x.men * n) / was) })), ...(more?.lots ?? [])].filter((x) => x.men > 0);
  const off = men - kit.lots.reduce((sum, x) => sum + x.men, 0);
  if (kit.lots[0]) kit.lots[0] = { ...kit.lots[0], men: kit.lots[0].men + off };
  if (more) kit.drilled = Math.floor((kit.drilled * was + more.drilled * (men - was)) / Math.max(1, men));
}

// ------------------------------------------------------------------ the days

/** Days of rest that a day on the road beyond the usual costs, and a week in which grass or hunger shows. */
const WEEK = 7;
/** Every morning. Horses that stand get their breath back. Where more stand than the grass bears, they get thin, and where there is plenty they fill out. */
export function grazing(c: C): void {
  if (!rides(c)) return;
  const { now } = c.s.slices.time, month = monthOf(now), today = Math.floor(now / DAY), here = new Map<string, Band[]>();
  for (const b of bandsOf(c, (x) => x.kit !== undefined)) { const at = standsAt(b); if (at) here.set(at, [...(here.get(at) ?? []), b]); }
  for (const [at, bands] of [...here].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const place = placeAt(at as PlaceId, c.s), horses = bands.reduce((n, b) => n + b.kit!.horses, 0);
    if (!place) continue;
    const days = c.ask.land.grazes?.(place.id, horses, month, c.s) ?? 2 * WEEK;
    for (const b of bands) {
      const kit = b.kit!;
      kit.worn = Math.max(0, kit.worn - 1);
      if (today % WEEK !== 0) continue;
      const best = FLESH[month - 1]!;
      // At home they stand with the herds of everybody else.
      if (b.from !== place.id && days < WEEK) kit.flesh = Math.max(0, kit.flesh - 1) as Outfit['flesh']; else if (today % (2 * WEEK) === 0 && kit.flesh !== best) kit.flesh = (kit.flesh < best ? kit.flesh + 1 : kit.flesh - 1) as Outfit['flesh'];
    }
  }
}

// ------------------------------------------------------------------ a day of battle

/** Hard rides in a horse: three if it is fed and rested, one less if it is thin, and one less if it is tired. */
export const windOf = (kit: Pick<Outfit, 'flesh' | 'worn'>): Int => Math.max(1, 3 - (kit.flesh < 2 ? 1 : 0) - (kit.worn > 2 ? 1 : 0));
/** What the bands of one part have together. Null if somebody in it is not on a horse. `hands`: people who stand there without belonging to a band. */
export function ridingOf(bands: readonly BandId[], men: Int, nerve: Int, hands: Outfit | null, c: C): Riding | null {
  const kits: { kit: Outfit; men: Int }[] = bands.flatMap((id) => { const b = c.mine.bands[id]; return b?.kit ? [{ kit: b.kit, men: b.men }] : []; });
  if (hands) kits.push({ kit: hands, men: hands.lots[0]?.men ?? 0 });
  if (kits.length < bands.length + (hands ? 1 : 0) || kits.length === 0) return null;
  const sum = (f: (k: Outfit) => Int): Int => kits.reduce((n, x) => n + f(x.kit), 0), mean = (f: (k: Outfit) => Int): Int => Math.floor((kits.reduce((n, x) => n + f(x.kit) * x.men, 0) + Math.floor(men / 2)) / Math.max(1, men));
  const best = Math.max(1, mean(windOf));
  return {
    bows: Math.min(men, sum((k) => k.bows)), arrows: sum((k) => k.arrows), lances: Math.min(men, sum((k) => k.lances)), armour: Math.min(men, sum((k) => k.armour)), drilled: mean((k) => k.drilled),
    wind: best, best, fresh: Math.max(0, Math.floor(sum((k) => k.horses) / Math.max(1, men)) - 1), strung: 0, drew: 0, met: 0, from: nerve, rallied: false,
  };
}
/** The sky over a place on the morning that comes: rain halves every bow, and in a storm nobody shoots. It is the same for everybody who asks. */
export function skyOn(at: PlaceId, c: C): 'dry' | 'rain' | 'storm' {
  const { now } = c.s.slices.time, day = Math.floor((now - DAWN + DAY - 1) / DAY), month = (Math.floor(day / 30) % 12) + 1, n = c.dice.int(0, 999, 'sky', base(at), `${day}`), storm = month === 2 || month === 3 ? 50 : 15, rain = month >= 4 && month <= 6 ? 130 : 40;
  return n < storm ? 'storm' : n < storm + rain ? 'rain' : 'dry';
}
