/** What the View says, as text. Every figure and every fact comes with whoever said it. */
import type { Aim, BandId, Claim, Form, Matter, Minute, PersonId, Phrased, PhrasePart, Ref, View } from '@holds/contracts';
import { content, steppe } from '@holds/contracts/content';
import { MONGOLIA } from './which.ts';
import { phraser } from '@holds/voice';
import { dayOf, isNight } from './game/time.ts';
import { WATCH } from './numbers.ts';
import { APART, CLAIM, DARK, MAP, OPENS, SHORT, TALK, WHOM, WOKEN, and, moment, some, theDay, when } from './words.ts';

/** `to`: whoever hears it. They are "you" in it. */
const said: (v: View, part: PhrasePart, value: Phrased, to?: readonly PersonId[]) => string = phraser(MONGOLIA ? steppe.lines : content.lines);
/** Hours and days as they are said now: "until two at night", "until 12 May". */
export const phrase: typeof said = (v, part, value, to) => (part === 'until' && typeof value === 'number' ? `until ${moment(v.now, value)}` : said(v, part, value, to));
/** A sentence that goes on after other words. Only what is never a name loses its capital. */
export const goesOn = (text: string): string => (/^(?:He|She|It|They|We|You|The|This|That|These|Those|There|A|An|Your|His|Her|Their|Its|Our|My|Nobody|Somebody|Everybody|Nothing|One|Two|Three|Four|Five|Six|Ten|Twenty|Thirty|Forty|All|Some|Many|Most|In|At|By|On|From|After|Then)\b/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text);

/** Lines are written with straight signs, and read with curved ones. */
export const typeset = (s: string): string => s.replace(/(^|[\s(])'/g, '$1\u2018').replace(/'/g, '\u2019').replace(/(^|[\s(])"/g, '$1\u201C').replace(/"/g, '\u201D');

/** Never an id. Somebody without a name is somebody. */
export const nameOf = (v: View, r: Ref | null | undefined): string => (r ? v.names[r] ?? phrase({ ...v, me: { ...v.me, id: 'p:-' } }, 'to', r) : 'nobody');
export const names = (v: View, of: readonly Ref[], word = 'and'): string => and(of.map((r) => nameOf(v, r)), word);
export const face = (v: View, id: PersonId) => (id === v.me.id ? v.me : v.people.find((p) => p.who.id === id)?.who ?? v.table.find((f) => f?.id === id) ?? v.door.find((d) => d.who.id === id)?.who ?? null);
export const postOf = (v: View, id: PersonId): string | null => v.people.find((p) => p.who.id === id)?.post ?? null;
export const pose = (v: View, id: PersonId): string => { const f = face(v, id); return f ? phrase(v, 'pose', f.bearing) : ''; };
/** The thing that waits behind a peg of the strip: the same matter, or the one that runs out at that minute. */
export const matterAt = (v: View, peg: View['strip'][number]): Matter | undefined => v.matters.find((m) => m.about === peg.label.fact) ?? v.matters.find((m) => m.due?.value === peg.at);
/** Two known people with one name both carry their post. */
export function fullName(v: View, id: PersonId): string {
  const name = nameOf(v, id), post = postOf(v, id);
  return post && v.people.some((p) => p.who.id !== id && nameOf(v, p.who.id) === name) ? `${name}, who ${post}` : name;
}

/** People under somebody's lead often have no name but that of whoever leads them, and then the count stands with it. */
export function bandOf(v: View, id: BandId): string {
  const name = nameOf(v, id), men = v.bands.find((b) => b.id === id)?.men.value;
  return men && v.people.some((p) => nameOf(v, p.who.id) === name) ? TALK.with(name, TALK.men(men)) : name;
}
/** Who says it, how they know, and when. */
export function source(v: View, c: Claim<unknown>): string {
  const day = c.asOf === v.now || dayOf(c.asOf) === dayOf(v.now) ? 'today' : when(v.now, c.asOf);
  const on = day.startsWith('the ') ? `on ${day}` : day;
  if (c.saidBy === null) return c.how === 'counted' ? CLAIM.countedYou(on) : c.how === 'saw' ? CLAIM.saw(on) : CLAIM.guessedYou(on);
  const who = nameOf(v, c.saidBy);
  return c.how === 'counted' ? CLAIM.counted(who, on) : c.how === 'guessed' ? CLAIM.guessed(who, on) : CLAIM.told(who, on);
}
export function whose(v: View, c: Claim<Ref | null>, place?: string): string {
  if (c.value === null) return MAP.nobody;
  const power = v.powers.find((p) => p.id === c.value);
  // A power in brackets is called after the place where it sits.
  return power && power.head === v.me.id ? MAP.yours : power?.name === `(${place})` ? MAP.itself : MAP.whose((power?.name ?? nameOf(v, c.value)).replace(/^\((.+)\)$/, '$1'));
}
/** A place that answers to you. */
export const isMine = (v: View, r: Ref): boolean => { const p = v.places.find((x) => x.id === r)?.whose.value; return !!p && v.powers.some((x) => x.id === p && x.head === v.me.id); };
/** Names as they stand inside a sentence: "the gate", "grain". Only people, peoples, powers and places keep their capital. */
export const named = (v: View): View => ({
  ...v, names: Object.fromEntries(Object.entries(v.names).map(([id, n = '']) => [id, id.startsWith('s:') || (/^(?:[fvj]:|l:.+\/)/.test(id) && /^(?:The|An?|What|Who|Your|Her|His|Their|My)\b/.test(n)) ? n.charAt(0).toLowerCase() + n.slice(1) : n])) as View['names'],
});
/** What a day is called when it stands for itself in a sentence: "today", "on the 14th". */
export const onDay = (v: View, at: Minute): string => { const d = when(v.now, at); return d.startsWith('the ') ? `on ${d}` : d; };

/** "until the middle of the night", "until the 14th". */
export const untilWhen = (v: View, at: Minute): string => phrase(v, 'until', at);

// ------------------------------------------------------------------ names for what can be done

/** The home of a spot: "l:eel-weir/gate" is in "l:eel-weir". */
export const placeOf = (id: string): string => id.split('/')[0]!;
export const here = (v: View): string => (typeof v.at === 'string' ? v.at : v.at.road[0]);

/** Whoever is in the room without being the one you talk to: known to stand here, and somebody to whom something can be said. */
export const present = (v: View): PersonId[] => (v.scene.kind !== 'meeting' || v.scene.venue !== 'hall' ? [] : v.people.map((p) => p.who.id).filter((id) =>
  v.scene.kind === 'meeting' && !v.scene.who.includes(id) && !v.scene.behind?.some((b) => b.who === id) && !v.table.some((f) => f?.id === id)
  && v.people.some((p) => p.who.id === id && p.at?.value === v.at && p.at.how === 'saw' && v.now - p.at.asOf < WATCH) && v.can.some((f) => f.to.includes(id) && f.venue !== 'letter' && f.at === v.at)));
export function labelOf(v: View, f: Form): string {
  const about = f.about.length === 1 ? nameOf(v, f.about[0]) : null;
  // More than two names are a list, and a list is no title.
  const who = f.to.length > 2 ? ((f.upTo ?? 1) >= f.to.length ? WHOM.them : WHOM.any) : names(v, f.to, (f.upTo ?? 1) >= f.to.length ? 'and' : 'or');
  if (v.woken?.by === null && f.verb === 'see') return DARK.open;
  if (v.woken?.by === null && f.verb === 'ask') return DARK.ask;
  if (f.verb === 'wait') {
    if (v.woken) return WOKEN.sleep;
    if (v.scene.kind === 'meeting') return here(v).includes('/') || v.scene.who.length === 0 ? TALK.leave : v.scene.who.length > 2 ? TALK.leaveTable : TALK.enough(isNight(v.now));
    return `${OPENS.wait('', null)}${f.untils?.length === 1 ? ` ${phrase(v, 'until', f.untils[0]!)}` : ''}`;
  }
  if (f.verb === 'see') {
    // The same person at a nearer distance is taken aside, and a spot in your own town is somewhere you go.
    if (v.scene.kind === 'meeting' && f.venue !== 'hall' && f.to.some((p) => (v.scene.kind === 'meeting' && v.scene.who.includes(p)) || present(v).includes(p))) return TALK.aside(who);
    return OPENS.see(f.at.includes('/') && f.at !== here(v) && f.to.length <= 1 ? '' : who, f.at.includes('/') ? nameOf(v, f.at) : f.to.length ? null : null);
  }
  if (f.verb === 'go') return OPENS.go('', nameOf(v, f.at));
  if (f.venue === 'letter' && f.to.length > 0) return `${OPENS[f.verb](who, null)}, ${APART.letter}`;
  return OPENS[f.verb](who, about);
}
/** "him", "her", or "them" for several and for nobody. */
export const whom = (v: View, of: readonly PersonId[]): string => { const f = of.length === 1 ? face(v, of[0]!) : null; return WHOM[f ? f.they : 'them']; };
/** In a talk, where it is plain whom you speak to. */
export const shortOf = (v: View, f: Form, of: readonly PersonId[]): string =>
  // Of several who are there a form may take only one, or only some.
  (of.length > 1 && f.to.length > 1 && f.to.length === of.length && (f.upTo ?? 1) === 1 && f.verb !== 'wait' ? SHORT[f.verb](WHOM.one)
    : of.length > 1 && f.to.length > 0 && f.to.length < of.length ? labelOf(v, f)
    : f.verb === 'wait' || (f.verb === 'see' && !f.to.some((p) => of.includes(p))) || (f.verb === 'judge' && f.about.length === 1) || v.woken?.by === null ? labelOf(v, f) : SHORT[f.verb](whom(v, f.verb === 'shout' ? f.to : of)));

export interface Doable { form: Form; label: string }
/** Labels for a list of forms. If two would read alike, whatever sets them apart is said behind them. */
export function doables(v: View, forms: readonly Form[]): Doable[] {
  const out = forms.map((form) => ({ form, label: labelOf(v, form) }));
  const apart: ((f: Form) => string)[] = [
    (f) => APART[f.venue], (f) => APART.at(nameOf(v, f.at)), (f) => (f.about.length > 0 ? names(v, f.about, 'or') : ''), (f) => (f.to.length > 0 ? names(v, f.to, 'or') : ''),
    (f) => (f.costs > 0 ? some(Math.max(1, Math.round(f.costs / 1440)), 'day') : ''),
  ];
  const alike = () => { const n = new Map<string, Doable[]>(); for (const d of out) n.set(d.label, [...(n.get(d.label) ?? []), d]); return [...n.values()].filter((g) => g.length > 1); };
  for (const say of apart) for (const group of alike()) {
    const said = group.map((d) => say(d.form));
    if (new Set(said).size > 1) group.forEach((d, i) => { if (said[i] && !d.label.includes(said[i])) d.label = `${d.label}, ${said[i]}`; });
  }
  for (const group of alike()) group.forEach((d, i) => { if (i > 0) d.label = `${d.label} ${APART.again(i + 1)}`; });
  return out;
}

/** What somebody is to do. Voice's words take an object; without one the last small word goes: "decide yourself about" is "decide yourself". */
export const aimOf = (v: View, a: Aim, object: boolean): string => { const say = phrase(v, 'aim', a); return object ? say : say.replace(/ (?:about|for|to)$/, ''); };
