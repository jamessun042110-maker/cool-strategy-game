/** Many campaigns at once, one on each core. A job is plain data, and so is what comes back. */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';

/** `file` calls `serve` when it runs as a worker. The answers come in the order of the jobs. `each` hears them as they come. */
export async function crowd<J, R>(file: string, jobs: readonly J[], each: (r: R, nth: number) => void = () => undefined, hands = availableParallelism()): Promise<R[]> {
  const answers: R[] = [];
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(hands, jobs.length) }, () => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(file), { argv: process.argv.slice(2) });
    let mine = -1;
    const go = (): void => { mine = next++; if (mine < jobs.length) w.postMessage(jobs[mine]); else void w.terminate().then(() => done()); };
    w.on('message', (r: R) => { answers[mine] = r; each(r, mine); go(); });
    w.on('error', (e) => fail(new Error(`A worker stopped at the job ${JSON.stringify(jobs[mine])}`, { cause: e })));
    go();
  })));
  return answers;
}
export function serve<J, R>(work: (job: J) => R | Promise<R>): void {
  if (!isMainThread) parentPort!.on('message', (job: J) => void Promise.resolve(work(job)).then((r) => parentPort!.postMessage(r)));
}

/** `--count=20 --stub=mind --watched` */
export class Words {
  readonly all: readonly string[];
  constructor(all: readonly string[] = process.argv.slice(2)) { this.all = all; }
  has(name: string): boolean { return this.all.includes(`--${name}`); }
  text(name: string, usual: string): string { return this.all.find((w) => w.startsWith(`--${name}=`))?.slice(name.length + 3) ?? usual; }
  number(name: string, usual: number): number {
    const n = Number(this.text(name, String(usual)));
    if (!Number.isFinite(n)) throw new Error(`--${name} needs a number.`);
    return n;
  }
}
