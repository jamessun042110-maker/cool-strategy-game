/** What people have given their word on, and what comes of it. */
import type { Act, Charge, Fact, FactId, Goal, Heard, Int, Minute, PersonId, PlaceId, Vow, VowId } from '@holds/contracts';
import {
  about, aboutAt, add, alive, base, type C, DAY, due, headOf, isFact, type Made, nothing, now, once, type Out, ofWeight, personOf, placeOf, plain, present, type S, seatOf, serves,
} from '../look.ts';
import { couldSay, lastHeard, learn } from '../news/heard.ts';
import { given, isSo } from './goals.ts';

type Common = Omit<Extract<Made, { kind: 'vow.made' }>, 'kind' | 'data'>;
/** So long after its date somebody still waits for what they were told. */
const WAITS = 10 * DAY, SOMEDAY = 30 * DAY;

function write(c: C, v: Omit<Vow, 'id' | 'state'>): Vow {
  let n = 1;
  while (c.mine.vows[`v:${now(c.s)}-${n}`]) n++;
  const vow: Vow = { ...v, id: `v:${now(c.s)}-${n}`, state: 'open' };
  c.mine.vows[vow.id] = vow;
  return vow;
}
/** `asked`: the fact in which somebody had asked for it. It is named in `cause`, and whoever keeps such a word loses no week by it. */
function made(v: Vow, common: Common, asked: FactId | null, s: S): Out['facts'][number] {
  if (asked && s.facts[asked]?.by !== v.by) v.asked = asked;
  return { ...common, by: v.by, who: v.to, act: v.words, cause: once([...(asked ? [asked] : []), ...common.cause]), kind: 'vow.made', data: { vow: v.id } };
}
/** Rivals look after the day on which a league ends. A peace that has held until its day is over with that day. */
const dated = (v: Vow, s: S): Out['dues'] => (v.due === null || (v.kind === 'treaty' && !isPeace(v, s)) ? [] : [due('vow.due', v.due, v.id)]);
const isPeace = (v: Vow, s: S): boolean => [v.by, ...v.to].some((x) => headOf(x, s)?.id === v.words.about);
export const dateIn = (a: Act): Minute | null => a.say?.by ?? (typeof a.until === 'number' ? a.until : null);

/** An offer between two who each head a power, about a power: a league against it, or peace with it. Whoever is only asked to break another treaty makes no new one. */
export const isTreaty = (a: Act, s: S): boolean =>
  a.verb === 'offer' && a.about !== null && a.about.startsWith('w:') && headOf(a.by, s) !== null && a.to.some((x) => headOf(x, s) !== null) && !(a.want.length > 0 && a.want.every((g) => g.that === 'breaks'));

/** Somebody gives their word. */
export function binds(a: Act, to: PersonId[], common: Common, c: C): Out {
  const out = nothing(c), offer = isFact(a.about) ? c.s.facts[a.about] : undefined;
  // This is how the leader says yes: a promise about the fact of the offer.
  if (a.verb === 'promise' && offer?.kind === 'asked' && offer.act && offer.by && to.includes(offer.by)) {
    // One yes, one word. Saying it again adds nothing.
    const his = takesOver(offer, a.by, true, common, c);
    if (his) return his;
    if (agreed(offer.id, a.by, c.s)) return { ...out, facts: [{ ...common, kind: 'said', data: { claims: null } }] };
    const both = bindsBoth(offer.act, a.by, offer.id, c, common, a);
    if (both.facts.length > 0) return both;
  }
  const kind = a.verb === 'swear' ? 'oath' : a.verb === 'threaten' ? 'threat' : 'promise';
  const v = write(c, { kind, by: a.by, to, words: a, heard: a.before.filter((x) => x !== a.by), due: dateIn(a) });
  out.facts.push(made(v, common, offer?.kind === 'asked' ? offer.id : null, c.s));
  out.dues.push(...dated(v, c.s));
  return out;
}
/**
 * Somebody has given their word in the name of whoever they serve, and asks whether that was right. With a yes it is that person's own word from now
 * on. With a no the one who gave it takes it back, and the shame is theirs. Null: they have asked for something else.
 */
export function takesOver(asked: Fact, who: PersonId, yes: boolean, common: Common, c: C): Out | null {
  const first = isFact(asked.act?.about) ? c.s.facts[asked.act.about] : undefined, v = first?.kind === 'vow.made' && first.by === asked.by ? c.mine.vows[first.data.vow] : undefined, out = nothing(c);
  if (!v || v.state !== 'open' || v.by === who || v.to.includes(who) || !asked.act || asked.act.want.length > 0) return null;
  if (!yes) return ends(v, 'broken', [asked.id], c, { by: v.by });
  const own = write(c, { kind: 'promise', by: who, to: v.to, words: { ...v.words, by: who }, heard: v.heard, due: v.due });
  out.facts.push(made(own, { ...common, who: v.to }, asked.id, c.s));
  out.dues.push(...dated(own, c.s));
  return add(out, ends(v, 'released', [asked.id], c));
}
/** Whether somebody has said yes to this already. */
export function agreed(offer: FactId, who: PersonId, s: S): boolean {
  const asked = s.facts[offer]!.at;
  for (const f of about(who, s)) { if (f.at < asked) return false; if (f.kind === 'vow.made' && f.cause.includes(offer)) return true; }
  return false;
}
/**
 * What a yes makes: a vow for each side that still owes something. In the vow of whoever says yes the words are turned round, so what was wanted of
 * them stands in `give`. A treaty is one vow, and Rivals look after it.
 */
export function bindsBoth(a: Act, who: PersonId, asked: FactId | null, c: C, common: Common, answer: Act | null = null): Out {
  const out = nothing(c), heard = once([...a.before, ...(answer?.before ?? [])]).filter((x) => x !== a.by && x !== who), date = answer && dateIn(answer) !== null ? dateIn(answer) : dateIn(a);
  const put = (v: Omit<Vow, 'id' | 'state' | 'heard'>, more: Partial<Common> = {}): void => {
    const vow = write(c, { ...v, heard });
    out.facts.push(made(vow, { ...common, ...more }, asked, c.s));
    out.dues.push(...dated(vow, c.s));
  };
  if (isTreaty(a, c.s)) { put({ kind: 'treaty', by: a.by, to: [who], words: a, due: date }, { charges: [] }); return out; }
  // Whoever swore or promised first has given their word already.
  const given = a.verb === 'swear' || a.verb === 'promise';
  const owes = answer && answer.give.length > 0 ? answer.give : a.want, turned: Act = { ...(answer ?? a), by: who, to: [a.by], give: owes, want: a.give };
  if (owes.some((g) => isOwed(g, c.s))) put({ kind: 'promise', by: who, to: [a.by], words: turned, due: date });
  if (!given && a.give.some((g) => isOwed(g, c.s))) put({ kind: 'promise', by: a.by, to: [who], words: a, due: date }, { charges: [] });
  return out;
}
/** Whoever says that they will go on with something gives their word on it, although it is so today. */
const isOwed = (g: Goal, s: S): boolean => g.not === true || LASTS.includes(g.that) || isSo(g, now(s), s) !== true;
/** Whoever says that something is so will be held to it, true or not. The fact is what was said, so there is no other. */
export function foretells(a: Act, to: PersonId[], c: C, out: Out): void {
  const date = dateIn(a);
  // Whoever lays claim to a realm says what they want, not what is so.
  if (!a.claims || to.length === 0 || (a.claims.that === 'holds' && a.claims.who === a.by && a.claims.what?.startsWith('w:'))) return;
  const v = write(c, { kind: 'forecast', by: a.by, to, words: { ...a, give: [a.claims] }, heard: a.before.filter((x) => x !== a.by), due: date === null ? now(c.s) + SOMEDAY : date + WAITS });
  out.dues.push(...dated(v, c.s));
}

// ------------------------------------------------------------------ keeping and breaking

/** When it was made. The deal's vows carry other names. */
const minuteOf = (v: Vow): Minute | null => { const at = /^v:(\d+)-\d+$/.exec(v.id); return at ? Number(at[1]) : null; };
/** The fact in which somebody gave their word, or said that something is so. */
export function madeBy(v: Vow, s: S): Fact | null {
  const was = MADE.get(v);
  if (was && s.facts[was.id] === was) return was;
  const f = firstOf(v, s);
  if (f) MADE.set(v, f);
  return f;
}
/** The fact in which a word was kept, broken or given back. */
export function endOf(v: Vow, s: S): Fact | null {
  const was = ENDED.get(v);
  if (was && s.facts[was.id] === was) return was;
  const at = minuteOf(v) ?? 0;
  for (const f of about(v.by, s)) {
    if (f.at < at) break;
    if ((f.kind === 'vow.kept' || f.kind === 'vow.broken' || f.kind === 'vow.released') && f.data.vow === v.id) { ENDED.set(v, f); return f; }
  }
  return null;
}
/** Neither ever changes, and a reign holds hundreds of words, so each is looked for once. */
const MADE = new WeakMap<Vow, Fact>(), ENDED = new WeakMap<Vow, Fact>();
function firstOf(v: Vow, s: S): Fact | null {
  const at = minuteOf(v), is = (f: Fact): boolean => (f.kind === 'vow.made' ? f.data.vow === v.id : v.kind === 'forecast' && f.kind === 'said' && f.at === at && f.data.claims !== null);
  if (at !== null) { for (const f of aboutAt(v.by, at, s)) if (is(f)) return f; return null; }
  for (const id of s.about[v.by] ?? []) { const f = s.facts[id]; if (f && f.at >= 0) break; if (f && is(f)) return f; }
  return null;
}
const since = (v: Vow, s: S): Minute => minuteOf(v) ?? madeBy(v, s)?.at ?? 0;
const KEPT: Charge = { fn: 'L', size: 1, sign: 1, mode: 'gave', on: [] }, BROKEN: Charge = { fn: 'L', size: 2, sign: -1, mode: 'pressed', on: [] };

/** It hurt if a fifth of what they had went with it, or somebody of theirs. */
function hurt(v: Vow, from: Minute, s: S): boolean {
  return v.words.give.some((g) => {
    if (g.that === 'marries' || (g.that === 'gets' && g.what?.startsWith('l:'))) return true;
    if (g.that !== 'gets' || !g.what?.startsWith('s:')) return false;
    const left = s.slices.land.places[base(seatOf(v.by, s))]?.stock[g.what.slice(2) as 'grain'] ?? 0, gone = given(g, from, s, v.by);
    return gone > 0 && gone * 4 >= left;
  });
}
/** How much of a promised number has come, so that people can say "Forty, you said. Twenty-eight came." Null if it was no number. */
function came(v: Vow, s: S): Int | null {
  const g = v.words.give.find((x) => x.that === 'gets' && x.what?.startsWith('s:') && (x.n ?? 0) > 1);
  return g ? given(g, since(v, s), s, v.by) : null;
}
interface Ending { by?: PersonId | null; where?: PlaceId | null; waited?: boolean; hears?: PersonId }
/**
 * The end of a vow. Whoever is there sees it: those it concerns, and everybody of weight if it was no secret. Elsewhere people hear of it like of
 * anything else. Only a word that somebody waited for in vain they miss themselves, wherever they are (`waited`), and whoever hears of what ended
 * it knows that it has ended (`hears`).
 */
export function ends(v: Vow, state: 'kept' | 'broken' | 'released', cause: FactId[], c: C, how: Ending = {}): Out {
  const out = nothing(c), s = c.s, first = madeBy(v, s), at = how.where ?? placeOf(how.hears ?? v.by, s) ?? base(v.words.at), dear = state === 'kept' && v.kind !== 'forecast' && hurt(v, since(v, s), s);
  v.state = state;
  // A treaty binds both. It is broken by whoever did it.
  const by = (state === 'broken' ? how.by ?? cause.map((x) => s.facts[x]?.by).find((x) => x && (x === v.by || v.to.includes(x))) : null) ?? v.by, sides = [v.by, ...v.to], others = sides.filter((x) => x !== by);
  const charges: Charge[] = state === 'released' ? []
    : state === 'kept' ? [...(v.kind === 'threat' || v.kind === 'forecast' ? [] : [dear ? { fn: 'R', size: 3, sign: 1, mode: 'gave', on: others, good: true, act: 'word_kept_at_cost' } satisfies Charge : { fn: 'R', size: 1, sign: 1, mode: 'gave', on: others } satisfies Charge]), KEPT]
      : [...(v.kind === 'threat' ? [] : [{ fn: 'R', size: 3, sign: -1, mode: 'pressed', on: others, harm: true, act: 'word_broken' } satisfies Charge]), BROKEN];
  const known = v.kind === 'oath' || v.heard.length >= 3, there = present(at, s).filter((x) => sides.includes(x) || v.heard.includes(x) || (known && ofWeight(x, s)));
  const seen = how.hears ? [how.hears] : [...(how.waited ? sides : []), ...there], data: { vow: VowId; got: Int | null } = { vow: v.id, got: came(v, s) };
  out.facts.push({ ...plain(c, at, once([...(first ? [first.id] : []), ...cause])), kind: `vow.${state}`, data, by, who: others, act: v.words, charges, seenBy: once(seen).filter((x) => alive(x, s)) });
  return out;
}

/** The day has come. */
export function dueNow(id: VowId, c: C): Out {
  const v = c.mine.vows[id];
  if (!v || v.state !== 'open') return nothing(c);
  if (!alive(v.by, c.s)) return ends(v, 'released', [], c, { waited: true });
  if (v.kind === 'treaty') return isPeace(v, c.s) ? ends(v, 'kept', [], c, { waited: true }) : nothing(c);
  const from = since(v, c.s), all = v.words.give.map((g) => isSo(g, from, c.s));
  if (v.kind === 'forecast') { if (all.includes(false)) return ends(v, 'broken', [], c, { waited: true }); v.state = all.every((x) => x === true) ? 'kept' : 'released'; return nothing(c); }
  if (v.kind === 'threat') {
    // What was asked for has been done. Nobody has to make good on it.
    if (v.words.want.length > 0 && v.words.want.every((g) => isSo(g, from, c.s) === true)) return ends(v, 'released', [], c);
    return ends(v, all.every((x) => x !== false) ? 'kept' : 'broken', [], c, { waited: true });
  }
  return ends(v, all.includes(false) ? 'broken' : 'kept', [], c, { waited: true });
}
/** What brings a word to its end before its day: it has been done in full, or it can never be done any more. */
const DOES: ReadonlySet<Fact['kind']> = new Set<Fact['kind']>([
  'shared', 'stock.drawn', 'came', 'post.given', 'post.taken', 'place.joined', 'place.left', 'person.married', 'person.died', 'raid.done', 'place.burned', 'judged', 'seat.moved', 'league.made',
]);
/** Goals that only hold as long as they hold. Being so today does not keep them. */
const LASTS: readonly Goal['that'][] = ['stays', 'holds', 'is-away', 'loses'];
export function touched(f: Fact, c: C): Out {
  const out = nothing(c);
  if (!DOES.has(f.kind)) return out;
  for (const id in c.mine.vows) {
    const v = c.mine.vows[id as VowId]!;
    if (v.state !== 'open' || v.kind === 'forecast' || v.kind === 'treaty' || v.kind === 'threat' || v.words.give.length === 0 || !names(v, f, c.s)) continue;
    const from = since(v, c.s);
    // A place that leaves breaks the oath of whoever held it or spoke for it.
    if (f.kind === 'place.left' && v.words.give.some((g) => g.that === 'stays' && !g.not && isSo(g, from, c.s) === false)) { add(out, ends(v, 'broken', [f.id], c, { where: f.where })); continue; }
    // Somebody swore that this would never happen, and they or their people have done it.
    if (v.words.give.some((g) => g.not && isSo(g, from, c.s) === false) && f.by !== null && serves(f.by, v.by, c.s)) { add(out, ends(v, 'broken', [f.id], c, { where: f.where })); continue; }
    if (v.words.give.every((g) => !g.not && (!LASTS.includes(g.that) || gained(g, f)) && isSo(g, from, c.s) === true)) add(out, ends(v, 'kept', [f.id], c, { where: f.where }));
  }
  return out;
}
/** A post or a place that somebody was to have, and now they have it. */
const gained = (g: Goal, f: Fact): boolean => g.that === 'holds' && ((f.kind === 'post.given' && f.data.post === g.what && f.who.includes(g.who as PersonId)) || (f.kind === 'place.joined' && (f.where === g.what || f.data.to === g.who)));
const names = (v: Vow, f: Fact, s: S): boolean => {
  if (f.by === v.by || f.who.includes(v.by) || (f.act && f.act.by === v.by)) return true;
  return v.words.give.some((g) => g.who === f.by || f.who.includes(g.who as PersonId) || g.what === f.where || g.who === f.where || (f.where !== null && seatOr(g, s) === f.where) || (f.kind === 'stock.drawn' && seatOr(g, s) === f.data.to));
};
const seatOr = (g: Goal, s: S): string | null => (g.who.startsWith('p:') && personOf(g.who as PersonId, s) ? seatOf(g.who as PersonId, s) : null);

/** Whoever hears of what ended a word of theirs, or one that was given to them, knows from then on that it has ended. */
export function endedBy(who: PersonId, h: Heard, c: C, keep: Int): Out {
  const out = nothing(c), f = c.s.facts[h.fact]!;
  for (const x of about(who, c.s)) {
    if (x.at < f.at) break;
    if ((x.kind !== 'vow.kept' && x.kind !== 'vow.broken' && x.kind !== 'vow.released') || !x.cause.includes(f.id) || lastHeard(who, x.id, c.s)) continue;
    // Whoever brought the news says it, if they can know it. Otherwise somebody who knows of the vow works it out for themselves.
    const says = couldSay(h.from, x.id, who, c), line = learn(c, who, x, h.how === 'guessed' ? 'guessed' : says ? 'told' : 'counted', says ? h.from : null, x.data, keep);
    if (line) (out.told ??= []).push(line);
  }
  return out;
}
/** Whoever was told something hears that it is not so. */
export function belied(who: PersonId, f: Fact, c: C): Out {
  const out = nothing(c);
  if (!DOES.has(f.kind)) return out;
  for (const id in c.mine.vows) {
    const v = c.mine.vows[id as VowId]!, g = v.words.give[0];
    if (v.state !== 'open' || v.kind !== 'forecast' || !g || !v.to.includes(who) || !(f.by === g.who || f.who.includes(g.who as PersonId) || f.where === g.what || f.where === g.who)) continue;
    if (dateIn(v.words) === null && isSo(g, 0, c.s) === false && LASTS.includes(g.that)) add(out, ends(v, 'broken', [f.id], c, { hears: who }));
  }
  return out;
}
/** Oaths and promises end with the news that one of the two is dead. */
export function diedWith(who: PersonId, dead: readonly PersonId[], f: Fact, c: C): Out {
  const out = nothing(c);
  for (const id in c.mine.vows) {
    const v = c.mine.vows[id as VowId]!;
    if (v.state !== 'open') continue;
    if ((dead.includes(v.by) && v.to.includes(who)) || (v.by === who && v.to.every((x) => dead.includes(x) || !alive(x, c.s)))) add(out, ends(v, 'released', [f.id], c, { hears: who }));
  }
  return out;
}
export const vowsOf = (who: PersonId, s: S): Vow[] => Object.values(s.slices.court.vows).filter((v) => v.by === who || v.to.includes(who) || v.heard.includes(who));
