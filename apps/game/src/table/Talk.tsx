/** A talk: who stands there, what was said, and what you can do. The same panel on birch in the hall and on bare oak alone. */
import { useEffect, useRef, type ReactNode } from 'react';
import type { Face, Form, Line, MeetingScene, PersonId, View } from '@holds/contracts';
import { face, fullName, nameOf, names, onDay, pose, postOf, present, source } from '../say.ts';
import { HANDS, TALK, WOKEN, and, cap } from '../words.ts';
import { Doables, Folded, Replies, Said, doIt } from './bits.tsx';
import { Portrait } from './Face.tsx';
import { Hands, keptBack } from './Hands.tsx';
import { repliesTo } from './reply.ts';
import { usePage } from '../game/store.ts';

/** Lines that have been in sight. */
const heard = new WeakSet<Line>();
/** Somebody can wake you while no meeting is on. Then it is a talk with them alone, over the map. */
export const meeting = (v: View): MeetingScene =>
  v.scene.kind === 'meeting' ? v.scene : { kind: 'meeting', venue: 'hall', who: v.woken?.by ? [v.woken.by] : [], said: [], leaving: false };

/** What you are woken for may be a letter. Then it lies there to be read, and the words of whoever brought it stand beside it. */
export const letterIn = (v: View): Line[] => (v.woken && v.scene.kind === 'meeting' ? v.scene.said.filter((l) => l.who !== null && !meeting(v).who.includes(l.who)) : []);

/** What was said here, the newest last. Of several new lines the first stands at the top. */
export function Lines({ v, lines, alone, beside }: { v: View; lines: readonly Line[]; alone: PersonId | null; beside?: (l: Line) => ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const b = box.current, first = b?.children[lines.reduce((n, l, i) => (heard.has(l) ? i + 1 : n), 0)] as HTMLElement | undefined;
    if (b) b.scrollTop = first ? first.offsetTop - b.offsetTop : b.scrollHeight;
    const t = setTimeout(() => { for (const l of lines) heard.add(l); }, 400);
    return () => clearTimeout(t);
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
/** First what is said, then where you could go, and last how it ends. Forms for whoever else is here stand apart under their full names. */
export function TalkVerbs({ v, who, line }: { v: View; who: readonly PersonId[]; line?: Line | undefined }) {
  // A yes and a no stand there as whole sentences already, and what somebody kept back is asked for by its name.
  const said = repliesTo(v, line), kept = keptBack(v, line);
  const forms = v.can.filter((f) => f !== kept?.form && !(said.some((r) => r.form === f) && f.about.length <= 1 && f.parts.every((p) => p === 'about') && said.filter((r) => r.form === f).length >= Math.max(1, f.goals?.give?.length ?? 0, f.goals?.claim?.length ?? 0)));
  const doing = usePage((p) => p.doing !== null);
  const here = (f: Form) => (f.to.length === 0 && (v.scene.kind === 'meeting' || f.verb === 'wait')) || f.to.some((p) => who.includes(p));
  const main = forms.filter(here), rest = v.scene.kind === 'meeting' ? forms.filter((f) => !here(f)) : [];
  const others = rest.filter((f) => f.to.length !== 1 || !present(v).includes(f.to[0]!));
  const first = main.filter((f) => !WAY_OUT.has(f.verb)), out = main.filter((f) => WAY_OUT.has(f.verb)).sort((a, b) => order(a) - order(b));
  return (
    <div className="can" role="group" aria-label={TALK.verbs}>
      {kept && <ul className="verbs two"><li><button type="button" className="verb" disabled={doing} onClick={() => doIt(v, kept.form, { to: [line!.who!], about: line!.fact! })}>{HANDS.ask(kept.what)}</button></li></ul>}
      <Folded v={v} forms={first} out={out} known={who.length === 1 ? { to: [...who] } : undefined} to={who} />
      {[...present(v)].map((p) => { const of = rest.filter((f) => f.to.length === 1 && f.to[0] === p); return of.length > 0 && <div key={p}><h3>{cap(nameOf(v, p))}</h3><Doables v={v} forms={of} to={[p]} /></div>; })}
      {others.length > 0 && <><h3>{TALK.alsoHere}</h3><Doables v={v} forms={others} /></>}
    </div>
  );
}
const order = (f: Form) => ['see', 'go', 'wait'].indexOf(f.verb);

/** The words of a talk. `news` is what somebody was woken for. */
export function Talk({ v, children }: { v: View; children?: ReactNode }) {
  const m = meeting(v), one = m.who.length === 1 ? m.who[0]! : null, post = one ? postOf(v, one) : null, letter = letterIn(v), last = lastSaid(v, v.woken ? [v.woken.news] : m.said);
  return (
    <section className="talk" aria-labelledby="who">
      <header>
        <h1 id="who" tabIndex={-1} className={m.who.length > 2 ? 'many' : undefined}>{one ? fullName(v, one) : names(v, m.who)}</h1>
        {one ? <p className="sub">{cap(post ? `${post}, ${pose(v, one)}` : pose(v, one))}.</p>
          : m.who.length > 1 && <p className="sub">{m.who.map((p) => `${cap(nameOf(v, p))} ${pose(v, p)}.`).join(' ')}</p>}
      </header>
      {children}
      {v.woken && <div className="woke"><p className="note">{WOKEN.came(onDay(v, v.woken.came))}</p></div>}
      <Lines v={v} lines={v.woken ? [...m.said.filter((l) => !letter.includes(l)), v.woken.news] : m.said} alone={one} />
      {m.leaving && one && <p className="door-look">{TALK.door(nameOf(v, one))}</p>}
      <Hands v={v} line={last} /><Replies v={v} line={last} />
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
  return [TALK.stand(of === v.me.id ? 'you' : nameOf(v, of), and(parts), n), ...told].join(' ');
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
