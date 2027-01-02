/** Where portraits are sewn: beside the page if the browser allows it, and otherwise on it, one at a time. */
import { sew, type Order } from './sheet.ts';
import type { Sewn } from './worker.ts';

export type Sheet = OffscreenCanvas | ImageBitmap;
export interface Job { key: string; order: Order; done(s: Sheet): void; failed(error: unknown): void; /** Somebody is looking at the place where it will be. */ soon: boolean; /** Whether anybody still waits for it. */ needed(): boolean }
interface Helper { worker: Worker; busy: Job | null }

/** Pictures that were sewn already, the last used at the end, and how many dots they have together: at most 128 MB. */
const store = new Map<string, Sheet>(), KEEP = 32_000_000, waiting: Job[] = [];
let dots = 0, running = false, /** Null: not asked yet. Empty: there are none, and the page does it. */ helpers: Helper[] | null = null;

function keep(key: string, s: Sheet): Sheet {
  if (store.has(key)) store.delete(key); else dots += s.width * s.height;
  store.set(key, s);
  for (const [k, o] of store) { if (dots <= KEEP || k === key) break; store.delete(k); dots -= o.width * o.height; }
  return s;
}
/** A picture that is there already. */
export function ready(key: string): Sheet | undefined { const s = store.get(key); return s && keep(key, s); }
/** The picture, now, whatever it costs. */
export const atOnce = (key: string, order: Order): Sheet => ready(key) ?? keep(key, sew(order));

function hire(): Helper[] {
  const found: Helper[] = [];
  // One core is left to the page and one to the rules.
  try { for (let i = Math.max(1, Math.min(2, (navigator.hardwareConcurrency || 2) - 2)); i > 0; i--) found.push(helper()); } catch { /* No workers here, or not from this address. */ }
  return found;
}
function helper(): Helper {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'faces' }), h: Helper = { worker, busy: null };
  worker.onmessage = (e: MessageEvent<Sewn>) => {
    const job = h.busy, m = e.data;
    h.busy = null;
    if (job && 'picture' in m) { keep(job.key, m.picture); tell(job, (j) => j.done(m.picture)); } else if (job && 'why' in m) tell(job, (j) => j.failed(new Error(m.why)));
    share();
  };
  // A worker that breaks is never asked again, and what it had in hand is sewn here.
  worker.onerror = (e) => {
    e.preventDefault();
    for (const x of helpers ?? []) { x.worker.terminate(); if (x.busy) waiting.unshift(x.busy); }
    helpers = [];
    share();
  };
  return h;
}
/** Tells whoever ordered it, and everybody else who waits for the same picture. */
function tell(job: Job, say: (j: Job) => void): void {
  const all = [job];
  for (let i = waiting.length - 1; i >= 0; i--) if (waiting[i]!.key === job.key) all.push(...waiting.splice(i, 1));
  for (const j of all) if (j.needed()) try { say(j); } catch (e) { j.failed(e); }
}
/** The next piece of work. What is looked at comes first, and what nobody waits for any more is dropped. */
function pick(): Job | null {
  for (let i = waiting.length - 1; i >= 0; i--) if (!waiting[i]!.needed()) waiting.splice(i, 1);
  const open = waiting.filter((j) => !helpers?.some((h) => h.busy?.key === j.key)), job = open.find((j) => j.soon) ?? open[0];
  if (job) waiting.splice(waiting.indexOf(job), 1);
  return job ?? null;
}
function share(): void {
  if (helpers?.length) {
    for (const h of helpers) while (!h.busy) {
      const job = pick();
      if (!job) return;
      const old = ready(job.key);
      if (old) { tell(job, (j) => j.done(old)); continue; }
      h.busy = job;
      h.worker.postMessage(job.order);
    }
  } else if (!running && waiting.length > 0) { running = true; setTimeout(here, 0); }
}
/** On the page at most one picture is sewn between two frames, so a click is never far away. */
function here(): void {
  running = false;
  const job = pick();
  if (!job) return;
  try { const s = atOnce(job.key, job.order); tell(job, (j) => j.done(s)); } catch (e) { tell(job, (j) => j.failed(e)); }
  if (waiting.length > 0) { running = true; setTimeout(here, job.soon ? 0 : 60); }
}
export function order(job: Job): void {
  helpers ??= hire();
  waiting.push(job);
  share();
}
