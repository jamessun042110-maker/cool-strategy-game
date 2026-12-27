/** The sentence builder. It draws itself from one form and gives one act. No verb has code of its own. */
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { Aim, Form, Goal, PersonId, Phrased, PlaceId, Ref, Stock, View } from '@holds/contracts';
import {
  PIECES, TELL_ME, begin, byWhens, clear, explained, findForm, isOpen, keyOf, lacks, mayStayOpen, mend, offers, price as priceOf, rideOf, same, sameGoal, toAct, toggleGoal, type Piece,
} from '../game/draft.ts';
import { closeLeaf, commit, dropDraft, nextAct, putDraft, sealGuess, useDesk, usePage, useView } from '../game/store.ts';
import type { Draft, Leaf } from '../game/types.ts';
import { GUESS_LONG, WATCH } from '../numbers.ts';
import { aimOf, labelOf, nameOf, names, phrase, placeOf, source } from '../say.ts';
import { COMMITS, GUESS, LEFT_OPEN, PRICE, READS, READS_JUDGE, READS_REQUEST, READS_WISH, SAY, SEND_IT, and, cap, leftOpen, makesDearer, pieceOf, price, when } from '../words.ts';
import { Said, after, sayer, stockWords } from './bits.tsx';
import { LeafSheet } from './Leaf.tsx';

const GUESSED = new Set(['promise', 'swear', 'threaten', 'refuse', 'judge', 'appoint', 'dismiss', 'share', 'yield']);
const SENTENCES: readonly Piece[] = ['doNot', 'ifThen', 'tellMe', 'why'];
const BRIEFING: readonly Piece[] = ['doNot', 'ifThen', 'why'];

/** What a filled piece says. */
function wordsFor(v: View, d: Draft, p: Piece): string {
  const say = (part: Parameters<typeof phrase>[1], x: Phrased) => phrase(v, part, x);
  switch (p) {
    case 'to': return names(v, d.to ?? []);
    case 'aim': return aimOf(v, d.aim!, !!d.about);
    case 'about': return say('about', d.about!);
    case 'claim': return say('claim', d.claims!);
    case 'give': case 'want': return and((d[p] ?? []).map((g) => say(p, g)));
    case 'until': return say('until', d.until!);
    default: return say(p, d.parts[p] as Phrased);
  }
}

type Token = string | Piece;
/** The running text as words and pieces. */
function tokens(f: Form): Token[] {
  const wish = f.verb === 'order' && offers(f, 'want');
  const text = wish ? READS_WISH : f.verb === 'judge' && !offers(f, 'want') ? READS_JUDGE : f.verb === 'ask' && offers(f, 'aim') ? READS_REQUEST : READS[f.verb];
  const out: Token[] = [];
  const has = (p: string) => offers(f, p as Piece) || (p === 'aim' && f.aims.length === 1);
  for (const group of text.split(/(\[[^\]]*\])/)) {
    const optional = group.startsWith('['), inner = optional ? group.slice(1, -1) : group;
    const inside = [...inner.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!);
    if (optional && !inside.some(has)) continue;
    for (const t of inner.split(/(\{\w+\})/)) if (t) out.push(/^\{\w+\}$/.test(t) && (PIECES as readonly string[]).includes(t.slice(1, -1)) ? (t.slice(1, -1) as Piece) : t);
  }
  const named = new Set(out);
  for (const p of PIECES) if (!named.has(p) && !SENTENCES.includes(p) && p !== 'until' && p !== 'about' && offers(f, p)) out.push(' ', p);
  out.push('. ');
  for (const p of SENTENCES) if (offers(f, p)) out.push(p, ' ');
  return out;
}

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
  const [open, setOpen] = useState<Piece | null>(() => lacks(form, start.draft) ?? PIECES.find((p) => offers(form, p) && isOpen(start.draft, p) && !SENTENCES.includes(p)) ?? null);
  const lines = useId(), text = useRef<HTMLDivElement>(null), list = useRef<HTMLDivElement>(null);
  const focusList = useRef(false);

  const change = (next: Draft) => { past.current.push(d); setD(next); putDraft(leaf.draft, next); };
  const undo = () => { const b = past.current.pop(); if (!b) return; setD(b); if (past.current.length === 0 && !stored) dropDraft(leaf.draft); else putDraft(leaf.draft, b); };
  const back = (p: Piece) => requestAnimationFrame(() => text.current?.querySelector<HTMLElement>(`[data-piece="${p}"]`)?.focus());
  /** After a choice the list closes, unless something still has to be chosen. */
  const pick = (p: Piece, next: Draft, stay = false) => {
    change(next);
    if (stay) return;
    const must = lacks(form, next);
    setOpen(must && must !== p ? must : null);
    back(p);
  };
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

  // More than two things to choose need the list beside the sentence. One or two have room above it.
  const broad = PIECES.filter((p) => offers(form, p) && !isFixed(form, p)).length > 2 || !!form.goals;
  const must = lacks(form, d), cost = priceOf(form, d), full = explained(d);
  const show = v.can.find((f) => f.verb === 'show' && !f.blocked);
  const act = () => toAct(v, form, d);
  // A letter is answered with their letter in sight, and a word with the last word.
  const said = v.scene.kind === 'meeting' ? v.scene.said.filter((l) => form.venue !== 'letter' || (l.who !== null && form.to.includes(l.who))) : [], last = said[said.length - 1];
  const who = form.to.length === 1 ? nameOf(v, form.to[0]) : d.to?.length ? names(v, d.to) : null;
  const deed = form.venue === 'letter' ? SEND_IT : COMMITS[form.verb](form.seenBy.length);

  return (
    <LeafSheet heading={labelOf(v, form)} wide={!broad ? undefined : open ? 'two' : 'one'} close={null} footer={(
      <>
        <button type="button" className="commit" aria-label={who ? `${deed}, ${who}` : deed} aria-describedby={lines} disabled={doing || must !== null || !!form.blocked} onClick={() => void commit(act(), leaf.draft, after(v, form))}>{deed}</button>
        <div className="price" id={lines}>{must ? <p className="must">{SAY.mustChoose(form.verb, must)}</p> : <Lines v={v} form={form} d={d} cost={cost} full={full} sent={sent} />}</div>
        <div className="aside">
          {show && form.verb !== 'show' && !d.shown && must === null && (
            <button type="button" className="verb" disabled={doing} onClick={() => { putDraft(leaf.draft, { ...d, shown: true }); void commit({ ...toAct(v, show, { parts: {}, to: show.to }), to: show.to, about: d.to?.[0] ?? null, say: act().say, give: act().give, want: act().want }, undefined, leaf); }}>{SAY.show}</button>
          )}
          <button type="button" className="verb" disabled={past.current.length === 0} onClick={undo}>{SAY.undo}</button>
          <button type="button" className="verb" onClick={closeLeaf}>{SAY.away}</button>
        </div>
      </>
    )}>
      {last && <div className="heard"><Said v={v} line={last} keep={false} /></div>}
      <div className="saying">
      {went.map((p) => <p key={p} className="note">{PRICE.went(pieceOf(form.verb, p).open)}</p>)}
      {d.shown && <p className="note">{PRICE.seen}</p>}
      <div className="sentence" ref={text}>
        {tokens(form).map((t, i, all) => {
          // A stop or a comma belongs to the piece before it, so that no line begins with one.
          if (!isPiece(t)) return <span key={i}>{i > 0 && isPiece(all[i - 1]!) && !isFixed(form, all[i - 1] as Piece) ? t.replace(/^[.,:]/, '') : t}</span>;
          const p = t;
          if (isFixed(form, p)) return <span key={p}>{isOpen(d, p) ? '' : i === 0 ? cap(wordsFor(v, d, p)) : wordsFor(v, d, p)}</span>;
          const empty = isOpen(d, p), sign = /^[.,:]/.exec(all[i + 1] ?? '')?.[0];
          return (
            <button key={p} type="button" data-piece={p} className={`piece${empty ? ' open' : ''}${open === p ? ' now' : ''}`} aria-expanded={open === p}
              aria-label={empty ? leftOpen(form.verb, p) : `${pieceOf(form.verb, p).name}: ${wordsFor(v, d, p)}`}
              onClick={(e) => { focusList.current = e.detail === 0; setOpen(open === p ? null : p); }}
              onKeyDown={(e) => { if (e.key === 'Backspace' && mayStayOpen(form, p)) { e.preventDefault(); change(clear(d, p)); } }}>
              <span className="words">{empty ? pieceOf(form.verb, p).open : wordsFor(v, d, p)}</span>{sign && <span aria-hidden="true">{sign}</span>}
            </button>
          );
        })}
      </div>
      {GUESSED.has(form.verb) && v.now > 7 * 1440 && <Guess about={form.to[0] ?? null} />}
      </div>
      {open && (
        <div className="values" ref={list} role="group" aria-label={pieceOf(form.verb, open).ask} onKeyDown={(e) => walk(e, () => { setOpen(null); back(open); })}>
          <h3>{pieceOf(form.verb, open).ask}</h3>
          {BRIEFING.includes(open) && !full && form.full !== null && form.full > form.costs && <p className="note">{makesDearer(v, form.full)}</p>}
          <Values v={v} form={form} d={d} p={open} pick={pick} />
        </div>
      )}
    </LeafSheet>
  );
}
const isPiece = (t: Token): t is Piece => (PIECES as readonly string[]).includes(t);
/** One value and no way to leave it out: it is part of the sentence and nothing to press. */
const isFixed = (f: Form, p: Piece): boolean =>
  (p === 'aim' && f.aims.length === 1 && !f.parts.includes('aim')) || (p === 'to' && (f.to.length === 1 || (f.upTo ?? 1) >= f.to.length)) || (p === 'about' && f.about.length <= 1 && !f.parts.includes('about'));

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
  const part = (more: Partial<Draft['parts']>): Draft => ({ ...d, parts: { ...d.parts, ...more } });
  const leave = mayStayOpen(f, p) && <Option on={isOpen(d, p)} say={LEFT_OPEN} onPick={() => pick(p, clear(d, p))} />;
  switch (p) {
    case 'to': {
      const most = f.upTo ?? 1, chosen = d.to ?? [];
      const toggle = (id: PersonId) => (most === 1 ? pick(p, { ...d, to: [id] }) : pick(p, { ...d, to: chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id].slice(-most) }, true));
      return <>{f.to.map((id) => <Option key={id} on={chosen.includes(id)} say={nameOf(v, id)} beside={f.arrives?.[id] ? `${cap(PRICE.thereOn(when(v.now, f.arrives[id]!.value)))}. ${source(v, f.arrives[id]!)}` : undefined} onPick={() => toggle(id)} />)}</>;
    }
    case 'aim': return <>{leave}{f.aims.map((a: Aim) => <Option key={a} on={d.aim === a} say={aimOf(v, a, false)} onPick={() => pick(p, { ...d, aim: a })} />)}</>;
    case 'about': return <>{leave}{f.about.map((r: Ref) => <Option key={r} on={d.about === r} say={phrase(v, 'about', r)} onPick={() => pick(p, { ...d, about: r })} />)}</>;
    case 'claim': return <>{f.goals!.claim!.map((g) => <Option key={JSON.stringify(g)} on={same(d.claims, g)} say={phrase(v, 'claim', g)} beside={toldOf(v, g)} onPick={() => pick(p, { ...d, claims: g })} />)}</>;
    case 'give': case 'want': return (
      <>
        {leave}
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
    case 'at': return <>{leave}{[...v.places].sort((a, b) => a.name.localeCompare(b.name, 'en')).map((x) => <Option key={x.id} on={d.parts.at === x.id} say={phrase(v, 'at', x.id as PlaceId)} onPick={() => pick(p, part({ at: x.id }))} />)}</>;
    case 'by': return <>{leave}{byWhens(v).map((m) => <Option key={m} on={d.parts.by === m} say={phrase(v, 'by', m)} beside={v.strip.find((s) => s.at === m)?.label.text} onPick={() => pick(p, part({ by: m }))} />)}</>;
    case 'means': return <>{leave}<Means v={v} f={f} d={d} set={(means) => pick(p, part({ means }), true)} /></>;
    case 'doNot': return <>{leave}{f.nots!.map((n) => <Option key={JSON.stringify(n)} on={same(d.parts.doNot, n)} say={phrase(v, 'doNot', n)} onPick={() => pick(p, part({ doNot: n }))} />)}</>;
    case 'ifThen': {
      const signs = f.goals!.sign!, first = d.parts.ifThen;
      const choose = (sign: Goal, then: Aim, stay: boolean) => pick(p, part({ ifThen: { sign, then } }), stay);
      return (
        <>
          {leave}
          {signs.map((s) => <Option key={JSON.stringify(s)} on={same(first?.sign, s)} say={`If ${phrase(v, 'claim', s)}`} onPick={() => choose(s, first?.then ?? f.aims[0]!, true)} />)}
          {first && <><h4>{SAY.thenDo}</h4>{f.aims.map((a) => <Option key={a} on={first.then === a} say={`${SAY.thenDo.toLowerCase()} ${aimOf(v, a, false)}`} onPick={() => choose(first.sign, a, false)} />)}</>}
        </>
      );
    }
    case 'tellMe': return <>{leave}{TELL_ME.map((t) => <Option key={t} on={d.parts.tellMe === t} say={phrase(v, 'tellMe', t)} onPick={() => pick(p, part({ tellMe: t }))} />)}</>;
    case 'why': return <>{leave}{f.goals!.why!.map((w) => <Option key={JSON.stringify(w)} on={same(d.parts.why, w)} say={phrase(v, 'why', w)} onPick={() => pick(p, part({ why: w }))} />)}</>;
    case 'until': return <>{leave}{f.untils!.map((u) => <Option key={JSON.stringify(u)} on={same(d.until, u)} say={phrase(v, 'until', u)} onPick={() => pick(p, { ...d, until: u })} />)}</>;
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
function Lines({ v, form: f, d, cost, full, sent }: { v: View; form: Form; d: Draft; cost: number; full: boolean; sent: readonly string[] }) {
  const ride = rideOf(v, f, sent, d);
  const to = d.to?.[0], there = to ? f.arrives?.[to] : undefined;
  const hearers = f.seenBy.filter((p) => !(d.to ?? []).includes(p));
  const visit = f.verb === 'see' && cost >= WATCH / 2;
  const beside = visit ? (d.to ?? []).slice(1) : [];
  const out: string[] = [price(v, cost, { explained: full, visit, field: v.scene.kind === 'field', whose: to && nameOf(v, to), company: beside.length > 0 ? PRICE.company(names(v, beside), beside.length) : undefined })];
  if (f.verb === 'judge' && offers(f, 'want') && isOpen(d, 'want')) out.push(PRICE.spared);
  if (there) out.push(`${cap(PRICE.thereOn(when(v.now, there.value)))}. ${source(v, there)}`);
  // The rules may have said it already, and then they know better.
  const said = (f.also ?? []).some((l) => l.key.startsWith('also.rider'));
  if (ride.needs && !said) out.push(ride.along ? PRICE.along : PRICE.rider(ride.back ? when(v.now, ride.back) : null, ride.left));
  const speaks = !['go', 'see', 'wait'].includes(f.verb) && f.venue !== 'letter';
  if (speaks && f.to.length > 0) out.push(hearers.length === 0 ? PRICE.nobodyElse : PRICE.also(names(v, hearers), hearers.length));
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
