/** The page you are on most of the time: your country and its borders, what needs you, what you can count on, and time. */
import { useState, type ReactNode } from 'react';
import type { Matter, PlaceId, View } from '@holds/contracts';
import { toAct } from '../game/draft.ts';
import { isNight } from '../game/time.ts';
import { closeLeaf, commit, openLeaf, stopRun, usePage, useView } from '../game/store.ts';
import { plain } from '../plainly.ts';
import { face, goesOn, nameOf, typeset, untilWhen } from '../say.ts';
import { HOME, JOBS, RULER, RUN, STOCK, TALK, cap, theDay, yearOn } from '../words.ts';
import { Portrait } from '../table/Face.tsx';
import { Rows } from '../table/bits.tsx';
import { answersOf, isQuestion, type Answer } from '../table/preview.ts';
import { Meanwhile } from '../table/regions.tsx';
import { Stands } from '../table/Talk.tsx';
import { CampPage, CampPicture, inCamp } from './Camp.tsx';
import { Country, useMap } from './Country.tsx';
import { lay, type Title } from './lay.ts';
import { Land } from './Land.tsx';
import { campOf } from './known.ts';
import { Num } from './Num.tsx';
import { heldIn, home, landId, landOf, rulerOf, seatId, seatOf, YOU } from './world.ts';

/** So many fit on the page. Of more than that only three stand there, and one line for the rest. */
const shownOf = (v: View): Matter[] => v.matters.slice(0, v.matters.length === 4 ? 4 : 3);
interface Pin { n: number; m: Matter; land: string }
const pinned = (all: readonly Matter[]): Pin[] => all.flatMap((m, i) => { const land = m.at ? landId(m.at) : ''; return landOf(land) ? [{ n: i + 1, m, land }] : []; });
/** The names of the rulers and of your own lands, and the number of each matter in the land where it happens. Nothing lies on anything else. */
export function Over({ v, whole, pins }: { v: View; whole: boolean; pins: readonly Pin[] }) {
  const on = useMap();
  if (!on) return null;
  const held = new Map(heldIn(v).map((l) => [l.id, l.whose])), mine = whole ? [] : [...held].filter(([, w]) => w === YOU).map(([id]) => id);
  const titles = whole ? [] : Object.entries(RULER).flatMap(([id, r]): (Title & { name: string; line: string | undefined })[] => {
    const name = (r.ruler && rulerOf(v, id)) || r.name, at = r.at ? on.map.at(r.at[0], r.at[1]) : null, same = name === r.name;
    return at ? [{ id, name, line: same ? r.line : undefined, at, w: Math.min(200, Math.max(Math.min(name.length, 15) * 12.5, (r.line?.length ?? 0) * 8)), h: (r.line ? 48 : 28) + (name.length > 15 ? 26 : 0), seat: seatOf(id), mine: (l) => held.get(l) === id }] : [];
  });
  const at = lay(on.map, { titles, pins: pins.map((p) => p.land), names: mine, long: (id) => landOf(id)!.name.length, seat: seatId(v) });
  return (
    <>
      {titles.map((t) => { const p = at.titles.get(t.id); return p && <div key={t.id} className={`around ruler${t.id === YOU ? ' you' : ''}`} style={{ left: p[0], top: p[1] - t.h / 2, width: t.w + 40 }}><b>{typeset(t.name)}</b>{t.line && <span>{t.line}</span>}</div>; })}
      {[...at.words].map(([id, p]) => <span key={id} className="land-name" style={{ left: p[0], top: p[1] }}>{landOf(id)!.name}</span>)}
      {pins.map(({ n, m }, i) => <span key={m.about} className="stands-at over" style={{ left: at.spots[i]![0], top: at.spots[i]![1] }}><button type="button" className="pin" aria-label={`${n}. ${m.line.text}`} onClick={() => openLeaf({ kind: 'matter', id: m.about })}>{n}</button></span>)}
    </>
  );
}

/** The country at the left, words at the right. What stands at the right changes, and the map stays where it is. */
export function HomePage({ leaf }: { leaf: ReactNode }) {
  const v = useView(), open = usePage((p) => p.leaf), [whole, setWhole] = useState(false);
  const land = open?.kind === 'place' ? landId(open.id) : null, matters = shownOf(v);
  if (land === seatId(v) && campOf(v)) return <CampPage />;
  // At night nobody looks at a map of the whole country. What needs you is out there in the dark round your tent.
  if (isNight(v.now) && (matters.some(inCamp) || answersOf(v, undefined).length > 0)) return <div className="two night"><CampPicture v={v} night numbers={matters.map((m, i) => ({ n: i + 1, m }))} /><div className="words">{leaf ?? <Today v={v} />}</div></div>;
  return (
    <div className="two land">
      <Country v={v} frame={whole ? () => 'all' : home(v)} mute={!whole} pressed={land} onPress={(id) => openLeaf({ kind: 'place', id: id as PlaceId })}>
        <Over v={v} whole={whole} pins={pinned(matters)} />
        {campOf(v) && !whole && <button type="button" className="word enter" onClick={() => openLeaf({ kind: 'place', id: seatId(v) as PlaceId })}>{HOME.camp}</button>}
        <button type="button" className="word whole" onClick={() => setWhole(!whole)}>{whole ? HOME.near : HOME.whole}</button>
      </Country>
      <div className="words">{land && open?.kind === 'place' ? <Land id={open.id} /> : leaf ?? <Today v={v} />}</div>
    </div>
  );
}

/** The days go by: what has come, what is still to come, and one press to stop them. */
export function DaysPage() {
  const v = useView(), next = v.strip.filter((p) => p.at > v.now).slice(0, 4);
  return (
    <Left v={v} days>
      <section className="day-page" aria-labelledby="day">
        <h1 id="day" tabIndex={-1} aria-live="off"><Num text={`${theDay(v.now)} ${yearOn(v.now)}`} /></h1>
        <p className="sub">{HOME.grass(v.now)}</p>
        {v.meanwhile.length > 0 && <><h2>{RUN.came}</h2><Meanwhile /></>}
        {next.length > 0 && <><h2>{RUN.next}</h2><ul className="without">{next.map((p) => <li key={`${p.at}${p.label.text}`}><b>{cap(untilWhen(v, p.at).replace(/^until /, ''))}</b> {typeset(p.label.text)}</li>)}</ul></>}
        <div className="pass"><button type="button" className="commit" autoFocus onClick={stopRun}>{RUN.stop}</button><p>{RUN.until}</p></div>
      </section>
    </Left>
  );
}
/** The country on the left while you read something at the right, and at night your own camp in the dark. */
export function Left({ v, days = false, children }: { v: View; /** Time runs, and day and night change too fast for two pictures. */ days?: boolean; children: ReactNode }) {
  const matters = shownOf(v), at = typeof v.at === 'string' ? landId(v.at) : null;
  if (!days && isNight(v.now) && (at === seatId(v) || !landOf(at ?? ''))) return <div className="two night"><CampPicture v={v} night numbers={[]} /><div className="words">{children}</div></div>;
  return <div className="two land"><Country v={v} frame={home(v)} mute><Over v={v} whole={false} pins={pinned(matters)} /></Country><div className="words">{children}</div></div>;
}

/** What you read before you decide what to do next: the day, what needs you, and what you have. */
function Today({ v }: { v: View }) {
  const { plainly } = plain(v), rest = answersFor(v, null), matters = shownOf(v), more = v.matters.length - matters.length, jobs = plain(v).jobs?.all.filter((j) => j.given === null).length ?? 0;
  return (
    <section className="day-page" aria-labelledby="day">
      <h1 id="day" tabIndex={-1}><Num text={HOME.title(v)} /></h1>
      {!(isNight(v.now) && plainly?.means) && <p className="sub">{HOME.grass(v.now)}</p>}
      {plainly && (plainly.means || plainly.came) && <div className="today"><Stands v={v} /></div>}
      {(matters.length > 0 || rest.length === 0) && <h2>{matters.length > 0 ? HOME.need(v.matters.length) : HOME.nothing}</h2>}
      {matters.length + rest.length === 0 && <p>{HOME.quiet}</p>}
      <ol className="needs">{matters.map((m, i) => <Need key={m.about} v={v} m={m} n={i + 1} />)}</ol>
      {more > 0 && <button type="button" className="word" onClick={() => openLeaf({ kind: 'day', at: v.now })}>{HOME.more(more)}</button>}
      {jobs > 0 && <ul className="needs"><li><button type="button" className="need bare plain" onClick={() => openLeaf({ kind: 'jobs' })}><span><b>{JOBS.open(jobs)}</b><small>{JOBS.now}</small></span></button></li></ul>}
      {!plainly && <Meanwhile />}
      {rest.length === 0 ? <><Counted v={v} /><Pass v={v} /></> : <Choices v={v} answers={rest} />}
    </section>
  );
}
/** A matter in one sentence. If somebody needs several to tell it, their first one stands here, and they tell it all once you open it. */
const headOf = (v: View, m: Matter): string => (m.line.text.length <= 110 ? m.line.text : firstOf(m.line.text) ?? cap(nameOf(v, m.about)));
const firstOf = (text: string): string | null => { const s = text.match(/^.+?[.?](?= )/)?.[0]; return s && s.length <= 110 ? s : null; };
const nothing = (m: Matter): string | undefined => m.line.because?.text.match(/(?:^|[.?] )(If you (?:do|say) nothing.*)$/)?.[1];
/** Somebody is already on the way there, and the rules offer nothing more about it tonight. */
export const isSettled = (v: View, m: Matter): boolean => !!plain(v).answers?.length && !!nothing(m) && answersFor(v, m).length === 0;
/** What becomes of it if you say nothing: what is known to come, or whoever decides instead of you. */
export function without(v: View, m: Matter): string {
  const told = nothing(m);
  if (told) return told;
  const then = v.strip.find((p) => p.label.fact === m.about && p.at >= v.now && p.label.text !== m.line.text)?.label.text;
  return then ? (/\b(unless|if you)\b/i.test(then) ? then : `${HOME.else} ${goesOn(then)}`) : m.nearest ? HOME.nearest(nameOf(v, m.nearest)) : '';
}
export function Need({ v, m, n, bare = false }: { v: View; m: Matter; n: number; /** Without a face. */ bare?: boolean }) {
  // If one person tells you everything, their face says nothing. Then you see whom it is about.
  const told = v.matters.filter((x) => x.line.who === m.line.who).length, plainFace = told > 1 ? !m.nearest : !m.line.who && !m.nearest, who = (told > 1 && m.nearest) || (m.line.who ?? m.nearest), is = v.people.find((p) => p.who.id === who)?.post ?? null, due = m.due ? HOME.until(untilWhen(v, m.due.value).replace(/^until /, '')) : '';
  return (
    <li>
      <button type="button" className={`need${bare || plainFace ? ' bare' : ''}`} onClick={() => openLeaf({ kind: 'matter', id: m.about })}>
        {!bare && !plainFace && <span className="who"><Portrait face={who ? face(v, who) : null} w={66} h={66} venue="hall" />{is && <small>{cap(is)}</small>}</span>}
        <span><b>{typeset(headOf(v, m))}</b><small>{isSettled(v, m) ? HOME.settled : [due, without(v, m)].filter(Boolean).join(' ')}</small></span>
        <em className="pin" aria-hidden="true">{n}</em>
      </button>
    </li>
  );
}
function Counted({ v }: { v: View }) {
  const own = plain(v).counts ?? campOf(v)?.have.filter((h, i, all) => h.low || i < 2 || i === all.length - 1).slice(0, 4), list = own ?? Object.entries(STOCK).flatMap(([s, w]) => { const c = v.stocks[s as keyof typeof STOCK]; return c ? [{ n: c.value.toLocaleString('en-GB'), of: w.name.toLowerCase() }] : []; });
  if (list.length === 0) return null;
  return <><h2>{HOME.counts}</h2><dl className="have">{list.map((c) => <div key={c.of} className={'low' in c && c.low ? 'low' : undefined}><dt>{c.n}</dt><dd>{c.of}</dd></div>)}</dl></>;
}
/** What the page offers you to do that belongs to one of the matters, or to none of them. */
export function answersFor(v: View, m: Matter | null): Answer[] {
  const of = (a: Answer): Matter | undefined => v.matters.find((x) => a.act.about === x.about || (x.at !== null && a.act.at === x.at) || a.act.say?.about === x.about);
  return answersOf(v, undefined).filter((a) => (m ? of(a)?.about === m.about : !of(a)));
}
/** What can be done now if no matter is taken up. The last way, if it is the only one, stands where time is let go at other hours. */
function Choices({ v, answers }: { v: View; answers: readonly Answer[] }) {
  const doing = usePage((p) => p.doing !== null), [only] = answers;
  const asked = answers.filter(isQuestion), does = answers.filter((a) => !isQuestion(a));
  if (answers.length > 1 || !only) return <div className="choose"><h2>{TALK.do}</h2><Rows v={v} answers={does} />{asked.length > 0 && <div className="questions" role="group" aria-label={TALK.ask}><h3>{TALK.ask}</h3><Rows v={v} answers={asked} /></div>}</div>;
  return <div className="pass"><button type="button" className="commit" disabled={doing} onClick={() => void commit(only.act)}>{only.says ?? only.whole}</button>{only.follows && <p>{cap(only.follows)}</p>}</div>;
}
/** One press lets time run until somebody needs you. */
function Pass({ v }: { v: View }) {
  const doing = usePage((p) => p.doing !== null), form = v.can.find((f) => f.verb === 'wait' && !f.blocked), blocked = v.can.find((f) => f.verb === 'wait' && f.blocked)?.blocked;
  const go = () => { if (!form) return; if (v.matters.length > 0) { openLeaf({ kind: 'wait' }); return; } const last = form.untils?.filter((u) => typeof u !== 'number')[0] ?? form.untils?.at(-1); void commit(toAct(v, form, { parts: {}, ...(last === undefined || last === null ? {} : { until: last }) })); };
  return (
    <div className="pass">
      <button type="button" className="commit" disabled={doing || !form} onClick={go}>{HOME.pass}</button>
      {blocked ? <p>{blocked.text}</p> : <p>{HOME.called}. {form && <button type="button" className="word" onClick={() => openLeaf({ kind: 'wait' })}>{HOME.day}</button>}</p>}
    </div>
  );
}
export const backWords = (v: View): string => HOME.back(Math.min(v.matters.length, 99));
export function BackToDay({ v }: { v: View }) {
  return <button type="button" className="word back" onClick={closeLeaf}>← {cap(backWords(v))}</button>;
}
