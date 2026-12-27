/** The end of a reign: the last words, who comes, the years after, and the back of the cloth. */
import { useState, type ReactNode } from 'react';
import type { EndScene, Form, PersonId, View } from '@holds/contracts';
import { toAct } from '../game/draft.ts';
import { commit, openLeaf, stopRun, toTitle, usePage, useView } from '../game/store.ts';
import { CAPTION_LONG } from '../numbers.ts';
import { nameOf, pose } from '../say.ts';
import { CORNER, END, RUN, YEAR, cap, season } from '../words.ts';
import { Said } from '../table/bits.tsx';
import { Portrait } from '../table/Face.tsx';
import { MapRegion } from '../table/Map.tsx';
import { Scrap, useLarge } from '../table/regions.tsx';
import { stitched, wrap } from './caption.ts';

const end = (v: View): EndScene => v.scene as EndScene;
/** The whole cloth, every picture of it in order. */
function Cloth({ back = false }: { back?: boolean }) {
  const v = useView();
  return <ol className={`cloth${back ? ' back' : ''}`}>{[...v.hem].sort((a, b) => a.at - b.at).map((p, i) => <li key={`${p.at}${p.shows}`} style={{ marginTop: (i * 7) % 13 }}><Scrap p={p} px={96} /></li>)}</ol>;
}
const plainWait = (v: View): Form | undefined => v.can.find((f) => f.verb === 'wait' && !f.blocked);

export function LastWordsBase() {
  const v = useView(), doing = usePage((p) => p.doing !== null), [text, setText] = useState('');
  const form = v.can.find((f) => f.verb === 'name'), wait = plainWait(v), lines = wrap(text);
  const said = end(v).said;
  return (
    <div className="room end">
      <h1 tabIndex={-1}>{END.words}</h1>
      <Cloth />
      {said.map((l, i) => <Said key={i + l.text} v={v} line={l} keep={false} />)}
      {form && (
        <form className="naming" onSubmit={(e) => { e.preventDefault(); if (!doing && lines?.length) void commit({ ...toAct(v, form, { parts: {}, ...(form.about[0] ? { about: form.about[0] } : {}) }), words: lines.join(' ') }); }}>
          <label>{END.write}<textarea rows={2} maxLength={CAPTION_LONG} value={text} aria-describedby="fits" onChange={(e) => setText(stitched(e.target.value))} /></label>
          <p id="fits" className={lines ? 'note' : 'must'}>{lines ? END.fits(lines.length) : END.tooLong} {END.letters}</p>
          {lines && lines.length > 0 && <p className="sewn" aria-label={END.asSewn}>{lines.map((l, i) => <span key={i}>{l}</span>)}</p>}
          <button type="submit" className="commit" disabled={doing || !lines?.length}>{END.sew}</button>
        </form>
      )}
      {wait && <button type="button" className="verb" disabled={doing} onClick={() => void commit(toAct(v, wait, { parts: {} }))}>{END.leave}</button>}
    </div>
  );
}
export function TheyComeBase() {
  const v = useView(), e = end(v), large = useLarge(), doing = usePage((p) => p.doing !== null), wait = plainWait(v);
  const px = large ? 300 : 230, names = (id: PersonId) => nameOf(v, id);
  const before = e.did.filter((d) => !e.who.some((w) => w.id === d.who)), now = e.did.filter((d) => e.who.some((w) => w.id === d.who));
  const deed = (d: EndScene['did'][number]) => `${cap(names(d.who))} ${d.at && d.how === 'cut' ? END.cutOut(names(d.at as PersonId)) : `${END.did[d.how]}${d.at ? ` ${END.where(names(d.at as PersonId))}` : ''}`}.`;
  return (
    <div className="room end visits">
      <MapRegion quiet />
      <div className="visit"><div className="near">{e.who.length === 0 ? <Portrait face={null} w={px} h={px} venue="hall" /> : e.who.slice(0, 2).map((w) => <Portrait key={w.id} face={w} w={px} h={px} venue="hall" />)}</div>
      <section className="talk" aria-labelledby="who">
        <header><h1 id="who" tabIndex={-1}>{e.who.length ? e.who.map((w) => w.name).join(', ') : END.come}</h1>{e.who[0] && <p className="sub">{cap(pose({ ...v, table: [e.who[0]] }, e.who[0].id))}.</p>}</header>
        <div className="lines">{e.said.map((l, i) => <Said key={i + l.text} v={v} line={l} alone={e.who.length === 1 && l.who === e.who[0]!.id} keep={false} />)}{now.map((d) => <p key={d.who}>{deed(d)}</p>)}</div>
        {wait && <div className="deeds"><button type="button" className="commit" disabled={doing} onClick={() => void commit(toAct(v, wait, { parts: {} }))}>{END.next}</button>{(wait.also ?? []).map((l) => <p key={l.text}>{l.text}</p>)}</div>}
        {before.length > 0 && <><h2>{END.did0}</h2><ul className="plain">{before.map((d) => <li key={d.who}>{deed(d)}</li>)}</ul></>}
      </section></div>
    </div>
  );
}
export function YearsAfterBase() {
  const v = useView(), run = usePage((p) => p.doing === 'run'), doing = usePage((p) => p.doing !== null), wait = plainWait(v);
  return (
    <div className="room end years">
      <h1 tabIndex={-1}>{END.years}</h1><p className="sub">{cap(season(v.date.season))}, {YEAR(v.date.year)}</p>
      <MapRegion quiet />
      {end(v).said.map((l, i) => <Said key={i + l.text} v={v} line={l} keep={false} />)}
      <div className="deeds">{run ? <button type="button" className="commit" autoFocus onClick={stopRun}>{RUN.stop}</button> : wait && <button type="button" className="commit" disabled={doing} onClick={() => void commit(toAct(v, wait, { parts: {} }))}>{END.goOn}</button>}</div>
    </div>
  );
}
/** Everything that was hidden stands here now. Codes are shown on this page and on no other. */
export function BackBase({ leaf }: { leaf: ReactNode }) {
  const v = useView(), e = end(v);
  const all = Object.entries(e.codes) as [PersonId, string][];
  return (
    <div className="room end back">
      <h1 tabIndex={-1}>{END.back}</h1>
      <Cloth back />
      <p>{CORNER.end}</p>
      {all.length > 0 && <section aria-label={END.codes}><h2>{END.codes}</h2><ul className="codes">{all.map(([id, code]) => <li key={id}><button type="button" className="verb" onClick={() => openLeaf({ kind: 'person', id })}>{id === v.me.id ? END.yourCode : nameOf(v, id)}</button> <code>{code}</code></li>)}</ul></section>}
      {e.nearest && <p>{END.nearest} <code>{e.nearest}</code>.</p>}
      <div className="deeds"><button type="button" className="commit" onClick={toTitle}>{END.again}</button></div>
      {leaf}
    </div>
  );
}
