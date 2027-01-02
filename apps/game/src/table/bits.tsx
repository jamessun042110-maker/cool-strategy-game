/** Small pieces that many screens use: a line somebody says, a figure with its source, a list of things to do. */
import { plain } from '../plainly.ts';
import { useId, useState, type ReactNode } from 'react';
import type { Act, Claim, Form, Line, PersonId, Stock, View } from '@holds/contracts';
import { begin, draftKey, isBare, isBreath, isOpen, keyOf, lacks, toAct } from '../game/draft.ts';
import { addNote, commit, openLeaf, useDesk, usePage } from '../game/store.ts';
import type { Leaf, NoteLine } from '../game/types.ts';
import { NOTES_TO_A_LINE, VERBS_AT_REST } from '../numbers.ts';
import { goes } from './find.ts';
import { answersOf, draftOf, exampleOf, warningOf, type Answer } from './preview.ts';
import { doables, nameOf, names, onDay, postOf, shortOf, source, typeset } from '../say.ts';
import { COMPANY, EACH, FOLLOWS, GUESS, MATTER, NOTE, NOTES, PRICE, REPLY, STOCK, TALK, WHY, WHY_NAMES, cap, price } from '../words.ts';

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

/** What you can answer to what was just said, where there is no talk round it: under a letter, or under a line on the map. */
export function Replies({ v, line, letter = false }: { v: View; line: Line | undefined; letter?: boolean }) {
  const list = letter ? answersOf(v, line, (a) => a.venue === 'letter') : answersOf(v, line, () => false);
  if (list.length === 0) return null;
  const f = list[0]!.form, hearers = (f?.seenBy ?? []).filter((p) => !list[0]!.act.to.includes(p));
  const notes = f?.venue === 'letter' ? (f.also ?? []).filter((l) => !l.who).map((l) => l.text) : hearers.length > 0 ? [PRICE.also(names(v, hearers), hearers.length)] : [];
  return <div className="replies" role="group" aria-label={REPLY.heading}><Rows v={v} answers={list} />{notes.length > 0 && <p className="note">{notes.join(' ')}</p>}</div>;
}
/**
 * Answers and questions as rows. Where the page says what you do, a press lays the whole sentence there, to be said as it is or changed.
 * Where the sentence itself stands there, one press says it.
 */
export function Rows({ v, answers }: { v: View; answers: readonly Answer[] }) {
  const doing = usePage((p) => p.doing !== null), id = useId();
  if (answers.length === 0) return null;
  return (
    <ul className="rows">
      {answers.map((a, i) => {
        const beside = a.follows ?? (a.says && a.form ? small(priceOf(v, a.form)) : ''), reason = a.says === null && a.act.verb === 'refuse' && a.form?.parts.includes('why') ? a.form : null;
        return (
          <li key={`${a.says}${a.whole}${i}`}>
            <button type="button" className="row" disabled={doing} aria-describedby={beside ? `${id}${i}` : undefined} onClick={() => (a.says && a.form && a.follows === null ? take(v, a, a.form) : void commit(a.act, undefined, after(v, a.act)))}>{a.says ? <b>{typeset(a.says)}</b> : <q>{typeset(a.whole)}</q>}{beside && <small id={`${id}${i}`}>{typeset(beside)}</small>}{warningOf(a.form, a.act) && <small className="warns">{typeset(warningOf(a.form, a.act)!)}</small>}</button>
            {reason && <button type="button" className="why" disabled={doing} aria-label={REPLY.whyNot} onClick={() => doIt(v, reason, draftOf(a.act))}>{REPLY.why}</button>}
          </li>
        );
      })}
    </ul>
  );
}
/** A question, a walk and whatever leaves nothing to choose is done at once. Everything else lies there first. */
function take(v: View, a: Answer, form: Form): void {
  if (a.act.verb === 'ask' || a.act.verb === 'see' || a.act.verb === 'wait' || isBare(form)) void commit(a.act, undefined, after(v, a.act));
  else openLeaf({ kind: 'sentence', form: keyOf(form), draft: `answer|${a.says}`, with: draftOf(a.act) });
}
/** Everything else you could say, each thing under its plain name, with one example in real words beside it. */
export function Examples({ v, forms, known, to }: { v: View; forms: readonly Form[]; known?: Parameters<typeof begin>[1]; to?: readonly PersonId[] }) {
  const doing = usePage((p) => p.doing !== null), list = doables(v, forms), short = to ? list.map((d) => shortOf(v, d.form, to)) : [];
  if (list.length === 0) return null;
  return (
    <ul className="rows">
      {list.map((d, i) => {
        const brief = short[i] !== undefined && short.indexOf(short[i]) === short.lastIndexOf(short[i]) ? short[i] : d.label, example = exampleOf(v, d.form, to ?? []), beside = [FOLLOWS[d.form.verb] ?? null, priceOf(v, d.form)].filter(Boolean).map((s) => small(s)).join(', ');
        if (d.form.blocked) return <li key={keyOf(d.form) + d.label} className="blocked"><b>{brief}</b> <span>{d.form.blocked.text}{d.form.blocked.who ? ` ${sayer(v, d.form.blocked.who)}` : ''}</span></li>;
        return <li key={keyOf(d.form) + d.label}><button type="button" className="row" disabled={doing} onClick={() => doIt(v, d.form, known)}><b>{brief}</b>{example ? <small> <q>{typeset(example)}</q></small> : beside && <small>{beside}</small>}</button></li>;
      })}
    </ul>
  );
}
/** Where you go from here, and how it ends. */
export function Ways({ v, forms, known, to }: { v: View; forms: readonly Form[]; known?: Parameters<typeof begin>[1] | undefined; to: readonly PersonId[] }) {
  const doing = usePage((p) => p.doing !== null);
  return <>{doables(v, forms).map(({ form, label }) => {
    const name = form.to.length === 1 && to.includes(form.to[0]!) ? shortOf(v, form, to) : label, beside = small(priceOf(v, form));
    return form.blocked ? <span key={keyOf(form) + label} className="blocked"><b>{name}</b> {form.blocked.text}</span> : <span key={keyOf(form) + label} className="way"><button type="button" className="verb" disabled={doing} onClick={() => doIt(v, form, known)}>{name}</button>{beside && <small>{beside}</small>}</span>;
  })}</>;
}

/** A figure is never without its source. */
export function Figure<T>({ v, claim, children }: { v: View; claim: Claim<T>; children: ReactNode }) {
  return <p className="figure"><span>{children}</span> <small>{source(v, claim)}</small></p>;
}
export const stockWords = (s: Stock, c: Claim<number>): string => STOCK[s].of(c.value);

/** A price beside a few words, without its capital and its stop. */
export const small = (s: string | null): string => (s ? s.charAt(0).toLowerCase() + s.slice(1).replace(/\.$/, '') : '');
/** What an act takes, if that is worth saying: a moment in a talk is not. */
export const priceOf = (v: View, f: Form): string | null =>
  isBreath(f.costs) || (f.costs <= 0 && f.verb !== 'order') || f.verb === 'wait' ? null : price(v, f.costs, { explained: false, visit: f.verb === 'see', field: v.scene.kind === 'field', whose: f.to.length === 1 ? nameOf(v, f.to[0]) : undefined });

/** Does it at once if nothing is left to choose, otherwise opens the sentence. `about` is what the player came from. */
export function doIt(v: View, f: Form, known: Parameters<typeof begin>[1] = {}): void {
  if (f.verb === 'wait' && (f.untils?.length ?? 0) > 1) { openLeaf({ kind: 'wait' }); return; }
  // Whoever comes from a matter goes there about that matter, and has nothing left to say first.
  const d = begin(f, known), settled = isBare(f) || (goes(f) && lacks(f, d) === null && (f.about.length === 0 || !isOpen(d, 'about')));
  if (settled) { const act = toAct(v, f, d); if (!warningOf(f, act)) { void commit(act, undefined, after(v, act)); return; } }
  const who = known.to?.[0];
  openLeaf({ kind: 'sentence', form: keyOf(f), draft: draftKey(f, who, known.about), with: known });
}
/** On the map, whoever you speak to stays before you, because the talk goes on there. */
export const after = (v: View, a: Act): Leaf | undefined => plain(v).answers?.length ? undefined :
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
