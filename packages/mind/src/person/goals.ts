/**
 * What an act or a fact would make so, and whether that brings somebody's goal nearer. Goals are compared, never scripted: "gets the toll",
 * "loses the toll" and "does not lose the toll" are one state seen from two sides.
 */
import type { Act, Fact, Goal, Int, PersonId, Ref, Sentence } from '@holds/contracts';
import { bandsOf, cardOf, isFact, isKin, isPerson, isPlace, leaderOf, type S, serves as belongs, some, thinksWell, whereIs, within, YEAR } from '../who.ts';

type State = 'has' | 'at' | 'lives' | 'knows' | 'wed' | 'pays' | 'shamed' | 'asked' | 'breaks' | 'follows';
const STATE: Record<Goal['that'], [State, 1 | -1]> = {
  gets: ['has', 1], holds: ['has', 1], loses: ['has', -1], returns: ['at', 1], comes: ['at', 1], stays: ['at', 1], 'is-away': ['at', -1], moves: ['at', -1],
  dies: ['lives', -1], learns: ['knows', 1], marries: ['wed', 1], pays: ['pays', 1], 'is-shamed': ['shamed', 1], 'is-asked': ['asked', 1], breaks: ['breaks', 1],
  crosses: ['at', 1], follows: ['follows', 1], wavers: ['breaks', 1],
};
const goal = (that: Goal['that'], who: Ref, what: Ref | null = null): Goal => ({ that, who, what });
export const flip = ({ not, ...g }: Goal): Goal => (not ? g : { ...g, not: true });

const touches = (a: Ref, b: Ref): boolean => within(a, b) || within(b, a);
const isStock = (r: Ref): boolean => r.startsWith('s:') || r.startsWith('t:') || isPlace(r) && r.endsWith('/store');
/** 1 if what is so in `now` brings `wish` nearer, -1 if it takes it further away, 0 if the two have nothing to do with each other. */
export function toward(wish: Goal, now: Goal): -1 | 0 | 1 {
  const [a, plus] = STATE[wish.that], [b, minus] = STATE[now.that];
  if (a !== b) return 0;
  const same = (plus * (wish.not ? -1 : 1)) === (minus * (now.not ? -1 : 1)) ? 1 : -1;
  if (wish.what && now.what && !touches(wish.what, now.what)) return 0;
  // Something that was kept back has come out: that scares everybody who keeps something back.
  if (wish.what && !now.what && a !== 'at' && a !== 'knows') return 0;
  // One silver is not twenty.
  if (same === 1 && wish.n !== undefined && now.n !== undefined && now.n < wish.n) return 0;
  if (touches(wish.who, now.who)) return same;
  // Only one can have the toll, so whoever gets it takes it away from everybody else who has it or wants it.
  const alone = a === 'has' && wish.what !== null && now.what === wish.what && !isStock(wish.what) && minus === 1 && !now.not;
  return alone ? (-same as -1 | 1) : 0;
}
/** The strongest effect on a wish. If one part of an act serves it and another hurts it, the hurt counts. */
export function serves(wish: Goal, effects: readonly Goal[]): -1 | 0 | 1 {
  let best: -1 | 0 | 1 = 0;
  for (const e of effects) {
    const v = toward(wish, e);
    if (v < 0) return -1;
    if (v > best) best = v;
  }
  return best;
}
export const nearer = (wish: Goal, effects: readonly Goal[]): boolean => effects.some((e) => toward(wish, e) === 1);

/** Who owns or answers for a thing, as far as somebody could lose it. */
export function ownerOf(ref: Ref | null, s: S): PersonId | null {
  if (!ref) return null;
  if (isPerson(ref)) return ref;
  if (isPlace(ref)) return s.slices.land.places[ref.split('/')[0] as `l:${string}`]?.holder ?? null;
  if (ref.startsWith('w:')) return s.slices.rivals.powers[ref as `w:${string}`]?.head ?? null;
  if (ref.startsWith('b:')) return s.slices.war.bands[ref as `b:${string}`]?.captain ?? null;
  if (ref.startsWith('j:')) return s.slices.court.posts[ref as `j:${string}`]?.who ?? null;
  return null;
}

/** What a sentence brings about once it is done. `by` wants it done, `to` does it. */
export function done(say: Sentence, by: PersonId, to: PersonId | null, s: S): Goal[] {
  const out: Goal[] = [], about = say.about, owner = ownerOf(about, s), here = to && whereIs(to, s);
  if (to) {
    out.push(goal('is-asked', to, about));
    for (const b of say.means.bands) if (s.slices.war.bands[b]?.captain !== to) out.push(goal('gets', to, b));
    if (here && say.at && !touches(here, say.at)) out.push(goal('moves', to, here), goal('comes', to, say.at));
  }
  if (!about) return out;
  switch (say.aim) {
    case 'take': out.push(goal('gets', by, about)); if (owner) out.push(goal('loses', owner, about)); break;
    case 'raid': case 'burn': out.push(goal('loses', about, 's:grain')); if (owner) out.push(goal('loses', owner, about)); break;
    case 'collect': out.push(goal('pays', about, null), goal('loses', about, 's:grain')); break;
    case 'feed': case 'spend': out.push(goal('gets', about, 's:grain')); break;
    case 'hold': case 'guard': if (owner) out.push(goal('holds', owner, about)); break;
    case 'open': case 'cross': out.push(goal('comes', by, about)); break;
    case 'govern': if (to) out.push(goal('gets', to, about)); break;
    case 'find-out': case 'count': out.push(goal('learns', by, about)); break;
    case 'bring': out.push(isPerson(about) ? goal('comes', about, say.at) : goal('gets', by, about)); break;
    case 'escort': out.push(goal('comes', about, say.at)); break;
    case 'chase': out.push(goal('is-away', about)); break;
    case 'leave': out.push(goal('is-away', to ?? by, about)); break;
    case 'come-back': if (to) out.push(goal('returns', to, say.at), goal('gets', to, 't:rest')); break;
    case 'marry': out.push(goal('marries', about)); break;
    case 'free': out.push(goal('gets', about, 't:freedom'), goal('returns', about)); break;
    case 'divide': if (owner) out.push(goal('loses', owner, about)); break;
    case 'decide-yourself': if (to) out.push(goal('gets', to, 't:freedom')); break;
    default:
  }
  return out;
}
/** Whether the leader had this from somebody else than the one who did it. */
export function keptBack(from: PersonId, fact: Fact, s: S): boolean {
  if (!fact.by || fact.by === from) return false;
  const h = s.slices.court.heard[from]?.find((x) => x.fact === fact.id);
  return h ? h.from !== null && h.from !== fact.by : !fact.seenBy.includes(from);
}
export const isOwn = (who: PersonId, of: PersonId, s: S): boolean =>
  cardOf(who, s).watches.includes(of) || bandsOf(of, s).some((b) => b.captain === who) || s.slices.court.people[who]?.home === s.slices.court.people[of]?.home;

/** What a no denies: what it names, or what they had asked for, or the thing itself to each of them. */
export function refused(act: Act, s: S): Goal[] {
  const asked = isFact(act.about) ? s.facts[act.about]?.act : undefined, about = asked ? asked.about : act.about;
  if (act.want.length > 0) return act.want;
  if (asked && asked.want.length > 0) return act.to.includes(asked.by) ? asked.want : [];
  if (!about || isFact(about)) return [];
  return act.to.map((to) => [cardOf(to, s).want, cardOf(to, s).settlesFor].find((g) => g.what === about) ?? goal('gets', to, about));
}
/** What an act gives, without what only comes back: whoever lends twenty has gained nothing when they have them again. */
export const gains = (act: Act): Goal[] => act.give.filter((g) => g.who === act.by || !act.want.some((w) => w.that === 'gets' && g.that === 'gets' && w.who === act.by && w.what === g.what && w.n === g.n));
/** What an act brings nearer in the moment it is said or done, for whoever has to do with it. */
export function effects(act: Act, s: S): Goal[] {
  const out: Goal[] = gains(act), { by, about } = act;
  if (act.verb !== 'refuse' && act.verb !== 'ask') out.push(...act.want);
  for (const to of act.to) {
    // Whoever is asked to give way before his own people is shamed by it, and alone he is not.
    if (act.want.length > 0 && act.before.some((x) => x !== by && isOwn(x, to, s)) && ['offer', 'refuse', 'threaten', 'ask'].includes(act.verb)) out.push(goal('is-shamed', to));
    if (act.say && (act.verb === 'order' || act.verb === 'send-rider' || act.verb === 'ask' || act.verb === 'call')) out.push(...done(act.say, by, to, s));
    if (act.verb === 'call') out.push(goal('is-away', to), goal('is-asked', to, about));
    if (act.verb === 'ask' || act.verb === 'offer') out.push(goal('is-asked', to, about));
    if (act.verb === 'tell' && about) out.push(goal('learns', to, about));
    if (act.verb === 'appoint' && about) out.push(goal('gets', to, about));
    if (act.verb === 'dismiss') { out.push(goal('loses', to, about)); if (act.before.length > 0) out.push(goal('is-shamed', to)); }
    const closer = act.verb === 'seat' ? nearerSeat(act, to, s) : 0;
    if (closer !== 0) out.push(goal(closer > 0 ? 'gets' : 'loses', to, 't:seat'));
    if (act.verb === 'judge' && act.want.length > 0) {
      const deed = isFact(about) ? s.facts[about] : undefined;
      if (act.before.length > 0) out.push(goal('is-shamed', to));
      if (deed && keptBack(by, deed, s)) out.push(goal('learns', by));
    }
    if (act.verb === 'tell' && act.before.length > 0 && isFact(about) && s.facts[about]?.by === to && isWrong(s.facts[about]!)) out.push(goal('is-shamed', to));
  }
  if (act.verb === 'go' && act.say) out.push(goal('comes', by, act.at), ...done(act.say, by, null, s));
  if (act.verb === 'refuse') out.push(...refused(act, s).map(flip));
  // Whoever is taken along to war may stay there.
  if (act.verb !== 'refuse') for (const g of act.want) if (g.that === 'comes' && !g.not && isPerson(g.who) && g.what?.startsWith('w:') && s.slices.rivals.powers[g.what as `w:${string}`]?.head !== by) out.push(goal('dies', g.who));
  return out;
}
/** Whether a seat is nearer to the middle stool than the one they have (1), further away (-1) or as near. A stool that is no seat means they leave the table. */
export function nearerSeat(act: Act, who: PersonId, s: S): -1 | 0 | 1 {
  const off = (seat: Int): Int => (seat > 0 ? Math.abs(seat - 4) : 9), seat = act.about?.startsWith('j:seat-') ? Number(act.about.slice(7)) : 0;
  return Math.sign(off(s.slices.court.seats.indexOf(who) + 1) - off(seat)) as -1 | 0 | 1;
}
export const isWrong = (f: Fact): boolean => f.kind === 'vow.broken' || f.kind === 'order.bent' || f.charges.some((c) => c.harm);

/** What a fact has made so. */
export function outcome(f: Fact, s: S): Goal[] {
  const out: Goal[] = f.act && f.kind !== 'answered' && f.kind !== 'set-out' && f.kind !== 'came' ? effects(f.act, s) : [];
  const [first, second] = f.who, at = f.where, head = (w: `w:${string}` | null): PersonId | null => (w ? s.slices.rivals.powers[w]?.head ?? null : null);
  switch (f.kind) {
    case 'post.given': if (first) out.push(goal('gets', first, f.data.post)); break;
    case 'post.taken': if (first) out.push(goal('loses', first, f.data.post)); break;
    case 'person.died': if (first) out.push(goal('dies', first)); break;
    case 'person.married': if (first) out.push(goal('marries', first, second ?? null)); if (second) out.push(goal('marries', second, first ?? null)); break;
    case 'person.taken': if (first) out.push(goal('is-away', first), goal('loses', first, 't:freedom')); break;
    case 'came': if (f.by && at) out.push(goal('comes', f.by, at)); break;
    case 'left-service': if (f.by) out.push(goal('is-away', f.by), goal('gets', f.by, 't:freedom')); break;
    case 'place.left': case 'place.joined': {
      if (!at) break;
      for (const who of [head(f.data.from), f.data.from].filter(some)) out.push(goal('loses', who, at));
      for (const who of [head(f.data.to), f.data.to].filter(some)) out.push(goal('gets', who, at));
      break;
    }
    case 'ruler.under': {
      const from = head(f.data.from), to = head(f.data.to);
      if (from) out.push(goal('loses', from, f.data.of));
      if (to) out.push(goal('gets', to, f.data.of), goal('holds', f.data.of, to));
      break;
    }
    case 'place.burned': if (at) { out.push(goal('loses', at, 's:grain')); const o = ownerOf(at, s); if (o) out.push(goal('loses', o, at)); } break;
    case 'raid.done': case 'store.short': if (at) out.push(goal('loses', at, 's:grain')); break;
    case 'starved': for (const who of f.who) out.push(goal('dies', who)); break;
    case 'tenth.paid': if (at) out.push(goal('pays', at)); break;
    case 'vow.broken': if (f.by) out.push(goal('breaks', f.by, f.data.vow)); break;
    case 'vow.kept': { const v = s.slices.court.vows[f.data.vow]; if (v) out.push(...v.words.give); break; }
    case 'field.lost': { const h = head(f.data.of); if (h) out.push(goal('is-shamed', h)); break; }
    case 'enemy-in-sight': if (at) out.push(goal('comes', f.data.of ?? 'w:nobody', at)); break;
    default:
  }
  return out;
}
const DONE = new Set<Fact['kind']>(['shared', 'post.given', 'person.married', 'vow.kept', 'came', 'place.joined', 'place.left', 'person.died', 'ruler.under']);
/** Whether it is so by now: read from the world where the world shows it, and otherwise from a deed within a year. A promise is not yet a deed. */
export function isSo(g: Goal, s: S): boolean {
  const { people, posts } = s.slices.court, { who, what } = g, [state, sign] = STATE[g.that], here = isPerson(who) ? whereIs(who, s) : null;
  if (g.not) return false;
  if (state === 'lives') return isPerson(who) && people[who]?.dead !== null && people[who] !== undefined;
  if (state === 'wed') return isPerson(who) && !!people[who]?.kin.some((k) => k.as === 'spouse' && (what === null || k.who === what));
  if (state === 'at') return isPlace(what) && here !== null && within(here, what) === (sign > 0);
  if (state !== 'has' || sign < 0) return false;
  if (what?.startsWith('j:seat')) return s.slices.court.seats[Number(what.slice(7)) - 1] === who;
  if (what?.startsWith('j:')) return posts[what as `j:${string}`]?.who === who;
  if (what === 't:seat') return isPerson(who) && s.slices.court.seats.includes(who);
  if (what?.startsWith('b:')) return s.slices.war.bands[what as `b:${string}`]?.captain === who;
  if (isPlace(what) && !what.includes('/')) {
    // Whoever heads a power has a place when it answers to them, whoever holds it.
    const p = s.slices.land.places[what], to = p?.answersTo;
    return p?.holder === who || to === who || (!!to && s.slices.rivals.powers[to]?.head === who);
  }
  // A power somebody wants to have under them.
  if (who.startsWith('w:') && isPerson(what)) { const { powers } = s.slices.rivals, over = powers[who as `w:${string}`]?.under; if (over && powers[over]?.head === what) return true; }
  const mine = s.about[who] ?? [];
  for (let i = mine.length - 1; i >= 0; i--) {
    const f = s.facts[mine[i]!];
    if (!f || s.slices.time.now - f.at > YEAR || f.at <= 0) return false;
    if (DONE.has(f.kind) && nearer(g, outcome(f, s))) return true;
  }
  return false;
}
/** Whether this takes a wish out of reach: it was refused, or somebody else has it now. A plan or a rumour does not. */
export const denies = (f: Fact, g: Goal, s: S): boolean => (f.act?.verb === 'refuse' || f.act?.verb === 'appoint' || DONE.has(f.kind)) && serves(g, outcome(f, s)) < 0;
/** Whoever it was about is dead. */
export const isVain = (g: Goal, s: S): boolean => g.that !== 'dies' && [g.who, g.what].some((x) => isPerson(x) && s.slices.court.people[x]?.dead !== null && s.slices.court.people[x] !== undefined);
/** Whether somebody could bring this about for another: a post of theirs, goods they have, a seat that is empty, a person in their hands. */
export function couldGive(by: PersonId, g: Goal, s: S, today: boolean = true): boolean {
  const what = g.what, places = s.slices.land.places, seat = by === leaderOf(s);
  if (g.that === 'learns' || g.that === 'is-asked' || g.not) return true;
  if (what === 't:seat') return seat && (!today || s.slices.court.seats.includes(null));
  if (what === 't:rest' || what === 't:freedom') return true;
  if (what === 't:health' || (g.that === 'stays' && what === null)) return false;
  // Nobody can be given away, unless they are close to whoever gives.
  if (g.that === 'marries') return [g.who, what].some((x) => isPerson(x) && (x === by || isKin(x, by, s) || belongs(x, by, s)));
  for (const id in places) {
    const p = places[id as `l:${string}`]!;
    if (p.holder !== by) continue;
    if (what?.startsWith('s:') && (!today || p.stock[what.slice(2) as 'grain'] >= (g.n ?? 1))) return true;
    if (isPlace(what) && within(what, p.id)) return true;
    // A post nobody has thought of yet can still be made.
    if (what?.startsWith('j:') && (s.slices.court.posts[what as `j:${string}`]?.at.includes(p.id) || what.endsWith(`@${p.id}`))) return true;
  }
  if (what?.startsWith('b:')) return s.slices.war.bands[what as `b:${string}`]?.captain === by || seat;
  if (isPerson(what) || what === null) return isPerson(g.who) && (g.who === by || g.who in s.slices.court.people);
  return isFact(what) || what.startsWith('v:');
}
export const likes = (who: PersonId, whom: PersonId, s: S): -1 | 0 | 1 => {
  const x = s.slices.mind.stances[who]?.find((y) => y.about === whom);
  return x ? thinksWell(x) : 0;
};
