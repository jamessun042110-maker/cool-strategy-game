/**
 * The words under a picture. First comes a plain sentence: what happened, who did it and to whom, so that somebody who reads only this knows the event.
 * Where there is room, the old woman's own remark follows, fond, flat or sour. Both stand in content/lines/captions, and only what is true of this deed is chosen.
 */
import type { Dice, Fact, Int, LineKey, PersonId, Ref, Said, VoiceLine } from '@holds/contracts';
import { leaderOf, type C, type S, type Sewn, type Tone } from './look.ts';
import type { Deed } from './deeds.ts';
import { saying, spelled, type Called } from './say.ts';

export { spelled };
const LONG = 90, WIDE = 24, MANY = 4;
/** Somebody is called by what they are as well, until the cloth has named them three times. */
const NEW = 3;
/** How often a remark follows, in a thousand. She has less to say about somebody who is all the same to her. */
const REMARKS: Record<Tone, Int> = { fond: 850, flat: 600, sour: 850 };
/** `marks`: what must be true besides. `afar`: it holds as well of somebody who was not there. */
interface Caption { id: string; line: VoiceLine; shows: string; tone: Tone | 'plain'; marks: string[]; afar: boolean }
/** On whose cloth. Left out: the leader's own. `leader`: the by-name the leader has in that house. */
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
/** Who somebody is stands with their name the first time. After that, and under `name-`, they have only the name. */
function fill(text: string, slots: Readonly<Record<string, string>>, seen = new Set<string>()): string {
  return text.replace(/\{(\w+)\}('S\b)?/g, (gap, slot: string, whose = '') => {
    const again = seen.has(slot), word = (again && slots[`${slot}-`]) || (whose && slots[`${slot}'`]) || slots[slot];
    seen.add(slot);
    return word ? word + whose : gap;
  }).toUpperCase();
}
/** Four lines of 24 letters, 90 in all, and no word is cut. A line may end on the hyphen that a word has. */
export function fits(text: string): boolean {
  let lines = 1, used = 0;
  for (const word of text.split(' ')) word.split(/(?<=-)/).forEach((part, i) => {
    const gap = used > 0 && i === 0 ? 1 : 0;
    if (used + gap + part.length > WIDE) { lines++; used = part.length; } else used += gap + part.length;
    if (part.length > WIDE) lines = MANY + 1;
  });
  return text.length <= LONG && lines <= MANY;
}
const PEOPLE = ['a', 'b', 'c', 'other'] as const;
type Who = (typeof PEOPLE)[number];
type Slots = Record<string, string>;

export function captions(lines: readonly VoiceLine[]): Captions {
  const byShows = new Map<string, Caption[]>(), one = new Map<string, Caption>(), words = new Map<LineKey, string>(lines.map((l) => [l.key, l.text])), say = saying(words);
  for (const line of lines) {
    const [family, shows, tone, mark] = line.key.split('.');
    if (family !== 'caption' || !shows || !tone) continue;
    const marks = mark?.split('+') ?? [], x: Caption = { id: `${line.key}#${hash(line.text).toString(36)}`, line, shows, tone: tone as Caption['tone'], marks: marks.filter((m) => m !== 'afar'), afar: tone === 'plain' || marks.includes('afar') };
    one.set(x.id, x);
    byShows.set(shows, [...(byShows.get(shows) ?? []), x]);
  }

  /** The people are named as fully as there is room for: who each of them is, or without the place, or the last of them by name alone. */
  function ways(called: Partial<Record<Who, Called>>, used: readonly string[]): Slots[] {
    const all = PEOPLE.filter((w) => called[w] && used.includes(w)), steps: (keyof Called)[][] = [all.map(() => 'full' as const)];
    for (const to of ['short', 'bare'] as const) for (let i = all.length - 1; i >= 0; i--) steps.push(steps.at(-1)!.map((x, j) => (j === i ? to : x)));
    return steps.map((how) => Object.fromEntries(all.flatMap((w, i) => { const x = called[w]!, is = x[how[i]!]; return [[w, is], ...(is === x.bare ? [] : [[`${w}-`, x.bare], [`${w}'`, how[i] === 'bare' ? x.bare : x.short]])]; })));
  }

  /** The more a plain sentence says about this one deed, the better. Of a remark the old woman may say each once, and then those come first that were said longest ago. */
  function choose(d: Deed, tone: Tone, f: Fact, c: C, on?: Cloth): Said {
    const { pictures, sewer } = on ?? c.mine, dice: Dice = c.dice, { s } = c, leader = leaderOf(s), away = on !== undefined, { now } = s.slices.time;
    // A plain sentence names whom it is about, a remark those who stand in the picture, and only what holds from afar speaks of somebody who does not.
    const stand = d.cast, about = d.named ?? stand, either = about.map((p, i) => stand[i] ?? p);
    const had = (who: PersonId): Int => pictures.filter((p) => p.cast.includes(who)).length, things = say.things(d, f, s, away);
    const naming = (all: readonly (PersonId | null | undefined)[]): Partial<Record<Who, Called>> => {
      const people: Partial<Record<Who, Called | null>> = { ...Object.fromEntries(all.slice(0, 3).flatMap((p, i) => (p ? [[PEOPLE[i]!, say.person(p, s, away)]] : []))), ...(d.about?.other && { other: say.ruler(d.about.other, s, away) }) };
      return Object.fromEntries(Object.entries(people).flatMap(([w, x], i) => { const who = w === 'other' ? null : all[i]; return x ? [[w, who && had(who) >= NEW ? { bare: x.bare, short: x.bare, full: x.bare } : x]] : []; }));
    };
    const did: (string | undefined)[] = [f.kind, f.act?.verb], holds = (x: Caption): boolean => (!x.line.when.did || did.includes(x.line.when.did)) && x.marks.every((m) => d.marks.includes(m));
    const all = (byShows.get(d.shows) ?? []).filter(holds), usedUp = new Set([...c.mine.pictures, ...(c.mine.theirs?.pictures ?? [])].flatMap((p) => [p.said?.key, p.said?.slots['more']]));
    const bare = (x: Caption, by: Partial<Record<Who, Called>>): Slots | null => { const all: Slots = { ...things, ...Object.fromEntries(Object.entries(by).map(([w, p]) => [w, p.bare])) }; return x.line.slots.every((slot) => slot in all) ? all : null; };
    /** Those not said yet, or else the half that has rested longest. */
    const fresh = (from: Caption[], as: 'key' | 'more'): Caption[] => {
      const unsaid = from.filter((x) => !usedUp.has(x.id)), said = (x: Caption): Int => pictures.findLastIndex((p) => (as === 'key' ? p.said?.key : p.said?.slots['more']) === x.id);
      return unsaid.length > 0 ? unsaid : [...from].sort((a, b) => said(a) - said(b)).slice(0, Math.ceil(from.length / 2));
    };

    const names = naming(about), plain = all.filter((x) => x.tone === 'plain').flatMap((x) => {
      const slots = bare(x, names) && ways(names, x.line.slots).map((who): Slots => ({ ...things, ...who })).find((way) => fits(fill(x.line.text, way)));
      return slots ? [{ x, slots, says: x.line.slots.length + 2 * x.marks.length + (x.line.when.did ? 1 : 0) }] : [];
    });
    const best = Math.max(0, ...plain.map((p) => p.says)), most = plain.filter((p) => p.says >= best - 1), core = most.length > 0 ? dice.pick(fresh(most.map((p) => p.x), 'key'), 'caption', f.id) : null, got = most.find((p) => p.x === core);
    const key = core?.id ?? `caption.${d.shows}.plain`, slots: Slots = Object.fromEntries(Object.entries(got?.slots ?? {}).filter(([slot]) => core!.line.slots.includes(slot.replace(/[-']$/, ''))));
    const said = (more: Slots = {}): Said => ({ at: now, who: sewer, key, slots: { ...slots, ...more }, fact: f.id, because: null }), first = text(said());

    /** What the other house calls the leader stands on its cloth once. */
    const byName = on?.leader && !pictures.some((p) => p.said?.slots['leader'] === on.leader) ? { more: CALLED, leader: on.leader } : null;
    if (byName && (stand.includes(leader) || about.includes(leader)) && fits(text(said(byName)))) return said(byName);
    // Her remark names people only by name, because the sentence before it has just said who they are.
    const remarks = (of: Caption['tone']): Caption[] => all.filter((x) => x.tone === of && !(away && ABOUT_US.test(x.line.text))).filter((x) => {
      const has = bare(x, naming(x.afar ? either : stand));
      return !!has && fits(`${first} ${fill(x.line.text, has)}`) && repeats(first, x.line.text) === false;
    });
    /** A dog at the door is moving once on a hem. */
    const varied = (from: Caption[]): Caption[] => HABITS.reduce((left, [habit, far]) => {
      const lately = pictures.slice(-far).some((p) => habit.test(one.get(p.said?.slots['more'] ?? '')?.line.text ?? '')), others = lately ? left.filter((x) => !habit.test(x.line.text)) : left;
      return others;
    }, from);
    const hers = varied(remarks(tone)), from = fresh(hers.length > 0 ? hers : varied(remarks('flat')), 'more');
    if (!core || from.length === 0 || !dice.chance(REMARKS[tone], 'remark', f.id)) return said();
    const x = dice.pick(from.flatMap((y) => Array<Caption>(1 + (y.line.when.did ? 1 : 0) + 2 * y.marks.length + y.line.slots.length).fill(y)), 'remark', f.id, 'which'), has = bare(x, naming(x.afar ? either : stand))!;
    return said({ more: x.id, ...Object.fromEntries(x.line.slots.map((slot) => [`more.${slot}`, has[slot]!])) });
  }
  const own = (slots: Slots): Slots => Object.fromEntries(Object.entries(slots).flatMap(([k, v]) => (k.startsWith('more.') ? [[k.slice(5), v]] : [])));
  function text(said: Said | undefined): string {
    const x = said && one.get(said.key), more = said?.slots['more'], remark = more === CALLED ? words.get(CALLED) : more && one.get(more)?.line.text;
    return x ? [fill(x.line.text, said.slots), ...(remark ? [fill(remark, more === CALLED ? said.slots : own(said.slots))] : [])].join(' ') : said?.slots['words'] ?? '';
  }
  return { choose, text, name: say.name };
}
/** The by-name of the leader, on the cloth of a house that uses it. */
const CALLED = 'hem.called';
/** Said of our own house and nobody else's. */
const ABOUT_US = /\b(?:THE WARDEN|WE|US|OUR)\b/;
/** A remark that says once more what has just been said is worth nothing: three words of it, one after another. */
const repeats = (first: string, more: string): boolean => { const w = more.split(/[ .,?]+/).filter(Boolean); return w.some((_, i) => i + 3 <= w.length && ` ${first} `.includes(` ${w.slice(i, i + 3).join(' ')} `)); };
/** What is fine once and a manner the second time, and for how many pictures it rests: an animal, and somebody whom nobody knows. */
const HABITS: [RegExp, Int][] = [
  [/\b(?:BEES?|CATS?|COWS?|CROWS|DOGS?|EELS?|EWES|FISH|FLIES|GEESE|GOATS?|GOOSE|HENS?|HORSES?|LAMBS|MICE|MOTH|MOUSE|MULE|OX|OXEN|PIGS?|SHEEP|SPARROWS|SWALLOWS)\b/, 5],
  [/^(?:NO|SOME)(?:BODY|\sONE)\b/, 5],
];
