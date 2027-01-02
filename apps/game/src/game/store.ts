/** The page as one object, and everything that can change it. Components read it with `usePage` and call the functions below. */
import { useSyncExternalStore } from 'react';
import type { BookAsk, BookPage, Act, Line, Minute, PersonId, Ref, Save, Setup, View } from '@holds/contracts';
import { RUN_DAY_MS, RUN_SLOW_MS, RUN_STEP_STILL, STILL_MOVING_MS, TOO_LONG_MS } from '../numbers.ts';
import { baseOf, broughtBy, namingForm, onlyReport } from './base.ts';
import { named } from '../say.ts';
import { noteError } from './clicks.ts';
import { still } from './motion.ts';
import { brief } from '../country/brief.ts';
import { MONGOLIA } from '../which.ts';
import { BUILD, canned, rules, type Player, type Turn } from './player.ts';
import * as saves from './saves.ts';
import { hearPage, soundKept } from './sound.ts';
import { endSewing, hold, letGo } from './settled.ts';
import { plain } from '../plainly.ts';
import { firstNight, yearOf } from './time.ts';
import { emptyDesk, type Base, type Desk, type Draft, type Leaf, type Note, type NoteLine, type Settings } from './types.ts';

export interface Page {
  phase: 'opening' | 'title' | 'playing';
  kind: Player['kind'] | null;
  view: View | null;
  /** The View before this one, for what has to be compared: new lines, places that changed hands. */
  last: View | null;
  ledger: Line[];
  hash: string;
  base: Base;
  /** The midwinter whose accounts have been put aside. */
  read: Minute | null;
  /** Whoever came with news and has been heard out. */
  met: string | null;
  leaf: Leaf | null;
  /** Whom you have been speaking to on the map, and since when. */
  talk: { with: PersonId; since: Minute } | null;
  doing: 'act' | 'run' | null;
  /** The world has been moving for a while, and then for too long. */
  moving: boolean;
  slow: boolean;
  /** The rules failed. The last good View stays. */
  broken: string | null;
  desk: Desk;
  /** What stands on the title. */
  head: saves.Head | null;
  keeps: boolean;
  /** Another window has taken the reign over. */
  elsewhere: boolean;
  /** Letters written this minute, as "minute|place". A second one to the same place rides along. */
  sent: string[];
  /** What has just been said or come, for those who listen to the page. */
  news: Line[];
  opened: Minute[];
}

let page: Page = {
  phase: 'opening', kind: null, view: null, last: null, ledger: [], hash: '', base: 'title', read: null, met: null, leaf: null, talk: null, doing: null, moving: false, slow: false,
  broken: null, desk: emptyDesk(), head: null, keeps: true, elsewhere: false, sent: [], news: [], opened: [],
};
const listeners = new Set<() => void>();
const set = (more: Partial<Page>) => {
  page = { ...page, ...more };
  if (page.phase !== 'opening') hearPage(page.phase === 'playing' ? page.view : null, page.doing === 'run', page.desk.settings, page.desk.sound);
  for (const l of listeners) l();
};
export const now = (): Page => page;
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const usePage = <T>(pick: (p: Page) => T): T => useSyncExternalStore(subscribe, () => pick(page));
/** For everything that is drawn only while a reign is open. */
export const useView = (): View => usePage((p) => p.view)!;
export const useDesk = (): Desk => usePage((p) => p.desk);

let player: Player | null = null;
let save: Save | null = null;
let stopping = false;
/** The act the rules failed on. A report carries it, because it stands in no list of acts. */
let tried: Act | null = null;
export const triedAct = (): Act | null => tried;
const windows = saves.watchWindows(() => { if (page.phase === 'playing' && page.kind === 'rules') set({ elsewhere: true }); });

// ------------------------------------------------------------------ opening

export async function start(): Promise<void> {
  const asked = new URLSearchParams(location.search);
  const name = asked.get('canned');
  const desk = await saves.storedDesk();
  if (desk) set({ desk: { ...emptyDesk(), settings: desk.settings } });
  if (name !== null) return openCanned(name);
  set({ phase: 'title', base: 'title', head: await saves.head(), keeps: await saves.keeps() });
}
const files = import.meta.glob<{ view: View }>(['../../../../packages/contracts/canned/*.ts', '../fixtures/khan-*.ts']);
export const cannedNames = (): string[] => Object.keys(files).map((p) => p.replace(/^.*\/|\.ts$/g, '')).sort();
/** Taste's sheet of pages calls them by what they show. */
const SHEET: Record<string, string> = { 'your-people': 'khan-people', 'first-talk': 'khan-chief', 'map-april': 'khan-home', 'a-land': 'khan-home', 'camp-april': 'khan-home', 'walk-in': 'khan-smiths', battle: 'khan-fight', offices: 'khan-jobs', book: 'khan-book' };
async function openCanned(asked: string): Promise<void> {
  const name = SHEET[asked] ?? asked;
  const load = Object.entries(files).find(([p]) => p.endsWith(`/${name}.ts`))?.[1];
  if (!load) throw new Error(`There is no canned view called ${name}. There are: ${cannedNames().join(', ')}`);
  const { view } = await load();
  player = canned(view);
  save = { build: BUILD, seed: 0, setup: { first: true, lastNight: [], rivals: 0 }, acts: [], hash: '' };
  take(await player.begin(0, save.setup), 'canned');
  if (name === 'khan-jobs') set({ leaf: { kind: 'jobs' } });
  if (name === 'khan-book') set({ leaf: { kind: 'book', n: 1 } });
  if (asked === 'a-land') set({ leaf: { kind: 'place', id: 'l:deluun' } });
  if (asked === 'camp-april') set({ leaf: { kind: 'place', id: 'l:blue-lake' } });
  if (name === 'khan-days') set({ base: 'run' });
  if (plain(view).brief && namingForm(view)) set({ leaf: { kind: 'town', first: true } });
}
const asksFor = (what: 'rules') => new URLSearchParams(location.search).has(what);
/** What the bare address opens: the written first night, until the rules play one as good as it. `?rules` shows the rules as they are. */
async function firstPlayer(open: (p: Player) => Promise<Turn>, rehearsed = !asksFor('rules')): Promise<Turn> {
  player?.close();
  if (!rehearsed) {
    player = rules();
    return open(player);
  }
  player = (await import('../rehearsal/night.ts')).rehearsal();
  return open(player);
}
export async function newReign(rivals: Setup['rivals']): Promise<void> {
  await opening(async () => {
    const before = await saves.before();
    const setup: Setup = { first: before.reigns === 0, lastNight: before.lastNight, rivals };
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]! >>> 1;
    const turn = await firstPlayer((p) => p.begin(seed, setup));
    save = { build: BUILD, seed, setup, acts: [], hash: turn.hash };
    set({ desk: { ...emptyDesk(), settings: page.desk.settings, ...(player!.kind === 'rehearsal' ? { rehearsed: true as const } : {}) }, opened: [], read: null });
    take(turn, player!.kind);
    // Nobody begins without knowing what they rule.
    if (plain(page.view).brief) set({ leaf: { kind: 'town', first: true } });
    if (player!.kind === 'rules') void saves.keepBefore({ reigns: before.reigns + 1, lastNight: turn.view.matters.map((m) => m.line.key) });
  });
}
/** You say what they shall call you before anything has happened, so the same reign simply begins once more, with that name. */
export async function callYou(name: string): Promise<void> {
  if (!player || !save || save.acts.length > 0) return;
  // No sentence of this story says he or she about the khan. The type asks for one of them.
  save.setup = { ...save.setup, you: { name, they: 'he' } };
  take(await player.begin(save.seed, save.setup), player.kind);
}
export const goOn = (): Promise<void> => opening(async () => {
  const kept = await saves.load();
  if (!kept) return set({ head: null });
  await openSave(kept);
});
/** The reign that goes on in this browser, also while the title is open. */
export const ongoing = async (): Promise<Save | null> => (page.phase === 'playing' ? currentSave() : saves.load());
export const openCopy = (copy: Save): Promise<void> => opening(async () => {
  const mine = await ongoing();
  // Going back in the same reign leaves a seam in the cloth at the day that was opened again.
  const older = mine && mine.seed === copy.seed && mine.acts.length > copy.acts.length;
  await openSave(copy);
  if (older && page.view) { set({ opened: [...(mine.opened ?? []), page.view.now] }); save!.opened = page.opened; keep(); }
});
async function openSave(kept: Save): Promise<void> {
  const desk = saves.deskOf(kept.desk), turn = await firstPlayer((p) => p.open(kept), desk.rehearsed ?? false);
  save = { ...kept, build: BUILD, hash: turn.hash };
  delete save.desk;
  set({ desk, opened: kept.opened ?? [], read: null, last: null });
  take(turn, player!.kind);
}
async function opening(work: () => Promise<void>): Promise<void> {
  if (page.doing) return;
  hold('opening');
  set({ doing: 'act', broken: null });
  const timers = watch();
  try { await work(); } catch (e) { fail(e); } finally { timers(); set({ doing: null }); letGo('opening'); }
}
/** A page of the book. It is no act and costs nothing. */
export const readBook = (ask: BookAsk): Promise<BookPage> => player?.book(ask) ?? Promise.resolve({ entries: [], more: false });
export function toTitle(): void {
  void saves.head().then((head) => { set({ phase: 'title', base: 'title', leaf: null, head, view: null, last: null }); });
}
/** Is a reign in this browser now? Then a new one ends it, and that is asked about once. */
export const running = (): boolean => page.head !== null;

// ------------------------------------------------------------------ acts

/** Does one act. `draft` is the key of the sentence it was made from, which is then used up. */
export async function commit(act: Act, draft?: string, then?: Leaf): Promise<void> {
  if (page.doing || !player || !page.view) return;
  endSewing();
  hold('act');
  stopping = false;
  set({ doing: 'act', news: [] });
  const timers = watch();
  const with0 = then?.kind === 'person' ? then.id : null, talk = with0 ? { with: with0, since: page.talk?.with === with0 ? page.talk.since : page.view.now } : null;
  const letter = act.venue === 'letter' ? `${page.view.now}|${act.at}` : null;
  try {
    tried = act;
    const turn = await player.act(act, eachDay);
    tried = null;
    if (draft) dropDraft(draft);
    set({ talk, ...(letter ? { sent: [...page.sent, letter] } : {}) });
    take(turn, page.kind!, then ?? null);
  } catch (e) { fail(e); } finally { timers(); set({ doing: null, moving: false, slow: false }); letGo('act'); }
}
export function stopRun(): void { stopping = true; wake?.(); }
let wake: (() => void) | null = null;
const pause = (ms: number) => new Promise<void>((ok) => { const t = setTimeout(done, ms); wake = done; function done() { clearTimeout(t); wake = null; ok(); } });
let slowDays = 0, daysRun = 0;
/** A day has gone by. The page sets the pace: slower for two days after something was sewn that nobody says. */
async function eachDay(v: View): Promise<boolean> {
  if (page.doing !== 'run') { slowDays = 0; daysRun = 0; set({ doing: 'run', base: v.scene.kind === 'end' ? 'years-after' : 'run', leaf: null }); }
  daysRun += 1;
  const seen = new Set(page.view!.meanwhile.map((l) => `${l.at}${l.text}`));
  if (v.meanwhile.some((l) => l.who === null && !seen.has(`${l.at}${l.text}`))) slowDays = 2;
  if (still() && daysRun % RUN_STEP_STILL !== 0 && !stopping) return false;
  set({ view: named(v), last: page.view });
  await pause(still() ? 0 : slowDays-- > 0 ? RUN_SLOW_MS : RUN_DAY_MS);
  return stopping;
}
function watch(): () => void {
  const a = setTimeout(() => set({ moving: true }), STILL_MOVING_MS);
  const b = setTimeout(() => { if (page.doing !== 'run') set({ slow: true }); }, TOO_LONG_MS);
  return () => { clearTimeout(a); clearTimeout(b); set({ moving: false, slow: false }); };
}
export const keepWaiting = (): void => { set({ slow: false }); setTimeout(() => { if (page.doing === 'act') set({ slow: true }); }, TOO_LONG_MS); };

function take(given: Turn, kind: Player['kind'], then: Leaf | null = null): void {
  // Until the rules tell it themselves, the page says what you rule in Mongolia.
  const t = { ...given, view: named(MONGOLIA && kind === 'rules' && !given.view.brief ? { ...given.view, brief } as View : given.view) };
  const last = page.phase === 'playing' ? page.view : null;
  const read = page.read === t.view.now ? page.read : null;
  const base = baseOf(t.view, read, page.met);
  if (save) {
    if (t.act) save.acts.push(t.act); else save.acts.length = Math.min(save.acts.length, t.acts);
    save.hash = t.hash;
    if (t.snapshot) save.snapshot = t.snapshot;
  }
  const empty = t.view.can.length === 0;
  if (empty && kind === 'rules') noteError(new Error('Nothing can be done: `can` is empty.'), true);
  set({
    phase: 'playing', kind, view: t.view, last, ledger: t.ledger, hash: t.hash, base, read, doing: page.doing, elsewhere: false,
    broken: empty && kind === 'rules' ? 'empty' : null,
    leaf: (base === page.base || (base === 'map' && then?.kind === 'person')) && page.phase === 'playing' && !onlyReport(base) ? then : null,
    sent: page.sent.filter((s) => s.startsWith(`${t.view.now}|`)),
    news: last ? fresh(last, t.view) : [],
  });
  enter(t.view);
  windows.claim();
  keep(t.snapshot !== undefined || t.act === null);
}
const linesOf = (v: View): Line[] => [...(v.scene.kind === 'meeting' || v.scene.kind === 'end' ? v.scene.said : []), ...v.meanwhile, ...(v.woken ? [v.woken.news] : [])];
function fresh(before: View, after: View): Line[] {
  const old = new Set(linesOf(before).map((l) => `${l.who}${l.text}`));
  return linesOf(after).filter((l) => !old.has(`${l.who}${l.text}`));
}
function fail(e: unknown): void {
  noteError(e, true);
  set({ broken: e instanceof Error ? e.message : String(e) });
}
export async function takeBack(to: 'last' | 'midwinter'): Promise<void> {
  await opening(async () => { const t = await player?.back(to); if (t) { set({ last: null }); take(t, page.kind!); } });
}
export const hasMidwinter = (): boolean => save?.snapshot !== undefined;

/** Regions enter when their field first holds something, and then stay. */
function enter(v: View): void {
  const has: [string, boolean][] = [
    ['map', v.scene.kind === 'map' && !namingForm(v)],
    ['door', v.door.length > 0 && firstNight(v) === null], ['tallies', Object.values(v.stocks).some(Boolean)], ['hem', v.hem.length > 0],
    ['riders', v.riders.back.length > 0 || page.sent.length > 0], ['said', v.vows.length > 0], ['begun', v.begun.length > 0 || v.can.some((f) => f.verb === 'order' && (f.goals?.want?.length ?? 0) > 0)],
    ['people', v.people.length > 2 && firstNight(v) === null], ['notebook', v.people.filter((p) => p.heard.length > 0).length > 1], ['run', firstNight(v) === null], ['meanwhile', v.meanwhile.length > 0],
    ...v.table.map((f, i): [string, boolean] => [`seat-${i}`, f !== null]),
  ];
  const more = has.filter(([k, on]) => on && !page.desk.entered.includes(k)).map(([k]) => k);
  if (more.length > 0) set({ desk: { ...page.desk, entered: [...page.desk.entered, ...more] } });
}

// ------------------------------------------------------------------ leaves

let opener: HTMLElement | null = null;
/** An open sentence takes what is pointed at, and says whether it had a place for it. */
let pointing: ((r: Ref) => boolean) | null = null;
export function takesPointing(take: (r: Ref) => boolean): () => void { pointing = take; return () => { if (pointing === take) pointing = null; }; }
export function openLeaf(leaf: Leaf): void {
  if (onlyReport(page.base) && leaf.kind !== 'report') return;
  if ((leaf.kind === 'person' || leaf.kind === 'place' || leaf.kind === 'matter') && pointing?.(leaf.id)) return;
  // Pressed again, it is put away.
  const open = page.leaf;
  if (open && open.kind !== 'sentence' && JSON.stringify(open) === JSON.stringify(leaf)) return closeLeaf();
  if (!page.leaf) opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  set({ leaf });
}
export function closeLeaf(): void {
  const back = opener;
  set({ leaf: null });
  opener = null;
  requestAnimationFrame(() => { if (back?.isConnected) back.focus(); else document.querySelector<HTMLElement>('h1')?.focus(); });
}
export const readAccounts = (): void => { const read = page.view!.now; set({ read, base: baseOf(page.view!, read, page.met) }); };
/** Whoever came with news goes again, and the map is there. */
export const heardOut = (): void => { const met = broughtBy(page.view!); set({ met, base: baseOf(page.view!, page.read, met) }); };

// ------------------------------------------------------------------ the desk

let deskTimer = 0;
function desk(more: Partial<Desk>): void {
  set({ desk: { ...page.desk, ...more } });
  clearTimeout(deskTimer);
  deskTimer = window.setTimeout(() => { if (page.kind !== 'canned') void saves.keepDesk({ ...page.desk, sound: soundKept() }); }, 150);
}
export const putDraft = (key: string, d: Draft): void => desk({ drafts: { ...page.desk.drafts, [key]: d } });
export function dropDraft(key: string): void { const { [key]: _, ...rest } = page.desk.drafts; desk({ drafts: rest }); }
export const setSettings = (s: Partial<Settings>): void => desk({ settings: { ...page.desk.settings, ...s } });
export function addNote(who: PersonId, line: NoteLine, text: string): void {
  const of = page.desk.notes[who] ?? {}, note: Note = { text, at: page.view?.now ?? 0 };
  desk({ notes: { ...page.desk.notes, [who]: { ...of, [line]: [...(of[line] ?? []), note] } } });
}
export function strikeNote(who: PersonId, line: NoteLine, note: Note): void {
  const of = page.desk.notes[who] ?? {};
  desk({ notes: { ...page.desk.notes, [who]: { ...of, [line]: (of[line] ?? []).filter((n) => n !== note) } } });
}
/** The act it belongs to is the next one. */
export const sealGuess = (about: PersonId | null, text: string): void =>
  desk({ guesses: [...page.desk.guesses.filter((g) => g.act !== nextAct()), { act: nextAct(), about, text, at: page.view!.now }] });
export const nextAct = (): number => (save?.acts.length ?? 0) + 1;
export const fold = (id: Desk['folded'][number], on: boolean): void => desk({ folded: on ? [...page.desk.folded, id] : page.desk.folded.filter((f) => f !== id) });

export function keepHoles(holes: Desk['holes']): void { if (JSON.stringify(holes) !== JSON.stringify(page.desk.holes)) desk({ holes }); }

// ------------------------------------------------------------------ keeping

export const currentSave = (): Save | null => (save ? { ...save, build: BUILD, opened: page.opened, desk: saves.deskJson({ ...page.desk, sound: soundKept() }) } : null);
function keep(withSnapshot = false): void {
  const s = currentSave(), v = page.view;
  if (!s || !v || page.kind === 'canned') return;
  const at = typeof v.at === 'string' ? v.at : v.at.road[1];
  const head: saves.Head = { place: v.names[at] ?? '', now: v.now, year: yearOf(v.now), season: v.date.season, name: v.me.name, window: saves.thisWindow() };
  void saves.keepReign(s, head, { snapshot: withSnapshot }).then(saves.keeps).then((keeps) => { if (keeps !== page.keeps) set({ keeps }); });
}
export const bringBack = (): void => { set({ elsewhere: false }); windows.claim(); };
