/** What fills the page, one for each thing the View can ask for. The regions round the map stay where they are. */
import { useState, type ReactNode } from 'react';
import type { PersonId } from '@holds/contracts';
import { namingForm } from '../game/base.ts';
import { toAct } from '../game/draft.ts';
import { commit, newReign, goOn, openLeaf, readAccounts, running, stopRun, toTitle, usePage, useView } from '../game/store.ts';
import { NAME_LONG } from '../numbers.ts';
import { face, nameOf, onDay, source } from '../say.ts';
import { DARK, FIRST_LINE, LEDGER, LETTER, MIDWINTER, NAMING, REGION, RUN, STOCK, TALK, TITLE, YEAR, cap, dayNumber, theDay, when } from '../words.ts';
import { Doables, Figure, Said, stockWords } from './bits.tsx';
import { Portrait } from './Face.tsx';
import { MapRegion } from './Map.tsx';
import { Door, Hem, Lamp, Meanwhile, Strip, Table, Tallies, useLarge } from './regions.tsx';
import { Behind, Counts, Lines, Talk, TalkVerbs, letterIn, meeting } from './Talk.tsx';

/** The table with all its regions. What stands in the middle changes. `heading`: the place and the day are what the page is about. */
export function Whole({ heading, middle, children }: { heading: boolean; middle: ReactNode; children?: ReactNode }) {
  return (
    <>
      <Table /><Lamp /><Tallies />
      {middle}{children}
      <Door /><Strip heading={heading} /><Hem />
    </>
  );
}
export const MapBase = ({ leaf }: { leaf: ReactNode }) => <Whole heading middle={<MapRegion><Meanwhile /></MapRegion>}>{leaf}</Whole>;

/** Somebody has stopped the days. In a meeting they stand before you, and otherwise their words lie over the map, which stays open. */
export function WokenBase({ leaf }: { leaf: ReactNode }) {
  const v = useView();
  return v.scene.kind === 'meeting' ? <HallBase leaf={leaf} /> : <Whole heading={false} middle={<MapRegion><Meanwhile /></MapRegion>}>{leaf ?? <Talk v={v} />}</Whole>;
}

/** The days go by. One thing can be done, and it has the focus. */
export function RunBase() {
  const v = useView();
  return (
    <Whole heading middle={<MapRegion quiet><Meanwhile /></MapRegion>}>
      <div className="running" role="group" aria-label={RUN.heading}><p aria-live="off">{dayNumber(v.now)}</p><button type="button" className="commit" autoFocus onClick={stopRun}>{RUN.stop}</button></div>
    </Whole>
  );
}

/** Whoever stands there, large, over the left of the map, with their people behind and yours in front. */
export function HallBase({ leaf }: { leaf: ReactNode }) {
  const v = useView(), m = meeting(v), large = useLarge(), letter = letterIn(v);
  const h = large ? 330 : 270, w = Math.round(h * 0.86);
  return (
    <Whole heading={false} middle={(
      // The hall lies over the map, so the cloth beneath it is not sewn.
      <section className={`map ground-${v.look.ground}`} aria-label={REGION.map}>
        {/* The visitor is drawn first, and the people behind after that. */}
        <div className="hall" role="group" aria-label={TALK.stage}>
          <div className="visitors">{m.who.slice(0, 3).map((p) => <Portrait key={p} face={face(v, p)} w={m.who.length > 1 ? Math.round(w * 0.8) : w} h={m.who.length > 1 ? Math.round(h * 0.8) : h} venue="hall" />)}</div>
          <Behind v={v} side="theirs" w={large ? 485 : 429} h={h} />
          <Behind v={v} side="mine" w={large ? 335 : 295} h={large ? 170 : 130} />
          <div className="above"><Counts v={v} /><Meanwhile fresh /></div>
          {letter.length > 0 && (
            <section className="letter lying" aria-label={LETTER.from(nameOf(v, letter[0]!.who))}>
              <h2>{LETTER.from(nameOf(v, letter[0]!.who))}</h2>
              {letter.map((l, i) => <Said key={i} v={v} line={l} alone keep={false} />)}
              {letter[0]!.at !== undefined && <p className="sub">{LETTER.written(onDay(v, letter[0]!.at))}</p>}
            </section>
          )}
        </div>
      </section>
    )}>
      {leaf ?? <Talk v={v} />}
    </Whole>
  );
}

/** Nobody else is here. The table is gone, the lamp stands beside one face, and the words are larger. */
export function CloseBase({ leaf, road }: { leaf: ReactNode; road: boolean }) {
  const v = useView(), m = meeting(v), large = useLarge();
  // Whoever spoke last sits in the light.
  const spoke = [...m.said].reverse().find((l) => l.who !== null && m.who.includes(l.who))?.who, first = spoke ?? m.who[0] ?? null, others = m.who.filter((p) => p !== first).slice(0, 6);
  // With company the first face gives way, and the others sit in one row beneath.
  const px = others.length > 0 ? (large ? 340 : 280) : large ? 420 : 360, seat = Math.min(large ? 170 : 132, Math.floor((large ? 600 : 520) / Math.max(1, others.length)) - 8);
  return (
    <>
      <div className={`room${road ? ` road ground-${v.look.ground}` : ' lamplit'}`}>
        <div className="near">
          <Portrait face={first ? face(v, first) : null} w={px} h={px} venue={road ? 'road' : 'table'} />{others.length > 0 && first && <b>{nameOf(v, first)}</b>}
          {others.length > 0 && <ul className="beside">{others.map((p) => <li key={p}><button type="button" className="seat" aria-label={nameOf(v, p)} onClick={() => openLeaf({ kind: 'person', id: p })}><Portrait face={face(v, p)} w={seat} h={seat} venue={road ? 'road' : 'table'} /><b>{nameOf(v, p)}</b></button></li>)}</ul>}
        </div>
        {leaf ?? <Talk v={v} />}
      </div>
      <Lamp /><Strip heading={false} />
    </>
  );
}

/** Somebody else's words. There is no face to look at. */
export function LetterBase({ leaf }: { leaf: ReactNode }) {
  const v = useView(), m = meeting(v), from = m.said[0]?.who ?? m.who[0] ?? null;
  return (
    <Whole heading={false} middle={<MapRegion quiet />}>
      <section className="letter" aria-labelledby="who">
        <h1 id="who" tabIndex={-1}>{LETTER.heading(nameOf(v, from))}</h1>
        {m.said[0]?.at !== undefined && <p className="sub">{LETTER.written(onDay(v, m.said[0].at))}{v.woken ? ` ${LETTER.came(onDay(v, v.woken.came))}` : ''}</p>}
        <Lines v={v} lines={m.said} alone={from} />
        <TalkVerbs v={v} who={m.who} />
      </section>
      {leaf}
    </Whole>
  );
}

// ------------------------------------------------------------------ the first two things anybody sees

export function DarkBase() {
  const v = useView(), m = meeting(v), news = v.woken!.news;
  return (
    <div className="room dark">
      <h1 tabIndex={-1}>{FIRST_LINE}</h1>
      <p className="sound">{DARK.outside}</p>
      <div className="voices"><Said v={v} line={news} alone keep={false} />{m.said.map((l, i) => <Said key={i} v={v} line={l} alone keep={false} />)}</div>
      <Doables v={v} forms={v.can} />
    </div>
  );
}
export function NameBase() {
  const v = useView(), form = namingForm(v)!, large = useLarge(), doing = usePage((p) => p.doing !== null);
  const [name, setName] = useState('');
  const said = v.scene.kind === 'meeting' ? v.scene.said : [], who = form.to[0] ?? null, px = large ? 420 : 360;
  const tell = () => void commit({ ...toAct(v, form, { parts: {}, about: v.me.id }), words: name.trim() || NAMING.plain });
  return (
    <div className="room lamplit">
      <div className="near"><Portrait face={who ? face(v, who) : null} w={px} h={px} venue="table" /></div>
      <section className="talk" aria-labelledby="who">
        <header><h1 id="who" tabIndex={-1}>{who ? nameOf(v, who) : NAMING.label}</h1></header>
        <Lines v={v} lines={said} alone={who} />
        <form className="naming" onSubmit={(e) => { e.preventDefault(); if (!doing) tell(); }}>
          <label>{NAMING.label}<input value={name} maxLength={NAME_LONG} placeholder={NAMING.plain} autoComplete="off" spellCheck={false} onChange={(e) => setName(e.target.value)} /></label>
          <button type="submit" className="commit" disabled={doing}>{who ? NAMING.saysTo(nameOf(v, who)) : NAMING.say}</button>
        </form>
      </section>
    </div>
  );
}

// ------------------------------------------------------------------ before a reign, and between two years

export function TitleBase({ leaf }: { leaf: ReactNode }) {
  const { head, keeps, doing } = usePage((p) => p), [asks, setAsks] = useState(false), [rivals, setRivals] = useState<0 | 1 | 2>(0);
  const busy = doing !== null;
  const begin = () => (running() || asks ? (asks ? void newReign(rivals) : setAsks(true)) : void newReign(0));
  return (
    <div className="room title">
      <h1 tabIndex={-1}>{TITLE.name}</h1>
      {!keeps && <p className="must">{TITLE.noStore}</p>}
      <ul className="verbs large">
        {head && <li><button type="button" className="verb" disabled={busy} onClick={() => void goOn()}>{TITLE.goOn}</button><small>{TITLE.where(cap(head.place), `${theDay(head.now)}, ${YEAR(head.year)}`, head.name)}</small></li>}
        <li><button type="button" className="verb" disabled={busy} aria-expanded={asks} onClick={begin}>{asks ? TITLE.startOver : TITLE.start}</button>{asks ? <small>{TITLE.over}</small> : !head && <small>{TITLE.kept}</small>}</li>
        {asks && <li className="choice" role="group" aria-label={TITLE.advised}><p>{TITLE.advised}</p>{TITLE.advice.map((a, i) => <button key={a} type="button" className="word" aria-pressed={rivals === i} onClick={() => setRivals(i as 0 | 1 | 2)}>{a}</button>)}</li>}
        <li><button type="button" className="verb" disabled={busy} onClick={() => openLeaf({ kind: 'copy' })}>{TITLE.open}</button><small>{TITLE.copyIs}</small></li>
      </ul>
      {leaf}
    </div>
  );
}

export function MidwinterBase() {
  const v = useView(), open = v.vows.filter((w) => w.state.value === 'open');
  const keeps = usePage((p) => p.keeps);
  const seated = v.table.flatMap((f): PersonId[] => (f ? [f.id] : []));
  return (
    <div className="room lamplit accounts">
      <h1 tabIndex={-1}>{MIDWINTER.heading}, {YEAR(v.date.year)}</h1>
      {!keeps && <p className="must">{TITLE.noStore}</p>}
      <div className="columns">
        <section aria-label={MIDWINTER.counted}><h2>{MIDWINTER.counted}</h2>
          {(['grain', 'silver', 'hands'] as const).map((s) => { const c = v.stocks[s]; return c && <Figure key={s} v={v} claim={c}>{STOCK[s].name}: {stockWords(s, c)}.</Figure>; })}
        </section>
        <section aria-label={MIDWINTER.promises}><h2>{MIDWINTER.promises}</h2>
          {open.length === 0 && <p>{MIDWINTER.noPromises}</p>}
          {open.map((w) => <p key={w.vow.id}>{w.text} <small>{w.vow.due !== null ? `${LEDGER.due(when(v.now, w.vow.due))} ` : ''}{source(v, w.state)}</small></p>)}
        </section>
        <section aria-label={MIDWINTER.people}><h2>{MIDWINTER.people}</h2><ul className="plain">{seated.map((p) => <li key={p}>{nameOf(v, p)}</li>)}</ul>
          {v.meanwhile.slice(0, 5).map((l, i) => <Said key={i + l.text} v={v} line={l} day />)}
        </section>
      </div>
      <div className="deeds"><button type="button" className="commit" onClick={readAccounts}>{MIDWINTER.goOn}</button><button type="button" className="verb" onClick={toTitle}>{MIDWINTER.lamp}</button></div>
    </div>
  );
}
