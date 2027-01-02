/** Many campaigns at once, one on each core. A job is plain data, and so is what comes back. */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';

/** `file` calls `serve` when it runs as a worker. The answers come in the order of the jobs. `each` hears them as they come. A list of jobs may be endless. */
export async function crowd<J, R>(file: string, jobs: Iterable<J>, each: (r: R, nth: number) => void = () => undefined, hands = availableParallelism()): Promise<R[]> {
  const answers: R[] = [], list = jobs[Symbol.iterator]();
  let next = 0;
  await Promise.all(Array.from({ length: hands }, async () => {
    let job = list.next();
    if (job.done) return;
    const w = new Worker(new URL(file), { argv: process.argv.slice(2) });
    await new Promise<void>((done, fail) => {
      let mine = 0;
      const go = (): void => { mine = next++; w.postMessage(job.value); };
      w.on('message', (r: R) => { answers[mine] = r; each(r, mine); job = list.next(); if (job.done) done(); else go(); });
      w.on('error', (e) => fail(new Error(`A worker stopped at the job ${JSON.stringify(job.value)}`, { cause: e })));
      go();
    });
    await w.terminate();
  }));
  return answers;
}
export function serve<J, R>(work: (job: J) => R | Promise<R>): void {
  if (!isMainThread) parentPort!.on('message', (job: J) => void Promise.resolve(work(job)).then((r) => parentPort!.postMessage(r)));
}

/** `--count=20 --stub=mind --watched` */
export class Words {
  readonly all: readonly string[];
  constructor(all: readonly string[] = process.argv.slice(2)) { this.all = all; }
  /** A word nobody knows, or a question for help, must not begin a night's work. */
  only(...known: string[]): this {
    const wrong = this.all.filter((w) => w.startsWith('--') && !known.includes(w.slice(2).split('=')[0]!));
    if (wrong.length > 0) throw new Error(`Nobody here knows ${wrong.join(' ')}. The words are: ${known.map((k) => `--${k}=`).join(' ')}. What they mean stands at the top of the file.`);
    return this;
  }
  has(name: string): boolean { return this.all.includes(`--${name}`); }
  text(name: string, usual: string): string { return this.all.find((w) => w.startsWith(`--${name}=`))?.slice(name.length + 3) ?? usual; }
  number(name: string, usual: number): number {
    const n = Number(this.text(name, String(usual)));
    if (!Number.isFinite(n)) throw new Error(`--${name} needs a number.`);
    return n;
  }
}
