/** What fills the page, one for each thing the View can ask for. The regions round the map stay where they are. */
import { useState, type CSSProperties, type ReactNode } from 'react';
import type { PersonId, View } from '@holds/contracts';
import { broughtBy, namingForm } from '../game/base.ts';
import { findForm, toAct } from '../game/draft.ts';
import { commit, heardOut, newReign, goOn, openLeaf, readAccounts, running, stopRun, toTitle, usePage, useView } from '../game/store.ts';
import { NAME_LONG } from '../numbers.ts';
import { partOfDay } from '../game/time.ts';
import { plain } from '../plainly.ts';
import { face, fullName, nameOf, onDay, pose, present, source } from '../say.ts';
import { COMPANY, DARK, LEDGER, LETTER, MIDWINTER, NAMING, OF_THIS, REGION, RUN, STOCK, TALK, TITLE, WOKEN, YEAR, cap, dayNumber, theDay, when } from '../words.ts';
import { Doables, Figure, Replies, Said, doIt, stockWords } from './bits.tsx';
import { inCompany } from './find.ts';
import { lastAsked } from './reply.ts';
import { Board, NightDoor } from './Drawn.tsx';
import { Portrait } from './Face.tsx';
import { MapRegion } from './Map.tsx';
import { Door, Hem, Lamp, Meanwhile, Strip, Table, Tallies, useLarge, ELBOW, REACH } from './regions.tsx';
import { Behind, Counts, Lines, Stands, Talk, TalkVerbs, lastSaid, letterIn, meeting } from './Talk.tsx';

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
/** News lies on birch at the right, where a leaf would lie, and never on the cloth. */
export function MapBase({ leaf }: { leaf: ReactNode }) {
  const v = useView(), news = v.meanwhile.length > 0 && !leaf, { plainly } = plain(v);
  return <Whole heading middle={<MapRegion news={news} />}>{!leaf && plainly && (plainly.means || plainly.came) && <div className="today"><Stands v={v} /></div>}{leaf ?? <Meanwhile />}</Whole>;
}

/** Somebody has stopped the days. In a meeting they stand before you, and otherwise their words lie over the map, which stays open. */
export function WokenBase({ leaf }: { leaf: ReactNode }) {
  const v = useView();
  return v.scene.kind === 'meeting' ? <HallBase leaf={leaf} /> : broughtBy(v) ? <BroughtBase leaf={leaf} /> : <Whole heading={false} middle={<MapRegion />}>{leaf ?? <Talk v={v} />}</Whole>;
}
/** What has happened to somebody is not a line at the edge of the page. A person comes in and says it, and until then there is nothing else. */
function BroughtBase({ leaf }: { leaf: ReactNode }) {
  const v = useView(), large = useLarge(), px = large ? 400 : 330, by = v.woken!.by!;
  return (
    <div className="room brought">
      {leaf ?? (
        <section className="telling" aria-labelledby="who">
          <h1 id="who" tabIndex={-1}>{cap(fullName(v, by))}</h1>
          <Said v={v} line={v.woken!.news} alone keep={false} />
          <div className="deeds"><button type="button" className="verb" onClick={heardOut}>{WOKEN.goOn}</button></div>
        </section>
      )}
      <Portrait face={face(v, by)} w={px} h={px} venue="hall" />
    </div>
  );
}

/** The days go by. One thing can be done, and it has the focus. */
export function RunBase() {
  const v = useView();
  return (
    <Whole heading middle={<MapRegion quiet news={v.meanwhile.length > 0} />}>
      <Meanwhile />
      <div className="running" role="group" aria-label={RUN.heading}><p aria-live="off">{dayNumber(v.now)}</p><button type="button" className="commit" autoFocus onClick={stopRun}>{RUN.stop}</button></div>
    </Whole>
  );
}

/**
 * A talk before others is the same page as a talk alone: a large face, and the words beside it. What differs is who stands behind each side,
 * because everybody who stands there hears it.
 */
export function HallBase({ leaf }: { leaf: ReactNode }) {
  const v = useView(), m = meeting(v), large = useLarge(), letter = letterIn(v), there = present(v).slice(0, 2);
  // While you speak to somebody else who is here, they stand before you.
  const open = usePage((p) => p.leaf), to = open?.kind === 'sentence' ? findForm(v, open.form)?.to : undefined, turned = to?.length === 1 && there.includes(to[0]!) ? to[0]! : null;
  const front = turned ? [turned] : m.who.slice(0, 3), wide = letter.length > 0 ? (large ? 440 : 380) : large ? 690 : 590;
  const h = Math.round((large ? 490 : 410) * (letter.length > 0 ? 0.8 : front.length > 1 ? 0.82 : 1)), w = Math.min(Math.round(h * 0.86), Math.round(wide / front.length) + 2 * ELBOW);
  return (
    <>
      <div className={`room yard${letter.length > 0 ? ' with-letter' : ''}`}>
        <div className="stage" role="group" aria-label={TALK.stage} style={{ width: wide }}>
          <Behind v={v} side="theirs" w={wide} h={Math.round(h * 0.8)} />
          <div className="visitors">{front.map((p) => <Portrait key={p} face={face(v, p)} w={w} h={h} venue="hall" loose />)}</div>
        </div>
        {letter.length > 0 && (
          <section className="letter lying" aria-label={LETTER.from(nameOf(v, letter[0]!.who))}>
            <h2>{LETTER.from(nameOf(v, letter[0]!.who))}</h2>
            {letter.map((l, i) => <Said key={i} v={v} line={l} alone keep={false} />)}
            {letter[0]!.at !== undefined && <p className="sub">{LETTER.written(onDay(v, letter[0]!.at))}</p>}
            <Replies v={v} letter line={lastAsked(letter, letter[0]!.who)} />
          </section>
        )}
        <div className="hearing">
          <div className="above"><Meanwhile fresh /></div>
          {leaf ?? <Talk v={v}><Counts v={v} /></Talk>}
          {!leaf && <Yours v={v} there={turned ? [] : there} />}
        </div>
      </div>
      <Lamp /><Strip heading={false} />
    </>
  );
}
/** Who else is in the room: whoever was brought before you, whoever listens, and the people behind you. */
function Yours({ v, there }: { v: View; there: readonly PersonId[] }) {
  const m = meeting(v), large = useLarge(), h = large ? 128 : 104, stands = new Set([...m.who, ...there, ...(m.behind ?? []).map((b) => b.who)]);
  const listen = v.table.flatMap((f) => (f && !stands.has(f.id) && v.can.some((c) => c.seenBy.includes(f.id)) ? [f.id] : []));
  const mine = (m.behind ?? []).filter((b) => b.of === v.me.id), named = mine.flatMap((b) => (b.who ? [b.who] : [])), many = mine.some((b) => (b.men?.value ?? 0) > 0);
  const all = [...there, ...named, ...listen].slice(0, 5);
  if (all.length === 0 && !many) return null;
  return (
    <div className="yours">
      {all.map((p) => <figure key={p}><Portrait face={face(v, p)} w={Math.round(h * 0.9)} h={h} venue="hall" quiet loose /><figcaption>{cap(nameOf(v, p))}</figcaption></figure>)}
      {many && <Behind v={v} side="mine" w={large ? 340 : 280} h={h} />}
    </div>
  );
}

/**
 * Several people at one table, seen from your side of it: all of them behind its far edge, at one size, and whoever speaks leans in.
 * The words lie on the wood before you. Whom you turn to gets the verbs that are for one person.
 */
export function BoardBase({ leaf }: { leaf: ReactNode }) {
  const v = useView(), m = meeting(v), large = useLarge(), [turned, setTurned] = useState<PersonId | null>(null), [more, setMore] = useState(false);
  const who = m.who.slice(0, 7), spoke = [...m.said].reverse().find((l) => l.who !== null && who.includes(l.who))?.who ?? null;
  const size = Math.min(large ? 230 : 160, Math.floor((large ? 1180 : 1030) / (who.length + 0.3))), near = Math.round(size * 1.2);
  const { rest, of, beside } = inCompany(v, who, m.said), to = turned && who.includes(turned) ? turned : null;
  const speaker = spoke ? who.indexOf(spoke) : (who.length - 1) / 2, at = Math.round((speaker - (who.length - 1) / 2) * size);
  const evening = ['evening', 'night', 'late'].includes(partOfDay(v.now)), day = theDay(v.now);
  const shown = more || rest.length <= 5 ? rest : [...rest.slice(0, 3), ...rest.filter((f) => f.verb === 'wait').slice(0, 1)];
  const look = (p: PersonId, i: number): number | null => {
    const bearing = face(v, p)?.bearing.at ?? (p === spoke ? null : spoke), other = bearing ? who.indexOf(bearing) : -1;
    return other < 0 || other === i ? null : Math.max(-1, Math.min(1, (other - i) / 6));
  };
  return (
    <>
      <div className="room board" style={{ '--at': `calc(50% + ${at}px)` } as CSSProperties}>
        <ol className="sitting" aria-label={REGION.table}>
          {who.map((p, i) => (
            <li key={p} style={{ width: size }}>
              <button type="button" className={`seat${p === spoke ? ' speaks' : ''}${p === to ? ' seen' : ''}`} data-seat={i + 1} aria-pressed={p === to} aria-label={`${COMPANY.turn(fullName(v, p))}, ${pose(v, p)}`} onClick={() => setTurned(p === to ? null : p)}>
                <Portrait face={face(v, p)} w={(p === spoke ? near : size) + 2 * ELBOW} h={p === spoke ? near : size} venue="table" look={look(p, i)} quiet={p !== spoke} over={REACH} />
                <b>{nameOf(v, p)}</b><span className="tag" aria-hidden="true">{cap(pose(v, p))}.</span>
              </button>
            </li>
          ))}
        </ol>
        <Board seats={who.map((_, i) => (i - (who.length - 1) / 2) * size)} />
        {leaf ?? (
          <section className="talk" aria-labelledby="who">
            <div className="spoken">
              <h1 id="who" tabIndex={-1}>{evening ? COMPANY.supper(day) : COMPANY.table(day)}</h1>
              <Lines v={v} lines={v.woken ? [...m.said, v.woken.news] : m.said} alone={null} beside={(l) => beside.get(l)?.map(({ form, about }) => (
                <button key={form.verb + about} type="button" className="why of-this" aria-label={`${OF_THIS[form.verb as 'name' | 'judge']}: ${nameOf(v, about)}`} onClick={() => doIt(v, form, { about })}>{OF_THIS[form.verb as 'name' | 'judge']}</button>
              ))} />
              <Replies v={v} line={lastSaid(v, v.woken ? [v.woken.news] : m.said)} />
            </div>
            <div className="can" role="group" aria-label={TALK.verbs}>
              {to ? (
                <>
                  <h2>{nameOf(v, to)}</h2>
                  <Doables v={v} forms={of.get(to) ?? []} known={{ to: [to] }} to={[to]} />
                  <div className="deeds"><button type="button" className="word" onClick={() => openLeaf({ kind: 'person', id: to })}>{COMPANY.know(nameOf(v, to))}</button><button type="button" className="word" onClick={() => setTurned(null)}>{COMPANY.all}</button></div>
                </>
              ) : (
                <>
                  <Doables v={v} forms={shown} to={m.who} />
                  {shown.length < rest.length || more ? <button type="button" className="word" aria-expanded={more} onClick={() => setMore(!more)}>{more ? COMPANY.less : COMPANY.more}</button> : null}
                </>
              )}
            </div>
          </section>
        )}
      </div>
      <Lamp /><Strip heading={false} />
    </>
  );
}

/** Nobody else is here. The table is gone, the lamp stands beside one face, and the words are larger. */
export function CloseBase({ leaf, road }: { leaf: ReactNode; road: boolean }) {
  const company = meeting(useView()).who.length > 1 && !road;
  return company ? <BoardBase leaf={leaf} /> : <AloneBase leaf={leaf} road={road} />;
}
function AloneBase({ leaf, road }: { leaf: ReactNode; road: boolean }) {
  const v = useView(), m = meeting(v), large = useLarge();
  // Whoever spoke last sits in the light.
  const spoke = [...m.said].reverse().find((l) => l.who !== null && m.who.includes(l.who))?.who, first = spoke ?? m.who[0] ?? null, others = m.who.filter((p) => p !== first).slice(0, 6);
  // With company the first face gives way, and the others sit in one row beneath.
  const px = others.length > 0 ? (large ? 340 : 280) : large ? 420 : 360, seat = Math.min(large ? 170 : 132, Math.floor((large ? 600 : 520) / Math.max(1, others.length)) - 8);
  return (
    <>
      <div className={`room${road ? ` road ground-${v.look.ground}` : ' lamplit'}`}>
        <div className="near">
          <Portrait face={first ? face(v, first) : null} w={px} h={px} venue={road ? 'road' : 'table'} {...(road ? { loose: true } : { over: Math.round(px * 0.2) })} />{!road && <div className="wood" aria-hidden="true" />}{others.length > 0 && first && <b>{nameOf(v, first)}</b>}
          {others.length > 0 && <ul className="beside">{others.map((p) => <li key={p}><button type="button" className="seat" aria-label={nameOf(v, p)} onClick={() => openLeaf({ kind: 'person', id: p })}><Portrait face={face(v, p)} w={seat} h={seat} venue={road ? 'road' : 'table'} quiet loose /><b>{nameOf(v, p)}</b></button></li>)}</ul>}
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
        <Replies v={v} letter line={lastAsked(m.said, from)} />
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
      <NightDoor />
      <h1 tabIndex={-1}>{DARK.outside}</h1>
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
      <div className="near"><Portrait face={who ? face(v, who) : null} w={px} h={px} venue="table" over={Math.round(px * 0.2)} /><div className="wood" aria-hidden="true" /></div>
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
