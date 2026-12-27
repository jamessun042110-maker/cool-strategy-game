/** The sentence builder. It draws itself from one form and gives one act. No verb has code of its own. */
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { Aim, Form, Gap, Goal, PersonId, PhrasePart, Phrased, PlaceId, Ref, Sentence, Stock, View } from '@holds/contracts';
import {
  TELL_ME, aimsFor, begin, byWhens, clear, explained, findForm, isOpen, isTold, keyOf, leftTo, mattersFor, mayStayOpen, mend, needs, notsFor, offers, price as priceOf, rideOf, same, sameGoal, toAct, toggleGoal, unsaid, type Piece,
} from '../game/draft.ts';
import { closeLeaf, commit, dropDraft, nextAct, putDraft, sealGuess, takesPointing, useDesk, usePage, useView } from '../game/store.ts';
import type { Draft, Leaf } from '../game/types.ts';
import { GUESS_LONG, WATCH } from '../numbers.ts';
import { aimOf, face, labelOf, nameOf, names, phrase as phraseTo, placeOf, source, typeset } from '../say.ts';
import { COMMITS, GUESS, PRICE, REPLY, SAY, SEND_IT, WHOM, cap, leftWords, makesDearer, pieceOf, price, when } from '../words.ts';
import { isFixed, reads, wholeOf } from '../read.ts';
import { Said, after, sayer, stockWords } from './bits.tsx';
import { dyeOf } from './Hands.tsx';
import { LeafSheet } from './Leaf.tsx';

const GUESSED = new Set(['promise', 'swear', 'threaten', 'refuse', 'judge', 'appoint', 'dismiss', 'share', 'yield']);
const BRIEFING: readonly Piece[] = ['doNot', 'ifThen', 'why'];

export function SentenceLeaf({ leaf }: { leaf: Extract<Leaf, { kind: 'sentence' }> }) {
  const v = useView(), form = findForm(v, leaf.form);
  // The world may have taken the form away while the sentence lay on the table.
  if (!form) return <LeafSheet heading={SAY.gone}><p>{SAY.goneWhy}</p></LeafSheet>;
  return <Builder key={leaf.draft + keyOf(form)} v={v} form={form} leaf={leaf} />;
}

function Builder({ v, form, leaf }: { v: View; form: Form; leaf: Extract<Leaf, { kind: 'sentence' }> }) {
  const desk = useDesk(), doing = usePage((p) => p.doing !== null), sent = usePage((p) => p.sent);
  const stored = desk.drafts[leaf.draft];
  const start = useMemo(() => mend(v, form, stored ? { ...stored, ...leaf.with } : begin(form, leaf.with ?? {})), [v, form]);  // eslint-disable-line
  const [d, setD] = useState(start.draft), [went] = useState(start.went);
  const past = useRef<Draft[]>([]);
  const [open, setOpen] = useState<Piece | null>(() => ((form.fits?.length ?? 0) > 0 && !start.draft.aim && !start.draft.about ? null : needs(form, start.draft) ?? (form.verb === 'refuse' && offers(form, 'why') && isOpen(start.draft, 'why') ? 'why' : null)));
  const lines = useId(), text = useRef<HTMLDivElement>(null), list = useRef<HTMLDivElement>(null);
  const focusList = useRef(false);

  const change = (to: Draft) => {
    // A ban that no longer fits what is to be done falls away with it.
    const next = to.parts.doNot && !notsFor(form, to).some((n) => same(n, to.parts.doNot)) ? clear(to, 'doNot') : to;
    past.current.push(d); setD(next); putDraft(leaf.draft, next);
  };
  const undo = () => { const b = past.current.pop(); if (!b) return; setD(b); if (past.current.length === 0 && !stored) dropDraft(leaf.draft); else putDraft(leaf.draft, b); };
  const back = (p: Piece) => requestAnimationFrame(() => text.current?.querySelector<HTMLElement>(`[data-piece="${p}"]`)?.focus());
  /** After a choice the list closes, unless something still has to be chosen. */
  const pick = (p: Piece, next: Draft, stay = false) => {
    change(next);
    if (stay) return;
    const must = needs(form, next);
    setOpen(must && must !== p ? must : null);
    back(p);
  };
  // A face, a place or a notice that is pressed while the sentence is open goes into it.
  useEffect(() => takesPointing((r) => {
    const at = open && takes(form, open, r) ? open : (['to', 'about', 'at'] as const).find((p) => takes(form, p, r));
    if (!at) return false;
    pick(at, at === 'to' ? { ...d, to: [r as PersonId] } : at === 'at' ? { ...d, parts: { ...d.parts, at: r as PlaceId } } : { ...d, about: r });
    return true;
  }));
  useEffect(() => {
    if (!focusList.current || !list.current) return;
    focusList.current = false;
    (list.current.querySelector<HTMLElement>('[aria-pressed="true"]') ?? list.current.querySelector<HTMLElement>('button, input'))?.focus();
  }, [open]);
  useEffect(() => {
    const on = (e: globalThis.KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !(e.target as Element).matches('input, textarea')) { e.preventDefault(); undo(); } };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  });

  const must = needs(form, d), cost = priceOf(form, d), full = explained(d), told = isTold(form);
  const show = v.can.find((f) => f.verb === 'show' && !f.blocked);
  const act = () => toAct(v, form, d);
  // A letter is answered with their letter in sight, and a word with the last word.
  const said = v.scene.kind === 'meeting' ? v.scene.said.filter((l) => form.venue !== 'letter' || (l.who !== null && form.to.includes(l.who))) : [], last = said[said.length - 1];
  const one = d.to?.length === 1 ? d.to[0]! : form.to.length === 1 ? form.to[0]! : null, they = (one && face(v, one)?.they) || 'he', whom = WHOM[they];
  const who = one ? nameOf(v, one) : d.to?.length ? names(v, d.to) : null;
  // The sentence is always a whole one. Only what has to be said stands in it as a gap, and everything else that could be said stands below.
  const parts = reads(v, form, d, (p) => p === must), missing = parts.find((x) => x.piece === must)?.text.trim().replace(/[.!?]$/, '');
  const could = must ? { left: [], forbid: false, more: [] } : unsaid(form, d), [more, setMore] = useState(false);
  const deed = form.venue === 'letter' ? SEND_IT : COMMITS[form.verb](form.seenBy.length);
  const others = form.seenBy.filter((p) => !(d.to ?? []).includes(p));
  const press = (p: Piece) => (e: { detail: number }) => { focusList.current = e.detail === 0; setOpen(open === p ? null : p); };
  const fits = told && !d.aim && !d.about ? (form.fits ?? []) : [];

  return (
    <LeafSheet heading={told && who ? SAY.heading(who) : labelOf(v, d.to?.length ? { ...form, to: d.to } : form)} sub={told ? (others.length > 0 ? SAY.hear(names(v, others), others.length) : SAY.nobodyHears) : undefined} wide={told || form.goals ? 'one' : undefined} close={null} footer={(
      <>
        <button type="button" className="commit" aria-label={who ? `${deed}, ${who}` : deed} aria-describedby={lines} disabled={doing || must !== null || !!form.blocked} onClick={() => { const a = act(); void commit(a, leaf.draft, after(v, a)); }}>{deed}</button>
        <div className="price" id={lines}>{must ? <p className="must">{SAY.mustChoose(missing ? missing.charAt(0).toLowerCase() + missing.slice(1) : pieceOf(form.verb, must).open)}</p> : <Lines v={v} form={form} d={d} cost={cost} full={full} sent={sent} left={could.left.length} they={they} />}</div>
        <div className="aside">
          {show && form.verb !== 'show' && !d.shown && must === null && (
            <button type="button" className="verb" disabled={doing} onClick={() => { putDraft(leaf.draft, { ...d, shown: true }); void commit({ ...toAct(v, show, { parts: {}, to: show.to }), to: show.to, about: d.to?.[0] ?? null, say: act().say, give: act().give, want: act().want }, undefined, leaf); }}>{SAY.show}</button>
          )}
          {past.current.length > 0 && <button type="button" className="verb" onClick={undo}>{SAY.undo}</button>}
          <button type="button" className="verb" onClick={closeLeaf}>{SAY.away}</button>
        </div>
      </>
    )}>
      {last && <div className="heard"><Said v={v} line={last} keep={false} /></div>}
      <div className="saying" style={dyeOf(v, one)}>
        {went.map((p) => <p key={p} className="note">{PRICE.went(pieceOf(form.verb, p).open)}</p>)}
        {d.shown && <p className="note">{PRICE.seen}</p>}
        <div className="sentence" ref={text}>
          {parts.map((x, i) => {
            const p = x.piece, next = parts[i + 1];
            // A stop or a comma belongs to the piece before it, so that no line begins with one.
            if (p === null) { const before = parts[i - 1]; return <span key={i}>{typeset(before?.piece && !isFixed(form, before.piece) ? x.text.replace(STOPS, '') : x.text)}</span>; }
            if (isFixed(form, p)) return <span key={p}>{typeset(x.text)}</span>;
            const sign = next?.piece === null ? STOPS.exec(next.text)?.[0] : undefined;
            return (
              <button key={p} type="button" data-piece={p} className={`piece${x.open ? ' open' : ''}${open === p ? ' now' : ''}`} aria-expanded={open === p}
                aria-label={x.open ? `${x.text.trim()}, ${SAY.open.toLowerCase()}` : `${x.text.trim()}, ${pieceOf(form.verb, p).name.toLowerCase()}`}
                onClick={press(p)} onKeyDown={(e) => { if (e.key === 'Backspace' && mayStayOpen(form, p)) { e.preventDefault(); change(clear(d, p)); } }}>
                <span className="words">{typeset(x.text)}</span>{sign && <span aria-hidden="true">{sign}</span>}
              </button>
            );
          })}
        </div>
        {told && !must && (could.left.length > 0 || d.aim === 'decide-yourself') && who && (
          <div className="left" role="group" aria-label={SAY.left(who)}>
            <h3>{d.aim === 'decide-yourself' ? SAY.all(who) : SAY.left(who)}</h3>
            {could.left.map(([p, say]) => <button key={p} type="button" data-piece={p} className={`gap-word${open === p ? ' now' : ''}`} aria-expanded={open === p} onClick={press(p)}>{leftWords(say, they)}</button>)}
          </div>
        )}
        {(could.forbid || could.more.length > 0) && (
          <div className="could">
            {!told && could.more.length > 0 && <h3>{SAY.add}</h3>}
            {could.forbid && <button type="button" data-piece="doNot" className="word" aria-expanded={open === 'doNot'} onClick={press('doNot')}>{SAY.forbid(whom)}</button>}
            {told && could.more.length > 0 && !more && <button type="button" className="word" onClick={() => setMore(true)}>{SAY.more}</button>}
            {(!told || more) && could.more.map((p) => <button key={p} type="button" data-piece={p} className="word" aria-expanded={open === p} onClick={press(p)}>{cap(pieceOf(form.verb, p).open)}</button>)}
          </div>
        )}
        {GUESSED.has(form.verb) && v.now > 7 * 1440 && <Guess about={form.to[0] ?? null} />}
      </div>
      {fits.length > 0 && open !== 'aim' ? (
        <div className="values fits" ref={list} role="group" aria-label={pieceOf(form.verb, 'aim').ask} onKeyDown={(e) => walk(e, () => back('aim'))}>
          {fits.slice(0, 5).map(({ say, because }) => { const next = drafted(d, say); return <Option key={wholeOf(v, form, next)} on={false} say={wholeOf(v, form, next)} beside={`${because.who ? `${nameOf(v, because.who)}: ` : ''}${because.text}`} onPick={() => { change(next); setOpen(needs(form, next)); }} />; })}
          <Option on={false} say={SAY.else} beside={SAY.point} onPick={() => { focusList.current = true; setOpen('aim'); }} />
        </div>
      ) : open && (
        <div className={`values${SHORT_LIST.includes(open) ? ' cols' : ''}`} ref={list} role="group" aria-label={pieceOf(form.verb, open).ask} onKeyDown={(e) => walk(e, () => { setOpen(null); back(open); })}>
          {(!told || !could.left.some(([p]) => p === open)) && <h3>{pieceOf(form.verb, open).ask}</h3>}
          {BRIEFING.includes(open) && !full && form.full !== null && form.full > form.costs && <p className="note">{makesDearer(v, form.full)}</p>}
          <Values v={v} form={form} d={d} p={open} pick={pick} />
          {mayStayOpen(form, open) && open !== must && !(told && open === 'about' && !gapped(d)) && (
            <Option on={isOpen(d, open)} say={told && open !== 'doNot' ? SAY.leave(whom) : SAY.out} beside={told && one ? form.leaves?.[one]?.[open as Gap]?.text : undefined} onPick={() => { change(clear(d, open)); setOpen(null); back(open); }} />
          )}
        </div>
      )}
    </LeafSheet>
  );
}
/** These have many short values, and stand beside each other. */
const SHORT_LIST: readonly Piece[] = ['aim', 'about', 'at', 'by', 'to'];
/** Whether what it is about is a decision that may be left to them. */
const gapped = (d: Draft): boolean => leftTo(d, (p) => p === 'about').length > 0;
/** A whole sentence that was offered, as if every piece of it had been picked. */
const drafted = (d: Draft, { aim, about, left: _, ...parts }: Sentence): Draft => ({
  ...d, aim, ...(about ? { about } : {}),
  parts: Object.fromEntries(Object.entries(parts).filter(([p, x]) => x !== null && !(p === 'means' && !Object.values(parts.means.stock).some(Boolean) && parts.means.bands.length + parts.means.people.length === 0))) as Draft['parts'],
});
const STOPS = /^[.,:!?]/;
/** Whether something you can point at has a place in this piece. */
const takes = (f: Form, p: Piece, r: Ref): boolean =>
  !isFixed(f, p) && offers(f, p) && (p === 'to' ? (f.to as Ref[]).includes(r) : p === 'about' ? f.about.includes(r) : p === 'at' && r.startsWith('l:'));

/** Arrows move in the list, a letter jumps, Escape goes back to the piece. */
function walk(e: KeyboardEvent<HTMLDivElement>, leave: () => void): void {
  if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); leave(); return; }
  if ((e.target as Element).matches('input')) return;
  const all = [...e.currentTarget.querySelectorAll<HTMLElement>('button')], at = all.indexOf(document.activeElement as HTMLElement);
  const to = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? at + 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? at - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : null;
  if (to !== null) { e.preventDefault(); all[(to + all.length) % all.length]?.focus(); return; }
  if (/^[a-z]$/i.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
    const next = [...all.slice(at + 1), ...all.slice(0, at + 1)].find((b) => b.textContent!.trim().toLowerCase().startsWith(e.key.toLowerCase()));
    if (next) { e.preventDefault(); e.stopPropagation(); next.focus(); }
  }
}

type Pick = (p: Piece, next: Draft, stay?: boolean) => void;
function Values({ v, form: f, d, p, pick }: { v: View; form: Form; d: Draft; p: Piece; pick: Pick }) {
  // Whoever hears it is "you" in the lists as well.
  const phrase = (w: View, part: PhrasePart, value: Phrased): string => phraseTo(w, part, value, d.to);
  const part = (more: Partial<Draft['parts']>): Draft => ({ ...d, parts: { ...d.parts, ...more } });
  /** What was picked is pressed a second time to leave the piece open again. */
  const again = (on: boolean, next: Draft) => (on && mayStayOpen(f, p) ? pick(p, clear(d, p), true) : pick(p, next));
  switch (p) {
    case 'to': {
      const most = f.upTo ?? 1, chosen = d.to ?? [];
      const toggle = (id: PersonId) => (most === 1 ? pick(p, { ...d, to: [id] }) : pick(p, { ...d, to: chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id].slice(-most) }, true));
      return <>{f.to.map((id) => <Option key={id} on={chosen.includes(id)} say={nameOf(v, id)} beside={f.arrives?.[id] ? `${cap(PRICE.thereOn(when(v.now, f.arrives[id]!.value)))}. ${source(v, f.arrives[id]!)}` : undefined} onPick={() => toggle(id)} />)}</>;
    }
    case 'aim': return <>{aimsFor(f, d).map((a: Aim) => <Option key={a} on={d.aim === a} say={d.about ? wholeOf(v, f, { ...d, aim: a, parts: {} }) : aimOf(v, a, false)} onPick={() => again(d.aim === a, { ...d, aim: a })} />)}</>;
    case 'about': return <>{mattersFor(f, d).map((r: Ref) => <Option key={r} on={d.about === r} say={isTold(f) && d.aim ? wholeOf(v, f, { ...d, about: r, parts: {} }) : phrase(v, 'about', r)} onPick={() => again(d.about === r, { ...d, about: r })} />)}</>;
    case 'claim': return <>{f.goals!.claim!.map((g) => <Option key={JSON.stringify(g)} on={same(d.claims, g)} say={phrase(v, 'claim', g)} beside={toldOf(v, g)} onPick={() => pick(p, { ...d, claims: g })} />)}</>;
    case 'give': case 'want': return (
      <>
        {f.verb === 'judge' && p === 'want' && <Option on={d.want?.length === 0} say={REPLY.free(judged(v, f, d) === d.to?.[0] ? null : nameOf(v, judged(v, f, d)))} onPick={() => pick(p, { ...d, want: [] })} />}
        {f.goals![p]!.map((g) => {
          const mine = d[p]?.find((x) => sameGoal(x, g));
          return (
            <Option key={JSON.stringify(g)} on={!!mine} say={phrase(v, p, mine ?? g)} onPick={() => pick(p, toggleGoal(d, p, g), true)}>
              {mine && g.what?.startsWith('s:') && g.n !== undefined && <Amount say={SAY.amount(nameOf(v, g.what), g.n)} most={g.n} n={mine.n ?? g.n} set={(n) => pick(p, { ...d, [p]: d[p]!.map((x) => (x === mine ? { ...x, n } : x)) }, true)} />}
            </Option>
          );
        })}
        {(d[p]?.length ?? 0) >= 3 && <p className="note">{SAY.pickedAll}</p>}
      </>
    );
    case 'at': return <>{[...v.places].sort((a, b) => a.name.localeCompare(b.name, 'en')).map((x) => <Option key={x.id} on={d.parts.at === x.id} say={phrase(v, 'at', x.id as PlaceId)} onPick={() => again(d.parts.at === x.id, part({ at: x.id }))} />)}</>;
    case 'by': return <>{byWhens(v).map((m) => <Option key={m} on={d.parts.by === m} say={phrase(v, 'by', m)} beside={v.strip.find((s) => s.at === m)?.label.text} onPick={() => again(d.parts.by === m, part({ by: m }))} />)}</>;
    case 'means': return <><Means v={v} f={f} d={d} set={(means) => pick(p, part({ means }), true)} /></>;
    case 'doNot': return <>{notsFor(f, d).map((n) => <Option key={JSON.stringify(n)} on={same(d.parts.doNot, n)} say={phrase(v, 'doNot', n)} onPick={() => again(same(d.parts.doNot, n), part({ doNot: n }))} />)}</>;
    case 'ifThen': {
      const signs = f.goals!.sign!, first = d.parts.ifThen;
      const choose = (sign: Goal, then: Aim, stay: boolean) => pick(p, part({ ifThen: { sign, then } }), stay);
      return (
        <>
          {signs.map((s) => <Option key={JSON.stringify(s)} on={same(first?.sign, s)} say={`If ${phrase(v, 'claim', s)}`} onPick={() => (same(first?.sign, s) ? pick(p, clear(d, p), true) : choose(s, first?.then ?? f.aims[0]!, true))} />)}
          {first && <><h4>{SAY.thenDo}</h4>{f.aims.map((a) => <Option key={a} on={first.then === a} say={`${SAY.thenDo.toLowerCase()} ${aimOf(v, a, false)}`} onPick={() => choose(first.sign, a, false)} />)}</>}
        </>
      );
    }
    case 'tellMe': return <>{TELL_ME.map((t) => <Option key={t} on={d.parts.tellMe === t} say={phrase(v, 'tellMe', t)} onPick={() => again(d.parts.tellMe === t, part({ tellMe: t }))} />)}</>;
    case 'why': return <>{f.goals!.why!.map((w) => <Option key={JSON.stringify(w)} on={same(d.parts.why, w)} say={phrase(v, 'why', w)} onPick={() => again(same(d.parts.why, w), part({ why: w }))} />)}</>;
    case 'until': return <>{f.untils!.map((u) => <Option key={JSON.stringify(u)} on={same(d.until, u)} say={phrase(v, 'until', u)} onPick={() => again(same(d.until, u), { ...d, until: u })} />)}</>;
  }
}
function Option({ on, say, beside, onPick, children }: { on: boolean; say: string; beside?: string | undefined; onPick: () => void; children?: ReactNode }) {
  const id = useId();
  return (
    <div className="option">
      <button type="button" className={on ? 'on' : ''} aria-pressed={on} aria-describedby={beside ? id : undefined} onClick={onPick}>{cap(say)}</button>
      {beside && <small id={id}>{beside}</small>}{children}
    </div>
  );
}
/** Whoever is judged: the one it is about, or the one it is said to. */
const judged = (v: View, f: Form, d: Draft): PersonId | undefined => [d.about, f.about[0], d.to?.[0]].find((r): r is PersonId => !!r && r.startsWith('p:') && r !== v.me.id);
function Amount({ say, most, n, set }: { say: string; most: number; n: number; set: (n: number) => void }) {
  return <label className="amount">{say} <input type="number" min={1} max={most} value={n} aria-label={say} onChange={(e) => set(Math.max(1, Math.min(most, Math.round(Number(e.target.value)) || 1)))} /></label>;
}
function Means({ v, f, d, set }: { v: View; f: Form; d: Draft; set: (m: NonNullable<Draft['parts']['means']>) => void }) {
  const most = f.means!, m = d.parts.means ?? { stock: {}, bands: [], people: [] };
  const stocks = (['grain', 'silver', 'hands'] as Stock[]).filter((s) => (most.stock[s] ?? 0) > 0);
  return (
    <>
      {stocks.map((s) => {
        const c = v.stocks[s], say = SAY.amount(nameOf(v, `s:${s}`), most.stock[s]!);
        return (
          <div className="option" key={s}>
            <label className="amount">{say} <input type="number" min={0} max={most.stock[s]} value={m.stock[s] ?? 0} aria-label={say} onChange={(e) => set({ ...m, stock: { ...m.stock, [s]: Math.max(0, Math.min(most.stock[s]!, Math.round(Number(e.target.value)) || 0)) } })} /></label>
            {c && <small>{stockWords(s, c)}. {source(v, c)}</small>}
          </div>
        );
      })}
      {most.bands.map((b) => <Option key={b} on={m.bands.includes(b)} say={nameOf(v, b)} onPick={() => set({ ...m, bands: m.bands.includes(b) ? m.bands.filter((x) => x !== b) : [...m.bands, b] })} />)}
      {most.people.map((b) => <Option key={b} on={m.people.includes(b)} say={nameOf(v, b)} onPick={() => set({ ...m, people: m.people.includes(b) ? m.people.filter((x) => x !== b) : [...m.people, b] })} />)}
    </>
  );
}
/** What the View says about a claim, so that nobody tells an untruth by mistake. About yourself there is nothing to say. */
function toldOf(v: View, g: Goal): string | undefined {
  if (g.who === v.me.id) return undefined;
  if (g.that === 'holds' && g.what?.startsWith('s:') && placeOf(g.who) === placeOf(typeof v.at === 'string' ? v.at : '')) {
    const c = v.stocks[g.what.slice(2) as Stock];
    if (c) return `${stockWords(g.what.slice(2) as Stock, c)}. ${source(v, c)}`;
  }
  const said = [...v.meanwhile, ...v.people.flatMap((p) => p.heard), ...v.matters.map((m) => m.line)].find((l) => l.fact !== null && (l.fact === g.what || l.fact === g.who));
  return said ? `${said.who ? `${nameOf(v, said.who)}: ` : ''}"${said.text}"` : SAY.nobodyTold;
}

/** Only what is certain: time, what leaves you, who hears. Never how anybody will take it. */
function Lines({ v, form: f, d, cost, full, sent, left, they }: { v: View; form: Form; d: Draft; cost: number; full: boolean; sent: readonly string[]; left: number; they: 'he' | 'she' }) {
  const ride = rideOf(v, f, sent, d), ledger = usePage((p) => p.ledger);
  const to = d.to?.[0], there = to ? f.arrives?.[to] : undefined;
  const hearers = f.seenBy.filter((p) => !(d.to ?? []).includes(p));
  const visit = f.verb === 'see' && cost >= WATCH / 2;
  const beside = visit ? (d.to ?? []).slice(1) : [];
  const out: string[] = [price(v, cost, { explained: full, visit, field: v.scene.kind === 'field', whose: to && nameOf(v, to), company: beside.length > 0 ? PRICE.company(names(v, beside), beside.length) : undefined })];
  if (f.verb === 'judge') {
    if (d.want?.length === 0) out.push(PRICE.spared);
    const it = judged(v, f, d);
    // To judge somebody unheard is allowed, and it is said before it is done.
    if (it && !ledger.some((l) => l.who === it)) out.push(PRICE.unheard(nameOf(v, it)));
  }
  if (there) out.push(`${cap(PRICE.thereOn(when(v.now, there.value)))}. ${source(v, there)}`);
  // The rules may have said it already, and then they know better.
  const said = (f.also ?? []).some((l) => l.key.startsWith('also.rider'));
  if (ride.needs && !said) out.push(ride.along ? PRICE.along : PRICE.rider(ride.back ? when(v.now, ride.back) : null, ride.left));
  const speaks = !['go', 'see', 'wait'].includes(f.verb) && f.venue !== 'letter';
  if (isTold(f)) out.push(SAY.then(they, left));
  else if (speaks && f.to.length > 0) out.push(hearers.length === 0 ? PRICE.nobodyElse : PRICE.also(names(v, hearers), hearers.length));
  if (f.verb === 'appoint' && d.about?.startsWith('j:warden')) out.push(PRICE.reign);
  return (
    <>
      <p>{out.join(' ')}</p>
      {(f.also ?? []).map((l) => <p key={l.key + l.text}>{l.who ? <>{nameOf(v, l.who)}: <q>{l.text}</q></> : l.text}</p>)}
      {f.blocked && <p className="must">{f.blocked.text} {f.blocked.who ? sayer(v, f.blocked.who) : ''}</p>}
    </>
  );
}
function Guess({ about }: { about: PersonId | null }) {
  const guess = useDesk().guesses.find((g) => g.act === nextAct());
  const [open, setOpen] = useState(false), [text, setText] = useState('');
  if (guess) return <p className="note">{GUESS.sealed}</p>;
  if (!open) return <button type="button" className="word dark" onClick={() => setOpen(true)}>{GUESS.open}</button>;
  return (
    <div className="guess">
      <label>{GUESS.ask}<textarea rows={2} maxLength={GUESS_LONG} value={text} onChange={(e) => setText(e.target.value)} /></label>
      <button type="button" className="verb" disabled={text.trim() === ''} onClick={() => sealGuess(about, text.trim())}>{GUESS.seal}</button>
      <button type="button" className="verb" onClick={() => setOpen(false)}>{GUESS.shut}</button>
    </div>
  );
}
