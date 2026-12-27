/** The same moment on our side: a Save is played through the rules again, act by act. */
import type { Act, FactId, Int, Kernel, Save, State, View } from '@holds/contracts';

/** What the page writes into a report. Screens makes it, tools/play/README.md describes it. */
export interface PageReport {
  report: 1;
  said: string;
  build: string;
  save: Save;
  state: string;
  leaf: string | null;
  viewHash: string;
  clicks: { at: number; how: 'click' | 'key'; what: string; state: string }[];
  size: [number, number];
  browser: string;
  error: string | null;
  /** The act that was being done when the rules failed. It stands in no list of acts. */
  tried?: Act | null;
}
/** What `play report` writes around it. */
export interface PlayReport {
  play: 1;
  said: string;
  tester: string;
  build: string;
  commit: string | null;
  /** Width, height, and the dots of the screen for each point. The third is missing in reports before 27 December. */
  size: [number, number, number?];
  still: boolean;
  frame: boolean;
  at: string;
  screen: string;
  /** `after`: the command that had been given last. */
  errors: { at: string; after: string; what: string }[];
  /** The kept reign it began from, if it began from one. */
  save?: string | null;
  /** Why the page could not be asked. */
  stuck?: string | null;
  commands: { cmd: string; words: string[]; name?: string; state?: string | null }[];
  page: PageReport | null;
  why: string | null;
}
export interface Found { save: Save; tried: Act | null; page: PageReport | null; play: PlayReport | null }

/** A report of `play`, a report of the page, or a bare Save. */
export function find(file: unknown): Found {
  const it = file as Partial<PlayReport & PageReport & Save>;
  const play = it.play === 1 ? (it as PlayReport) : null;
  const page = play ? play.page : it.report === 1 ? (it as PageReport) : null;
  const save = page ? page.save : it.play ? null : (it as Save);
  if (!save || !Array.isArray(save.acts) || typeof save.seed !== 'number')
    throw new Error(play ? `This report holds no reign. ${play.why ?? ''}`.trim() : 'This is neither a report nor a kept reign.');
  return { save, tried: page?.tried ?? null, page, play };
}

export interface Again {
  /** `same`: every act gave what it gave before. `other`: the rules have changed since. `broke`: an act threw. */
  how: 'same' | 'other' | 'broke';
  from: 'the beginning' | 'midwinter';
  acts: Int;
  view: View | null;
  hash: string | null;
  broke: { nth: Int; act: Act; error: string } | null;
  happened: FactId[];
}

/**
 * Plays the reign from its first day. If that ends elsewhere than the tester did, it tries once more from the snapshot of the last midwinter,
 * as the game does itself (screens.md, section 13).
 */
export function again(k: Kernel, { save, tried }: Pick<Found, 'save' | 'tried'>): Again {
  const whole = run(k, () => k.begin(save.seed, save.setup), save.acts, 0, save, tried);
  if (whole.how !== 'other' || !save.snapshot) return whole;
  const { after, state } = save.snapshot;
  const late = run(k, () => structuredClone(state), save.acts.slice(after), after, save, tried);
  return late.how === 'other' ? whole : { ...late, from: 'midwinter' };
}
function run(k: Kernel, begin: () => State, acts: readonly Act[], first: Int, save: Save, tried: Act | null): Again {
  const got: Again = { how: 'other', from: 'the beginning', acts: first, view: null, hash: null, broke: null, happened: [] };
  let s = begin();
  const leader = s.slices.court.leader;
  const step = (act: Act): boolean => {
    try {
      const played = k.play(s, act);
      s = played.state;
      got.happened = played.happened;
      got.acts++;
      return true;
    } catch (e) {
      got.broke = { nth: got.acts, act, error: String((e as Error).stack ?? e) };
      got.how = 'broke';
      // `play` uses up the state it is given, and an act that throws leaves half of one behind. So the moment before is made once more.
      s = begin();
      for (const a of acts.slice(0, got.broke.nth - first)) s = k.play(s, a).state;
      got.view = k.view(s, leader);
      return false;
    }
  };
  for (const act of acts) if (!step(act)) return got;
  got.view = k.view(s, leader);
  got.hash = k.hash(s);
  if (got.hash === save.hash) got.how = 'same';
  if (tried) step(tried);
  return got;
}

/** The moment in a few lines, for a maker. */
export function moment(v: View): string {
  const name = (ref: string | null) => (ref === null ? 'nobody' : v.names[ref as keyof View['names']] ?? ref);
  const at = typeof v.at === 'string' ? name(v.at) : `between ${v.at.road.map(name).join(' and ')}`;
  const two = (n: number) => String(n).padStart(2, '0');
  const last = v.meanwhile.slice(-3).map((l) => `  ${name(l.who)}: "${l.text}"`);
  return [
    `${at}, day ${v.date.day} of month ${v.date.month}, year ${v.date.year}, ${two(Math.floor((v.now % 1440) / 60))}:${two(v.now % 60)} (minute ${v.now}). Gear ${v.gear}, scene ${v.scene.kind}${v.woken ? ', woken' : ''}${v.captive ? ', captive' : ''}${v.pause ? `, ${v.pause}` : ''}.`,
    `Can: ${v.can.map((f) => `${f.verb}${f.to.length > 0 ? ` ${f.to.map(name).join('/')}` : ''}${f.blocked ? ' (blocked)' : ''}`).join(', ') || 'nothing'}.`,
    ...(v.matters.length > 0 ? ['Waits:', ...v.matters.map((m) => `  ${name(m.at)}: "${m.line.text}"`)] : []),
    ...(last.length > 0 ? ['Last lines:', ...last] : []),
  ].join('\n');
}
