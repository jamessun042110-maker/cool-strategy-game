/** Whoever answers acts: the rules in their worker, the rehearsal of the first night, or one canned View that never moves. */
import { MONGOLIA } from '../which.ts';
import type { Act, BookAsk, BookPage, Line, Save, Setup, View } from '@holds/contracts';

/**
 * What comes back when an act is done. `act` is that act as it is saved, with the day a run was stopped, `acts` how many the reign has now.
 * `snapshot` comes along only when a midwinter has just made a new one, because it is large.
 */
export interface Turn { view: View; ledger: Line[]; hash: string; act: Act | null; acts: number; snapshot?: NonNullable<Save['snapshot']> }
/** Called with the View of each day while the world runs. Answers whether to stop there. */
export type EachDay = (v: View) => Promise<boolean>;

export interface Player {
  kind: 'rules' | 'rehearsal' | 'canned';
  begin(seed: number, setup: Setup): Promise<Turn>;
  open(save: Save): Promise<Turn>;
  act(a: Act, day: EachDay): Promise<Turn>;
  /** The reign without its last act, for when the rules broke on it. Null: there is nothing to take back. */
  back(to: 'last' | 'midwinter'): Promise<Turn | null>;
  /** A page of the book of the reign. */
  book(ask: BookAsk): Promise<BookPage>;
  close(): void;
}

/** What the page and the worker send each other. */
export type Asked =
  | { do: 'begin'; seed: number; setup: Setup; on?: 'steppe' }
  | { do: 'open'; save: Save; on?: 'steppe' }
  | { do: 'act'; act: Act }
  | { do: 'day'; stop: boolean }
  | { do: 'book'; ask: BookAsk }
  | { do: 'back'; to: 'last' | 'midwinter' };
export type Told =
  | { is: 'turn'; turn: Turn }
  | { is: 'day'; view: View }
  | { is: 'book'; page: BookPage }
  | { is: 'nothing' }
  | { is: 'broke'; why: string };

export function rules(): Player {
  const worker = new Worker(new URL('../worker.ts', import.meta.url), { type: 'module', name: 'rules' });
  let answer: ((t: Told) => void) | null = null;
  const reading: ((p: BookPage) => void)[] = [];
  worker.onmessage = (e: MessageEvent<Told>) => (e.data.is === 'book' ? reading.shift()?.(e.data.page) : answer?.(e.data));
  worker.onerror = (e) => answer?.({ is: 'broke', why: e.message || 'The worker could not be started.' });
  const send = (m: Asked) => worker.postMessage(m);
  /** One question at a time. The store never asks a second before the first is answered. */
  const ask = (m: Asked, day?: EachDay) => new Promise<Turn | null>((ok, no) => {
    answer = (t) => {
      if (t.is === 'day') { void (day ? day(t.view) : Promise.resolve(false)).then((stop) => send({ do: 'day', stop })); return; }
      answer = null;
      if (t.is === 'turn') ok(t.turn);
      else if (t.is === 'nothing') ok(null);
      else if (t.is === 'broke') no(new Error(t.why));
    };
    send(m);
  });
  const must = async (t: Promise<Turn | null>): Promise<Turn> => (await t) ?? Promise.reject(new Error('The rules gave no answer.'));
  return {
    kind: 'rules',
    begin: (seed, setup) => must(ask({ do: 'begin', seed, setup, ...(MONGOLIA ? { on: 'steppe' as const } : {}) })),
    open: (save) => must(ask({ do: 'open', save, ...(MONGOLIA ? { on: 'steppe' as const } : {}) })),
    act: (act, day) => must(ask({ do: 'act', act }, day)),
    back: (to) => ask({ do: 'back', to }),
    book: (which) => new Promise((ok) => { reading.push(ok); send({ do: 'book', ask: which }); }),
    close: () => worker.terminate(),
  };
}

/** One View from packages/contracts/canned. An act is written to the console and changes nothing. */
export function canned(v: View): Player {
  let acts = 0;
  const turn = (act: Act | null): Promise<Turn> => Promise.resolve({ view: v, ledger: ledgerOf(v), hash: String(v.now), act, acts });
  return {
    kind: 'canned', book: (ask) => Promise.resolve(pageOf(v.book, ask)), begin: () => turn(null), open: () => turn(null), back: () => Promise.resolve(null), close: () => {},
    act: (a) => { acts += 1; console.info('act', JSON.stringify(a)); return turn(a); },
  };
}
/** Without a kernel: what the View holds of the book, narrowed as it is asked. */
const pageOf = (b: BookPage | undefined, { before, about, sort, open }: BookAsk): BookPage => ({ more: false, entries: (b?.entries ?? []).filter((e) => (before === undefined || e.n < before) && (!about || e.about.includes(about)) && (!sort || e.sorts.includes(sort)) && (!open || e.vow?.state === 'open')) });
/** Without a kernel: the vows and what was said, from the View alone. The oldest stands first, as in the kernel. */
export function ledgerOf(v: View): Line[] {
  const said = v.scene.kind === 'meeting' || v.scene.kind === 'end' ? v.scene.said : [];
  const seen = new Set<string>();
  return [...said, ...v.meanwhile, ...v.people.flatMap((p) => p.heard), ...v.matters.map((m) => m.line)]
    .filter((l) => !seen.has(l.text) && !!seen.add(l.text)).sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
}
/** Written in by Vite. */
export const BUILD: string = import.meta.env.VITE_BUILD ?? '0.0.0';
