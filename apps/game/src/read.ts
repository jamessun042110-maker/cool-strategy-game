/** A sentence as it is read aloud: from the pieces that were picked, or from an act that was done. */
import type { Act, Form, Phrased, View } from '@holds/contracts';
import { PIECES, isOpen, offers, type Piece } from './game/draft.ts';
import type { Draft } from './game/types.ts';
import { aimOf, names, phrase } from './say.ts';
import { READS, READS_JUDGE, READS_REQUEST, READS_WISH, and } from './words.ts';

export const SENTENCES: readonly Piece[] = ['doNot', 'ifThen', 'tellMe', 'why'];
export const isPiece = (t: Token): t is Piece => (PIECES as readonly string[]).includes(t);

/** What a filled piece says. */
export function wordsFor(v: View, d: Draft, p: Piece): string {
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

export type Token = string | Piece;
/** The running text as words and pieces. */
export function tokens(f: Form): Token[] {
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


/** Deeds that are not words, so nothing of them stands in a talk. */
const SILENT = new Set<Act['verb']>(['go', 'wait', 'see', 'seat', 'name', 'stand', 'ride', 'send-rider', 'loose', 'break-off']);
/** What you said, whole and without the gaps, to stand above the answer. Null: it was a deed. */
export function spoken(v: View, a: Act): string | null {
  if (SILENT.has(a.verb)) return null;
  const s = a.say;
  const f: Form = {
    verb: a.verb, at: a.at, venue: a.venue, to: a.to, upTo: a.to.length, about: a.about ? [a.about] : s?.about ? [s.about] : [], aims: s ? [s.aim] : [], costs: 0, full: null, seenBy: [],
    parts: s ? (['at', 'by', 'means', 'doNot', 'ifThen', 'tellMe', 'why'] as const).filter((p) => s[p] !== null && !s.left.includes(p)) : [],
    goals: { give: a.give, want: a.want, ...(a.claims ? { claim: [a.claims] } : {}), ...(s?.ifThen ? { sign: [s.ifThen.sign] } : {}), ...(s?.why ? { why: [s.why] } : {}) },
    ...(s?.doNot ? { nots: [s.doNot] } : {}), ...(s ? { means: s.means } : {}), ...(a.until !== null ? { untils: [a.until] } : {}),
  };
  const d: Draft = {
    to: a.to, parts: s ? Object.fromEntries(f.parts.map((p) => [p, s[p as 'at']])) : {}, give: a.give, want: a.want, until: a.until,
    ...(s ? { aim: s.aim } : {}), ...(f.about[0] ? { about: f.about[0] } : {}), ...(a.claims ? { claims: a.claims } : {}),
  };
  const text = tokens(f).map((t) => (isPiece(t) ? (isOpen(d, t) ? '' : wordsFor(v, d, t)) : t)).join('');
  return text.replace(/\s+/g, ' ').replace(/ ([.,:?])/g, '$1').replace(/([.?])\1+/g, '$1').trim();
}
