/** Small pieces that many screens use: a line somebody says, a figure with its source, a list of things to do. */
import { useId, useState, type ReactNode } from 'react';
import type { Act, Claim, Form, Line, PersonId, Stock, View } from '@holds/contracts';
import { begin, draftKey, isBare, isBreath, isOpen, keyOf, lacks, toAct } from '../game/draft.ts';
import { addNote, commit, openLeaf, useDesk, usePage } from '../game/store.ts';
import type { Leaf, NoteLine } from '../game/types.ts';
import { NOTES_TO_A_LINE, VERBS_AT_REST } from '../numbers.ts';
import { goes } from './find.ts';
import { repliesTo } from './reply.ts';
import { doables, nameOf, names, onDay, postOf, shortOf, source, typeset } from '../say.ts';
import { COMPANY, EACH, GUESS, MATTER, NOTE, NOTES, PRICE, REPLY, STOCK, TALK, WHY, WHY_NAMES, cap, price } from '../words.ts';

const brief = (text: string) => (text.length > 44 ? `${text.slice(0, 42).replace(/\s+\S*$/, '')} ...` : text);

/** One line. Whoever speaks is named, unless the page already says who it is. *Why?* opens a line or a name, never nothing. */
export function Said({ v, line, alone = false, day = false, keep = true, answers = false }: { v: View; line: Line; alone?: boolean; day?: boolean; keep?: boolean; answers?: boolean }) {
  const [open, setOpen] = useState(false);
  const { entered, guesses } = useDesk();
  const known = entered.includes('notebook'), guess = answers && line.act !== undefined ? guesses.find((g) => g.act === line.act) : undefined;
  const could = line.couldSay?.length ? WHY_NAMES(line.couldSay.map((p) => { const post = postOf(v, p); return nameOf(v, p) + (post ? ` (${post})` : ''); }), line.who ? nameOf(v, line.who) : null) : null;
  const can = line.because ?? could;
  const spoken = line.who !== null;
  if (line.who === v.me.id) return <p className="own-words"><b>{TALK.you}</b><i className="unseen">: </i><q>{typeset(line.text)}</q></p>;
  return (
    <div className={`said${spoken ? '' : ' sign'}`}>
      {guess && <p className="guessed"><small>{GUESS.yours}</small> <q>{guess.text}</q></p>}
      {(spoken && !alone || day) && (
        <span className="who">{spoken && !alone ? cap(nameOf(v, line.who)) : ''}{day && line.at !== undefined ? <em>{spoken && !alone ? ', ' : ''}{onDay(v, line.at)}</em> : null}<i className="unseen">: </i></span>
      )}
      <p><q>{typeset(line.text)}</q>
        {can && <button type="button" className="why" aria-expanded={open} aria-label={`${WHY} ${brief(line.text)}`} onClick={() => setOpen(!open)}>{WHY}</button>}
        {keep && known && spoken && <Keep line={line} who={line.who!} v={v} />}
      </p>
      {open && (line.because
        ? <div className="because"><Said v={v} line={line.because} alone={line.because.who === line.who} keep={false} /></div>
        : <p className="because plain">{could}</p>)}
    </div>
  );
}
/** Puts spoken words into the notebook, under one of its four lines. */
function Keep({ v, line, who }: { v: View; line: Line; who: PersonId }) {
  const [open, setOpen] = useState(false);
  const notes = useDesk().notes[who];
  if (!open) return <button type="button" className="why" aria-label={`${NOTES.keep}: ${brief(line.text)}`} onClick={() => setOpen(true)}>{NOTES.keep}</button>;
  return (
    <span className="keep" role="group" aria-label={NOTES.keepAs}>
      {(Object.keys(NOTE) as NoteLine[]).filter((k) => (notes?.[k]?.length ?? 0) < NOTES_TO_A_LINE).map((k) => (
        <button key={k} type="button" className="why" aria-label={`${NOTE[k]}, ${nameOf(v, who)}`} onClick={() => { addNote(who, k, line.text); setOpen(false); }}>{NOTE[k]}</button>
      ))}
    </span>
  );
}

/** What you can answer to what was just said, each as the whole sentence. One press says it. */
export function Replies({ v, line }: { v: View; line: Line | undefined }) {
  const doing = usePage((p) => p.doing !== null), list = repliesTo(v, line), id = useId();
  if (list.length === 0) return null;
  const f = list[0]!.form, hearers = f.seenBy.filter((p) => !list[0]!.act.to.includes(p)), letter = f.venue === 'letter';
  const notes = [...(letter ? (f.also ?? []).filter((l) => !l.who).map((l) => l.text) : hearers.length > 0 ? [PRICE.also(names(v, hearers), hearers.length)] : [])];
  return (
    <div className={`replies${list.length > 3 ? ' many' : ''}`} role="group" aria-label={REPLY.heading}>
      <ul>{list.map((r) => (
        <li key={r.says + r.act.verb}>
          <button type="button" className="reply" disabled={doing} aria-describedby={notes.length ? id : undefined} onClick={() => void commit(r.act, undefined, after(v, r.act))}><q>{typeset(r.says)}</q></button>
          {/* A no is heard better with a reason, and the reasons open at once. */}
          {r.act.verb === 'refuse' && r.form.parts.includes('why') && <button type="button" className="why" disabled={doing} aria-label={REPLY.whyNot} onClick={() => doIt(v, r.form, { about: r.act.about!, to: r.act.to })}>{REPLY.why}</button>}
        </li>
      ))}</ul>
      {notes.length > 0 && <p className="note" id={id}>{notes.join(' ')}</p>}
    </div>
  );
}

/** A figure is never without its source. */
export function Figure<T>({ v, claim, children }: { v: View; claim: Claim<T>; children: ReactNode }) {
  return <p className="figure"><span>{children}</span> <small>{source(v, claim)}</small></p>;
}
export const stockWords = (s: Stock, c: Claim<number>): string => STOCK[s].of(c.value);

/** What an act takes, if that is worth saying: a moment in a talk is not. */
export const priceOf = (v: View, f: Form): string | null =>
  isBreath(f.costs) || (f.costs <= 0 && f.verb !== 'order') || f.verb === 'wait' ? null : price(v, f.costs, { explained: false, visit: f.verb === 'see', field: v.scene.kind === 'field', whose: f.to.length === 1 ? nameOf(v, f.to[0]) : undefined });

/** Does it at once if nothing is left to choose, otherwise opens the sentence. `about` is what the player came from. */
export function doIt(v: View, f: Form, known: Parameters<typeof begin>[1] = {}): void {
  if (f.verb === 'wait' && (f.untils?.length ?? 0) > 1) { openLeaf({ kind: 'wait' }); return; }
  // Whoever comes from a matter goes there about that matter, and has nothing left to say first.
  const d = begin(f, known), settled = isBare(f) || (goes(f) && lacks(f, d) === null && (f.about.length === 0 || !isOpen(d, 'about')));
  if (settled) { const act = toAct(v, f, d); void commit(act, undefined, after(v, act)); return; }
  const who = known.to?.[0];
  openLeaf({ kind: 'sentence', form: keyOf(f), draft: draftKey(f, who, known.about), with: known });
}
/** On the map, whoever you speak to stays before you, because the talk goes on there. */
export const after = (v: View, a: Act): Leaf | undefined =>
  v.scene.kind === 'map' && !SILENT.has(a.verb) && a.venue !== 'letter' && a.to.length === 1 ? { kind: 'person', id: a.to[0]! } : undefined;
/** An order ends the talk: whoever got it goes and does it. */
const SILENT = new Set<Act['verb']>(['go', 'see', 'wait', 'call', 'order']);

/** What can be done, as a list. With `to` it stands in a talk with these people, and the words are shorter. */
export function Doables({ v, forms, known, to }: { v: View; forms: readonly Form[]; known?: Parameters<typeof begin>[1]; to?: readonly PersonId[] }) {
  const list = doables(v, forms);
  if (list.length === 0) return null;
  const short = to ? list.map((d) => shortOf(v, d.form, to)) : [];
  // What is so of everything in the list is said once.
  const prices = list.map((d) => (d.form.blocked ? null : priceOf(v, d.form))), same = list.length > 2 && prices[0] !== null && prices.every((p) => p === prices[0]) ? prices[0]! : null;
  return (
    <>
    <ul className={to ? 'verbs two' : 'verbs'}>
      {list.map((d, i) => {
        const brief = short[i] !== undefined && short.indexOf(short[i]) === short.lastIndexOf(short[i]) ? short[i] : undefined;
        return <Verb key={keyOf(d.form) + d.label} v={v} form={d.form} name={brief ?? d.label} full={brief && to!.length === 1 && / (him|her)( |$)/.test(brief) ? `${brief}, ${nameOf(v, to![0])}` : undefined} known={known} quiet={same !== null} />;
      })}
    </ul>
    {same && <p className="note">{EACH(same)}</p>}
    </>
  );
}
/** The same, but a long list is a list again: what is left out is one press away. `out` is how it ends, and always stands there. */
export function Folded({ v, forms, out = [], known, to }: { v: View; forms: readonly Form[]; out?: readonly Form[]; known?: Parameters<typeof begin>[1]; to: readonly PersonId[] }) {
  const [more, setMore] = useState(false), many = forms.length + out.length > VERBS_AT_REST + 2, fold = many && !more;
  return (
    <>
      <Doables v={v} forms={fold ? [...forms.slice(0, VERBS_AT_REST - out.length), ...out] : [...forms, ...out]} known={known} to={to} />
      {many && <button type="button" className="word" aria-expanded={!fold} onClick={() => setMore(!more)}>{more ? COMPANY.less : COMPANY.more}</button>}
    </>
  );
}
function Verb({ v, form, name, full, known, quiet }: { quiet: boolean; v: View; form: Form; name: string; full: string | undefined; known: Parameters<typeof begin>[1] | undefined }) {
  const id = useId(), doing = usePage((p) => p.doing !== null);
  const takes = quiet ? null : priceOf(v, form);
  if (form.blocked) {
    return <li className="blocked"><b>{name}</b> <span>{form.blocked.text}{form.blocked.who ? ` ${sayer(v, form.blocked.who)}` : ''}</span></li>;
  }
  const notes = [takes, ...(isBare(form) || goes(form) ? (form.also ?? []).map((l) => (l.who ? `${nameOf(v, l.who)}: "${l.text}"` : l.text)) : [])].filter(Boolean);
  return (
    <li className={notes.length ? 'noted' : ''}>
      <button type="button" className="verb" aria-label={full} aria-describedby={notes.length ? id : undefined} disabled={doing} onClick={() => doIt(v, form, known)}>{name}</button>
      {notes.length > 0 && <small id={id}>{notes.join(' ')}</small>}
    </li>
  );
}
/** Two that read alike are one to whoever reads them. The first stays. */
export const unlike = <T,>(of: readonly T[], says: (x: T) => string): T[] => { const seen = new Set<string>(); return of.filter((x) => { const s = says(x); return !seen.has(s) && !!seen.add(s); }); };
export const sayer = (v: View, who: PersonId): string => `So says ${nameOf(v, who)}.`;

/** The act itself, as a deed on a thing that can be pressed. */
export function Commit({ act, draft, children, name, then, describedBy, blocked }: { act: () => Act; draft?: string; children: ReactNode; name?: string; then?: Leaf; describedBy?: string; blocked?: boolean }) {
  const doing = usePage((p) => p.doing !== null);
  return (
    <button type="button" className="commit" aria-label={name} aria-describedby={describedBy} disabled={doing || blocked} onClick={() => void commit(act(), draft, then)}>{children}</button>
  );
}
export const nearestWord = (v: View, who: PersonId | null): string | null => (who ? MATTER.nearest(nameOf(v, who)) : null);
