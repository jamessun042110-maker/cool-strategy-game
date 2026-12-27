/** The words under a picture. They stand in content/lines/captions. Here one is chosen that is true of this deed, and that fits. */
import type { Dice, Fact, Int, LineKey, PersonId, Ref, Said, VoiceLine } from '@holds/contracts';
import { leaderOf, type C, type S, type Sewn, type Tone } from './look.ts';
import { isHeavy, type Deed } from './deeds.ts';
import type { Mine } from './theirs.ts';

const LONG = 54, WIDE = 18, MANY = 3;
/**
 * `plain`: what was done, by whom and where, as flat as a tally. Without some of those nobody knows after three years what the hens and the soup were about.
 * `marks`: what must be true besides. `afar`: it holds as well of somebody who was not there.
 */
interface Caption { id: string; line: VoiceLine; shows: string; tone: Tone | 'plain'; marks: string[]; afar: boolean }
/** On whose cloth. Left out: the leader's own. `leader`: what the leader is called in that house, null for their name. */
export interface Cloth { pictures: readonly Sewn[]; sewer: PersonId; leader: string | null }
export interface Captions {
  choose(d: Deed, tone: Tone, f: Fact, c: C, on?: Cloth): Said;
  /** The words as they were chosen, in capitals. */
  text(said: Said | undefined): string;
  name(ref: Ref, s: S): string | null;
}

/** The same ids as Voice makes, so that whoever has a `Said` can look it up there as well. */
export function hash(text: string): Int {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return (h ^ (h >>> 13)) >>> 0;
}
const fill = (text: string, slots: Record<string, string>): string => text.replace(/\{(\w+)\}/g, (gap, slot: string) => slots[slot] ?? gap).toUpperCase();
/** Three lines of eighteen letters, and no word is cut. A line may end on the hyphen that a word has. */
export function fits(text: string): boolean {
  let lines = 1, used = 0;
  for (const word of text.split(' ')) word.split(/(?<=-)/).forEach((part, i) => {
    const gap = used > 0 && i === 0 ? 1 : 0;
    if (used + gap + part.length > WIDE) { lines++; used = part.length; } else used += gap + part.length;
    if (part.length > WIDE) lines = MANY + 1;
  });
  return text.length <= LONG && lines <= MANY;
}
const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
/** In words, from two on. What takes more letters than there is room for is left out, and never rounded. */
export function spelled(n: Int): string | null {
  if (n < 1 || n > 9999) return null;
  if (n < 20) return ONES[n]!;
  if (n < 100) return [TENS[Math.floor(n / 10)]!, ...(n % 10 ? [ONES[n % 10]!] : [])].join('-');
  const [size, unit] = n >= 1000 ? [1000, 'thousand'] : [100, 'hundred'], rest = n % size;
  return [spelled(Math.floor(n / size))!, unit, ...(rest ? [...(rest < 100 ? ['and'] : []), spelled(rest)!] : [])].join(' ');
}

export function captions(lines: readonly VoiceLine[]): Captions {
  const byShows = new Map<string, Caption[]>(), one = new Map<string, Caption>(), words = new Map<LineKey, string>(lines.map((l) => [l.key, l.text]));
  for (const line of lines) {
    const [family, shows, tone, mark] = line.key.split('.');
    if (family !== 'caption' || !shows || !tone) continue;
    const marks = mark?.split('+') ?? [], x: Caption = { id: `${line.key}#${hash(line.text).toString(36)}`, line, shows, tone: tone as Caption['tone'], marks: marks.filter((m) => m !== 'afar'), afar: tone === 'plain' || marks.includes('afar') };
    one.set(x.id, x);
    byShows.set(shows, [...(byShows.get(shows) ?? []), x]);
  }
  /** A name is a key with words, or in a world made by hand the name itself. */
  const called = (key: LineKey): string => words.get(key) ?? key.slice(key.lastIndexOf('.') + 1).replace(/-/g, ' ');
  function name(ref: Ref, s: S): string | null {
    const { court, land, rivals } = s.slices, id = ref as never;
    const key = ref.startsWith('p:') ? (court.people[id] as { name: LineKey } | undefined)?.name : ref.startsWith('l:') ? (land.places[id] as { name: LineKey } | undefined)?.name : (rivals.powers[id] as { name: LineKey } | undefined)?.name;
    return key ? called(key) : null;
  }

  function slotsOf(d: Pick<Deed, 'n' | 'm'>, [a, b, c]: readonly (PersonId | null | undefined)[], f: Fact, s: S, on: Cloth | undefined): Record<string, string> {
    const person = (who: PersonId | null | undefined): string | null => (!who ? null : who !== leaderOf(s) ? name(who, s) : on ? on.leader ?? name(who, s) : words.get('caption.leader') ?? null);
    const month = Math.floor((((f.at % 518400) + 518400) % 518400) / 43200) + 1, all: Record<string, string | null | undefined> = {
      a: person(a), b: person(b), c: person(c), place: f.where ? name(f.where.split('/')[0] as Ref, s) : null,
      n: d.n !== undefined && d.n > 1 ? spelled(d.n) : null, m: d.m !== undefined && d.m > 1 ? spelled(d.m) : null, month: words.get(`month.${month}`),
    };
    return Object.fromEntries(Object.entries(all).filter((x): x is [string, string] => !!x[1]));
  }

  /** The first of the heaviest deeds is said plainly, and every third one after it, and so is the leader's own death. A caption that says more about this one deed comes up more often. The same words never stand twice on one cloth while there are others, and after that those come first that were said longest ago. */
  function choose(d: Deed, tone: Tone, f: Fact, c: C, on?: Cloth): Said {
    const { pictures, sewer } = on ?? c.mine, dice: Dice = c.dice, leader = leaderOf(c.s);
    // A plain line names whom it is about, any other those who stand in the picture, and only what holds from afar speaks of somebody who does not.
    const stand = d.cast, about = d.named ?? stand, either = about.map((p, i) => stand[i] ?? p);
    const by = (x: Caption): typeof about => (x.tone === 'plain' ? about : x.afar ? either : stand), slots = new Map([about, either, stand].map((all) => [all, slotsOf(d, all, f, c.s, on)] as const)), wordsFor = (x: Caption): Record<string, string> => slots.get(by(x))!;
    /** The two cloths lie side by side at the end, and no caption is on both. */
    const used = new Set([...c.mine.pictures, ...((c.mine as Mine).theirs?.pictures ?? [])].map((p) => p.said?.key));
    const did: (string | undefined)[] = [f.kind, f.act?.verb];
    // A by-name is half a sentence. It can stand at the head of one and nowhere else, and nothing belongs to it.
    const awry = (x: Caption): boolean => { const it = on?.leader ? 'abc'[by(x).indexOf(leader)] : undefined; return !!it && x.line.text.search(new RegExp(`(?!^)\\{${it}\\}|\\{${it}\\}'S`)) >= 0; };
    const can = (byShows.get(d.shows) ?? []).filter((x) => (!x.line.when.did || did.includes(x.line.when.did)) && x.marks.every((m) => d.marks.includes(m))
      && x.line.slots.every((slot) => slot in wordsFor(x)) && fits(fill(x.line.text, wordsFor(x))) && !awry(x) && !(on && ABOUT_THEM.test(x.line.text)));
    const fresh = (all: Caption[]): Caption[] => all.filter((x) => !used.has(x.id)), of = (t: Caption['tone']): Caption[] => can.filter((x) => x.tone === t);
    /** A dog at the door is moving once on a hem. */
    const varied = (all: Caption[]): Caption[] => HABITS.reduce((left, [habit, far]) => {
      const now = pictures.slice(-far).some((p) => habit.test(one.get(p.said?.key ?? '')?.line.text ?? '')), others = now ? left.filter((x) => !habit.test(x.line.text)) : left;
      return others.length > 0 ? others : left;
    }, all);
    /** Of those that have all been said before, the half that has rested longest. */
    const rested = (all: Caption[]): Caption[] => { const said = (x: Caption): Int => pictures.findLastIndex((p) => p.said?.key === x.id); return [...all].sort((a, b) => said(a) - said(b)).slice(0, Math.ceil(all.length / 2)); };
    const plain = fresh(of('plain')), first = fresh(of(tone)), hers = first.length > 0 ? first : fresh(of('flat')), said = [...hers, ...plain];
    const ends = d.cast[0] === leader && ['burial', 'the-dead'].includes(d.shows), again = plain.length > 0 ? plain : rested(of('plain'));
    const plainly = ends || (isHeavy(d.shows) && (!pictures.some((p) => p.shows === d.shows) || dice.chance(333, 'plainly', f.id)));
    const from = plainly && again.length > 0 ? again : varied(said.length > 0 ? said : rested(can.filter((x) => x.tone === tone || x.tone === 'flat' || x.tone === 'plain')));
    const x = from.length > 0 ? dice.pick(from.flatMap((y) => Array<Caption>(1 + (y.line.when.did ? 1 : 0) + 2 * y.marks.length + y.line.slots.length).fill(y)), 'caption', f.id) : null;
    const { now } = c.s.slices.time;
    return { at: now, who: sewer, key: x?.id ?? `caption.${d.shows}.flat`, slots: Object.fromEntries((x?.line.slots ?? []).map((slot) => [slot, wordsFor(x!)[slot]!])), fact: f.id, because: null };
  }
  const text: Captions['text'] = (said) => { const x = said && one.get(said.key); return x ? fill(x.line.text, said.slots) : said?.slots['words'] ?? ''; };
  return { choose, text, name };
}
/** Said of the leader by their title, which nobody uses in another house. */
const ABOUT_THEM = /\bTHE WARDEN\b/;
/** What is fine once and a manner the second time, and for how many pictures it rests: two short sentences, an animal, and somebody whom nobody knows. */
const HABITS: [RegExp, Int][] = [
  [/[.?] \S/, 1],
  [/\b(?:BEES?|CATS?|COWS?|CROWS|DOGS?|EELS?|EWES|FISH|FLIES|GEESE|GOATS?|GOOSE|HENS?|HORSES?|LAMBS|MICE|MOTH|MOUSE|MULE|OX|OXEN|PIGS?|SHEEP|SPARROWS|SWALLOWS)\b/, 5],
  [/^(?:NO|SOME)(?:BODY|\sONE)\b/, 5],
];
