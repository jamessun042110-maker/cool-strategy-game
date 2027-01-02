/** The lines of content/lines, found by family. A family is a key, and every line with that key is a member of it. */
import type { Int, LineKey, SociType, VoiceLine } from '@holds/contracts';

/** `id` is what gets recorded: the key and a hash of the words, so it stays the same when other lines come and go. */
export interface Member { id: string; line: VoiceLine; words: Int; opens: string; mine: readonly string[] }
export interface Lines {
  /** Only the members of exactly this key. */
  of(family: LineKey): readonly Member[];
  one(id: string): Member | null;
}

export function index(all: readonly VoiceLine[]): Lines {
  const families = new Map<LineKey, Member[]>();
  const ids = new Map<string, Member>();
  for (const line of all) {
    const member: Member = { id: `${line.key}#${hash(line.text).toString(36)}`, line, words: count(line.text), opens: opening(line.text), mine: relations(line.text) };
    const family = families.get(line.key);
    if (family) family.push(member);
    else families.set(line.key, [member]);
    ids.set(member.id, member);
  }
  return { of: (family) => families.get(family) ?? [], one: (id) => ids.get(id) ?? null };
}

/**
 * `because.owed.R4`, then without the position `because.owed.R`, then `because.owed`. `sentence.F5.bad` keeps what it ends on: `sentence.F.bad`,
 * `sentence.bad`. The first word alone is no wider family. Whatever has to be told somehow ends at `tell.any`, or at `tell.small` if it is small. An answer to a question, `.ask`, has no wider
 * family: "I'll see to it" is no answer to "How did he drown?". And a question to the leader, `ask.quiet`, is no answer in place of its `.yes`. Which part
 * of an order came otherwise, `bent.part.day`, is not told with the words for another part. `why.bent.want.I2` goes by `because.want.I2` to `why.bent`.
 */
export function wider(family: LineKey): LineKey[] {
  // World and the first night have names of their own for what is told of them.
  const named = /^tell\.(stone\..+)$/.exec(family)?.[1], tonight = /^door\.(night\..+)$/.exec(family)?.[1];
  if (named || tonight) return [family, named ? `${named}.told` : `${tonight}.say`];
  if (QUESTION.test(family) || !family.includes('.')) return [family];
  const [first = '', ...rest] = family.split('.'), all: LineKey[] = [];
  const end = /^(?:good|bad)$/.test(rest.at(-1) ?? '') ? [rest.pop() as string] : [];
  while (rest.length > 0) {
    all.push([first, ...rest, ...end].join('.'));
    const last = rest.pop() as string;
    if (/^[FSERITPL][1-8]$/.test(last)) rest.push(last.slice(0, 1));
  }
  if (end.length > 0) all.push([first, ...end].join('.'));
  // Why somebody changed an order is a reason like any other, if nobody has written one for the change.
  if (first === 'why' && all.length > 2) all.splice(-1, 0, ...wider(family.replace(/^why\.bent/, 'because')));
  if (ANY.test(first) && family !== first + '.any') all.push(first + (SMALL.test(family) ? '.small' : '.any'));
  return all;
}
const QUESTION = /^(?:answer\.(?!leaves\.)[a-z-]+\.ask$|ask\.|bent\.part\.|done\.gap\.)/;
const ANY = /^(?:tell|done|bent|say)$/;
/** What happens every day. Nobody stands outside deciding how to say that somebody has set out. */
const SMALL = /^tell\.(?:came|set-out|asked|answered|said|told|shown|met|waited|wake|order\.given|order\.done|stock\.drawn|seat\.moved|cannot)$/;

/** Whole numbers only, the same in Node and in every browser. */
export function hash(text: string): Int {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return (h ^ (h >>> 13)) >>> 0;
}
export const count = (text: string): Int => text.split(/\s+/).filter(Boolean).length;
/** The first two words, by which one hears that the same hand wrote two lines. */
export const opening = (text: string): string => text.toLowerCase().split(/\s+/).slice(0, 2).join(' ');

/** Which function stands where in each type, first to eighth. A line may ask for a place, and a manner names only the first two. */
const ROWS: Record<SociType, string> = {
  ILE: 'IPFELSRT', SEI: 'SRTLEIPF', ESE: 'EFPISLTR', LII: 'LTRSIEFP', EIE: 'EIPFTLSR', LSI: 'LSRTFEIP', SLE: 'FPIELTRS', IEI: 'TRSLEFPI',
  SEE: 'FEIPRTLS', ILI: 'TLSRPFEI', LIE: 'PIEFTRSL', ESI: 'RSLTFPIE', LSE: 'PFEISRTL', EII: 'RTLSIPFE', IEE: 'IEFPRSLT', SLI: 'SLTRPIEF',
};
export function typeOf(reachesFor: readonly string[]): SociType | null {
  const first = reachesFor.join('').slice(0, 2);
  return first.length < 2 ? null : (Object.keys(ROWS) as SociType[]).find((t) => ROWS[t].startsWith(first)) ?? null;
}
export const placeOf = (type: SociType | null, fn: string): Int | null => (type ? ROWS[type].indexOf(fn) + 1 : null);

/** Whom of their own somebody mentions, as `sibling.m`. Such a line is only for people of whom the game does not know better. */
export function relations(text: string): string[] {
  return [...text.toLowerCase().matchAll(/\bmy (?:[a-z]+ )?(brother|sister|mother|father|son|boy|daughter|girl|children|child|wife|husband)s?\b/g)].flatMap((m) => KIN[m[1] as string] ?? []);
}
const KIN: Record<string, string[]> = {
  brother: ['sibling.m'], sister: ['sibling.f'], mother: ['parent.f'], father: ['parent.m'], son: ['child.m'], boy: ['child.m'], daughter: ['child.f'], girl: ['child.f'],
  child: ['child.m', 'child.f'], children: ['child.m', 'child.f'], wife: ['spouse.f'], husband: ['spouse.m'],
};
