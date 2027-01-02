/** A talk: who stands there, what was said, and what you can do. The same panel on birch in the hall and on bare oak alone. */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { Face, Form, Line, MeetingScene, PersonId, PlaceId, View } from '@holds/contracts';
import { isBare } from '../game/draft.ts';
import { partOfDay } from '../game/time.ts';
import { face, fullName, here, nameOf, names, onDay, postOf, present, source, typeset } from '../say.ts';
import { COMPANY, DAYTIME, HANDS, SHORT, TALK, WHOM, WOKEN, and, cap } from '../words.ts';
import { Examples, Rows, Said, Ways, doIt } from './bits.tsx';
import { Portrait } from './Face.tsx';
import { Hands, keptBack } from './Hands.tsx';
import { answersOf, isQuestion, questionsOf } from './preview.ts';
import { repliesTo } from './reply.ts';
import { usePage } from '../game/store.ts';
import { plain } from '../plainly.ts';

/** Somebody can wake you while no meeting is on. Then it is a talk with them alone, over the map. */
export const meeting = (v: View): MeetingScene =>
  v.scene.kind === 'meeting' ? v.scene : { kind: 'meeting', venue: 'hall', who: v.woken?.by ? [v.woken.by] : [], said: [], leaving: false };

/** What you are woken for may be a letter. Then it lies there to be read, and the words of whoever brought it stand beside it. */
export const letterIn = (v: View): Line[] => (v.woken && v.scene.kind === 'meeting' ? v.scene.said.filter((l) => l.who !== null && !meeting(v).who.includes(l.who)) : []);

/** What was said here, the newest last and always in sight. */
export function Lines({ v, lines, alone, beside }: { v: View; lines: readonly Line[]; alone: PersonId | null; beside?: (l: Line) => ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const b = box.current;
    if (!b) return undefined;
    const fit = (): void => {
      // The last thing that was said is never cut, however low the window is. Older words that have no room as a whole are out of sight as a whole.
      b.style.maxHeight = '';
      b.style.minHeight = `${Math.min((b.lastElementChild as HTMLElement | null)?.offsetHeight ?? 0, 260)}px`;
      const over = b.scrollHeight - b.clientHeight, whole = [...b.children].map((c) => (c as HTMLElement).offsetTop - b.offsetTop).find((y) => y >= over - 2);
      if (over > 2 && whole !== undefined) b.style.maxHeight = `${b.scrollHeight - whole}px`;
      b.scrollTop = b.scrollHeight;
    };
    fit();
    // What can be answered stands below it and changes its height afterwards.
    const o = new ResizeObserver(fit);
    o.observe(b.parentElement!);
    if (b.parentElement!.lastElementChild) o.observe(b.parentElement!.lastElementChild);
    return () => o.disconnect();
  }, [lines]);
  const answered = new Set<number>();
  return (
    <div className="lines" ref={box} role="group" aria-label={TALK.words}>
      {lines.map((l, i) => {
        const answers = l.act !== undefined && !answered.has(l.act);
        if (l.act !== undefined) answered.add(l.act);
        return <div key={`${l.at}${l.text}${i}`} className={i === lines.length - 1 ? 'newest' : ''}><Said v={v} line={l} alone={l.who === alone} answers={answers} />{beside?.(l)}</div>;
      })}
    </div>
  );
}

/** The line you could answer now: the last one that somebody else has said. */
export const lastSaid = (v: View, lines: readonly Line[]): Line | undefined => [...lines].reverse().find((l) => l.who !== null && l.who !== v.me.id);

const WAY_OUT = new Set(['see', 'go', 'wait']);
const order = (f: Form) => ['see', 'go', 'wait'].indexOf(f.verb);

/** How things stand and what happens if you do nothing, in the page's own words, and above it what came of the last thing you did. */
export function Stands({ v, children }: { v: View; children?: ReactNode }) {
  const means = plain(v).plainly?.means?.text.split('\n').filter(Boolean) ?? [], said = plain(v).plainly?.came, came = said?.text, who = said?.who && !(v.scene.kind === 'meeting' && v.scene.who.includes(said.who)) ? said.who : null;
  if (means.length === 0 && !came) return children ? <div className="stands">{children}</div> : null;
  return <div className="stands" role="status">{came && <p className="came">{who ? <>{cap(nameOf(v, who))}: “{typeset(came)}”</> : typeset(came)}</p>}{means.map((t) => <p key={t}>{typeset(t)}</p>)}{means.length === 0 && children}</div>;
}

/**
 * What you can do in a talk, as full rows from top to bottom: the answers that would settle what you are asked, each with what follows from it, then what
 * you could ask first, and at the end how you leave. Whatever else the rules allow is one press away. Nothing stands there twice.
 */
export function TalkVerbs({ v, who, line, heading = true }: { v: View; who: readonly PersonId[]; line?: Line | undefined; heading?: boolean }) {
  const [open, setOpen] = useState<'ask' | 'else' | null>(null), doing = usePage((p) => p.doing !== null);
  useEffect(() => setOpen(null), [v]);
  const given = answersOf(v, line, (a) => a.venue !== 'letter' || who.length === 0), kept = keptBack(v, line), forms = v.can.filter((f) => f !== kept?.form), offered = plain(v).answers ?? [], written = offered.length > 0;
  // In the first night the rules name every question and every way to speak to somebody alone, so the page adds none.
  const night = offered.some((a) => a.says.key.startsWith('night.'));
  const leaves = given.filter((a) => a.act.verb === 'wait'), asked = given.filter(isQuestion), answers = given.filter((a) => !leaves.includes(a) && !asked.includes(a));
  const said = repliesTo(v, line);
  const here = (f: Form) => (f.to.length === 0 && (v.scene.kind === 'meeting' || f.verb === 'wait')) || f.to.some((p) => who.includes(p));
  const main = forms.filter(here), rest = v.scene.kind === 'meeting' ? forms.filter((f) => !here(f)) : [];
  // What stands there as an answer does not stand there as a verb as well, if the verb could say nothing else.
  const spent = (f: Form) => isBare(f) && f.verb !== 'wait' && f.verb !== 'see' && given.some((a) => a.form === f) || (said.some((r) => r.form === f) && f.about.length <= 1 && f.parts.every((p) => p === 'about') && said.filter((r) => r.form === f).length >= Math.max(1, f.goals?.give?.length ?? 0, f.goals?.claim?.length ?? 0));
  const asks = main.filter((f) => f.verb === 'ask' && !f.blocked), questions = asked.length > 0 || night ? [] : asks.flatMap((f) => questionsOf(v, f, who)).slice(0, 7), whom0 = who.length === 1 ? nameOf(v, who[0]!) : WHOM.them;
  const other = main.filter((f) => !WAY_OUT.has(f.verb) && f.verb !== 'ask' && !spent(f));
  // Where you go from here is no answer, so it stands below them. What is an answer already stands there once.
  const out = night ? [] : main.filter((f) => WAY_OUT.has(f.verb) && !(f.verb === 'wait' && (leaves.length > 0 || written)) && !given.some((a) => a.form === f || (a.act.verb === f.verb && a.act.venue === f.venue && a.act.at === f.at && a.act.to.every((p) => f.to.includes(p))))).sort((a, b) => order(a) - order(b));
  const others = rest.filter((f) => f.to.length !== 1 || !present(v).includes(f.to[0]!)), them = present(v).filter((p) => rest.some((f) => f.to.length === 1 && f.to[0] === p));
  const settled = answers.length > 0, known = who.length === 1 ? { to: [...who] } : undefined, all = open === 'else' || (!settled && !written);
  const row = (name: string, on: () => void): ReactNode => <li><button type="button" className="row" disabled={doing} onClick={on}><b>{name}</b></button></li>;
  return (
    <div className="can" role="group" aria-label={TALK.verbs}>
      {heading && settled && open === null && <h2>{asking(v, line) ? TALK.say : TALK.do}</h2>}
      {kept && open === null && <ul className="rows">{row(HANDS.ask(kept.what), () => doIt(v, kept.form, { to: [line!.who!], about: line!.fact! }))}</ul>}
      {open === null && <Rows v={v} answers={answers} />}
      {open === null && asked.length > 0 && <div className="questions" role="group" aria-label={TALK.ask}>{settled ? <h3>{TALK.ask}</h3> : <h2>{asking(v, line) ? TALK.say : TALK.do}</h2>}<Rows v={v} answers={asked} /></div>}
      {open === 'ask' && <><h2>{TALK.first(whom0)}</h2><Rows v={v} answers={questions} /></>}
      {open !== 'ask' && questions.length > 0 && !settled && <ul className="rows">{row(SHORT.ask(whom0), () => setOpen('ask'))}</ul>}
      {all && open !== 'ask' && other.length > 0 && <Examples v={v} forms={other} known={known} to={who} />}
      {all && open !== 'ask' && them.map((p) => <div key={p}><h3>{cap(nameOf(v, p))}</h3><Examples v={v} forms={rest.filter((f) => f.to.length === 1 && f.to[0] === p)} known={{ to: [p] }} to={[p]} /></div>)}
      {all && open !== 'ask' && others.length > 0 && <><h3>{TALK.alsoHere}</h3><Examples v={v} forms={others} /></>}
      {open === null ? (
        <>
          <ul className="rows further">
            {settled && questions.length > 0 && row(TALK.first(whom0), () => setOpen('ask'))}
            {!all && other.length + them.length + others.length > 0 && row(COMPANY.more, () => setOpen('else'))}
          </ul>
          <Rows v={v} answers={leaves} />
          {out.length > 0 && <div className="deeds ways"><Ways v={v} forms={out} known={known} to={who} /></div>}
        </>
      ) : <button type="button" className="word" onClick={() => setOpen(null)}>{settled ? TALK.answers : TALK.back}</button>}
    </div>
  );
}
/** Somebody has said something that waits for an answer, and has not only told you how things are. */
const asking = (v: View, line: Line | undefined): boolean => line?.who != null && v.scene.kind === 'meeting' && !(plain(v).signs?.length);

/** Everybody else who can hear it: whoever listens, and the people with a name who stand behind you. */
function Also({ v }: { v: View }) {
  const m = meeting(v), stands = new Set([...m.who, ...(m.behind ?? []).flatMap((b) => (b.who && b.of !== v.me.id ? [b.who] : []))]);
  const mine = (m.behind ?? []).flatMap((b) => (b.who && b.of === v.me.id ? [b.who] : [])), listen = v.table.flatMap((f) => (f && v.can.some((c) => c.seenBy.includes(f.id)) ? [f.id] : []));
  const all = [...new Set([...mine, ...present(v).slice(0, 2), ...listen])].filter((p) => !stands.has(p)).slice(0, 4);
  if (all.length === 0) return null;
  return <ul className="also" aria-label={mine.length > 0 ? TALK.withYou : TALK.hears}><li aria-hidden="true" className="tell">{mine.length > 0 ? TALK.withYou : TALK.hears}</li>{all.map((p) => <li key={p}><Portrait face={face(v, p)} w={62} h={62} venue="hall" quiet /><span>{cap(nameOf(v, p))}</span></li>)}</ul>;
}
/** Where you are and when. A place in the camp that nobody has given a name yet is called by the camp. */
const whereOf = (v: View): string => { const at = nameOf(v, here(v) as PlaceId), is = at.startsWith('(') ? nameOf(v, here(v).replace(/\/.*$/, '') as PlaceId) : at; return plain(v).plainly?.where?.text ?? `${cap(is)}, ${DAYTIME[partOfDay(v.now)]}`; };

/** What you see where you walked in, each with the question it raises, and what nobody can settle there without you. */
function Seen({ v, visit }: { v: View; visit: NonNullable<MeetingScene['visit']> }) {
  return (
    <>
      {visit.signs.map((s) => { const ask = s.ask; return <p key={s.what + s.line.text}>{typeset(s.line.text)}{ask && <> <button type="button" className="word" onClick={() => doIt(v, ask)}>{TALK.askThis}</button></>}</p>; })}
      {visit.matters.map((t) => <p key={t.line.text}><b>{typeset(t.line.text)}</b>{t.otherwise && ` ${t.otherwise.text}`}</p>)}
    </>
  );
}

/** The words of a talk, in one order on every page: where you are, who it is and who that is to you, what they say, how things stand, and what you can do. */
export function Talk({ v, children }: { v: View; children?: ReactNode }) {
  const m = meeting(v), one = m.who.length === 1 ? m.who[0]! : null, post = one ? postOf(v, one) : null, letter = letterIn(v), last = lastSaid(v, v.woken ? [v.woken.news] : m.said);
  // What you gave your word on last night is read out before you are asked for more. It has to be seen, however long the question is.
  const who = plain(v).plainly?.who?.text, sworn = m.said.filter((l) => l.key.includes('.promised.'));
  return (
    <section className="talk" aria-labelledby="who">
      <header>
        <div><p className="where">{typeset(whereOf(v))}</p><h1 id="who" tabIndex={-1} className={m.who.length > 2 ? 'many' : undefined}>{one ? cap(fullName(v, one)) : cap(names(v, m.who))}</h1></div><Also v={v} />
        {who ? <p className="sub">{typeset(who)}</p>
          : one ? post && <p className="sub">{cap(post)}.</p>
          : m.who.length > 1 && <p className="sub">{m.who.flatMap((p) => { const is = postOf(v, p); return is ? [`${cap(nameOf(v, p))} ${is}.`] : []; }).join(' ')}</p>}
      </header>
      {v.woken && <div className="woke"><p className="note">{WOKEN.came(onDay(v, v.woken.came))}</p></div>}
      {sworn.length > 0 && <div className="sworn">{sworn.map((l) => <p key={l.key + l.text}>{typeset(l.text)}</p>)}</div>}
      <Lines v={v} lines={v.woken ? [...m.said.filter((l) => !letter.includes(l)), v.woken.news] : m.said.filter((l) => !sworn.includes(l))} alone={one} />
      <Stands v={v}>{m.visit ? <Seen v={v} visit={m.visit} /> : children}</Stands>
      {m.leaving && one && <p className="door-look">{TALK.door(nameOf(v, one))}</p>}
      <Hands v={v} line={last} />
      <TalkVerbs v={v} who={m.who} line={last} />
    </section>
  );
}

type Behind = NonNullable<MeetingScene['behind']>;
function standing(v: View, of: PersonId, list: Behind): string {
  let n = 0;
  const parts = list.map((b) => {
    const men = b.men ? TALK.men(b.men.value) : null;
    n += (b.men?.value ?? 0) + (b.who ? 1 : 0);
    return b.who ? (men ? TALK.with(nameOf(v, b.who), men) : nameOf(v, b.who)) : men ?? '';
  });
  const told = list.flatMap((b) => (b.men && b.men.saidBy !== null ? [source(v, b.men)] : []));
  return [TALK.stand(of === v.me.id ? null : nameOf(v, of), and(parts), n), ...told].join(' ');
}
/** Who stands behind whom, as shapes. Both sides are drawn alike, so that they can be held against each other. */
export function Behind({ v, side, w, h }: { v: View; side: 'theirs' | 'mine'; w: number; h: number }) {
  const list = (meeting(v).behind ?? []).filter((b) => (b.of === v.me.id) === (side === 'mine'));
  if (list.length === 0) return null;
  // Whoever has a name stands in front of the men they brought, and on your side they have a picture of their own.
  const heads: (PersonId | null)[] = [...list.flatMap((b) => (b.who && side === 'theirs' ? [b.who] : [])), ...Array.from({ length: Math.min(list.reduce((n, b) => n + (b.men?.value ?? 0), 0), 40) }, () => null)];
  return (
    <div className={`behind ${side}`}>
      <div className="crowd" aria-hidden="true" style={{ height: side === 'mine' ? h : undefined }}>
        {crowd(heads.length, w, h, side === 'theirs').map((at, i, arr) => <span key={i} style={{ left: at.x, bottom: at.y, zIndex: at.row === 0 ? 1 : 0, transform: at.row > 0 ? `scale(${1 - at.row * 0.08})` : undefined }}><Portrait face={heads[i] ? face(v, heads[i]) ?? oneOf(v, i) : oneOf(v, i)} w={at.w} h={at.h} venue={heads[i] ? 'hall' : 'road'} unknown={heads[i] === null ? (at.row === 0 && (i === 0 || arr[i + 1]?.row !== 0) ? 'eyes' : true) : false} quiet /></span>).reverse()}
      </div>
    </div>
  );
}
/** Somebody nobody has introduced: a dark shape. Eight builds are enough for a crowd, and quickly drawn. Of the front row the first and the last have eyes in the dark. */
const CROWD_TALL = 180;
const oneOf = (v: View, n: number): Face => { const i = n % 8; return { ...v.me, id: `p:crowd-${i}` as PersonId, name: '', seed: 101 + i * 17, age: 18 + ((i * 13) % 45), they: i % 3 === 2 ? 'she' : 'he', bearing: { ...v.me.bearing, pose: i % 5 === 3 ? 'looking-down' : 'still', at: null, tired: 0 }, wears: [] }; };
/** Both counts in words, side by side. */
export function Counts({ v }: { v: View }) {
  const all = meeting(v).behind ?? [], theirs = all.filter((b) => b.of !== v.me.id), mine = all.filter((b) => b.of === v.me.id);
  if (all.length === 0) return null;
  const sides = [...new Set(theirs.map((b) => b.of))];
  return <div className="counts">{sides.map((of) => <p key={of}>{standing(v, of, theirs.filter((b) => b.of === of))}</p>)}<p>{mine.length ? standing(v, v.me.id, mine) : TALK.nobodyBehind}</p></div>;
}
/**
 * Rows of people, the front one lowest and largest, and each row behind it a little narrower, so that nobody's lower edge shows.
 * Behind a visitor the middle of the front row stays free, because the visitor stands there.
 */
function crowd(n: number, width: number, height: number, free: boolean): { x: number; y: number; w: number; h: number; row: number }[] {
  const rows = Math.min(4, Math.ceil(n / (free ? 6 : 8))), out: ReturnType<typeof crowd> = [];
  const h = Math.round(Math.min(CROWD_TALL, height * (rows === 1 ? 0.62 : 0.52)) * (free ? 1 : 1.3)), w = Math.round(h * 0.7);
  const step = (height * 1.12 - h) / Math.max(1, rows - 1), front = Math.min(n, Math.max(2, Math.floor(n / rows) - 1));
  for (let row = 0, left = n; row < rows && left > 0; row++) {
    const here = row === 0 ? front : Math.min(left, Math.ceil((n - front) / Math.max(1, rows - 1)));
    const gap = free && row === 0 ? width * 0.4 : 0, inset = w * 0.1 * row, wide = Math.min(width - 2 * inset - w, w * 0.72 * (here - 1) + gap), room = wide - gap;
    for (let i = 0; i < here; i++) {
      const t = here === 1 ? 0.5 : i / (here - 1);
      out.push({ x: Math.round((free ? (width - w - wide) / 2 : inset) + room * t + (gap && t > 0.5 ? gap : 0)), y: Math.round(row * Math.min(step, h * 0.46)) + ((i * 7 + row * 3) % 5) * 3 - 12, w, h, row });
    }
    left -= here;
  }
  return out;
}
