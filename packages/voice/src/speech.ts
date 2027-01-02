/**
 * What the leader says, whole: a frame from content/lines/phrase/frames.json and the parts that were chosen. Every other person in the game talks,
 * so the sentence that is put together by clicking has to sound like somebody who speaks to the person in front of them.
 */
import type { Act, Goal, VoiceLine } from '@holds/contracts';
import { index } from './lines.ts';
import type { Lines } from './lines.ts';
import { eyes, means, parts } from './phrase.ts';
import type { Seen } from './phrase.ts';
import { sentence, words } from './words.ts';
import type { Eyes, Words } from './words.ts';

export type Piece = 'to' | 'aim' | 'about' | 'claim' | 'give' | 'want' | 'at' | 'by' | 'means' | 'until' | 'doNot' | 'ifThen' | 'tellMe' | 'why';
/** A stretch of the sentence. With a piece it can be pressed. An open piece reads as what is missing: "what I get for it". */
export interface Spoken { piece: Piece | null; text: string; open: boolean }
/** `open` are the pieces that could still be filled. Without them it is the finished sentence, and `speech(...).map((x) => x.text).join('')` is what was said. */
export type Speech = (v: Seen, act: Act, open?: readonly Piece[]) => Spoken[];

export const speaker = (lines: readonly VoiceLine[]): Speech => { const of = speechWith(index(lines)); return (v, act, open) => of(eyes(v, act.to), act, open); };

const SENTENCES: readonly Piece[] = ['doNot', 'ifThen', 'tellMe', 'why'];
/** Whatever a frame does not name follows before its end, in this order. */
const REST: readonly Piece[] = ['to', 'aim', 'about', 'claim', 'give', 'want', 'at', 'by', 'means', 'until'];

/** Chosen for the rules and not said aloud, if the frame does not say it. */
const SILENT: ReadonlySet<Piece> = new Set<Piece>(['to', 'aim', 'about']);

/** What the heads of the families ask on the first morning: what this leader wants to be warden for. */
const WHAT_FOR = 'f:what-for';
const HARD: ReadonlySet<Goal['that']> = new Set<Goal['that']>(['dies', 'pays', 'is-away', 'loses']);

/** `e.i` is whoever speaks, `e.you` the one person they speak to. */
export function speechWith(lines: Lines): (e: Eyes, act: Act, open?: readonly Piece[]) => Spoken[] {
  const w = words(lines), part = parts(lines);

  return (e, act, open = []) => {
    const { say, verb } = act, creed = [act.about, say?.about, act.claims?.what].includes(WHAT_FOR);
    const text = (p: Piece): string => {
      switch (p) {
        case 'to': return whom();
        case 'aim': return !say || !aims ? '' : say.about || open.includes('about') || !w.has(`phrase.bare.${say.aim}`) ? w.aim(say.aim, say.about, e) : w.say(`phrase.bare.${say.aim}`);
        case 'about': return about();
        case 'claim': return act.claims ? w.goal(act.claims, creed ? { ...e, as: 'creed' } : e) : '';
        case 'give': return all(w, act.give, creed ? { ...e, as: 'creed' } : verb === 'judge' ? { ...e, as: 'judged' } : verb === 'threaten' ? e : { ...e, as: 'gift' }, verb === 'judge' ? act.about : null);
        case 'want': return all(w, act.want, verb === 'judge' ? { ...e, as: 'judged' } : e, act.give.at(-1)?.who ?? (verb === 'judge' ? act.about : null));
        case 'until': return act.until === null ? '' : part(e, 'until', act.until);
        case 'at': return say?.at ? w.at(say.at, e) : '';
        case 'by': return say && say.by !== null ? part(e, 'by', say.by) : '';
        case 'means': { const m = say?.means; return m && (m.people.length > 0 || m.bands.length > 0 || Object.values(m.stock).some((n) => n)) ? means(w, m, e, say.aim) : ''; }
        case 'doNot': case 'ifThen': case 'tellMe': case 'why': return say?.[p] ? part(e, p, say[p]) : '';
      }
    };
    /** Spoken to by name, also if they are the only one there. "The man they caught" is no name. */
    const whom = (): string => {
      const names = act.to.map((x) => e.name(x) ?? '');
      if (verb === 'see') { const last = names.pop() ?? ''; return names.length > 0 ? w.say('phrase.and', { all: names.join(', '), last }) : last; }
      return names.length > 3 ? sentence(w.say('thing.everybody')) : names.filter((x) => /^\p{Lu}/u.test(x)).join(', ');
    };
    const about = (): string => {
      const ref = say?.about ?? act.about ?? (verb === 'judge' ? act.to[0] : null);
      if (!ref || (verb === 'refuse' && /^you\b/.test(w.name(ref, e))) || (verb === 'tell' && act.claims?.what === ref)) return '';
      if (say && (aims || verb === 'call')) return w.task(say.aim, ref, e).slice(w.aim(say.aim, ref, e).length + 1);
      if (verb === 'call') return w.say('phrase.for', { what: w.name(ref, e) });
      return verb === 'see' || verb === 'tell' || verb === 'refuse' ? w.say('phrase.about', { what: w.name(ref, e) })
        : verb === 'ask' ? (ref === e.you ? w.say('phrase.about', { what: w.subject(ref, e).slots.self! }) : w.about(ref, e)) : w.name(ref, e);
    };
    /** A person is found guilty or not. A quarrel is decided. */
    const judged = (): string => {
      const whom = act.about ?? act.to[0], all = [...act.give, ...act.want];
      if (!whom?.startsWith('p:') || open.includes('give') || open.includes('want')) return 'judge';
      return all.length === 0 ? 'judge.free' : all.every((g) => g.who === whom && !g.not && HARD.has(g.that)) ? 'judge.guilty' : 'judge';
    };
    const kind = verb === 'ask' && (say || open.includes('aim')) ? 'ask.request' : verb === 'order' && (act.want.length > 0 || open.includes('want')) ? 'order.wish'
      : verb === 'offer' && !open.includes('want') && act.want.length === 0 ? 'offer.give' : verb === 'offer' && !open.includes('give') && act.give.length === 0 ? 'offer.want'
      : verb === 'threaten' && !open.includes('want') && act.want.length === 0 ? 'threaten.give'
      : creed && (verb === 'promise' || verb === 'tell') ? `${verb}.what-for` : verb === 'judge' ? judged() : verb;
    const frame = lines.of(`phrase.frame.${kind}`)[0]?.line.text ?? '', named = new Set([...frame.matchAll(/\{(\w+)\}/g)].map((m) => m[1] as Piece));
    // An offer has a sentence only for its day, and nobody hears what the aim of it is.
    const aims = named.has('aim') || open.includes('aim');
    const has = (p: Piece): boolean => text(p) !== '' || (open.includes(p) && !(p === 'to' && act.to.length > 0)), one = (p: Piece): Spoken => {
      const own = text(p);
      return { piece: p, text: own || w.say(w.has(`phrase.gap.${verb}.${p}`) ? `phrase.gap.${verb}.${p}` : `phrase.gap.${p}`), open: own === '' };
    };

    const out: Spoken[] = [], put = (x: Spoken): void => { if (x.text) out.push(x); };
    const fixed = (t: string): void => put({ piece: null, text: t, open: false });
    // Two brackets deep is enough: "[{to}, ][{give}]". A bracket whose pieces are neither filled nor open falls away.
    for (const group of frame.split(/(\[[^\]]*\])/)) {
      const inner = group.startsWith('[') ? group.slice(1, -1) : group, inside = [...inner.matchAll(/\{(\w+)\}/g)].map((m) => m[1] as Piece);
      if (group.startsWith('[') && !inside.some(has)) continue;
      for (const t of inner.split(/(\{\w+\})/)) if (/^\{\w+\}$/.test(t)) { if (has(t.slice(1, -1) as Piece)) put(one(t.slice(1, -1) as Piece)); } else fixed(t);
    }
    const rest = REST.filter((p) => !named.has(p) && has(p) && (open.includes(p) || !SILENT.has(p)));
    if (rest.length > 0) {
      const last = out.at(-1), end = last && last.piece === null ? /[.!?][^{}]*$/.exec(last.text)?.[0] ?? '' : '';
      if (last && end) last.text = last.text.slice(0, last.text.length - end.length);
      for (const p of rest) { fixed(' '); put(one(p)); }
      fixed(end);
    }
    for (const p of SENTENCES) if (has(p)) { fixed(' '); put(one(p)); }
    return tidy(out);
  };
}
/** "You get the far bank and forty sacks": whoever and whatever stays the same is said once. */
function all(w: Words, goals: Goal[], e: Eyes, of: string | null = null): string {
  const said = goals.map((g) => {
    const text = w.goal(g, e), { slots, form } = w.subject(g.who, e), name = slots.who as string;
    // "This is my word on Marroc: he pays." "Marroc is asked, and he stays alive."
    return g.who === of && form === 0 && text.startsWith(name + ' ') ? slots.he + text.slice(name.length) : text;
  });
  const out: string[] = [];
  goals.forEach((g, k) => {
    const text = said[k] as string, before = goals[k - 1], { who, he } = w.subject(g.who, e).slots, start = [text.startsWith(`${who} `) ? who : he, ''].join(' ');
    if (!before || before.who !== g.who || !text.startsWith(start) || !(said[k - 1] as string).startsWith(start)) { out.push(text); return; }
    const [rest, last] = [text.slice(start.length), (said[k - 1] as string).slice(start.length)], verb = rest.split(' ')[0] as string;
    out.push(before.that === g.that && !g.not && !before.not && verb === last.split(' ')[0] ? rest.slice(verb.length + 1) : rest);
  });
  const last = out.pop() ?? '';
  return out.length > 0 ? w.say('phrase.and', { all: out.join(', '), last }) : last;
}

/** What falls away leaves no comma behind, and every sentence begins with a capital. */
function tidy(parts: Spoken[]): Spoken[] {
  let before = '';
  for (const [k, x] of parts.entries()) {
    const last = parts[k - 1];
    if (last && /[,:] $/.test(before) && /^[.!?]/.test(x.text)) last.text = last.text.replace(/[,:] $/, '');
    if (/^$|[,:] $/.test(before)) x.text = x.text.replace(/^, (?:and |or )?/, '');
    if (before === '' || /[.!?] ?$/.test(before)) x.text = x.text.replace(/^ /, before.endsWith(' ') ? '' : ' ').replace(/^( ?)(\S)/, (_, gap: string, c: string) => gap + sentence(c));
    before = (before + x.text).slice(-4);
  }
  return parts.filter((x) => x.text !== '');
}
