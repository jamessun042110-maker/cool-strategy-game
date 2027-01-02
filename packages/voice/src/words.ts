/**
 * The smallest pieces: a number, a day, a name, a thing somebody wants. The words stand in content/lines/phrase, the grammar stands here.
 * A template holds slots in braces, and `[holds|hold]` for the verb after he, she or it, and after everybody else. A third form is for "I".
 * Angle brackets do the same for the second name in a goal.
 */
import type { Aim, Goal, Int, Minute, PersonId, PlaceId, Ref, Stock } from '@holds/contracts';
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
  /** Where the speaker is. Whoever moves there comes, and does not go. */
  here?: PlaceId | null;
  /** How a goal is meant, and templates of its own: "you may come over to us" is a gift, "you will be hanged" a judgement, "we will stop obeying Oxwait" what one wants to be warden for. */
  as?: 'gift' | 'judged' | 'creed';
}
export type Slots = Record<string, string>;
export interface Words {
  /** The template under this key, filled. Empty if there is none. Of several members of one key the first that finds all its slots is used. */
  say(key: string, slots?: Slots, who?: Int, what?: Int): string;
  has(key: string): boolean;
  /** As it stands after a verb: "Gorvin", "the gate", "me". */
  name(ref: Ref, e: Eyes): string;
  /** "at Cold Kitchen", "in the cellar". */
  at(ref: Ref, e: Eyes): string;
  amount(stock: Stock, n: Int): string;
  /** "first light" if it comes within a day, else "the 14th". */
  time(at: Minute, now: Minute): string;
  day(at: Minute, now: Minute): string;
  /** A state of the world that can stand alone: "Timsel comes back". What was sworn or feared is "Timsel would come back". */
  goal(g: Goal, e: Eyes, would?: boolean): string;
  /** What somebody does or is told to do: "open the gate", "find out how the old warden drowned". */
  task(aim: Aim, about: Ref | null, e: Eyes): string;
  /** The verb alone, which for some things is another one: "hold" a ford, but "keep" a gate shut. */
  aim(aim: Aim, about: Ref | null, e: Eyes): string;
  /** What something is about: "about the gate", "how the old warden drowned". */
  about(ref: Ref, e: Eyes): string;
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

/** What people say others said, promised or want. A name that stands before it in the line already is not said a second time. */
const CLAIMS: readonly string[] = ['word', 'want', 'give', 'claim', 'ask'];
/** "You told Vantlet that he would get twenty sacks": the slots as this line needs them. `word~Vantlet` holds what follows after the name. */
export function mention(template: string, slots: Slots): Slots {
  const out = { ...slots };
  for (const claim of CLAIMS) {
    const at = template.indexOf(`{${claim}}`);
    if (at < 0) continue;
    const before = [...template.slice(0, at).matchAll(/\{(\w+)\}/g)].map((m) => slots[`${claim}~${slots[m[1] as string]}`]).find((x) => x !== undefined);
    if (before) out[claim] = before;
  }
  return out;
}

/** Which spelling of the pronouns: subject, object, possessive, and the one for whoever does it to or by themselves. */
const PRONOUNS: Record<They | 'i' | 'you', [string, string, string, string]> = {
  he: ['he', 'him', 'his', 'himself'], she: ['she', 'her', 'her', 'herself'], it: ['it', 'it', 'its', 'itself'], they: ['they', 'them', 'their', 'themselves'],
  i: ['I', 'me', 'my', 'myself'], you: ['you', 'you', 'your', 'yourself'],
};
/** Several people under one name. A town may be called Two Men and is still one town. */
const MANY = /\b(?:men|people|riders|families|hands|workers|farmers)$/;
/** What kind of thing a goal speaks of. A gate opens, a promise is kept, the four self ids have words of their own, and men whom nobody could place are people, and no power. */
function kind(ref: Ref | null): string {
  if (!ref) return 'none';
  const [head, rest] = [ref.slice(0, 1), ref.slice(2)];
  if (head === 't') return rest;
  if (ref === 'w:nobody') return 'people';
  if (head === 'l' && rest.includes('/')) return rest.endsWith('/gate') ? 'gate' : 'spot';
  return { p: 'person', l: 'place', r: 'road', w: 'power', n: 'people', b: 'band', f: 'fact', v: 'vow', a: 'affair', j: 'post', x: 'part', s: 'stock', q: 'quarter', c: 'craft', i: 'quarrel', k: 'skill', g: 'right' }[head] ?? 'none';
}

export function words(lines: Lines): Words {
  const first = (key: string, slots: Slots = {}): string => (lines.of(key).find((m) => m.line.slots.every((x) => x in slots)) ?? lines.of(key)[0])?.line.text ?? '';
  const say: Words['say'] = (key, slots = {}, who, what) => { const text = first(key, slots); return fill(text, mention(text, slots), who, what); };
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
    const own = head === 'l' ? `phrase.spot-name.${rest.slice(rest.indexOf('/') + 1)}` : head === 'j' ? `phrase.post.${rest.split('@')[0]}` : `phrase.name.${/^[qc]:/.test(ref) ? ref.split('@')[0] : ref}`;
    return e.name(ref) ?? (say(own) || say(`phrase.name.${head}`));
  };
  const name: Words['name'] = (ref, e) => (ref === e.i ? 'me' : ref === e.you ? 'you' : plain(ref, e));
  const at: Words['at'] = (ref, e) => {
    const spot = `phrase.spot.${ref.slice(ref.indexOf('/') + 1)}`;
    return say(ref.includes('/') && has(spot) ? spot : /^l:[^/]+$/.test(ref) ? 'phrase.in' : 'phrase.at', { what: name(ref, e) });
  };
  /** "How the old warden drowned" follows its verb without a word between them. */
  const CLAUSE = /^(?:what|how|who|why|where|when|whether)\b/;
  const about: Words['about'] = (ref, e) => { const what = name(ref, e); return CLAUSE.test(what) ? what : say('phrase.about', { what }); };
  const task: Words['task'] = (aim, ref, e) => {
    const own = `phrase.aim.${aim}.${kind(ref)}`, does = say(ref && has(own) ? own : 'phrase.aim.' + aim), what = ref ? name(ref, e) : '', whole = `phrase.task.${aim}.${kind(ref)}`;
    // "Build something at Two Ovens": nobody builds a town. It begins with the bare aim, because a screen shows the two apart.
    if (ref && has(whole)) return say(whole, { what, at: at(ref, e) });
    return [ref && !CLAUSE.test(what) ? does : does.replace(ref ? / about$/ : / (?:about|for|to)$/, ''), what].filter(Boolean).join(' ');
  };
  const aimed: Words['aim'] = (aim, ref, e) => { const own = `phrase.aim.${aim}.${kind(ref)}`; return ref && has(own) ? say(own) : task(aim, null, e); };
  const amount: Words['amount'] = (stock, n) => say(`phrase.stock.${stock}${n === 1 ? '.one' : ''}`, { n: number(n) });

  const subject: Words['subject'] = (ref, e) => {
    const text = ref === e.i ? 'I' : ref === e.you ? 'you' : plain(ref, e);
    const many = ['people', 'band'].includes(kind(ref)) || (!['place', 'spot', 'power'].includes(kind(ref)) && MANY.test(text));
    // Somebody may be called "you" without being listed as the listener, and the verb follows the word.
    const they = ref === e.i || text === 'I' ? 'i' : ref === e.you || text === 'you' ? 'you' : many ? 'they' : kind(ref) === 'person' ? e.they(ref as PersonId) ?? 'they' : 'it';
    const [he, him, his, self] = PRONOUNS[they];
    return { slots: { who: text, whom: name(ref, e), he, him, his, self }, form: they === 'i' ? 2 : they === 'you' || many ? 1 : 0 };
  };

  const goal: Words['goal'] = (g, e, would = false) => {
    // "Eelford holds Eelford" is how the rules say that it stands.
    const [who, what] = [kind(g.who), g.what === g.who ? 'itself' : kind(g.what)];
    const { slots, form } = subject(g.who, e);
    const second = g.what ? subject(g.what, e) : null;
    const n = g.n ?? 0;
    if (n > 0 && who === 'stock') slots.who = amount(g.who.slice(2) as Stock, n);
    if (g.what) {
      slots.what = n > 0 && what === 'stock' ? amount(g.what.slice(2) as Stock, n) : n > 0 && what === 'band' ? say('phrase.some', { n: number(n), what: name(g.what, e) }) : name(g.what, e);
      slots.at = at(g.what, e);
      slots.taker = second?.slots.who ?? slots.what;
      slots.own = second?.slots.his ?? '';
      slots.about = say('phrase.about', slots);
      slots.of = CLAUSE.test(slots.what) ? slots.what : slots.about;
    }
    if (who === 'place') slots.there = at(g.who, e);
    slots.n = number(n);
    const bases = [...(e.as ? [`phrase.${e.as}.${g.that}`] : []), `phrase.goal.${g.that}`], not = g.not ? '.not' : '', stock = what === 'stock';
    // "Eelford stays mine", "there are forty sacks at Eelford", "Drusk comes over": what a table would say in the same words every time.
    const near = form === 2 ? 'me' : slots.who === 'you' ? 'you' : null;
    const home = Boolean(g.what && e.here && g.what === e.here.split('/')[0]);
    const own = (base: string): string[] => [...(near && home ? [`${base}.${near}-here`] : []), ...(near ? [`${base}.${near}-${what}`] : []), ...(home ? [`${base}.here`] : []), ...(stock ? [`${base}.${who}-${g.what!.slice(2)}`] : [])];
    const counted = n > 0 && !stock && what !== 'band' ? '.n' : '';
    const keys = bases.flatMap((base) => [
      ...own(base).flatMap((k) => (n > 0 ? [`${k}.n${not}`, ...(stock ? [] : [`${k}${not}`])] : [`${k}${not}`])),
      ...[`${base}.${who}-${what}`, `${base}.${who}-`, `${base}.${what}`, base].flatMap((k) => (counted ? [`${k}${counted}${not}`, `${k}${not}`] : [`${k}${not}`])),
    ]);
    return say(keys.find(has) ?? `phrase.goal.${g.that}`, slots, would ? 3 : form, would ? 3 : second?.form);
  };
  return { say, has, name, at, amount, time, day, goal, subject, task, aim: aimed, about };
}
