/**
 * What somebody made of a reign, beside what others make of the same world: for the chatbot, and for a stranger's report.
 *   npm run judge -w @holds/league -- r-0007.json [--with=attentive,idle] [--as=0.1.4]
 * It takes a report of the page, a report of `play` or a bare Save. Everybody is looked at on the day on which this reign stands, and once more
 * thirty years after the leader. If the reign still goes on, somebody who does nothing plays its rest, and the others play theirs.
 */
import { readFileSync } from 'node:fs';
import { isMainThread } from 'node:worker_threads';
import type { Int, Save, State } from '@holds/contracts';
import { campaign, held, isOver, ownPower, playerCalled, wouldComeAgain, type Reign } from '@holds/robots';
import { open, stubsIn } from '@holds/whole';
import { crowd, serve, Words } from './crowd.ts';
import { kernelFor } from './jobs.ts';

export interface Stand { places: Int; households: Int; again: Int }
/** `then`: on the day the judged reign stands at. `after`: thirty years after the leader. */
export interface Judged { who: string; day: Int; then: Stand; after: Stand }
/** `who` is null for the reign that is judged. */
/** `years`: how long the world goes on without the leader, usually the thirty of the game's own end. */
export interface Judge { save: Save; who: string | null; day: Int; years?: Int }

export function saveIn(text: string): Save {
  const it = JSON.parse(text) as { page?: { save?: Save | null } | null; save?: Save | null } & Partial<Save>, save = it.page?.save ?? it.save ?? (it as Save);
  if (!Array.isArray(save.acts) || typeof save.seed !== 'number') throw new Error('There is no reign in this file. The page puts one into its report as soon as a reign has begun.');
  return save;
}
/** The day on which this reign stands, and whether these rules still make the same of it. */
export function standsAt(save: Save): { day: Int; same: boolean; over: boolean } {
  const { state, same } = open(kernelFor(stubs), save, false);
  return { day: Math.floor(state.slices.time.now / 1440), same, over: isOver(state) };
}
const stubs = stubsIn(process.argv);

export async function judged({ save, who, day, years = 30 }: Judge): Promise<Judged> {
  const k = kernelFor(stubs), world = { seed: save.seed, setup: save.setup }, own = ownPower(k.begin(save.seed, save.setup));
  const stand = (s: State): Stand => { const { places, households } = held(s, own); return { places, households, again: wouldComeAgain(s) }; };
  const idle = await playerCalled('idle'), them = who === null ? idle : await playerCalled(who);
  let then: Stand | null = null, from: Omit<Reign, 'world'> | undefined;
  if (who === null) {
    const { state } = open(k, save, false);
    then = stand(state);
    from = { s: state, acts: [...save.acts], at: [] };
  }
  const { s } = campaign(k, { world, who: them, after: years, ...(from ? { from } : {}), each(m) { if (!then && (m.s.slices.time.now >= day * 1440 || isOver(m.s))) then = stand(m.s); } });
  return { who: who ?? 'this reign', day, then: then!, after: stand(s) };
}
serve(judged);

if (isMainThread && process.argv[1]?.endsWith('judge.ts')) {
  const words = new Words().only('with', 'stub'), file = words.all.find((w) => !w.startsWith('--'));
  if (!file) throw new Error('Which reign? npm run judge -w @holds/league -- r-0007.json');
  const save = saveIn(readFileSync(file, 'utf8')), { day, same, over } = standsAt(save);
  if (!same) console.log('These rules make something else of the same acts. Judge it with the rules of its own build.');
  console.log(`Seed ${save.seed}, ${save.acts.length} acts, day ${day}, ${over ? 'the reign is over' : 'the reign still goes on'}.`);
  const others = words.text('with', 'attentive,idle').split(',').filter((x) => x !== '');
  const all = await crowd<Judge, Judged>(import.meta.url, [null, ...others].map((who) => ({ save, who, day })));
  const line = (x: Stand): string => `${String(x.places).padStart(3)} places ${String(x.households).padStart(6)} households ${String(x.again).padStart(3)} would come again`;
  for (const { who, then, after } of all) console.log(`${who.padEnd(20)} that day: ${line(then)}   thirty years after: ${line(after)}`);
}
