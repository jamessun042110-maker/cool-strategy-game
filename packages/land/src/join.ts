/** Puts several answers into one, and does to a place what War, Court and death have done to it. */
import type { BandId, Ctx, Fact, FactId, Int, Outcome, PersonId, Place, PowerId } from '@holds/contracts';
import { DAY, YEAR } from './calendar.ts';
import { alive, both, monthOn, move, plain, settle } from './month/common.ts';
import { scattered } from './month/camps.ts';
import { refuge } from './month/index.ts';
import { homeOf, townOf } from './travel.ts';
import { nothing } from './wave.ts';

type C = Ctx<'land'>;
type Out = Outcome<'land'>;

/** A cause that is a number counts within its own answer, so it moves along with it. */
export function joined(c: C, ...all: Out[]): Out {
  const out = nothing(c);
  for (const o of all) {
    const before = out.facts.length;
    for (const f of o.facts) out.facts.push(before === 0 ? f : { ...f, cause: f.cause.map((x) => (typeof x === 'number' ? x + before : x)) });
    out.dues.push(...o.dues);
    out.acts.push(...o.acts);
  }
  return out;
}

/** The gate is open and strangers are inside: from now on the place answers to them. */
function taken(f: Fact, p: Place, c: C, empty: Int): Out {
  const men = new Map<PowerId, Int>();
  for (const id in c.s.slices.war.bands) {
    const b = c.s.slices.war.bands[id as BandId]!;
    if (typeof b.at === 'string' && townOf(b.at) === p.id && b.of !== p.answersTo) men.set(b.of, (men.get(b.of) ?? 0) + b.men);
  }
  const to = [...men].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0], from = p.answersTo;
  if (!to) return nothing(c);
  p.answersTo = to;
  // A ruler whose seat is taken holds nothing there any more. Whoever took it names somebody.
  const beaten = p.holder !== null && from !== null && c.s.slices.rivals.powers[from]?.head === p.holder;
  const fact = { ...plain({ c, at: f.at }, p), by: f.by, who: both(p), data: { from, to }, cause: [f.id], seenBy: f.seenBy };
  const facts: Out['facts'] = from ? [{ ...fact, kind: 'place.left' }, { ...fact, kind: 'place.joined', cause: [f.id, 0] }] : [{ ...fact, kind: 'place.joined' }];
  // A seat that stands empty, because it was stormed only days ago, waits anew for whoever has it now.
  if (!beaten && p.holder !== null) return { ...nothing(c), facts };
  p.holder = null;
  return { ...nothing(c), facts, dues: [{ at: f.at + empty * DAY, to: 'land', what: 'seat', data: { who: null, at: p.id, of: to } }] };
}
/** One household in ten is lost. The others go wherever there is bread, but never to whoever did it, and nobody lives here any more. */
function burned(f: Fact, p: Place, c: C): Out {
  const m = monthOn(c, f.at), by = f.by && c.ask.court.post(f.by, c.s)[0]?.of, band = Object.values(c.s.slices.war.bands).find((b) => b.captain === f.by);
  Object.assign(p, { larder: 0, works: [], stock: { ...(c.mine.city ? { hands: p.stock.hands } : p.stock), grain: 0, silver: 0 } as Place['stock'] } satisfies Partial<Place>);
  settle(p, -Math.ceil(p.households / 10));
  const to = refuge(c, p, p.households, f.at, m.n, band?.of ?? by ?? null);
  if (to && p.households > 0) move(m, p, to, p.households, [f.id]);
  scattered(c, p, to, 10);
  settle(p, -p.households);
  return { ...nothing(c), facts: m.facts };
}

/** Who follows a voice: somebody of their house, otherwise whoever has lived there longest. With nobody else there the holder speaks for the place too. */
export function voiceFor(p: Place, after: PersonId, c: C): PersonId | null {
  const { people, leader } = c.s.slices.court, now = c.s.slices.time.now;
  const here = c.ask.court.under(p.id, c.s).filter((x) => x !== leader && x !== p.holder && alive(c.s, x) && people[x]!.born <= now - 16 * YEAR);
  return here.find((x) => people[x]!.kin.some((k) => k.who === after) || people[after]?.kin.some((k) => k.who === x)) ?? here[0] ?? p.holder;
}

/** What changes who holds a place or speaks for it is kept with the place, because the map goes back over it. */
const CHANGES: readonly Fact['kind'][] = ['person.died', 'person.taken', 'post.given', 'post.taken', 'set-out'];

/**
 * `hear` with everything about holders and voices that hangs on somebody else's fact. `turn` is what the wave makes of it, and it goes first: it empties the
 * seat of somebody who has died.
 */
export function follow(f: Fact, c: C, turn: (f: Fact, c: C) => Out, mourning: Int, empty: Int): Out {
  const { mine, s } = c, places = f.kind === 'set-out' || f.kind === 'gate.opened' || f.kind === 'place.burned' ? [mine.places[townOf(f.where ?? 'l:road')]] : Object.values(mine.places);
  const here = places.filter((p): p is Place => p !== undefined);
  if (f.kind === 'gate.opened') return here[0] ? joined(c, turn(f, c), taken(f, here[0], c, empty)) : turn(f, c);
  if (f.kind === 'place.burned') return here[0] ? joined(c, turn(f, c), burned(f, here[0], c)) : turn(f, c);
  // Whoever is named to follow a ruler takes the seat.
  if (f.kind === 'ruler.named') for (const id in s.slices.rivals.powers) {
    const w = s.slices.rivals.powers[id as PowerId]!, seat = mine.places[w.seat];
    if (seat?.answersTo === w.id && w.head !== null && f.who.includes(w.head)) seat.holder = w.head;
  }
  if (!CHANGES.includes(f.kind)) return turn(f, c);

  const was = here.map((p) => ({ p, holder: p.holder, voice: p.voice })), out = turn(f, c), dues = [...out.dues];
  const later = (days: Int, what: string, p: Place, who: PersonId | null): void => { dues.push({ at: f.at + days * DAY, to: 'land', what, data: { who, at: p.id, of: p.answersTo } }); };
  const post = f.kind === 'post.given' || f.kind === 'post.taken' ? s.slices.court.posts[f.data.post] : undefined;
  if (post?.job === 'governor') for (const id of post.at) {
    const p = mine.places[townOf(id)], power = s.slices.rivals.powers[post.of];
    // Whoever is governor of a place holds it. Only at the seat the ruler does.
    if (!p || p.answersTo !== post.of || power?.seat === p.id) continue;
    // Beside a living holder a governor is a deputy, and the place keeps whom it has.
    if (f.kind === 'post.given') p.holder ??= f.who[0] ?? post.who;
    else if (p.holder !== null && f.who.includes(p.holder)) { p.holder = null; later(empty, 'seat', p, null); }
  }
  if (f.kind === 'person.taken') for (const p of here) if (p.holder !== null && f.who.includes(p.holder) && s.slices.rivals.powers[p.answersTo ?? 'w:nobody']?.head !== p.holder) {
    p.holder = null;
    later(empty, 'seat', p, null);
  }
  for (const { p, holder, voice } of was) {
    // Whoever has given up a seat leaves the town in the same minute.
    const left = f.kind === 'set-out' && p.holder === null && f.by !== null && f.by !== p.voice && homeOf(s, f.by) === p.id;
    if (left || p.holder !== holder || p.voice !== voice) (mine.kept[p.id] ??= []).push(f.id);
    if (voice && f.kind === 'person.died' && f.who.includes(voice)) later(mourning, 'voice', p, voice);
  }
  return { ...out, dues };
}

/** The changes of the last ten years that belong to a place, as far as the facts still tell. */
export function keptOf(c: C, at: Place['id'], since: Int): FactId[] {
  return (c.s.about[at] ?? []).filter((id) => { const f = c.s.facts[id]; return f?.where === at && f.at >= since && (f.kind === 'place.left' || f.kind === 'place.joined'); });
}
