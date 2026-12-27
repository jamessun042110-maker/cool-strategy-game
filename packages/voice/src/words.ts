/**
 * The smallest pieces: a number, a day, a name, a thing somebody wants. The words stand in content/lines/phrase, the grammar stands here.
 * A template holds slots in braces, and `[holds|hold]` for the verb after he, she or it, and after everybody else. A third form is for "I".
 * Angle brackets do the same for the second name in a goal.
 */
import type { Goal, Int, Minute, PersonId, Ref, Stock } from '@holds/contracts';
import type { Lines } from './lines.ts';

const DAY = 1440, MONTH = 43200, YEAR = 518400;
export type They = 'he' | 'she' | 'it' | 'they';
/** Whose words these are, and what they know. `i` speaks, `you` listens. */
export interface Eyes {
  now: Minute;
  i: PersonId | null;
  you: PersonId | null;
  name(ref: Ref): string | undefined;
  they(who: PersonId): 'he' | 'she' | undefined;
}
export type Slots = Record<string, string>;
export interface Words {
  /** The template under this key, filled. Empty if there is none. Of several members of one key the first that finds all its slots is used. */
  say(key: string, slots?: Slots, who?: Int, what?: Int): string;
  has(key: string): boolean;
  /** As it stands after a verb: "Dorrem", "the gate", "me". */
  name(ref: Ref, e: Eyes): string;
  /** "at Cold Kitchen", "in the cellar". */
  at(ref: Ref, e: Eyes): string;
  amount(stock: Stock, n: Int): string;
  /** "first light" if it comes within a day, else "the 14th". */
  time(at: Minute, now: Minute): string;
  day(at: Minute, now: Minute): string;
  /** A state of the world that can stand alone: "Timsel comes back". What was sworn or feared is "Timsel would come back". */
  goal(g: Goal, e: Eyes, would?: boolean): string;
  /** Everything a sentence may need to know about somebody: who, whom, he, him, his, and the form its verb takes. */
  subject(ref: Ref, e: Eyes): { slots: Slots; form: Int };
}

const ONES = [
  'no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen',
  'sixteen', 'seventeen', 'eighteen', 'nineteen',
];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
/** In words, as somebody would say it: "twelve hundred and fifty". */
export function number(n: Int): string {
  if (n < 0) return ['minus', number(-n)].join(' ');
  if (n < 20) return ONES[n] as string;
  if (n < 100) return [TENS[floor(n, 10)], ...(n % 10 ? [ONES[n % 10]] : [])].join('-');
  const [size, unit] = n < 1000 || (n < 2000 && n >= 1100) ? [100, 'hundred'] : [1000, 'thousand'], rest = n % size;
  return [number(floor(n, size)), unit, ...(rest ? [...(rest < 100 ? ['and'] : []), number(rest)] : [])].join(' ');
}
export const nth = (n: Int): string => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
/** Month 1 to 12 and day 1 to 30, also for what happened before the game. */
export const dateOf = (at: Minute): { year: Int; month: Int; day: Int; hour: Int } => ({
  year: floor(at, YEAR) + 1, month: floor(mod(at, YEAR), MONTH) + 1, day: floor(mod(at, MONTH), DAY) + 1, hour: floor(mod(at, DAY), 60),
});
const floor = (a: Int, b: Int): Int => Math.floor(a / b);
const mod = (a: Int, b: Int): Int => ((a % b) + b) % b;

/** Puts slots into a template and lets its verbs agree. `who` and `what`: 0 for he, she and it, 1 for you and they, 2 for I, 3 for "would" with anybody. */
export function fill(template: string, slots: Slots, who: Int = 0, what: Int = 0): string {
  const pick = (all: string, form: Int): string => {
    const forms = all.split('|'), plural = forms[1] ?? forms[0] ?? '';
    if (form < 3 || forms[3]) return forms[form] ?? plural;
    return plural === "don't" ? "wouldn't" : plural === 'are' ? 'would be' : plural === "aren't" ? "wouldn't be" : ['would', plural].join(' ');
  };
  return template
    .replace(/\[([^\]]*)\]/g, (_, all: string) => pick(all, who))
    .replace(/<([^>]*)>/g, (_, all: string) => pick(all, what))
    .replace(/\{([^}]*)\}/g, (gap, slot: string) => slots[slot] ?? gap);
}
export const sentence = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** Which spelling of the pronouns: subject, object, possessive. */
const PRONOUNS: Record<They | 'i' | 'you', [string, string, string]> = {
  he: ['he', 'him', 'his'], she: ['she', 'her', 'her'], it: ['it', 'it', 'its'], they: ['they', 'them', 'their'], i: ['I', 'me', 'my'], you: ['you', 'you', 'your'],
};
/** Several people under one name. A town may be called Two Men and is still one town. */
const MANY = /\b(?:men|people|riders|families|hands)$/;
/** What kind of thing a goal speaks of. A gate opens, a promise is kept, and the four self ids have words of their own. */
function kind(ref: Ref | null): string {
  if (!ref) return 'none';
  const [head, rest] = [ref.slice(0, 1), ref.slice(2)];
  if (head === 't') return rest;
  if (head === 'l' && rest.includes('/')) return rest.endsWith('/gate') ? 'gate' : 'spot';
  return { p: 'person', l: 'place', r: 'road', w: 'power', n: 'people', b: 'band', f: 'fact', v: 'vow', a: 'affair', j: 'post', x: 'part', s: 'stock' }[head] ?? 'none';
}

export function words(lines: Lines): Words {
  const first = (key: string, slots: Slots = {}): string => (lines.of(key).find((m) => m.line.slots.every((x) => x in slots)) ?? lines.of(key)[0])?.line.text ?? '';
  const say: Words['say'] = (key, slots = {}, who, what) => fill(first(key, slots), slots, who, what);
  const has = (key: string): boolean => first(key) !== '';

  const month = (m: Int): string => first(`month.${m}`);
  const time: Words['time'] = (at, now) => {
    if (at - now >= DAY || at < now) return day(at, now);
    const { hour } = dateOf(at);
    return say(`phrase.time.${[4, 8, 12, 14, 17, 20].filter((from) => hour >= from).length}`);
  };
  const day: Words['day'] = (at, now) => {
    const then = dateOf(at), today = dateOf(now), off = Math.abs(floor(at, DAY) - floor(now, DAY));
    const months = Math.abs((then.year - today.year) * 12 + then.month - today.month), years = Math.abs(then.year - today.year);
    const slots = { day: nth(then.day), month: month(then.month), n: number(month(then.month) ? years : months) };
    if (off < 30) return say('phrase.day.near', slots);
    const side = at < now ? 'past' : 'coming';
    if (!slots.month) return say(`phrase.day.months.${side}`, slots);
    return say(years < 2 ? `phrase.day.${years < 1 ? 'far' : side}` : `phrase.day.years.${side}`, slots);
  };

  const plain = (ref: Ref, e: Eyes): string => {
    const [head, rest] = [ref.slice(0, 1), ref.slice(2)];
    const own = head === 'l' ? `phrase.spot-name.${rest.slice(rest.indexOf('/') + 1)}` : head === 'j' ? `phrase.post.${rest.split('@')[0]}` : `phrase.name.${ref}`;
    const known = e.name(ref) ?? (say(own) || say(`phrase.name.${head}`));
    // Names are told to the leader: "what you promised Ulpet". When the leader speaks, it is "what I promised Ulpet".
    return e.i && !e.you ? known.replace(/\byour\b/g, 'my').replace(/\byou\b/g, 'I') : known;
  };
  const name: Words['name'] = (ref, e) => (ref === e.i ? 'me' : ref === e.you ? 'you' : plain(ref, e));
  const at: Words['at'] = (ref, e) => {
    const spot = `phrase.spot.${ref.slice(ref.indexOf('/') + 1)}`;
    return say(ref.includes('/') && has(spot) ? spot : 'phrase.at', { what: name(ref, e) });
  };
  const amount: Words['amount'] = (stock, n) => say(`phrase.stock.${stock}${n === 1 ? '.one' : ''}`, { n: number(n) });

  const subject: Words['subject'] = (ref, e) => {
    const text = ref === e.i ? 'I' : ref === e.you ? 'you' : plain(ref, e);
    const many = ['people', 'band'].includes(kind(ref)) || (!['place', 'spot', 'power'].includes(kind(ref)) && MANY.test(text));
    const they = ref === e.i ? 'i' : ref === e.you ? 'you' : many ? 'they' : kind(ref) === 'person' ? e.they(ref as PersonId) ?? 'they' : 'it';
    const [he, him, his] = PRONOUNS[they];
    return { slots: { who: text, whom: name(ref, e), he, him, his }, form: they === 'i' ? 2 : they === 'you' || many ? 1 : 0 };
  };

  const goal: Words['goal'] = (g, e, would = false) => {
    const [who, what] = [kind(g.who), kind(g.what)];
    const { slots, form } = subject(g.who, e);
    const second = g.what ? subject(g.what, e) : null;
    const n = g.n ?? 0;
    if (n > 0 && who === 'stock') slots.who = amount(g.who.slice(2) as Stock, n);
    if (g.what) {
      slots.what = n > 0 && what === 'stock' ? amount(g.what.slice(2) as Stock, n) : n > 0 && what === 'band' ? say('phrase.some', { n: number(n), what: name(g.what, e) }) : name(g.what, e);
      slots.at = at(g.what, e);
      slots.taker = second?.slots.who ?? slots.what;
      slots.about = say('phrase.about', slots);
      slots.of = /^(?:what|how|who|why|where|when|whether)\b/.test(slots.what) ? slots.what : slots.about;
    }
    slots.n = number(n);
    const base = `phrase.goal.${g.that}`, counted = n > 0 && what !== 'stock' && what !== 'band' ? '.n' : '', not = g.not ? '.not' : '';
    const keys = [`${base}.${who}-${what}`, `${base}.${who}-`, `${base}.${what}`, base].flatMap((k) => (counted ? [`${k}${counted}${not}`, `${k}${not}`] : [`${k}${not}`]));
    return say(keys.find(has) ?? base, slots, would ? 3 : form, would ? 3 : second?.form);
  };
  return { say, has, name, at, amount, time, day, goal, subject };
}
