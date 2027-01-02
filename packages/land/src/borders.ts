/** Where the lands of two rulers touch: which lands those are, what two rulers have agreed about them, and what one person knows of their own borders. */
import type {
  Border, Content, Ctx, Due, Edge, EdgeId, Fact, FactData, Goal, KnownBorder, LandApi, Minute, NewFact, Outcome, PersonId, PlaceId, Power, PowerId, Ref, State, Vow, VowId,
} from '@holds/contracts';
import { YEAR } from './calendar.ts';
import { answering } from './held.ts';
import { headOf } from './month/common.ts';
import { recent } from './ties/asking.ts';
import { homeOf, townOf } from './travel.ts';
import { nothing } from './wave.ts';

type C = Ctx<'land'>;
type Out = Outcome<'land'>;
type S = Readonly<State>;
type Beside = NonNullable<LandApi['beside']>;
type Pair = [PowerId, PowerId];

const found = new WeakMap<readonly Edge[], Partial<Record<PlaceId, ReturnType<Beside>>>>();
/** The lands that touch each other, with the stretches of border between them. They are the same in every reign, so they are looked up once for each map. */
export const besideOf = ({ edges }: Pick<Content, 'edges'>): Beside => {
  if (!edges) return () => [];
  const old = found.get(edges), all = old ?? {};
  if (!old) {
    found.set(edges, all);
    for (const e of edges) for (const [a, b] of [e.sides, [e.sides[1], e.sides[0]]]) if (a && b) {
      const list = (all[a] ??= []), known = list.find((x) => x.at === b);
      if (known) known.over.push(e.id); else list.push({ at: b, over: [e.id] });
    }
  }
  return (at) => all[townOf(at)] ?? [];
};

const headed = (s: S, who: PersonId | null | undefined): Power | undefined => (who ? Object.values(s.slices.rivals.powers).find((w) => w.head === who) : undefined);

/**
 * Every stretch between the lands of two powers, and for each of the two what its riders would come into: those stretches, and the lands of the other behind
 * them. Whoever answers to one of the two counts as that one. A ruler and somebody under them have no border, and a land that nobody holds makes none.
 */
function seam({ s, mine }: C, beside: Beside, [a, b]: Pair): { along: EdgeId[]; into: [Set<Ref>, Set<Ref>] } {
  const one = answering(s, a), two = answering(s, b), along: EdgeId[] = [], here = new Set<PlaceId>(), there = new Set<PlaceId>();
  if (!one.has(b) && !two.has(a)) for (const p of Object.values(mine.places)) if (p.answersTo && one.has(p.answersTo)) for (const { at, over } of beside(p.id, s)) {
    const whose = mine.places[at]?.answersTo;
    if (!whose || !two.has(whose)) continue;
    along.push(...over);
    here.add(p.id);
    there.add(at);
  }
  return { along: along.sort(), into: [new Set<Ref>([...along, ...there]), new Set<Ref>([...along, ...here])] };
}
/** These two powers stand on the two sides of a border, each with whoever they answer to. */
function across(s: S, { between: [a, b] }: Border, x: PowerId | null | undefined, y: PowerId | null | undefined): boolean {
  if (!x || !y) return false;
  const one = answering(s, a), two = answering(s, b);
  return (one.has(x) && two.has(y)) || (one.has(y) && two.has(x));
}

/**
 * A treaty is about a border if each of the two says in it that their riders will not cross that border, and if it is the border between the two:
 *   give: [{ that: 'crosses', who: 'w:you', what: 'e:tuul-ford', not: true }], want: [{ that: 'crosses', who: 'w:kerait', what: 'e:tuul-ford', not: true }]
 * `who` is the power or its head. `what` is a stretch between them, or a land of the other one that lies on it, which is all that `crosses` can name. Either
 * of the two may say it, in `give` or in `want`, so an offer that was taken and an oath read the same, also where the words have been turned round. One name
 * for each side is enough, because the whole border between the two goes with it. A peace that only says that each holds what is theirs (`holds`) makes no
 * border, and neither does a promise that only one of them gives.
 */
function agreed(v: Vow, c: C, beside: Beside): { between: Pair; along: EdgeId[] } | null {
  const a = headed(c.s, v.by), b = headed(c.s, v.to[0]);
  if (v.kind !== 'treaty' || !a || !b || a === b) return null;
  const sides = a.id < b.id ? [a, b] as const : [b, a] as const, between: Pair = [sides[0].id, sides[1].id], { along, into } = seam(c, beside, between);
  const says = (i: 0 | 1): boolean => [...v.words.give, ...v.words.want].some((g: Goal) => g.that === 'crosses' && g.not === true && (g.who === sides[i].id || g.who === sides[i].head) && g.what !== null && into[i].has(g.what));
  return says(0) && says(1) ? { between, along } : null;
}
const madeAt = (s: S, v: Vow): Minute | undefined => recent(s, v.by, s.slices.time.now - 40 * YEAR, 'vow.made').find((f) => f.data.vow === v.id)?.at;
/** A yes makes a vow for each of the two. Both were given in one minute, and they are one agreement. */
function carries(s: S, b: Border, id: VowId): boolean {
  const { vows } = s.slices.court, v = vows[id], w = vows[b.vow], at = s.facts[b.sworn]?.at;
  return b.vow === id || (!!v && !!w && v.kind === 'treaty' && v.by === w.to[0] && v.to[0] === w.by && at !== undefined && madeAt(s, v) === at);
}

type How = FactData['border.ended']['how'];
/** These borders hold no longer. From now on there is custom between the two, or war. */
function end(c: C, over: readonly Border[], how: How, f: Pick<NewFact, 'at' | 'where' | 'by' | 'cause'> & { seenBy?: PersonId[] }): Out | null {
  if (over.length === 0) return null;
  c.mine.borders = c.mine.borders!.filter((b) => !over.includes(b));
  return { ...nothing(c), facts: over.map((b): NewFact<'border.ended'> => {
    const heads = b.between.flatMap((w) => headOf(c.s, w));
    // Nobody has to tell the two which day they agreed on.
    return { kind: 'border.ended', at: f.at, where: f.where, by: f.by, who: heads, act: null, data: { between: [...b.between], sworn: b.sworn, how }, charges: [], cause: f.cause.length > 0 ? f.cause : [b.sworn], seenBy: f.seenBy ?? heads };
  }) };
}

/**
 * What something that has happened does to the borders that were agreed. Only `border.sworn` and `border.ended` come back. Null: none, also if a border now
 * runs along other lands, because nobody did that by word.
 */
export function bordersHear(f: Fact, c: C, beside: Beside): Out | null {
  const { s, mine } = c, all = mine.borders ?? [], now = { at: f.at, where: f.where, by: f.by, cause: [f.id], seenBy: f.seenBy };
  if (f.kind === 'vow.made') {
    const v = s.slices.court.vows[f.data.vow], x = v && agreed(v, c, beside);
    if (!x) return null;
    const old = all.find((b) => b.between[0] === x.between[0] && b.between[1] === x.between[1]), { between, along } = x, until = v.due;
    if (old && s.facts[old.sworn]?.at === f.at) return null;
    // Two rulers have one border, so a new word takes the place of the old one. `sworn` is this vow only until Land hears its own fact in the same minute.
    mine.borders = [...all.filter((b) => b !== old), { between, along, sworn: f.id, vow: v.id, until, open: [] }];
    const data = { between: [...between] as Pair, along: [...along], vow: v.id, until };
    return { ...nothing(c), facts: [{ ...now, kind: 'border.sworn', who: f.who, act: null, data, charges: [] }], dues: until === null ? [] : [{ at: until, to: 'land', what: 'border', data: { vow: v.id } }] };
  }
  if (all.length === 0) return null;
  switch (f.kind) {
    case 'border.sworn': { const b = all.find((x) => x.vow === f.data.vow); if (b) b.sworn = f.id; return null; }
    case 'border.crossed': return end(c, all.filter((b) => across(s, b, f.data.by, f.data.of)), 'crossed', now);
    case 'war.called': {
      const by = headed(s, f.by)?.id, against = [f.act?.say?.about, f.act?.about].map((x) => (x?.startsWith('l:') ? mine.places[townOf(x as PlaceId)]?.answersTo : x?.startsWith('w:') ? (x as PowerId) : null));
      // Whoever is called to come along, as in a league that guards one of its own, is no enemy.
      return end(c, all.filter((b) => against.some((w) => across(s, b, by, w) && !headOf(s, w!).some((who) => f.act!.to.includes(who)))), 'war', now);
    }
    case 'vow.released': case 'vow.broken': {
      // On its last day Court may close the vow before Land has come to it, and then it was the day.
      const over = all.filter((b) => carries(s, b, f.data.vow)), past = over.some((b) => b.until !== null && f.at >= b.until);
      return end(c, over, past ? 'date' : 'given-up', now);
    }
    // The border follows the land, and whoever has come under somebody brings theirs along.
    case 'place.left': case 'place.joined': case 'ruler.under': {
      for (const b of all) b.along = seam(c, beside, b.between).along;
      return end(c, all.filter((b) => b.along.length === 0), 'given-up', now);
    }
    default: return null;
  }
}
/** The day on which an agreement ends has come. If it has ended before, or if another one has taken its place, nothing happens. */
export function borderDue(d: Due, c: C): Out {
  const { vow } = d.data as { vow: VowId };
  return end(c, (c.mine.borders ?? []).filter((b) => b.vow === vow), 'date', { at: d.at, where: null, by: null, cause: [] }) ?? nothing(c);
}

/**
 * One border for every power whose lands touch those of this person's power, or of anybody who answers to it. `whose` says whose a land is, as far as this
 * person has heard. Only the lands go by that: war, an agreement, and who answers to whom are taken as they are today.
 */
export function knownBorders(who: PersonId, c: C, api: Pick<LandApi, 'beside'>, whose: (at: PlaceId) => PowerId | null): KnownBorder[] {
  const { s, mine, content } = c, { powers } = s.slices.rivals, home = homeOf(s, who), me = headed(s, who)?.id ?? (home && whose(home));
  if (!me) return [];
  const ours = answering(s, me), lands = (Object.keys(mine.places) as PlaceId[]).sort(), heard = new Map(lands.map((at) => [at, whose(at)]));
  const seams = new Map<PowerId, { along: EdgeId[]; here: Set<PlaceId> }>();
  for (const here of lands) for (const { at, over } of api.beside?.(here, s) ?? []) {
    const own = heard.get(here), other = heard.get(at);
    if (!own || !other || !ours.has(own) || ours.has(other)) continue;
    const x = seams.get(other) ?? { along: [], here: new Set<PlaceId>() };
    x.along.push(...over);
    x.here.add(here);
    seams.set(other, x);
  }
  const keepers = content.posts.some((x) => x.id === 'border') ? Object.values(s.slices.court.posts).filter((x) => x.job === 'border' && x.of === me && x.who !== null).sort((a, b) => (a.id < b.id ? -1 : 1)) : [];
  return [...seams].sort(([a], [b]) => (a < b ? -1 : 1)).map(([other, { along, here }]): KnownBorder => {
    const all = (mine.borders ?? []).filter((b) => across(s, b, me, other)), war = c.ask.war.atWar?.(me, other, s) ?? null;
    // What the two have sworn themselves goes before what somebody above one of them has sworn.
    const sworn = war ? undefined : all.find((b) => b.between.includes(me) && b.between.includes(other)) ?? all[0], is = war ? 'war' : sworn ? 'sworn' : 'custom', fact = war ?? sworn?.sworn ?? null;
    const head = powers[other]?.head, slots = { power: other, ...(head ? { head } : {}) };
    const line = (key: string): KnownBorder['line'] => ({ who: null, key, fact, text: c.ask.voice.text({ at: s.slices.time.now, who: null, key, slots, fact, because: null }, s) });
    // Each of the two remembers what was left out in their own favour, and this is how it is remembered on this side.
    const open = sworn?.open.find((x) => x.of === me);
    return { with: other, along: along.sort(), is, line: line(`border.${is}`), until: sworn?.until ?? null, open: open ? line(open.line) : null, keeper: keepers.find((x) => x.at.some((at) => here.has(townOf(at))))?.who ?? null };
  });
}
