/** How a ruler holds a land: as their own, sworn to them, or by force. After the deal `Place.held` is written here and nowhere else. */
import type { Ctx, Fact, Goal, Holding, Int, NewFact, Outcome, PersonId, Place, PlaceId, Power, PowerId, State } from '@holds/contracts';
import { both } from './month/common.ts';
import { townOf } from './travel.ts';
import { nothing } from './wave.ts';

type C = Ctx<'land'>;
type Out = Outcome<'land'>;
type Made = Out['facts'];

/** A power and everybody who answers to it, directly or further down. A set that grows while one walks over it gives what was added too, and nobody twice, so a circle ends. */
export function answering(s: Readonly<State>, power: PowerId): ReadonlySet<PowerId> {
  const { powers } = s.slices.rivals, all = new Set([power]);
  for (const over of all) for (const id in powers) if (powers[id as PowerId]!.under === over) all.add(id as PowerId);
  return all;
}

/** A gate was opened to armed men. A number is another fact of the same answer, and only one about the same land says how this land came. */
const stormed = (s: Readonly<State>, all: Made, i: Int): boolean => all[i]!.cause.some((x) =>
  (typeof x === 'string' ? s.facts[x]?.kind === 'gate.opened' : x < i && all[x]!.where === all[i]!.where && stormed(s, all, x)));

/**
 * What an answer of Land has done to its lands, seen once more: how each of them is held from now on. Every way in which a land changes its ruler goes
 * through here, once and at the very end, or one land would be sewn twice. A country without borders comes out as it went in.
 */
export function withHeld(c: C, out: Out): Out {
  const { facts } = out, held = new Map<Int, NewFact<'place.held'>>(), { powers } = c.s.slices.rivals;
  facts.forEach((f, i) => {
    if (f.kind !== 'place.joined' && f.kind !== 'place.left') return;
    const p = f.where ? c.mine.places[townOf(f.where)] : undefined, { to } = f.data, was = p?.held;
    if (!p || was === undefined) return;
    // Whoever goes to another ruler has joined them in the next fact.
    if (to === null) { p.held = null; return; }
    if (f.kind === 'place.left') return;
    // A chief who has made themselves a ruler runs their own land and has sworn to nobody.
    p.held = stormed(c.s, facts, i) ? 'force' : p.holder !== null && powers[to]?.head === p.holder ? 'own' : 'sworn';
    held.set(i, { kind: 'place.held', at: f.at, where: p.id, by: f.by, who: f.who, act: null, data: { to, how: p.held, was }, charges: [], cause: [], seenBy: f.seenBy });
  });
  if (held.size === 0) return out;
  // Each new fact moves those behind it down by one, and the numbers among the causes move with them.
  let more = 0;
  const now = facts.map((_, i) => { const at = i + more; if (held.has(i)) more++; return at; });
  return { ...out, facts: facts.flatMap((f, i): Made => {
    const moved = { ...f, cause: f.cause.map((x) => (typeof x === 'number' ? now[x]! : x)) }, next = held.get(i);
    return next ? [moved, { ...next, cause: [now[i]!] }] : [moved];
  }) };
}

/** Only these can change how a land is held that stays where it is. */
const MOVES: ReadonlySet<Fact['kind']> = new Set<Fact['kind']>(['post.given', 'people.accepted', 'vow.made', 'answered']);
const YES: ReadonlySet<string> = new Set(['as-you-would', 'own-way', 'usual']);
/** With these words the land, or whoever speaks for it, stays under this ruler. */
function stays(g: Goal, p: Place, who: PersonId, ruler: Power): boolean {
  const names = (x: Goal['what']): boolean => x !== null && (x === ruler.id || x === ruler.head);
  return !g.not && (g.that === 'stays' ? (g.who === who || g.who === p.id) && names(g.what) : (g.that === 'gets' || g.that === 'holds') && names(g.who) && g.what === p.id);
}
/** Who every land answers to, before anybody has made anything of this fact. */
export type Whose = ReadonlyMap<PlaceId, PowerId | null>;
export const whoseNow = (f: Fact, { mine }: C): Whose | null => (MOVES.has(f.kind) ? new Map(Object.values(mine.places).map((p) => [p.id, p.answersTo])) : null);
/** How this land is held once this has happened. Null: as before. */
function becomes(f: Fact, p: Place, c: C, had: Whose): Holding | null {
  const ruler = p.answersTo && c.s.slices.rivals.powers[p.answersTo], { vows, posts } = c.s.slices.court;
  if (!ruler || !p.held || p.held === 'own') return null;
  if (f.kind === 'post.given') {
    const post = posts[f.data.post], who = f.who[0] ?? post?.who;
    if (!who || post?.job !== 'governor' || post.of !== ruler.id || !post.at.some((at) => townOf(at) === p.id)) return null;
    // Naming the chief they have already changes nothing. A governor for an empty seat may be sitting in it by now, and then that is kept with the land.
    return p.holder === who && !c.mine.kept[p.id]?.includes(f.id) ? null : 'own';
  }
  if (p.held !== 'force') return null;
  if (f.kind === 'people.accepted') return f.data.people === p.people && f.data.to === ruler.id ? 'sworn' : null;
  const who = f.by;
  if (who === null || (who !== p.holder && who !== p.voice)) return null;
  const v = f.kind === 'vow.made' ? vows[f.data.vow] : undefined;
  // Their own word, or a yes to the oath of the ruler, which says in `want` what it is given for.
  const words = v ? (v.by === who && (v.kind === 'oath' || v.kind === 'promise') ? v.words.give : []) : f.kind === 'answered' && f.act?.verb === 'swear' && YES.has(f.data.does) ? f.act.want : [];
  // In this very answer the land may have gone over to whoever it answers to now. How it came is for `withHeld` to say.
  return words.some((g) => stays(g, p, who, ruler)) && had.get(p.id) === p.answersTo ? 'sworn' : null;
}
/**
 * A land that was taken is sworn once whoever holds it or speaks for it has given their word to stay, or once its people have accepted the ruler. It is the
 * ruler's own once they have named somebody to run it. Time alone moves nothing. Null if this fact moves no land. `had`: `whoseNow`, asked before the rest of Land.
 */
export function accepted(f: Fact, c: C, had: Whose | null): Out | null {
  if (!had) return null;
  const facts: Made = [];
  for (const p of Object.values(c.mine.places)) {
    const how = becomes(f, p, c, had), was = p.held;
    if (!how || was === undefined) continue;
    p.held = how;
    facts.push({
      kind: 'place.held', at: f.at, where: p.id, by: f.by, who: both(p), act: null, data: { to: p.answersTo!, how, was },
      charges: [], cause: [f.id], seenBy: f.seenBy,
    });
  }
  return facts.length > 0 ? { ...nothing(c), facts } : null;
}
