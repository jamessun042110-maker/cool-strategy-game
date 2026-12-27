/** Are realms glass or stone, and does one ride save them? One realm for each way to rise, under a ruler who goes on with what they were doing. */
import type { Int, PlaceId } from '@holds/contracts';
import { watches } from '../../src/ties/index.ts';
import { foot, mine, seat } from './acts.ts';
import { DAY, YEAR } from './realm.ts';
import { WAYS } from './rulers.ts';
import { begin, fork, type Setting } from './run.ts';
import { halved, mean, per } from './mixtures.ts';

const SIZE = 12;
export const NAMES = Object.keys(WAYS);
interface Line { seed: Int; name: string; halved: boolean; /** Of each wave: how many went, and how many fewer after the best ride and after a ride to the most watched. */ waves: [Int, Int, Int][] }

export function one(seed: Int, name: string, given: Omit<Setting, 'size'>): Line {
  const set = { ...given, size: SIZE, how: WAYS[name]!.how }, l = begin(seed, name, set);
  l.sim.run(11 * YEAR);
  const { lost, bad } = l.own, waves: Line['waves'] = [];
  let over = 0;
  for (const news of [...bad].sort((a, b) => a.day - b.day)) {
    if (news.day < over || news.day >= 11 * 360 - 60) continue;
    const gone = lost.filter((x) => x.day >= news.day && x.day < news.day + 60).length;
    if (gone < 2) continue;
    over = news.day + 60;
    waves.push(rides(seed, name, set, Math.floor(news.day), gone));
  }
  return { seed, name, halved: halved(lost, SIZE), waves };
}
/** The same days again, once for each place the ruler could ride to when the news comes in. */
function rides(seed: Int, name: string, set: Setting, day: Int, gone: Int): [Int, Int, Int] {
  const before = begin(seed, name, set);
  before.sim.run(day * DAY);
  const { s } = before.sim, had = mine(before).filter((p) => p.id !== seat(before)).map((p) => p.id), home = seat(before);
  const watched = (at: PlaceId): Int => had.filter((p) => watches(s, p, 4).includes(at)).length, saved = new Map<PlaceId, Int>();
  const most = [...had].sort((a, b) => watched(b) - watched(a) || (a < b ? -1 : 1))[0]!;
  for (const to of had) {
    const l = fork(before, set), hears = day + 2 + foot(l, home, had[0]!) / 3;
    l.sim.data.queue.splice(0, Infinity, ...l.sim.data.queue.filter((i) => i.what !== 'arrive' && i.what !== 'decide' && i.what !== 'leave'));
    l.sim.later(Math.round(hears) * DAY, 'ride', to);
    const n = l.own.lost.length;
    l.sim.run((day + 60) * DAY);
    saved.set(to, gone - (l.own.lost.length - n));
  }
  return [gone, Math.max(...saved.values()), saved.get(most)!];
}

export function show(lines: Line[]): string[] {
  const out = [`${lines.length} realms of ${SIZE} places in ${new Set(lines.map((x) => x.seed)).size} worlds, ten years`, ''];
  for (const name of NAMES) { const of = lines.filter((x) => x.name === name); if (of.length > 0) out.push(`${name.padEnd(12)} lost half ${per(mean(of.map((x) => (x.halved ? 1 : 0))))}   waves of two or more in ten years ${mean(of.map((x) => x.waves.length)).toFixed(1)}`); }
  const waves = lines.flatMap((x) => x.waves);
  out.push('', `Realms that lose half within sixty days     ${per(mean(lines.map((x) => (x.halved ? 1 : 0))))}   pass 10 to 33`, `Waves in which the best ride saves two      ${per(mean(waves.map((w) => (w[1] >= 2 ? 1 : 0))))}   pass at least 50, fail under 35   (${waves.length} waves)`,
    `The same for the most watched town          ${per(mean(waves.map((w) => (w[2] >= 2 ? 1 : 0))))}   pass at most 25, fail over 40`);
  return out;
}
