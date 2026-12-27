/**
 * One robot plays whole reigns, does anything that is legal, and looks for crashes, dead ends and campaigns that cannot be played again.
 *   npm run campaigns -w @holds/whole -- --count=20 [--seed=1] [--stub=mind,land] [--watched]
 * It uses every core. The world it plays in is the present one: real parts where there are any, stubs elsewhere.
 */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import type { Act } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { diceOf, open, saveOf, stubsIn, whole } from '@holds/whole';
import { anything } from '@holds/whole/robot';

interface Told { seed: number; acts: number; days: number; bytes: number; ms: number; wrong: string | null }
const words = process.argv.slice(2), number = (name: string, usual: number): number => Number(words.find((w) => w.startsWith(`--${name}=`))?.split('=')[1] ?? usual);
/** A reign of twenty-four years needs about two thousand acts. One that needs so many more is going round in circles. */
const TOO_MANY = 20000;

function reign(seed: number): Told {
  const from = performance.now(), k = whole(content, stubsIn(words), { watched: words.includes('--watched') });
  const setup = { first: seed % 2 === 1, lastNight: [], rivals: 0 as const }, acts: Act[] = [];
  let s = k.begin(seed, setup), wrong: string | null = null;
  try {
    while (!s.slices.chronicle.end) {
      if (acts.length > TOO_MANY) throw new Error(`After ${TOO_MANY} acts it is only day ${Math.floor(s.slices.time.now / 1440)}.`);
      const v = k.view(s, s.slices.court.leader);
      if (!v.can.some((f) => !f.blocked)) throw new Error('A dead end: nothing can be done any more.');
      acts.push(k.play(s, anything.choose(v, diceOf(seed + acts.length))).act);
    }
    if (!open(k, saveOf(k, { build: 'now', seed, setup, acts }, s)).same) throw new Error('The same acts gave another world.');
  } catch (e) {
    wrong = `Seed ${seed}, act ${acts.length}, minute ${s.slices.time.now}: ${e instanceof Error ? e.stack : String(e)}`;
  }
  return { seed, acts: acts.length, days: Math.floor(s.slices.time.now / 1440), bytes: JSON.stringify(s).length, ms: Math.round(performance.now() - from), wrong };
}

if (isMainThread) {
  const count = number('count', 100), first = number('seed', 1), hands = Math.min(count, availableParallelism());
  const told: Told[] = [], left = Array.from({ length: count }, (_, i) => first + i);
  await Promise.all(Array.from({ length: hands }, () => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { argv: words, workerData: 'play' });
    const next = (): void => { const seed = left.shift(); if (seed === undefined) void w.terminate().then(() => done()); else w.postMessage(seed); };
    w.on('message', (t: Told) => { told.push(t); next(); });
    w.on('error', fail);
    next();
  })));
  const most = (of: (t: Told) => number): number => Math.max(...told.map(of)), wrong = told.filter((t) => t.wrong).sort((a, b) => a.seed - b.seed);
  console.log(`${told.length} reigns, ${wrong.length} of them failed. Longest: ${most((t) => t.days)} days, ${most((t) => t.acts)} acts, ${(most((t) => t.ms) / 1000).toFixed(1)} s, ${Math.round(most((t) => t.bytes) / 1000)} kB.`);
  for (const t of wrong.slice(0, 5)) console.log(t.wrong);
  if (wrong.length > 0) process.exitCode = 1;
} else if (workerData === 'play') parentPort!.on('message', (seed: number) => parentPort!.postMessage(reign(seed)));
