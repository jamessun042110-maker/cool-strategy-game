/** The book: every decision of the reign in order, and what came of each. Taste's book-page.png is its measure. Nothing in it can be changed. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { BookAsk, Minute, PlaceId, Ref, Sort, Told, View, Written } from '@holds/contracts';
import { noteError } from '../game/clicks.ts';
import { closeLeaf, openLeaf, readBook, useDesk, useView } from '../game/store.ts';
import { dayOf } from '../game/time.ts';
import { Num } from '../country/Num.tsx';
import { nameOf, typeset } from '../say.ts';
import { palette } from '@holds/cloth';
import { COATS, HIGH, WIDE, brush, type Brush } from '../scene/paint.ts';
import { sceneryOf } from '../scene/pictures.ts';
import { useRoom } from '../scene/Scene.tsx';
import { useFineness } from '../style/grow.ts';
import { BOOK, cap, monthName, theDay, when, yearOn, DAYTIME } from '../words.ts';
import { partOfDay } from '../game/time.ts';

type By = 'all' | keyof typeof BOOK.sort | 'person' | 'land';
const isLand = (r: Ref) => r.startsWith('l:') || r.startsWith('w:'), isPerson = (r: Ref) => r.startsWith('p:');

export function BookBase({ n, about }: { n?: number | undefined; about?: Ref | undefined }) {
  const v = useView(), [by, setBy] = useState<By>(about ? (isPerson(about) ? 'person' : 'land') : 'all'), [only, setOnly] = useState<Ref | null>(about ?? null);
  const [all, setAll] = useState<Written[]>(v.book?.entries ?? []), [more, setMore] = useState(v.book?.more ?? false), [open, setOpen] = useState<number | null>(n ?? null);
  const ask: BookAsk = by === 'all' ? {} : by === 'person' || by === 'land' ? (only ? { about: only } : {}) : { sort: by as Sort }, key = JSON.stringify(ask);
  useEffect(() => {
    let gone = false;
    void readBook(ask).then((p) => { if (!gone) { setAll(p.entries); setMore(p.more); } });
    return () => { gone = true; };
  }, [key, v]);
  const older = () => void readBook({ ...ask, before: all.at(-1)!.n }).then((p) => { setAll([...all, ...p.entries]); setMore(p.more); });
  const list = [...all].sort((a, b) => a.at - b.at || a.n - b.n), is = list.find((e) => e.n === open) ?? list.at(-1) ?? null;
  const chip = (id: By, name: string) => <button key={id} type="button" className="chip" aria-pressed={by === id} onClick={() => { setBy(id); setOnly(null); }}>{name}</button>;
  const choosing = (by === 'person' || by === 'land') && only === null;
  return (
    <div className="two book">
      <section className="list" aria-labelledby="book">
        <h1 id="book" tabIndex={-1}>{BOOK.title}</h1>
        <p className="sub">{BOOK.sub}</p>
        <div className="chips">{chip('all', BOOK.all)}{Object.entries(BOOK.sort).map(([id, name]) => chip(id as By, name))}{chip('person', BOOK.person)}{chip('land', BOOK.land)}</div>
        {choosing ? <Whom v={v} of={all} land={by === 'land'} on={setOnly} /> : (
          <div className="entries">
            {only && <p className="only">{cap(nameOf(v, only as PlaceId))}</p>}
            {more && <button type="button" className="word" onClick={older}>{BOOK.older}</button>}
            {list.length === 0 && <p className="sub">{BOOK.empty}</p>}
            {list.map((e, i) => (
              <div key={e.n}>
                {(i === 0 || monthName(list[i - 1]!.at) !== monthName(e.at) || yearOn(list[i - 1]!.at) !== yearOn(e.at)) && <h2>{monthName(e.at)} {yearOn(e.at)}</h2>}
                <button type="button" className="entry" aria-current={e === is ? 'true' : undefined} onClick={() => { setOpen(e.n); openLeaf({ kind: 'book', n: e.n, ...(only ? { about: only } : {}) }); }}><span>{theDay(e.at)}</span><b>{typeset(e.text)} <em>{restOf(e)}</em></b></button>
              </div>
            ))}
          </div>
        )}
        <button type="button" className="word back" onClick={closeLeaf}>← {BOOK.back}</button>
      </section>
      {is ? <Entry key={is.n} v={v} e={is} /> : <div className="page-of" />}
    </div>
  );
}
/** What a line of the list says beside the decision: whether you said anything, what became of a promise, and how much came of it. */
const restOf = (e: Written): string => [e.how === 'left' ? BOOK.silent : '', e.vow ? BOOK.vow[e.vow.state] : '', e.came.length > 0 && !(e.vow && e.vow.state !== 'open') ? BOOK.some(e.came.length) : ''].filter(Boolean).join(' ');

/** Everybody, or every land, that is named in the book, whoever stands there most often first. */
function Whom({ v, of, land, on }: { v: View; of: readonly Written[]; land: boolean; on: (r: Ref) => void }) {
  const often = new Map<Ref, number>();
  for (const e of of) for (const r of new Set(e.about)) if ((land ? isLand(r) : isPerson(r)) && r !== v.me.id) often.set(r, (often.get(r) ?? 0) + 1);
  return <div className="entries"><h2>{land ? BOOK.where : BOOK.whom}</h2><ul className="plain">{[...often].sort((a, b) => b[1] - a[1]).map(([r, n]) => <li key={r}><button type="button" className="entry who" onClick={() => on(r)}><b>{cap(nameOf(v, r as PlaceId))}</b><span><Num text={String(n)} /></span></button></li>)}</ul></div>;
}

function Entry({ v, e }: { v: View; e: Written }) {
  const first = v.opened ?? 0, where = e.where ? cap(nameOf(v, e.where)) : '', part = (head: string, says: ReactNode) => <div><h2>{head}</h2>{says}</div>;
  return (
    <article className="page-of" aria-labelledby="entry">
      <h1 id="entry">{where ? `${where}, ${Math.abs((e.at % 1440) - 360) < 60 ? BOOK.sunrise : DAYTIME[partOfDay(e.at)]}` : typeset(e.text)}</h1>
      <p className="sub"><b><Num text={`${theDay(e.at)} ${yearOn(e.at)}`} /></b>, {BOOK.since(dayOf(e.at) - dayOf(first))}</p>
      <Strip v={v} at={e.at} where={e.where} came={e.asked !== null || e.sorts.includes('war')} />
      <div className="halves">
        <div>
          {e.asked && part(BOOK.asked, <p>{typeset(e.asked.text)}</p>)}
          {e.knew.length > 0 && part(BOOK.knew, e.knew.map((t) => <p key={t.text}>{typeset(t.text)}</p>))}
          {e.words ? part(BOOK.said, <><p className="said">“{typeset(e.words)}”</p>{e.open && <p className="quiet">{typeset(e.open)}</p>}</>) : part(e.how === 'left' ? BOOK.said : BOOK.did, <p>{e.how === 'left' ? BOOK.nothing : typeset(e.text)}</p>)}
          {e.by && part(BOOK.by, <p>{typeset(e.by.text)}</p>)}
        </div>
        <div>
          <h2>{BOOK.came}</h2>
          {e.came.length === 0 && !e.vow && <p className="quiet">{BOOK.yet}</p>}
          <ol className="came">{e.came.map((t, i) => <Came key={i} v={v} t={t} from={e.at} />)}</ol>
          {e.vow && <p className="quiet">{e.vow.state === 'open' && e.vow.due !== null ? BOOK.due(when(v.now, e.vow.due)) : BOOK.vow[e.vow.state]}</p>}
        </div>
      </div>
    </article>
  );
}
function Came({ v, t, from }: { v: View; t: Told; from: Minute }) {
  const heard = t.late ? BOOK.never : t.heard !== null && dayOf(t.heard) - dayOf(t.at) > 2 ? BOOK.heard(t.from && nameOf(v, t.from), when(v.now, t.heard)) : '';
  return <li className={t.late ? 'late' : undefined}><small>{t.until ? BOOK.from(t.at, t.until) : BOOK.later(from, t.at)}</small>{typeset(t.text)}{heard && <small>{heard}</small>}</li>;
}
/** You and somebody of yours on the left, and whoever came to you on the right. */
function meet(b: Brush, came: boolean): void {
  const you = { head: 'band', dress: 'cloak', skin: palette.skin[3]!, hair: palette.hair[0]!, 'cloth-a': palette.saffron, 'cloth-b': palette.clay, owner: palette.saffron } as const;
  b.man('stands', [292, 296], 78, { ...you, head: 'beard', dress: 'riders', 'cloth-a': palette.verdigris }, 'yours'); b.man('points', [338, 300], 88, you, 'you');
  if (came) for (const i of [4, 2, 0, 3, 1]) b.rider([452 + i * 54, 290 + (i % 2) * 14], 74, { coat: COATS[(i * 2 + 4) % 7]!, horse: i, j: i + 1, mirrored: true }, `came${i}`);
}
/** The place at that hour, as a strip of cloth. */
function Strip({ v, at, where, came }: { v: View; at: Minute; where: PlaceId | null; /** Others stand before you. */ came: boolean }) {
  const [ref, size] = useRoom(), canvas = useRef<HTMLCanvasElement>(null), { plain } = useDesk().settings, fine = useFineness();
  const picture = useMemo(() => sceneryOf({ ...v, at: where ?? v.at, now: at, scene: { kind: 'map' } } as View), [at, where]), w = size?.w ?? 0, h = Math.round((w * HIGH) / WIDE);
  useLayoutEffect(() => { if (w > 0 && canvas.current) try { { const b = brush(canvas.current, { w, h }, picture.ground); picture.paint(b); if (picture.empty) meet(b, came); } } catch (e) { noteError(e, true); } }, [picture, w, fine, plain]);
  return plain ? null : <div className="strip-of" ref={ref} aria-hidden="true"><canvas ref={canvas} style={{ top: -Math.round(h * 0.235) }} /></div>;
}
