/**
 * Saves from the third, the eighth and the fifteenth year of one reign, for everybody who tests more than the first night.
 *   npm run saves -w @holds/league -- --out=saves --build=0.1.4 [--player=attentive] [--seed=1] [--worlds=8]
 * Of a few worlds it takes the reign that lasts long enough and has the most to show. The files open in the build whose rules made them.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { isMainThread } from 'node:worker_threads';
import type { State } from '@holds/contracts';
import { campaign, held, isOver, playerCalled, YEAR } from '@holds/robots';
import { copy, open, saveOf, stubsIn } from '@holds/whole';
import { crowd, serve, Words } from './crowd.ts';
import { kernelFor, worldOf } from './jobs.ts';

const YEARS = [3, 8, 15] as const;
const words = new Words().only('player', 'seed', 'out', 'build', 'worlds', 'stub'), stubs = stubsIn(words.all), player = words.text('player', 'attentive');
interface Shot { year: number; nth: number; s: State }
/** On the first quiet morning after the midwinter that begins the year. */
async function shots(seed: number): Promise<{ shots: Shot[]; acts: Awaited<ReturnType<typeof campaign>>['acts'] }> {
  const found: Shot[] = [], last = YEARS.at(-1)! * YEAR;
  const { acts } = campaign(kernelFor(stubs), { world: worldOf(seed), who: await playerCalled(player), days: (last + YEAR) / 1440, each(m) {
    const year = YEARS[found.length], { now } = m.s.slices.time;
    if (year && now > (year - 1) * YEAR && !m.s.slices.affairs.meeting && !m.s.slices.war.field && !isOver(m.s)) found.push({ year, nth: m.nth, s: copy(m.s) });
  } });
  return { shots: found, acts };
}
serve(async (seed: number) => { const { shots: all } = await shots(seed), at = all.at(-1); return { seed, years: all.length, places: at ? held(at.s).places : 0, people: at ? Object.keys(at.s.slices.mind.stances).length : 0 }; });

if (isMainThread) {
  const first = words.number('seed', 1), out = path.resolve(words.text('out', '.cache/saves')), build = words.text('build', 'main');
  const all = await crowd<number, { seed: number; years: number; places: number; people: number }>(import.meta.url, Array.from({ length: words.number('worlds', 8) }, (_, i) => first + i));
  const best = [...all].sort((a, b) => b.years - a.years || b.places - a.places || b.people - a.people)[0]!;
  if (best.years < YEARS.length) throw new Error(`In none of these worlds did ${player} live into year ${YEARS.at(-1)}. Try --worlds=${2 * all.length}.`);
  const k = kernelFor(stubs), { shots: kept, acts } = await shots(best.seed), { seed, setup } = worldOf(best.seed);
  mkdirSync(out, { recursive: true });
  for (const { year, nth, s } of kept) {
    const save = saveOf(k, { build, seed, setup, acts: acts.slice(0, nth) }, s, true), text = JSON.stringify(save);
    // Opened again before it is given to anybody: from the copy, and act by act from the first day.
    if (!open(k, JSON.parse(text)).same || !open(k, JSON.parse(text), false).same) throw new Error(`The save of year ${year} does not open as it was.`);
    writeFileSync(path.join(out, `year-${year}.json`), text);
    console.log(`year-${year}.json: seed ${seed}, ${nth} acts, ${held(s).places} places, ${Math.round(text.length / 1000)} kB`);
  }
}
