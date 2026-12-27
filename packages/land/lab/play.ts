/** What the programs of this folder that play the whole game have in common: somebody who only waits, and the work spread over the processors. */
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import type { Fact, Kernel, Minute, PersonId, State } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { whole } from '@holds/whole';
import { court } from './court.ts';

export const DAY = 1440, YEAR = 360 * DAY, YOU: PersonId = 'p:you';
/** With Land's own Court until there is one that keeps the past. `--court=real` takes whatever the game has. */
export const game = (real: boolean): Kernel => whole(content, [], real ? {} : { instead: { court } });
export const begun = (k: Kernel, seed: number): State => k.begin(seed, { first: true, lastNight: [], rivals: 0 });

/** Waits until then, whoever comes, and shows everything that happens. Ends early with the reign, or when `each` says so. */
export function waits(k: Kernel, s: State, until: Minute, each: (f: Fact, s: State) => boolean | void = () => {}): State {
  while (s.slices.time.now < until && !s.slices.chronicle.end) {
    const can = k.view(s, YOU).can.filter((f) => !f.blocked), f = can.find((x) => x.verb === 'wait') ?? can.find((x) => x.verb === 'go') ?? can[0];
    if (!f) throw new Error(`Nothing can be done on day ${Math.floor(s.slices.time.now / DAY)}.`);
    const p = k.play(s, { by: YOU, verb: f.verb, to: f.verb === 'wait' ? [] : f.to.slice(0, 1), venue: f.venue, at: f.at, before: [], about: null, say: null, give: [], want: [], until: f.verb === 'wait' ? s.slices.time.now + 30 * DAY : null });
    s = p.state;
    for (const id of p.happened) if (each(s.facts[id]!, s)) return s;
  }
  return s;
}

export const words = (): Record<string, string> => Object.fromEntries(process.argv.slice(2).map((a) => { const [key, v] = a.replace(/^--/, '').split('='); return [key!, v ?? 'true']; }));
/** Asks `one` for every seed, on all processors, and gives the answers in order. Called again by itself with `--part`, it answers for its share and is done. */
export async function forSeeds<T extends { seed: number }>(file: string, one: (seed: number) => T, usual: number): Promise<T[]> {
  const o = words(), from = Number(o.from ?? 1), worlds = Number(o.worlds ?? usual);
  if (o.part) {
    const [n, of] = o.part.split('/').map(Number) as [number, number];
    for (let seed = from; seed < from + worlds; seed++) if (seed % of === n) process.stdout.write(`${JSON.stringify(one(seed))}\n`);
    process.exit(0);
  }
  const of = availableParallelism(), parts = await Promise.all(Array.from({ length: of }, (_, n) => new Promise<string>((done, fail) => {
    const p = spawn(process.execPath, [file, ...process.argv.slice(2), `--part=${n}/${of}`], { stdio: ['ignore', 'pipe', 'inherit'] });
    let text = '';
    p.stdout.on('data', (d: Buffer) => { text += String(d); });
    p.on('close', (code) => (code === 0 ? done(text) : fail(new Error(`Part ${n} ended with ${code}.`))));
  })));
  return parts.join('').split('\n').filter(Boolean).map((x) => JSON.parse(x) as T).sort((a, b) => a.seed - b.seed);
}
export const row = (what: string, much: string | number): void => console.log(`${what.padEnd(48)}${much}`);
