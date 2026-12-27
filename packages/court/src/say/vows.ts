/** What people have given their word on, and what comes of it. */
import type { Act, Charge, Fact, FactId, Goal, Int, Minute, PersonId, Vow, VowId } from '@holds/contracts';
import {
  about, add, alive, base, type C, DAY, due, headOf, isFact, type Made, nothing, now, once, type Out, personOf, placeOf, plain, type S, seatOf, serves,
} from '../look.ts';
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
function made(v: Vow, common: Common, asked: FactId | null): Out['facts'][number] {
  return { ...common, by: v.by, who: v.to, act: v.words, cause: once([...(asked ? [asked] : []), ...common.cause]), kind: 'vow.made', data: { vow: v.id } };
}
/** Rivals look after the day on which a treaty ends. */
const dated = (v: Vow): Out['dues'] => (v.due === null || v.kind === 'treaty' ? [] : [due('vow.due', v.due, v.id)]);
export const dateIn = (a: Act): Minute | null => a.say?.by ?? (typeof a.until === 'number' ? a.until : null);

/** An offer between two who each head a power, about a power: a league against it, or peace with it. Whoever is only asked to break another treaty makes no new one. */
export const isTreaty = (a: Act, s: S): boolean =>
  a.verb === 'offer' && a.about !== null && a.about.startsWith('w:') && headOf(a.by, s) !== null && a.to.some((x) => headOf(x, s) !== null) && !(a.want.length > 0 && a.want.every((g) => g.that === 'breaks'));

/** Somebody gives their word. */
export function binds(a: Act, to: PersonId[], common: Common, c: C): Out {
  const out = nothing(c), offer = isFact(a.about) ? c.s.facts[a.about] : undefined;
  // This is how the leader says yes: a promise about the fact of the offer.
  if (a.verb === 'promise' && offer?.kind === 'asked' && offer.act && offer.by && to.includes(offer.by)) {
    const both = bindsBoth(offer.act, a.by, offer.id, c, common, a);
    if (both.facts.length > 0) return both;
  }
  const kind = a.verb === 'swear' ? 'oath' : a.verb === 'threaten' ? 'threat' : 'promise';
  const v = write(c, { kind, by: a.by, to, words: a, heard: a.before.filter((x) => x !== a.by), due: dateIn(a) });
  out.facts.push(made(v, common, offer?.kind === 'asked' ? offer.id : null));
  out.dues.push(...dated(v));
  return out;
}
/**
 * What a yes makes: a vow for each side that still owes something. In the vow of whoever says yes the words are turned round, so what was wanted of
 * them stands in `give`. A treaty is one vow, and Rivals look after it.
 */
export function bindsBoth(a: Act, who: PersonId, asked: FactId | null, c: C, common: Common, answer: Act | null = null): Out {
  const out = nothing(c), heard = once([...a.before, ...(answer?.before ?? [])]).filter((x) => x !== a.by && x !== who), date = answer && dateIn(answer) !== null ? dateIn(answer) : dateIn(a);
  const put = (v: Omit<Vow, 'id' | 'state' | 'heard'>, more: Partial<Common> = {}): void => {
    const vow = write(c, { ...v, heard });
    out.facts.push(made(vow, { ...common, ...more }, asked));
    out.dues.push(...dated(vow));
  };
  if (isTreaty(a, c.s)) { put({ kind: 'treaty', by: a.by, to: [who], words: a, due: date }); return out; }
  // Whoever swore or promised first has given their word already.
  const given = a.verb === 'swear' || a.verb === 'promise';
  const owes = answer && answer.give.length > 0 ? answer.give : a.want, turned: Act = { ...(answer ?? a), by: who, to: [a.by], give: owes, want: a.give };
  if (owes.some((g) => isSo(g, now(c.s), c.s) !== true)) put({ kind: 'promise', by: who, to: [a.by], words: turned, due: date });
  if (!given && a.give.some((g) => isSo(g, now(c.s), c.s) !== true)) put({ kind: 'promise', by: a.by, to: [who], words: a, due: date }, { charges: [] });
  return out;
}
/** Whoever says that something is so will be held to it, true or not. The fact is what was said, so there is no other. */
export function foretells(a: Act, to: PersonId[], c: C, out: Out): void {
  const date = dateIn(a);
  if (!a.claims || to.length === 0) return;
  const v = write(c, { kind: 'forecast', by: a.by, to, words: { ...a, give: [a.claims] }, heard: a.before.filter((x) => x !== a.by), due: date === null ? now(c.s) + SOMEDAY : date + WAITS });
  out.dues.push(...dated(v));
}

// ------------------------------------------------------------------ keeping and breaking

/** When it was made. The deal's vows carry other names. */
const minuteOf = (v: Vow): Minute | null => { const at = /^v:(\d+)-\d+$/.exec(v.id); return at ? Number(at[1]) : null; };
/** The fact in which somebody gave their word, or said that something is so. */
export function madeBy(v: Vow, s: S): Fact | null {
  const at = minuteOf(v);
  let looked = 0;
  for (const f of about(v.by, s)) {
    if (f.kind === 'vow.made' ? f.data.vow === v.id : v.kind === 'forecast' && f.kind === 'said' && f.at === at && f.data.claims !== null) return f;
    if ((at !== null && f.at < at) || ++looked > 4000) break;
  }
  return null;
}
const since = (v: Vow, s: S): Minute => minuteOf(v) ?? madeBy(v, s)?.at ?? 0;
const KEPT: Charge = { fn: 'L', size: 1, sign: 1, mode: 'gave', on: [] }, BROKEN: Charge = { fn: 'L', size: 2, sign: -1, mode: 'pressed', on: [] };

/** It hurt if a fifth of what they had went with it, or somebody of theirs. */
function hurt(v: Vow, from: Minute, s: S): boolean {
  return v.words.give.some((g) => {
    if (g.that === 'marries' || (g.that === 'gets' && g.what?.startsWith('l:'))) return true;
    if (g.that !== 'gets' || !g.what?.startsWith('s:')) return false;
    const left = s.slices.land.places[base(seatOf(v.by, s))]?.stock[g.what.slice(2) as 'grain'] ?? 0, gone = given(g, from, s);
    return gone > 0 && gone * 4 >= left;
  });
}
/** How much of a promised number has come, so that people can say "Forty, you said. Twenty-eight came." Null if it was no number. */
function came(v: Vow, s: S): Int | null {
  const g = v.words.give.find((x) => x.that === 'gets' && x.what?.startsWith('s:') && (x.n ?? 0) > 1);
  return g ? given(g, since(v, s), s) : null;
}
/** The end of a vow. Those it was given to learn of it, those who heard it, and whoever gave it. */
export function ends(v: Vow, state: 'kept' | 'broken' | 'released', cause: FactId[], c: C, seen: PersonId[] = [v.by, ...v.to, ...v.heard]): Out {
  const out = nothing(c), first = madeBy(v, c.s), at = placeOf(v.by, c.s) ?? base(v.words.at), dear = state === 'kept' && v.kind !== 'forecast' && hurt(v, since(v, c.s), c.s);
  v.state = state;
  // A treaty binds both. It is broken by whoever did it.
  const by = (state === 'broken' ? cause.map((x) => c.s.facts[x]?.by).find((x) => x && (x === v.by || v.to.includes(x))) : null) ?? v.by, others = [v.by, ...v.to].filter((x) => x !== by);
  const charges: Charge[] = state === 'released' ? []
    : state === 'kept' ? [...(v.kind === 'threat' || v.kind === 'forecast' ? [] : [dear ? { fn: 'R', size: 3, sign: 1, mode: 'gave', on: others, good: true, act: 'word_kept_at_cost' } satisfies Charge : { fn: 'R', size: 1, sign: 1, mode: 'gave', on: others } satisfies Charge]), KEPT]
      : [...(v.kind === 'threat' ? [] : [{ fn: 'R', size: 3, sign: -1, mode: 'pressed', on: others, harm: true, act: 'word_broken' } satisfies Charge]), BROKEN];
  // Whoever is far away hears of it like of anything else. A word that somebody waited for in vain they miss themselves, wherever they are.
  const near = seen.filter((x) => alive(x, c.s) && (placeOf(x, c.s) === at || v.to.includes(x) || x === v.by));
  const data: { vow: VowId; got: Int | null } = { vow: v.id, got: came(v, c.s) };
  out.facts.push({ ...plain(c, at, once([...(first ? [first.id] : []), ...cause])), kind: `vow.${state}`, data, by, who: others, act: v.words, charges, seenBy: once(near) });
  return out;
}

/** The day has come. */
export function dueNow(id: VowId, c: C): Out {
  const v = c.mine.vows[id];
  if (!v || v.state !== 'open') return nothing(c);
  if (!alive(v.by, c.s)) return ends(v, 'released', [], c);
  const from = since(v, c.s), all = v.words.give.map((g) => isSo(g, from, c.s));
  if (v.kind === 'forecast') { if (all.includes(false)) return ends(v, 'broken', [], c); v.state = all.every((x) => x === true) ? 'kept' : 'released'; return nothing(c); }
  if (v.kind === 'threat') {
    // What was asked for has been done. Nobody has to make good on it.
    if (v.words.want.length > 0 && v.words.want.every((g) => isSo(g, from, c.s) === true)) return ends(v, 'released', [], c);
    return ends(v, all.every((x) => x !== false) ? 'kept' : 'broken', [], c);
  }
  return ends(v, all.includes(false) ? 'broken' : 'kept', [], c);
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
    if (f.kind === 'place.left' && v.words.give.some((g) => g.that === 'stays' && !g.not && isSo(g, from, c.s) === false)) { add(out, ends(v, 'broken', [f.id], c)); continue; }
    // Somebody swore that this would never happen, and they or their people have done it.
    if (v.words.give.some((g) => g.not && isSo(g, from, c.s) === false) && f.by !== null && serves(f.by, v.by, c.s)) { add(out, ends(v, 'broken', [f.id], c)); continue; }
    if (v.words.give.every((g) => !g.not && !LASTS.includes(g.that) && isSo(g, from, c.s) === true)) add(out, ends(v, 'kept', [f.id], c));
  }
  return out;
}
const names = (v: Vow, f: Fact, s: S): boolean => {
  if (f.by === v.by || f.who.includes(v.by) || (f.act && f.act.by === v.by)) return true;
  return v.words.give.some((g) => g.who === f.by || f.who.includes(g.who as PersonId) || g.what === f.where || g.who === f.where || (f.where !== null && seatOr(g, s) === f.where) || (f.kind === 'stock.drawn' && seatOr(g, s) === f.data.to));
};
const seatOr = (g: Goal, s: S): string | null => (g.who.startsWith('p:') && personOf(g.who as PersonId, s) ? seatOf(g.who as PersonId, s) : null);

/** Whoever was told something hears that it is not so. */
export function belied(who: PersonId, f: Fact, c: C): Out {
  const out = nothing(c);
  if (!DOES.has(f.kind)) return out;
  for (const id in c.mine.vows) {
    const v = c.mine.vows[id as VowId]!, g = v.words.give[0];
    if (v.state !== 'open' || v.kind !== 'forecast' || !g || !v.to.includes(who) || !(f.by === g.who || f.who.includes(g.who as PersonId) || f.where === g.what || f.where === g.who)) continue;
    if (dateIn(v.words) === null && isSo(g, 0, c.s) === false && LASTS.includes(g.that)) add(out, ends(v, 'broken', [f.id], c, [who]));
  }
  return out;
}
/** Oaths and promises end with the news that one of the two is dead. */
export function diedWith(who: PersonId, dead: readonly PersonId[], f: Fact, c: C): Out {
  const out = nothing(c);
  for (const id in c.mine.vows) {
    const v = c.mine.vows[id as VowId]!;
    if (v.state !== 'open') continue;
    if ((dead.includes(v.by) && v.to.includes(who)) || (v.by === who && v.to.every((x) => dead.includes(x) || !alive(x, c.s)))) add(out, ends(v, 'released', [f.id], c, [who]));
  }
  return out;
}
export const vowsOf = (who: PersonId, s: S): Vow[] => Object.values(s.slices.court.vows).filter((v) => v.by === who || v.to.includes(who) || v.heard.includes(who));
