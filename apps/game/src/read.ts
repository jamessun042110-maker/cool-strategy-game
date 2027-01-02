/** A sentence as it is read aloud, from the pieces that were picked or from an act that was done. Voice knows how the leader talks. */
import type { Act, Form, Line, PersonId, PhrasePart, Sentence, View } from '@holds/contracts';
import { content, steppe } from '@holds/contracts/content';
import { MONGOLIA } from './which.ts';
import { speaker, type Spoken } from '@holds/voice';
import { PIECES, isGate, isOpen, notsFor, offers, toAct, type Piece } from './game/draft.ts';
import type { Draft } from './game/types.ts';
import { nameOf, names, onDay, phrase } from './say.ts';
import { HANDS, REPLY, SAY, cap, pieceOf } from './words.ts';

const speaks = speaker(MONGOLIA ? steppe.lines : content.lines);
/** Voice's sentence. With a gate the *where* is where they sleep once they are in, and that is a sentence of its own. */
export function speech(v: View, a: Act, gaps?: readonly Piece[]): Spoken[] {
  const out = speaks(v, a, gaps), i = a.say?.aim === 'open' && isGate(a.say.about ?? a.about) ? out.findIndex((x) => x.piece === 'at' && !x.open) : -1;
  if (i < 0) return out;
  const at = out.splice(i, 1)[0]!;
  if (out[i - 1]?.piece === null && out[i - 1]!.text.trim() === '') out.splice(i - 1, 1);
  const end = out.findIndex((x, n) => n >= i - 1 && x.piece === null && /[.!]/.test(x.text));
  out.splice(end < 0 ? out.length : end + 1, 0, { piece: null, text: ' ', open: false }, { ...at, text: SAY.sleep(at.text.trim()) });
  return out;
}
/** In these the matter is known to everybody who listens, and only what is given and wanted is said. What somebody wants to be warden for has words of its own. */
const KNOWN = new Set<Act['verb']>(['offer', 'promise', 'swear', 'threaten', 'share', 'yield']);
const plain = (a: Act): Act => (KNOWN.has(a.verb) && a.about !== 'f:what-for' ? { ...a, about: null, say: a.say && { ...a.say, about: null } } : a);

/** One value and no way to leave it out: it is part of the sentence and nothing to press. */
export const isFixed = (f: Form, p: Piece): boolean =>
  (p === 'aim' && f.aims.length === 1 && !f.parts.includes('aim')) || (p === 'to' && (f.to.length === 1 || (f.upTo ?? 1) >= f.to.length)) || (p === 'about' && f.about.length <= 1 && !f.parts.includes('about'));

/** The sentence as a row of parts. What is still missing reads along: "what I get for it". */
export function reads(v: View, f: Form, d: Draft, shown: (p: Piece) => boolean = () => true): Spoken[] {
  const gaps = PIECES.filter((p) => offers(f, p) && isOpen(d, p) && shown(p) && !(p === 'doNot' && notsFor(f, d).length === 0)), noAim = isOpen(d, 'aim') && f.aims.length > 0;
  // Without an aim there is no sentence to hang the other parts on, so the first one stands in and is shown as missing.
  const act = toAct(v, f, noAim ? { ...d, aim: f.aims[0]! } : d), out = speech(v, isFixed(f, 'about') ? plain(act) : act, gaps).map((x): Spoken => (noAim && x.piece === 'aim' ? { ...x, text: pieceOf(f.verb, 'aim').open, open: true }
    // Nothing is taken: that is said as well.
    : f.verb === 'judge' && x.open && (x.piece === 'want' || x.piece === 'give') ? (x.piece === 'want' && d.want ? { ...x, text: goesFree(v, act), open: false } : { ...x, text: cap(pieceOf('judge', x.piece).open) }) : x));
  // Nobody is spoken to as "the man they caught". Where somebody else could be chosen, the name stands there all the same.
  return offers(f, 'to') && !isFixed(f, 'to') && !out.some((x) => x.piece === 'to') ? [{ piece: 'to', text: cap(names(v, d.to ?? [])), open: false }, { piece: null, text: ': ', open: false }, ...out] : out;
}

/** The whole sentence with nothing open in it and without a name before it, as it stands in a list: "Open the gate." */
export const wholeOf = (v: View, f: Form, d: Draft): string =>
  cap(reads(v, f, d, () => false).filter((x) => x.piece !== 'to').map((x) => x.text).join('').replace(/^[\s,:]+/, '')).replace(/[.!]?$/, '.');

/** Deeds that are not words, so nothing of them stands in a talk. */
const SILENT = new Set<Act['verb']>(['go', 'wait', 'see', 'seat', 'name', 'stand', 'ride', 'send-rider', 'loose', 'break-off']);
/** What you said, whole and without the gaps, to stand above the answer. Null: it was a deed. */
export function spoken(v: View, a: Act): string | null {
  if (SILENT.has(a.verb)) return null;
  if (a.verb === 'promise' && a.give.length === 0 && a.want.length === 0) return REPLY.yes(names(v, a.to));
  // To a question about it "no" is enough, and so is what they wanted to know.
  const known = (a.verb === 'refuse' || (a.verb === 'tell' && a.claims)) && lastOf(v, a.to)?.fact === a.about ? { ...a, about: null, say: a.say && { ...a.say, about: null } } : plain(a);
  return speech(v, known).map((x) => x.text).join('') + (a.verb === 'judge' && a.want.length === 0 ? ` ${goesFree(v, a)}.` : '');
}
const goesFree = (v: View, a: Act): string => REPLY.free(a.about && a.to.includes(a.about as PersonId) ? null : nameOf(v, a.about));
/** The last thing one of them said to you. */
const lastOf = (v: View, of: readonly PersonId[]): Line | undefined => [...(v.scene.kind === 'meeting' ? v.scene.said : v.meanwhile), ...(v.woken ? [v.woken.news] : [])].filter((l) => l.who !== null && of.includes(l.who)).at(-1);
/** An order that comes back: your words, those of them that they say they did, those they have not said a word about, those they went against, and theirs. */
export interface Hand { how: 'yours' | 'done' | 'unsaid' | 'crossed' | 'theirs'; text: string }
const bare = (m: Sentence['means'] | undefined): boolean => !m || (m.people.length === 0 && m.bands.length === 0 && Object.values(m.stock).every((n) => !n));
/** What they took along besides everything you named, or null if they left something of it behind. */
function beyond(a: Sentence['means'], c: Sentence['means']): Sentence['means'] | null {
  const stocks = ['grain', 'silver', 'hands'] as const;
  if (!stocks.every((s) => (c.stock[s] ?? 0) >= (a.stock[s] ?? 0)) || !a.people.every((p) => c.people.includes(p)) || !a.bands.every((x) => c.bands.includes(x))) return null;
  const more = { stock: Object.fromEntries(stocks.flatMap((s) => ((c.stock[s] ?? 0) > (a.stock[s] ?? 0) ? [[s, (c.stock[s] ?? 0) - (a.stock[s] ?? 0)]] : []))), people: c.people.filter((p) => !a.people.includes(p)), bands: c.bands.filter((x) => !a.bands.includes(x)) };
  return bare(more) ? null : more;
}
export function inTwoHands(v: View, { given, did, silent }: NonNullable<Line['order']>): Hand[] {
  const texts = (a: Act) => new Map(speech(v, a).flatMap((x) => (x.piece ? [[x.piece, x.text.trim()] as const] : []))), yours = (text: string): Hand => ({ how: 'yours', text });
  if (!did?.say || !given.say) return speech(v, given).map((x) => yours(x.text));
  const a = given.say, c = did.say, broken = a.doNot?.aim === 'promise' && did.give.length > 0;
  const kept = (p: Spoken['piece'] | undefined): Hand['how'] => (!p || p === 'to' ? 'yours' : broken && p === 'doNot' ? 'crossed' : silent.includes(p as PhrasePart) ? 'unsaid' : 'done');
  /** A piece of your sentence, with the space before it left bare. */
  const mine = (x: { text: string; piece?: Spoken['piece'] }): Hand[] => { const lead = /^\s*/.exec(x.text)![0]; return [yours(lead), { how: kept(x.piece), text: x.text.slice(lead.length) }]; };
  let out: Hand[];
  // Whoever was left to decide has gone against nothing, and what they decided is a sentence of its own.
  if (a.aim === 'decide-yourself' && c.aim !== a.aim) out = [...speech(v, given).flatMap(mine), yours(' '), { how: 'theirs', text: cap(speech(v, { ...did, give: [] }).filter((x) => x.piece !== 'to').map((x) => x.text).join('').replace(/^[,\s]+/, '')) }];
  else {
    // Your sentence with their words in its gaps, so that it still reads as one.
    const say: Sentence = { ...a, about: a.about ?? c.about, at: a.at ?? c.at, by: a.by ?? c.by, means: bare(a.means) ? c.means : a.means, doNot: a.doNot ?? c.doNot, ifThen: a.ifThen ?? c.ifThen };
    const own = texts(given), theirs = texts(did);
    out = speech(v, { ...given, say, about: given.about ?? did.about }).flatMap((x): Hand[] => {
      const p = x.piece, was = p ? own.get(p) : undefined, its = p ? theirs.get(p) : undefined, lead = yours(/^\s*/.exec(x.text)![0]);
      if (!p || p === 'to' || (was !== undefined && (its === undefined || its === was || (p === 'about' && (c.about ?? did.about) === (a.about ?? given.about))))) return mine(x);
      if (was === undefined) return [lead, { how: 'theirs', text: its ?? x.text.trim() }];
      // Sooner than asked, or with more than asked, is what was asked. Your words stay, and theirs stand beside them.
      if (p === 'by' && a.by && c.by && c.by < a.by) return [...mine(x), yours(' '), { how: 'theirs', text: HANDS.early(onDay(v, c.by)) }];
      const over = p === 'means' ? beyond(a.means, c.means) : null;
      if (over) return [...mine(x), yours(' '), { how: 'theirs', text: HANDS.more(phrase(v, 'means', over).trim().replace(/^with /, '')) }];
      return [lead, { how: 'crossed', text: was }, yours(' '), { how: 'theirs', text: its! }];
    });
  }
  // What they promised for it, they promised in your name.
  const word = did.give.length > 0 && given.give.length === 0 ? speech(v, { ...did, verb: 'promise', to: [], say: null, about: null }).find((x) => x.piece === 'give')?.text : undefined;
  return joined((word ? [...out, yours(' '), { how: 'theirs' as const, text: REPLY.word(cap(word)) }] : out).filter((x) => x.text !== ''));
}
/** Neighbours with the same thread under them have one thread, and the space between them is sewn as well. */
function joined(of: readonly Hand[]): Hand[] {
  const out: Hand[] = [];
  for (const x of of) {
    const last = out.at(-1), before = out.at(-2);
    if (last?.how === x.how) last.text += x.text;
    else if (last?.how === 'yours' && last.text.trim() === '' && before?.how === x.how) { before.text += last.text + x.text; out.pop(); }
    else out.push({ ...x });
  }
  return out;
}
/** What somebody was told to do, as it was said to them. */
export const toldTo = (v: View, to: PersonId | null, s: Sentence): string =>
  speech(v, { by: v.me.id, verb: 'order', to: to ? [to] : [], at: 'l:nowhere', venue: 'hall', before: [], about: s.about, say: s, give: [], want: [], until: null }).map((x) => x.text).join('');
