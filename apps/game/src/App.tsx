/** The page: one base, at most one leaf, the row of words at the foot, and what the keys do. */
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { onlyReport, wholeTable } from './game/base.ts';
import { applyMotion } from './game/motion.ts';
import { bringBack, closeLeaf, hasMidwinter, keepWaiting, now, openLeaf, takeBack, useDesk, usePage } from './game/store.ts';
import { endSewing } from './game/settled.ts';
import type { Base } from './game/types.ts';
import type { View } from '@holds/contracts';
import { Safe } from './Safe.tsx';
import { nameOf } from './say.ts';
import { partOfDay } from './game/time.ts';
import { AfterBase, EveBase, FieldBase, MusterBase, TentBase } from './field/Field.tsx';
import { BackBase, LastWordsBase, TheyComeBase, YearsAfterBase } from './ends/Ends.tsx';
import { CloseBase, DarkBase, HallBase, LetterBase, MapBase, MidwinterBase, NameBase, TitleBase, WokenBase } from './table/bases.tsx';
import { LeafOf } from './table/leaves.tsx';
import { Foot } from './table/regions.tsx';
import { DaysPage } from './country/Home.tsx';
import { BookBase } from './book/Book.tsx';
import { JobsPage } from './country/Jobs.tsx';
import { PeoplePage } from './country/People.tsx';
import { useFineness } from './style/grow.ts';
import { BROKEN, FOOT, STRIP, TITLE } from './words.ts';

function draw(base: Base, leaf: ReactNode): ReactNode {
  switch (base) {
    case 'title': return <TitleBase leaf={leaf} />;
    case 'dark': return <DarkBase />;
    case 'name': return <NameBase />;
    case 'map': return <MapBase leaf={leaf} />;
    case 'hall': return <HallBase leaf={leaf} />;
    case 'woken': return <WokenBase leaf={leaf} />;
    case 'close': return <CloseBase leaf={leaf} road={false} />;
    case 'road': return <CloseBase leaf={leaf} road />;
    case 'letter': return <LetterBase leaf={leaf} />;
    case 'run': return <DaysPage />;
    case 'midwinter': return <MidwinterBase />;
    case 'muster': return <MusterBase leaf={leaf} />;
    case 'eve': return <EveBase leaf={leaf} />;
    case 'field': return <FieldBase leaf={leaf} />;
    case 'after': return <AfterBase leaf={leaf} />;
    case 'tent': return <TentBase leaf={leaf} />;
    case 'last-words': return <LastWordsBase />;
    case 'they-come': return <TheyComeBase />;
    case 'years-after': return <YearsAfterBase />;
    case 'the-back': return <BackBase leaf={leaf} />;
  }
}
const ROOMS = new Set<Base>(['title', 'dark', 'name', 'midwinter', 'last-words', 'they-come', 'years-after', 'the-back']);

/** How far the light reaches. After dark it is only the lamp in somebody's hand. */
const lightOf = (v: View) => (v.gear === 'run' ? 'day' : { morning: 'day', midday: 'day', afternoon: 'day', evening: 'dusk', night: 'dark', late: 'dark' }[partOfDay(v.now)]);

export function App() {
  const phase = usePage((p) => p.phase), base = usePage((p) => p.base), leaf = usePage((p) => p.leaf), at = usePage((p) => p.view?.now), view = usePage((p) => p.view), doing = usePage((p) => p.doing);
  const { text, motion, plain } = useDesk().settings;
  useLayoutEffect(() => {
    const d = document.documentElement.dataset;
    d.state = phase === 'opening' ? 'opening' : base;
    if (leaf) d.leaf = leaf.kind; else delete d.leaf;
    if (at === undefined) delete d.now; else d.now = String(at);
    d.text = String(text);
    if (plain) d.plain = 'true'; else delete d.plain;
  }, [phase, base, leaf, at, text, plain]);
  // Before any face or map asks whether it may move.
  useLayoutEffect(() => applyMotion(motion), [motion]);
  const fine = useFineness();
  useKeys();
  useFocus(base, view, doing !== null);
  if (phase === 'opening') return null;
  // Whoever is met before others stands in a room as well, only a fuller one.
  const town = leaf?.kind === 'town' || leaf?.kind === 'book' || leaf?.kind === 'jobs', bare = ROOMS.has(base) || town, whole = !town && wholeTable(base) && !(base === 'woken' && view?.scene.kind === 'meeting');
  return (
    <>
      <main key={fine} className={`page ${whole ? 'whole' : bare ? 'plain-room' : 'close-room'} at-${town ? 'town' : base}`} data-light={view ? lightOf(view) : undefined}>
        {/* A leaf that breaks does not take the table with it, and a table that breaks does not take the report with it. */}
        <Safe key={town ? leaf.kind : base} leaf={leaf?.kind === 'report' ? <LeafOf leaf={leaf} /> : null}>{leaf?.kind === 'town' ? <PeoplePage first={!!leaf.first} /> : leaf?.kind === 'book' ? <BookBase n={leaf.n} about={leaf.about} /> : leaf?.kind === 'jobs' ? <JobsPage id={leaf.id} /> : draw(base, leaf && !onlyReport(base) || leaf?.kind === 'report' ? <Safe key={JSON.stringify(leaf)}><LeafOf leaf={leaf!} /></Safe> : null)}</Safe>
        {bare && !town && base !== 'title' && base !== 'the-back' && leaf && <Safe key={JSON.stringify(leaf)}><LeafOf leaf={leaf} /></Safe>}
      </main>
      <Foot only={onlyReport(base)} title={base === 'title'} />
      <Notices />
      <News />
    </>
  );
}

/** Focus goes to the heading of a new base. After a deed that leaves the base as it is, it stays, or goes back to where it was. */
function useFocus(base: Base, view: unknown, doing: boolean) {
  const last = useRef<Base | null>(null), spot = useRef<string | null>(null);
  useEffect(() => {
    if (doing) { const a = document.activeElement; if (a && a !== document.body) spot.current = a.getAttribute('aria-label') ?? a.textContent; return; }
    if (last.current !== base) {
      last.current = base;
      if (base !== 'run') document.querySelector<HTMLElement>(base === 'name' ? 'main input' : 'main h1')?.focus({ preventScroll: true });
      return;
    }
    if (document.activeElement && document.activeElement !== document.body) return;
    const again = [...document.querySelectorAll<HTMLElement>('main button:not(:disabled)')].find((b) => (b.getAttribute('aria-label') ?? b.textContent) === spot.current);
    (again ?? document.querySelector<HTMLElement>('main h1'))?.focus({ preventScroll: true });
  }, [base, view, doing]);
}

const LEAVES = { m: 'places', n: 'notebook', l: 'said', b: 'begun' } as const;
function useKeys() {
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      endSewing();
      if (e.key === 'Escape') { if (now().leaf) { e.preventDefault(); closeLeaf(); } return; }
      if (e.key === 'F6') { e.preventDefault(); nextRegion(e.shiftKey ? -1 : 1); return; }
      if ((e.target as Element).matches?.('input, textarea, select')) return;
      const k = e.key.toLowerCase();
      if (/^[1-7]$/.test(k)) document.querySelector<HTMLElement>(`[data-seat="${k}"]`)?.click();
      else if (k === 'd') document.querySelector<HTMLElement>('[data-door]')?.focus();
      else if (k === 't') press(STRIP.run);
      else if (k in LEAVES) press({ m: FOOT.places, n: FOOT.notebook, l: FOOT.said, b: FOOT.begun }[k as keyof typeof LEAVES]);
    };
    const click = () => endSewing();
    addEventListener('keydown', on);
    addEventListener('pointerdown', click, true);
    return () => { removeEventListener('keydown', on); removeEventListener('pointerdown', click, true); };
  }, []);
}
/** A key only does what a press on the word would do, and nothing if the word is not there. */
function press(word: string): void {
  const b = [...document.querySelectorAll<HTMLButtonElement>('button.word')].find((x) => x.textContent === word && !x.disabled);
  if (b) { b.focus(); b.click(); }
}
function nextRegion(step: number): void {
  const all = [...document.querySelectorAll<HTMLElement>('section[aria-label], section[aria-labelledby], nav[aria-label]')].filter((r) => r.querySelector('button:not(:disabled), input, textarea, [tabindex="0"]'));
  const at = all.findIndex((r) => r.contains(document.activeElement));
  const next = all[(at + step + all.length) % all.length];
  next?.querySelector<HTMLElement>('button:not(:disabled), input, textarea, [tabindex="0"]')?.focus();
}

/** What has gone wrong with the page itself, never with the story. */
function Notices() {
  const broken = usePage((p) => p.broken), slow = usePage((p) => p.slow), elsewhere = usePage((p) => p.elsewhere), kind = usePage((p) => p.kind), leaf = usePage((p) => p.leaf?.kind), playing = usePage((p) => p.phase === 'playing');
  const report = leaf !== 'report' && <button type="button" className="verb" onClick={() => openLeaf({ kind: 'report' })}>{BROKEN.report}</button>;
  if (broken !== null && playing) {
    return (
      <div className="notice" role="alert"><p>{BROKEN.rules}</p>
        <button type="button" className="verb" onClick={() => void takeBack('last')}>{BROKEN.back}</button>
        {hasMidwinter() && <button type="button" className="verb" onClick={() => void takeBack('midwinter')}>{BROKEN.midwinter}</button>}{report}
      </div>
    );
  }
  if (broken !== null) return <div className="notice" role="alert"><p>{BROKEN.rules}</p>{report}</div>;
  if (elsewhere) return <div className="notice" role="alert"><p>{TITLE.elsewhere}</p><button type="button" className="verb" onClick={bringBack}>{TITLE.bring}</button></div>;
  if (slow) return <div className="notice" role="alert"><p>{BROKEN.long}</p><button type="button" className="verb" onClick={keepWaiting}>{BROKEN.wait}</button>{report}</div>;
  return kind === 'rehearsal' && playing && leaf !== 'town' && leaf !== 'book' && leaf !== 'jobs' ? <p className="rehearsal">{TITLE.rehearsal}</p> : null;
}
/** For those who listen: what has just been said or come. */
function News() {
  const news = usePage((p) => p.news), view = usePage((p) => p.view);
  return <div className="unseen" role="status" aria-live="polite">{view && news.map((l, i) => <p key={i + l.text}>{l.who ? `${nameOf(view, l.who)}: ` : ''}{l.text}</p>)}</div>;
}
