/** The sky is dealt one season ahead, from dice that know the year and the season and nothing else. Nobody can change it, and its signs can be noticed. */
import type { Due, Int, Minute, Outcome, Place, Slices } from '@holds/contracts';
import { DAY, MONTH, YEAR } from '../calendar.ts';
import { numbers } from '../numbers.ts';
import { alive, both, crisis, living, plain, type C } from './common.ts';
import { finished } from './works.ts';

const NAMES = ['harvestBad', 'harvestGood', 'harvestFirst', 'floodSpring', 'floodElse', 'frostSpring', 'frostElse', 'floodSignDays'] as const;

const SEASON = 3 * MONTH, DAWN = 360;
type Weather = 'flood' | 'frost' | 'bad-harvest' | 'good-harvest';
type Sky = Slices['land']['sky'][number];

/** What the fields give this year, in per cent of an ordinary cut. */
export const harvestAt = (land: { sky: Sky[] }, at: Minute): Int => land.sky.find((e) => e.until >= at)?.harvest ?? 100;

/** `index` counts seasons from the first spring. */
function season(c: C, index: Int): { sky: Sky; dues: Due[] } {
  const n = numbers(NAMES, c.tune), year = Math.floor(index / 4), s = index - 4 * year, key = [String(year), String(s)], first = index * SEASON;
  // On the grassland it is the rain of a year and the cold of its winter that count, and both stand in camps.ts.
  if (c.mine.city) return { sky: { until: first + SEASON - 1, harvest: 100, rain: c.dice.int(4, 24, 'sky', 'rain', ...key), frost: false, flood: false }, dues: [] };
  const luck = c.dice.int(0, 3, 'sky', 'harvest', String(year));
  const harvest = luck === 0 ? (year === 0 ? n.harvestFirst : n.harvestBad) : luck === 3 ? n.harvestGood : 100;
  const flood = c.dice.chance(s === 0 ? n.floodSpring : n.floodElse, 'sky', 'flood', ...key);
  const frost = c.dice.chance(s === 0 ? n.frostSpring : n.frostElse, 'sky', 'frost', ...key);
  // Days of rain in ninety. A river does not rise in a dry season.
  const rain = c.dice.int(flood ? 40 : 10, flood ? 60 : 45, 'sky', 'rain', ...key);
  const dues: Due[] = [], put = (day: Int, what: string, of: Weather | null): void => { dues.push({ at: first + day * DAY + DAWN, to: 'land', what, data: of && { of } }); };
  if (flood) {
    const day = c.dice.int(n.floodSignDays + 4, 84, 'sky', 'flood-day', ...key);
    put(day - n.floodSignDays, 'sky.sign', 'flood');
    put(day, 'sky.flood', null);
  }
  if (frost) {
    const day = c.dice.int(4, 60, 'sky', 'frost-day', ...key);
    put(day - 3, 'sky.sign', 'frost');
    put(day, 'sky.frost', null);
  }
  // Whoever walks the fields in summer sees what the cut will be. On the last day of month 7 everybody does.
  if (s === 2 && harvest !== 100) {
    const of = harvest < 100 ? 'bad-harvest' : 'good-harvest';
    put(c.dice.int(4, 34, 'sky', 'harvest-sign', ...key) - 90, 'sky.sign', of);
    put(29, `sky.${of}`, null);
  }
  return { sky: { until: first + SEASON - 1, harvest, rain, frost, flood }, dues };
}

/** Call it at the deal and on the first day of each season. It adds what is missing up to the end of the next season, with everything that will come of it. */
export function skyAhead(c: C, now: Minute): Outcome<'land'> {
  const { mine } = c, here = Math.floor(now / SEASON), last = mine.sky[mine.sky.length - 1], dues: Due[] = [];
  // Last year's cut is kept, because it still sets the price of bread.
  mine.sky = mine.sky.filter((e) => e.until >= now - YEAR);
  for (let i = last ? Math.floor(last.until / SEASON) + 1 : here; i <= here + 1; i++) {
    const next = season(c, i);
    mine.sky.push(next.sky);
    dues.push(...next.dues.filter((d) => d.at >= now));
  }
  return { mine, facts: [], dues, acts: [] };
}

/** The river rises at every place on it that has no bridge. */
const onRiver = (c: C): Place[] => {
  const wet = new Set(c.mine.roads.filter((r) => r.kind === 'river').flatMap((r) => [r.a, r.b]));
  return living(c).filter((p) => wet.has(p.id) && !finished(p, 'bridge'));
};
/**
 * Turns a due whose `what` begins with `sky.` into facts: a sign, or the thing itself. A flood is a fact for each place on the river. All else is one
 * for the whole country, and it names everybody it falls on, or nobody could find it later as the cause of an empty store.
 */
export function skyCame(d: Due, c: C): Outcome<'land'> {
  const sign = d.what === 'sky.sign', of = (sign ? (d.data as { of: Weather }).of : d.what.slice(4)) as Weather;
  const what = sign ? { kind: 'sign' as const, data: { line: `sign.sky.${of}` } } : { kind: `sky.${of}` as const, data: null };
  const all = [...new Set([...living(c).flatMap(both), c.s.slices.court.leader])].filter((x) => alive(c.s, x));
  const facts: Outcome<'land'>['facts'] = of === 'flood'
    ? onRiver(c).map((p) => ({ ...plain({ c, at: d.at }, p), ...what, charges: sign ? [] : [crisis(both(p))] }))
    : [{
      ...what, at: d.at, where: null, by: null, who: sign ? [] : all, act: null, cause: [], seenBy: all,
      charges: !sign && of === 'good-harvest' ? [{ fn: 'S', size: 2, sign: 1, mode: 'gave', on: all }] : [],
    }];
  return { mine: c.mine, facts, dues: [], acts: [] };
}
