/** Everything that can be opened to read. Opening it is free. Whatever does a deed stands on it as its own words. */
import { Fragment, useId, useRef, useState, type ReactNode } from 'react';
import type { Form, KnownPlace, Line, Matter, PersonId, PlaceId, Ref, View } from '@holds/contracts';
import { draftKey, keyOf, toAct } from '../game/draft.ts';
import { makeReport } from '../game/report.ts';
import { asText, fromText, saveFile } from '../game/saves.ts';
import { closeLeaf, commit, currentSave, fold, now, openCopy, ongoing, openLeaf, setSettings, strikeNote, addNote, triedAct, useDesk, usePage, useView } from '../game/store.ts';
import { dayOf, firstNight } from '../game/time.ts';
import type { Leaf, NoteLine, SaidFilter, Settings } from '../game/types.ts';
import { NOTES_TO_A_LINE, SAID_LATELY } from '../numbers.ts';
import { face, fullName, here, labelOf, matterAt, nameOf, names, onDay, phrase, placeOf, pose, postOf, source, untilWhen, whose, typeset } from '../say.ts';
import { BEGUN, COMPANY, CORNER, COPY, FOOT, GUESS, KEYS, LEDGER, LISTS, MAP, MATTER, MEAN, NOTE, NOTES, PERSON, REPORT, SAID, SETTINGS, STRIP, TALK, WOKEN, and, cap, when } from '../words.ts';
import { plain } from '../plainly.ts';
import { isQuestion } from './preview.ts';
import { Doables, Figure, Folded, Replies, Rows, Said, doIt, priceOf, small } from './bits.tsx';
import { Hands } from './Hands.tsx';
import { Lines, lastSaid } from './Talk.tsx';
import { Portrait } from './Face.tsx';
import { goes, ofMatter, ofPerson, ofPlace, senders } from './find.ts';
import { HOME } from '../words.ts';
import { BackToDay, answersFor, isSettled, without } from '../country/Home.tsx';
import { landId, landOf } from '../country/world.ts';
import { LeafSheet } from './Leaf.tsx';
import { Scrap, useLarge } from './regions.tsx';
import { SentenceLeaf } from './Sentence.tsx';
import { PartLeaf } from '../field/Field.tsx';

export function LeafOf({ leaf }: { leaf: Leaf }) {
  switch (leaf.kind) {
    case 'place': return <Place id={leaf.id} />;
    case 'matter': return <MatterLeaf id={leaf.id} />;
    case 'person': return <Person id={leaf.id} />;
    case 'sentence': return <SentenceLeaf leaf={leaf} />;
    case 'send': return <Send id={leaf.matter} />;
    case 'wait': return <Wait />;
    case 'day': return <Day at={leaf.at} />;
    case 'begun': return <BegunLeaf />;
    case 'begin': return <BegunLeaf />;
    case 'places': return <Places />;
    case 'people': return <People />;
    case 'part': return <PartLeaf part={leaf.part} side={leaf.side} />;
    case 'corner': return <Corner at={leaf.at} shows={leaf.shows} />;
    case 'notebook': return <Notebook />;
    case 'said': return <Ledger only={leaf.only ?? 'all'} />;
    case 'settings': return <SettingsLeaf />;
    case 'copy': return <Copy />;
    case 'keep': return <Keep />;
    case 'keys': return <Keys />;
    case 'town': case 'book': case 'jobs': return null;
    case 'report': return <ReportLeaf />;
  }
}
function Row({ on, children, name }: { on: () => void; children: ReactNode; name?: string }) {
  return <li><button type="button" className="verb" aria-label={name} onClick={on}>{children}</button></li>;
}

// ------------------------------------------------------------------ places, and what waits at them

const openFor = (form: Form, who: PersonId, about: Ref): void => openLeaf({ kind: 'sentence', form: keyOf(form), draft: draftKey(form, who, about), with: { to: [who], about } });

function Place({ id }: { id: PlaceId }) {
  const v = useView(), p = v.places.find((x) => x.id === id);
  if (!p) return <LeafSheet heading={nameOf(v, id)} />;
  const sent = senders(v, id), matters = v.matters.filter((m) => m.at && placeOf(m.at) === id);
  const ways = v.roads.filter((r) => r.a === id || r.b === id), bands = v.bands.filter((b) => b.at.value === id);
  return (
    <LeafSheet heading={cap(p.name)} sub={placeOf(here(v)) === id ? MAP.you : undefined}>
      {plain(v).isTo?.[id] && <p>{plain(v).isTo![id]!.long.text}</p>}
      <Figure v={v} claim={p.whose}>{whose(v, p.whose, p.name)}</Figure>
      {p.holder && <Figure v={v} claim={p.holder}>{MAP.holder}: {nameOf(v, p.holder.value)}.</Figure>}
      {p.voice && <Figure v={v} claim={p.voice}>{MAP.voice} {nameOf(v, p.voice.value)}.</Figure>}
      {p.households && <Figure v={v} claim={p.households}>{MAP.houses(p.households.value)}</Figure>}
      {p.wall && <Figure v={v} claim={p.wall}>{MAP.wall[p.wall.value]}</Figure>}
      <Figure v={v} claim={p.garrisoned}>{p.garrisoned.value ? MAP.soldiers : MAP.noSoldiers}</Figure>
      {bands.map((b) => <Figure key={b.id} v={v} claim={b.at}>{cap(nameOf(v, b.id))}, {MAP.men(b.men.value)}.</Figure>)}
      {matters.length > 0 && <><h3>{MAP.waits}</h3><ul className="verbs">{matters.map((m) => <Row key={m.about} on={() => openLeaf({ kind: 'matter', id: m.about })}>{cap(nameOf(v, m.about))}</Row>)}</ul></>}
      <Doables v={v} forms={ofPlace(v, id)} known={{ about: id }} />
      {sent.length > 0 && <ul className="verbs">{sent.map((s) => <Row key={s.who} on={() => openFor(s.form, s.who, s.about)}>{MATTER.sendWho(nameOf(v, s.who))}</Row>)}</ul>}
      {ways.length > 0 && <><h3>{MAP.roads}</h3><ul className="plain">{ways.map((r) => {
        const to = r.a === id ? r.b : r.a;
        const days = v.date.season === 'winter' ? r.days.winter : r.days.summer;
        return <li key={r.id}>{nameOf(v, to)}, {days === null ? MAP.closed : MAP.days(days)}{days !== null && r.days.winter === null ? `, ${MAP.shut}` : ''}</li>;
      })}</ul></>}
    </LeafSheet>
  );
}

/** The reason stands right below it, so nobody has to ask why. */
const told = ({ because: _, ...line }: Matter['line']): Matter['line'] => line;
function MatterLeaf({ id }: { id: Matter['about'] }) {
  const v = useView(), m = v.matters.find((x) => x.about === id), folded = useDesk().folded.includes(id);
  if (!m) return <LeafSheet heading={cap(nameOf(v, id))} />;
  const sent = senders(v, m.about, m.at), forms = ofMatter(v, m), first = forms.filter((f) => goes(f) && !f.blocked), rest = forms.filter((f) => !goes(f) || f.blocked);
  const who = m.line.who ?? m.nearest, f = who ? face(v, who) : null, is = v.people.find((p) => p.who.id === who)?.post, near = m.nearest ? nameOf(v, m.nearest) : null, else0 = without(v, m), given = answersFor(v, m), asked = given.filter(isQuestion);
  const at = m.at && m.at !== here(v) && landOf(landId(m.at)) ? landOf(landId(m.at))!.name : null;
  return (
    <section className="land-page matter" aria-labelledby="matter">
      <header>
        {f && <Portrait face={f} w={128} h={140} venue="hall" loose />}
        <div>{at && <p className="where">{at}</p>}<h1 id="matter" tabIndex={-1}>{f ? nameOf(v, f.id) : cap(nameOf(v, m.about))}</h1>{is && <p className="sub">{cap(is)}</p>}</div>
      </header>
      <Said v={v} line={m.line.because ? told(m.line) : m.line} alone />
      {!isSettled(v, m) && <div className="stands">{m.line.because ? <p>{typeset(m.line.because.text)}</p> : else0 && <p>{else0}</p>}{m.due && <p>{MATTER.until(untilWhen(v, m.due.value))}</p>}</div>}
      {folded ? (
        <>
          <p>{near ? MATTER.left(near) : MATTER.leftNobody}</p>
          <ul className="rows"><Chosen name={MATTER.takeUp} on={() => fold(m.about, false)} /></ul>
        </>
      ) : given.length > 0 ? (
        <>
          <h2>{MATTER.what}</h2>
          <Rows v={v} answers={given.filter((a) => !asked.includes(a))} />
          {asked.length > 0 && <div className="questions" role="group" aria-label={TALK.ask}><h3>{TALK.ask}</h3><Rows v={v} answers={asked} /></div>}
        </>
      ) : plain(v).answers?.length ? <p>{isSettled(v, m) ? MATTER.settled : MATTER.nothing}</p> : (
        <>
          {first.length + sent.length + rest.length > 0 && <h2>{MATTER.what}</h2>}
          <ul className="rows">
            {first.map((g) => { const takes = small(priceOf(v, g)), beside = g.verb === 'see' && g.at.includes('/') && g.to.length > 0 ? MATTER.meet(names(v, g.to, 'or'), takes) : takes; return <Chosen key={keyOf(g)} name={labelOf(v, g)} beside={beside} on={() => doIt(v, g, { about: m.about })} />; })}
            {sent.length <= 2 && sent.map((s) => <Chosen key={s.who} name={MATTER.sendWho(nameOf(v, s.who))} beside={MATTER.sends(face(v, s.who)?.they ?? 'he')} on={() => openFor(s.form, s.who, s.about)} />)}
            {sent.length > 2 && <Chosen name={MATTER.send} beside={MATTER.stay} on={() => openLeaf({ kind: 'send', matter: m.about })} />}
          </ul>
          <Doables v={v} forms={rest} known={{ about: m.about }} />
        </>
      )}
      <BackToDay v={v} />
    </section>
  );
}
function Chosen({ name, beside, on }: { name: string; beside?: string | undefined; on: () => void }) {
  const doing = usePage((p) => p.doing !== null);
  return <li><button type="button" className="row" disabled={doing} onClick={on}><b>{name}</b>{beside && <small> {beside}</small>}</button></li>;
}
function Send({ id }: { id: Matter['about'] }) {
  const v = useView(), m = v.matters.find((x) => x.about === id);
  const all = senders(v, id, m?.at ?? null);
  return (
    <LeafSheet heading={MATTER.whom} sub={cap(nameOf(v, id))}>
      {all.length === 0 && <p>{MATTER.noneToSend}</p>}
      <ul className="verbs">{all.map((s) => { const post = postOf(v, s.who); return <Row key={s.who} name={fullName(v, s.who)} on={() => openFor(s.form, s.who, s.about)}>{fullName(v, s.who)}{post && <small> {post}</small>}</Row>; })}</ul>
    </LeafSheet>
  );
}

// ------------------------------------------------------------------ time

function Wait() {
  const v = useView(), doing = usePage((p) => p.doing !== null);
  // Beside each time stands what comes up to it and after the one before.
  const times = v.can.flatMap((f) => (f.verb === 'wait' ? f.untils ?? [] : [])).filter((t): t is number => typeof t === 'number').sort((a, b) => a - b);
  const pegs = (until: number) => { const from = times[times.indexOf(until) - 1] ?? v.now; return v.strip.filter((s) => s.at > from && s.at <= until); };
  const open0 = v.scene.kind === 'map' ? v.matters : [], forms = v.can.filter((f) => f.verb === 'wait'), open = v.can.filter((f) => f.verb === 'see' && f.to.length === 0 && !f.at.includes('/'));
  return (
    <LeafSheet heading={v.woken ? WOKEN.sleep : STRIP.run} close={HOME.stay}>
      {open0.length > 0 && <><h3>{HOME.without}</h3><ul className="without">{open0.map((m) => <li key={m.about}><b>{m.line.text}</b><small>{without(v, m)}</small></li>)}</ul></>}
      <h3>{STRIP.what}</h3>
      <ul className="rows">
        {forms.flatMap((f) => (f.untils ?? [null]).map((until) => (
          <li key={JSON.stringify(until)}>
            <button type="button" className="row" disabled={doing || !!f.blocked} onClick={() => void commit(toAct(v, f, { parts: {}, ...(until === null ? {} : { until }) }))}><b>{until === null ? STRIP.nobody : cap(phrase(v, 'until', until))}</b>
              {typeof until === 'number' && <small>{pegs(until).slice(0, 2).map((s) => s.label.text).join(' ')}</small>}</button>
          </li>
        )))}
      </ul>
      {forms.flatMap((f) => [...(f.also ?? []), ...(f.blocked ? [f.blocked] : [])]).map((l) => <p key={l.text}>{l.text}</p>)}
      <Doables v={v} forms={open} />
    </LeafSheet>
  );
}
function Day({ at }: { at: number }) {
  const v = useView(), night = firstNight(v) !== null;
  const pegs = v.strip.filter((s) => (night ? s.at === at : dayOf(s.at) === dayOf(at)));
  return (
    <LeafSheet heading={cap(night ? phrase(v, 'until', at).replace(/^until /, '') : when(v.now, at))}>
      {pegs.map((s) => { const m = matterAt(v, s); return <Fragment key={s.at + s.label.text}><Said v={v} line={s.label} keep={false} />{m && <ul className="verbs"><Row on={() => openLeaf({ kind: 'matter', id: m.about })}>{cap(nameOf(v, m.about))}</Row></ul>}</Fragment>; })}
    </LeafSheet>
  );
}

// ------------------------------------------------------------------ people

function Person({ id }: { id: PersonId }) {
  const v = useView(), k = v.people.find((p) => p.who.id === id), f = face(v, id), large = useLarge(), ledger = usePage((p) => p.ledger);
  const notes = useDesk().notes[id], known = useDesk().entered.includes('notebook') || !!notes;
  if (!f) return <LeafSheet heading={cap(nameOf(v, id))}><p>{PERSON.unknown}</p></LeafSheet>;
  const forms = ofPerson(v, id);
  const keeper = forms.some((x) => x.verb === 'order' && (x.aims.includes('wake-me') || x.aims.includes('keep-from-me')));
  // Whoever is before you has just spoken, and what they said is in the record even if nobody has put it on their card.
  const own = [...(k?.heard ?? []), ...ledger].filter((l) => l.who === id), said = own.filter((l, i) => own.findIndex((x) => x.text === l.text) === i).sort((a, b) => (b.at ?? 0) - (a.at ?? 0)).slice(0, SAID_LATELY), others = (k?.heard ?? []).filter((l) => l.who !== id);
  // Whoever you are speaking to: first the talk, then what you can say next, and what you know of them after that.
  const talk = usePage((p) => p.talk), talking = talk?.with === id ? [...ledger].filter((l) => (l.at ?? 0) >= talk.since && (l.who === id || l.who === v.me.id)).sort((a, b) => (a.at ?? 0) - (b.at ?? 0)) : [];
  const between = v.vows.filter((w) => (w.vow.by === id && w.vow.to.includes(v.me.id)) || (w.vow.by === v.me.id && w.vow.to.includes(id)));
  const [w, h] = large ? [150, 170] : [120, 130];
  // The thread on their cuffs is for the eye, and whom they serve stands in their post.
  const bears = f.wears.filter((x) => !/^cuff \d+$/.test(x.what));
  const able = forms.length === 0 ? <p>{PERSON.none}</p> : <Folded v={v} forms={forms} known={{ to: [id] }} to={[id]} />;
  return (
    <LeafSheet heading={fullName(v, id)} sub={k?.post ? cap(k.post) : undefined}>
      {talking.length > 0 && <><div className="talking"><Lines v={v} lines={talking} alone={id} /><Hands v={v} line={lastSaid(v, talking)} /><Replies v={v} line={lastSaid(v, talking)} /></div>{able}<h3>{COMPANY.know(nameOf(v, id))}</h3></>}
      <div className="person">
        <Portrait face={f} w={w} h={h} venue="hall" />
        <div>
          <p>{cap(pose(v, id))}.</p>
          {k?.at ? <Figure v={v} claim={k.at}>{PERSON.last(nameOf(v, k.at.value))}</Figure> : <p>{PERSON.unknown}</p>}
          <p>{PERSON.age(Math.round(f.age / 5) * 5)}.</p>
          {bears.length > 0 && <p>{PERSON.has(and(bears.map((x) => (x.what.endsWith('s') ? x.what : `${/^[aeiou]/.test(x.what) ? 'an' : 'a'} ${x.what}`))), f.they === 'he' ? 'him' : 'her')}</p>}
        </div>
      </div>
      {talking.length === 0 && <><h3>{PERSON.verbs}</h3>{able}</>}
      {keeper && <><h3>{PERSON.door}</h3>{v.standing.length === 0 ? <p>{PERSON.noDoor}</p> : v.standing.map((l) => <p key={l.key + l.text}>{l.text}</p>)}</>}
      <h3>{PERSON.saidLately}</h3>
      {said.length === 0 ? <p>{PERSON.nothing}</p> : said.map((l, i) => <Said key={i + l.text} v={v} line={l} alone day />)}
      {others.length > 0 && <><h3>{PERSON.others}</h3>{others.map((l, i) => <Said key={i + l.text} v={v} line={l} day />)}</>}
      <h3>{PERSON.promises}</h3>
      {between.length === 0 ? <p>{PERSON.noPromises}</p> : between.map((x) => <p key={x.vow.id}>{x.text} <small>{LEDGER[x.state.value]}. {source(v, x.state)}</small></p>)}
      {known && <><h3>{PERSON.notes}</h3><Notes id={id} /></>}
    </LeafSheet>
  );
}
function Notes({ id }: { id: PersonId }) {
  const v = useView(), notes = useDesk().notes[id] ?? {}, who = face(v, id);
  const [line, setLine] = useState<NoteLine | null>(null), [text, setText] = useState('');
  const any = Object.values(notes).some((n) => n && n.length > 0);
  return (
    <div className="notes">
      {!any && <p>{NOTES.empty(who?.they ?? 'she')}</p>}
      {(Object.keys(NOTE) as NoteLine[]).map((k) => {
        const mine = notes[k] ?? [];
        return (
          <div key={k}>
            <h4>{NOTE[k]}</h4>
            {mine.map((n) => <p key={n.at + n.text}>{n.text} <small>{cap(onDay(v, n.at))}.</small> <button type="button" className="why" onClick={() => strikeNote(id, k, n)}>{NOTES.strike(n.text)}</button></p>)}
            {line === k ? (
              <p className="field"><label>{NOTES.add(NOTE[k])}<input value={text} maxLength={120} autoFocus onChange={(e) => setText(e.target.value)} /></label>
                <button type="button" className="verb" disabled={text.trim() === ''} onClick={() => { addNote(id, k, text.trim()); setText(''); setLine(null); }}>{NOTES.write}</button></p>
            ) : mine.length < NOTES_TO_A_LINE ? <button type="button" className="why" onClick={() => setLine(k)}>{NOTES.add(NOTE[k])}</button> : <small>{NOTES.full}</small>}
          </div>
        );
      })}
    </div>
  );
}
function People() {
  const v = useView();
  const list = [...v.people].filter((p) => p.who.id !== v.me.id).sort((a, b) => (b.at?.asOf ?? -1) - (a.at?.asOf ?? -1));
  return (
    <LeafSheet heading={FOOT.people} sub={LISTS.lastSeen}>
      {list.length === 0 && <p>{LISTS.noPeople}</p>}
      <ul className="verbs">{list.map((p) => <Row key={p.who.id} name={fullName(v, p.who.id)} on={() => openLeaf({ kind: 'person', id: p.who.id })}>{p.who.name}<small> {and([...(p.post ? [p.post] : []), ...(p.at ? [`${nameOf(v, p.at.value)}, ${when(v.now, p.at.asOf)}`] : [])], ',')}</small></Row>)}</ul>
    </LeafSheet>
  );
}
function Places() {
  const v = useView(), home = v.places.find((p) => p.id === placeOf(here(v)));
  const far = (p: KnownPlace) => (home ? Math.hypot(p.x - home.x, p.y - home.y) : 0);
  const list = [...v.places].sort((a, b) => far(a) - far(b));
  return (
    <LeafSheet heading={FOOT.places} sub={LISTS.nearest}>
      {list.length === 0 && <p>{LISTS.noPlaces}</p>}
      <ul className="verbs">{list.map((p) => <Row key={p.id} name={p.name} on={() => openLeaf({ kind: 'place', id: p.id })}>{p.name}<small> {whose(v, p.whose, p.name)} {source(v, p.whose)}</small></Row>)}</ul>
    </LeafSheet>
  );
}

// ------------------------------------------------------------------ what you began

function BegunLeaf() {
  const v = useView();
  const starts = v.can.filter((f) => f.verb === 'order' && (f.goals?.want?.length ?? 0) > 0);
  const stop = (about: Ref) => v.can.find((f) => f.verb === 'order' && f.aims.includes('leave') && f.about.includes(about));
  return (
    <LeafSheet heading={FOOT.begun}>
      {v.begun.length === 0 && <p>{BEGUN.none}</p>}
      {v.begun.map((b) => {
        const end = stop(b.about);
        return (
          <div className="begun" key={b.about}>
            <h3>{cap(phrase(v, 'want', b.wish))}</h3>
            <Said v={v} line={b.said} day keep={false} />
            {b.before.length > 0 && <p>{BEGUN.before(names(v, b.before))}</p>}
            <p>{b.inCharge ? BEGUN.charge(nameOf(v, b.inCharge)) : BEGUN.nobody}</p>
            {b.needs.length > 0 && <p>{BEGUN.needs}: {and(b.needs.map((g) => phrase(v, 'want', g)))}.</p>}
            {b.last && <><h4>{BEGUN.last}</h4><Said v={v} line={b.last} day /></>}
            {end && <ul className="verbs"><Row name={`${BEGUN.give}: ${phrase(v, 'want', b.wish)}`} on={() => doIt(v, end, { aim: 'leave', about: b.about, ...(b.inCharge && end.to.includes(b.inCharge) ? { to: [b.inCharge] } : {}) })}>{BEGUN.give}</Row></ul>}
          </div>
        );
      })}
      {starts.length > 0 ? <ul className="verbs">{starts.slice(0, 1).map((f) => <Row key={draftKey(f, undefined)} on={() => doIt(v, f)}>{BEGUN.begin}</Row>)}</ul> : v.begun.length < 3 && <p>{BEGUN.cannot}</p>}
    </LeafSheet>
  );
}

// ------------------------------------------------------------------ looking back

function Corner({ at, shows }: { at: number; shows: string }) {
  const v = useView(), p = v.hem.find((x) => x.at === at && x.shows === shows), large = useLarge();
  const [lifted, setLifted] = useState(false), words = useDesk().settings.plain;
  if (!p) return <LeafSheet heading={CORNER.heading}><p>{CORNER.none}</p></LeafSheet>;
  return (
    <LeafSheet heading={`${cap(when(v.now, p.at))}${p.places.length ? `, ${names(v, p.places)}` : ''}`} wide="two">
      <Scrap p={p} px={large ? 340 : 300} plain />
      {lifted ? (
        <div className="lifted">
          <h3>{CORNER.behind}</h3>
          {p.back.map((l, i) => <Said key={i + l.text} v={v} line={l} />)}
          <p>{CORNER.end}</p>
          <button type="button" className="verb" onClick={() => setLifted(false)}>{CORNER.turnBack}</button>
        </div>
      ) : (
        <div className="lifted">
          {words && <p>{p.caption.text}</p>}
          <p>{CORNER.sewnBy(nameOf(v, p.sewnBy))} {p.loose ? CORNER.hearsay : CORNER.asSeen}</p>
          {p.finished ? <button type="button" className="verb" onClick={() => setLifted(true)}>{CORNER.lift}</button> : <p>{CORNER.notYet}</p>}
        </div>
      )}
    </LeafSheet>
  );
}
function Notebook() {
  const v = useView(), { notes, guesses } = useDesk(), ids = Object.keys(notes) as PersonId[];
  const ledger = usePage((p) => p.ledger);
  return (
    <LeafSheet heading={FOOT.notebook}>
      {ids.length === 0 && <p>{NOTES.nobody}</p>}
      {ids.map((id) => <div key={id}><h3>{fullName(v, id)}</h3><Notes id={id} /></div>)}
      {guesses.length > 0 && <h3>{GUESS.yours}</h3>}
      {[...guesses].reverse().map((g) => {
        const came = [...ledger].sort((a, b) => (a.at ?? 0) - (b.at ?? 0)).find((l) => l.act === g.act);
        return <div key={g.act} className="guessed"><p><q>{g.text}</q> <small>{cap(onDay(v, g.at))}.</small></p>{came ? <><small>{GUESS.theirs}</small><Said v={v} line={came} keep={false} /></> : <p>{GUESS.sealed}</p>}</div>;
      })}
      {ids.length === 0 && <ul className="verbs">{v.people.filter((p) => p.heard.length > 0).slice(0, 7).map((p) => <Row key={p.who.id} on={() => openLeaf({ kind: 'person', id: p.who.id })}>{fullName(v, p.who.id)}</Row>)}</ul>}
    </LeafSheet>
  );
}

const FILTERS: SaidFilter[] = ['all', 'promised', 'threatened', 'dated', 'meanwhile', 'left-alone'];
function Ledger({ only }: { only: SaidFilter }) {
  const v = useView(), ledger = usePage((p) => p.ledger), { folded } = useDesk();
  const [filter, setFilter] = useState(only), [find, setFind] = useState('');
  const vows = v.vows.filter((w) => filter === 'all' || (filter === 'promised' && w.vow.kind !== 'threat') || (filter === 'threatened' && w.vow.kind === 'threat') || (filter === 'dated' && w.vow.due !== null));
  const lines: Line[] = filter === 'meanwhile' ? [...v.meanwhile].sort((a, b) => (b.at ?? 0) - (a.at ?? 0)) : filter === 'left-alone' ? v.matters.filter((m) => folded.includes(m.about)).map((m) => m.line) : filter === 'dated' ? v.strip.map((s) => s.label) : filter === 'all' ? [...ledger].sort((a, b) => (a.at ?? 0) - (b.at ?? 0)).reverse() : [];
  const has = (t: string) => t.toLowerCase().includes(find.trim().toLowerCase());
  const seenVows = vows.filter((w) => has(w.text)), seenLines = lines.filter((l) => has(l.text) || (l.who !== null && has(nameOf(v, l.who)))).slice(0, 200);
  return (
    <LeafSheet heading={FOOT.said}>
      <label className="find">{LEDGER.find} <input type="search" value={find} onChange={(e) => setFind(e.target.value)} /></label>
      <div className="filters" role="group" aria-label={LEDGER.which}>{FILTERS.map((f) => <button key={f} type="button" className="word dark" aria-pressed={filter === f} onClick={() => setFilter(f)}>{SAID[f]}</button>)}</div>
      {seenVows.map((w) => <div className="vow" key={w.vow.id}><p>{w.text}</p><small>{w.vow.due !== null && w.state.value === 'open' ? `${LEDGER.due(when(v.now, w.vow.due))} ` : ''}{LEDGER[w.state.value]}.</small></div>)}
      {seenLines.map((l, i) => <Said key={i + l.text} v={v} line={l} day />)}
      {seenVows.length + seenLines.length === 0 && <p>{find ? LEDGER.none : filter === 'promised' ? LEDGER.noPromise : filter === 'meanwhile' ? MEAN.none : LEDGER.nothingYet}</p>}
    </LeafSheet>
  );
}

// ------------------------------------------------------------------ the page itself

function Choice<K extends string | number>({ what, of, is, set }: { what: string; of: readonly (readonly [K, string])[]; is: K; set: (k: K) => void }) {
  return (
    <div className="choice" role="group" aria-label={what}><h3>{what}</h3>
      {of.map(([k, say]) => <button key={k} type="button" className="word dark" aria-pressed={is === k} aria-label={SETTINGS.set(what, say)} onClick={() => set(k)}>{say}</button>)}
    </div>
  );
}
function SettingsLeaf() {
  const s = useDesk().settings, playing = usePage((p) => p.phase === 'playing');
  const four = SETTINGS.loud.map((w, i) => [i as Settings['music'], w] as const);
  return (
    <LeafSheet heading={FOOT.settings}>
      <Choice what={SETTINGS.text} of={SETTINGS.texts.map((w, i) => [i as Settings['text'], w] as const)} is={s.text} set={(text) => setSettings({ text })} />
      <Choice what={SETTINGS.motion} of={Object.entries(SETTINGS.motions) as [Settings['motion'], string][]} is={s.motion} set={(motion) => setSettings({ motion })} />
      <Choice what={SETTINGS.music} of={four} is={s.music} set={(music) => setSettings({ music })} />
      <Choice what={SETTINGS.sounds} of={four} is={s.sounds} set={(sounds) => setSettings({ sounds })} />
      <label className="tick"><input type="checkbox" checked={s.plain} onChange={(e) => setSettings({ plain: e.target.checked })} /> {SETTINGS.plain}</label>
      <ul className="verbs">
        {playing && <Row on={() => openLeaf({ kind: 'keep' })}>{SETTINGS.copy}</Row>}
        {playing && <Row on={() => openLeaf({ kind: 'copy' })}>{SETTINGS.open}</Row>}
      </ul>
    </LeafSheet>
  );
}
function Keep() {
  const [text] = useState(() => { const s = currentSave(); return s ? asText(s) : ''; }), v = usePage((p) => p.view);
  return (
    <LeafSheet heading={SETTINGS.copy} footer={<button type="button" className="commit" onClick={() => saveFile(`what-holds-day-${v ? dayOf(v.now) + 1 : 0}.json`, text)}>{COPY.save}</button>}>
      <p>{COPY.here}</p>
      <label className="long">{COPY.words}<textarea readOnly rows={7} value={text} onFocus={(e) => e.target.select()} /></label>
    </LeafSheet>
  );
}
function Copy() {
  const [text, setText] = useState(''), [asked, setAsked] = useState<'older' | 'other' | null>(null), [bad, setBad] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const open = async () => {
    const chosen = file.current?.files?.[0];
    const copy = fromText(chosen ? await chosen.text() : text);
    if (!copy) { setBad(true); return; }
    const mine = await ongoing();
    const what = !mine ? null : mine.seed !== copy.seed ? 'other' : mine.acts.length > copy.acts.length ? 'older' : null;
    if (what && asked !== what) { setAsked(what); return; }
    closeLeaf();
    void openCopy(copy);
  };
  return (
    <LeafSheet heading={COPY.heading} footer={<button type="button" className="commit" onClick={() => void open()}>{asked ? COPY.sure : COPY.open}</button>}>
      <label className="long">{COPY.file}<input ref={file} type="file" accept=".json,application/json" onChange={() => { setBad(false); setAsked(null); }} /></label>
      <label className="long">{COPY.text}<textarea rows={5} value={text} onChange={(e) => { setText(e.target.value); setBad(false); setAsked(null); }} /></label>
      <div role="status">{bad && <p className="must">{COPY.bad}</p>}{asked && <p className="must">{COPY[asked]}</p>}</div>
    </LeafSheet>
  );
}
/** Only what is on the table already. A key that does nothing is not promised. */
function Keys() {
  const { entered } = useDesk();
  return (
    <LeafSheet heading={KEYS.heading}>
      <dl className="keys">{KEYS.list.filter(([, , needs]) => !needs || entered.includes(needs)).map(([k, what]) => <div key={k}><dt>{k}</dt><dd>{what}</dd></div>)}</dl>
      <p>{KEYS.note}</p>
    </LeafSheet>
  );
}
function ReportLeaf() {
  const [said, setSaid] = useState(''), [text, setText] = useState<string | null>(null), hash = usePage((p) => p.hash), id = useId();
  const make = () => { const t = JSON.stringify(makeReport(said, currentSave(), hash, triedAct())); setText(t); saveFile(`what-holds-report-${Date.now()}.json`, t); };
  return (
    <LeafSheet heading={REPORT.heading} footer={<button type="button" className="commit" aria-describedby={id} onClick={make}>{REPORT.make}</button>}>
      <label className="long">{REPORT.ask}<textarea rows={4} value={said} onChange={(e) => { setSaid(e.target.value); setText(null); }} /></label>
      <p id={id}>{REPORT.nothingSent}</p>
      {text !== null && <label className="long">{REPORT.text}<textarea readOnly rows={5} value={text} onFocus={(e) => e.target.select()} /></label>}
    </LeafSheet>
  );
}
