/** A sentence as it is read aloud, from the pieces that were picked or from an act that was done. Voice knows how the leader talks. */
import type { Act, Form, PersonId, Sentence, View } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { speaker, type Spoken } from '@holds/voice';
import { PIECES, isOpen, offers, toAct, type Piece } from './game/draft.ts';
import type { Draft } from './game/types.ts';
import { names } from './say.ts';
import { cap, pieceOf } from './words.ts';

const speech = speaker(content.lines);
/** In these the matter is known to everybody who listens, and only what is given and wanted is said. */
const KNOWN = new Set<Act['verb']>(['offer', 'promise', 'swear', 'threaten', 'share', 'yield']);
const plain = (a: Act): Act => (KNOWN.has(a.verb) ? { ...a, about: null, say: a.say && { ...a.say, about: null } } : a);

/** One value and no way to leave it out: it is part of the sentence and nothing to press. */
export const isFixed = (f: Form, p: Piece): boolean =>
  (p === 'aim' && f.aims.length === 1 && !f.parts.includes('aim')) || (p === 'to' && (f.to.length === 1 || (f.upTo ?? 1) >= f.to.length)) || (p === 'about' && f.about.length <= 1 && !f.parts.includes('about'));

/** The sentence as a row of parts. What is still missing reads along: "what I get for it". */
export function reads(v: View, f: Form, d: Draft): Spoken[] {
  const gaps = PIECES.filter((p) => offers(f, p) && isOpen(d, p)), noAim = isOpen(d, 'aim') && f.aims.length > 0;
  // Without an aim there is no sentence to hang the other parts on, so the first one stands in and is shown as missing.
  const act = toAct(v, f, noAim ? { ...d, aim: f.aims[0]! } : d), out = speech(v, isFixed(f, 'about') ? plain(act) : act, gaps).map((x) => (noAim && x.piece === 'aim' ? { ...x, text: pieceOf(f.verb, 'aim').open, open: true } : x));
  // Nobody is spoken to as "the man they caught". Where somebody else could be chosen, the name stands there all the same.
  return offers(f, 'to') && !isFixed(f, 'to') && !out.some((x) => x.piece === 'to') ? [{ piece: 'to', text: cap(names(v, d.to ?? [])), open: false }, { piece: null, text: ': ', open: false }, ...out] : out;
}

/** Deeds that are not words, so nothing of them stands in a talk. */
const SILENT = new Set<Act['verb']>(['go', 'wait', 'see', 'seat', 'name', 'stand', 'ride', 'send-rider', 'loose', 'break-off']);
/** What you said, whole and without the gaps, to stand above the answer. Null: it was a deed. */
export const spoken = (v: View, a: Act): string | null => (SILENT.has(a.verb) ? null : speech(v, plain(a)).map((x) => x.text).join(''));
/** What somebody was told to do, as it was said to them. */
export const toldTo = (v: View, to: PersonId | null, s: Sentence): string =>
  speech(v, { by: v.me.id, verb: 'order', to: to ? [to] : [], at: 'l:nowhere', venue: 'hall', before: [], about: s.about, say: s, give: [], want: [], until: null }).map((x) => x.text).join('');
