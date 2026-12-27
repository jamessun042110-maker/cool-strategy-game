/** Whether something that was sworn, promised or claimed is so. Where the world gives no answer, nobody is accused of anything. */
import type { Fact, FactKind, Goal, Int, Minute, PersonId, PlaceId, PowerId, Ref } from '@holds/contracts';
import { about, alive, base, headOf, isFact, isPerson, isPlace, placeOf, powerOf, type S, seatOf } from '../look.ts';
import { lastHeard } from '../news/heard.ts';

/** Everything about somebody or something since that minute, the newest first. */
function* since(ref: Ref, from: Minute, s: S): Generator<Fact> {
  for (const f of about(ref, s)) { if (f.at < from) return; yield f; }
}
const happened = (ref: Ref, from: Minute, s: S, kinds: readonly FactKind[], fits: (f: Fact) => boolean): boolean => {
  for (const f of since(ref, from, s)) if (kinds.includes(f.kind) && fits(f)) return true;
  return false;
};
const homeOf = (who: Ref, s: S): PlaceId | null => (isPerson(who) ? seatOf(who, s) : isPlace(who) ? base(who) : who.startsWith('w:') ? s.slices.rivals.powers[who as PowerId]?.seat ?? null : null);

/** Whether what is brought to this place is theirs: they hold it, speak for it or rule from it. Somebody who only lives there has nothing of it. */
const owns = (who: PersonId, at: PlaceId, s: S): boolean => { const p = s.slices.land.places[at]; return p?.holder === who || p?.voice === who || headOf(who, s)?.seat === at; };
/** Whether what comes from this place comes from whoever gave their word: it is their seat, they hold it, or it answers to them. */
const isFrom = (by: PersonId, at: PlaceId | null, s: S): boolean => { const p = at && s.slices.land.places[base(at)], own = headOf(by, s); return !!p && (p.holder === by || p.id === seatOf(by, s) || (own !== null && p.answersTo === own.id)); };
/** How much of a stock has come to somebody since then: what was shared out to them, or what was carried to a place of theirs. `by` gave their word on it. */
export function given(g: Goal, from: Minute, s: S, by: PersonId | null = null): Int {
  const live = homeOf(g.who, s), home = live && isPerson(g.who) && (!owns(g.who, live, s) || (by !== null && seatOf(by, s) === live)) ? null : live;
  let shared = 0, carried = 0;
  for (const f of since(isPerson(g.who) || !home ? g.who : home, from, s)) {
    if (f.kind === 'shared') for (const x of f.act?.give ?? []) if (x.what === g.what && (x.who === g.who || homeOf(x.who, s) === home)) shared += x.n ?? 0;
  }
  if (home) for (const f of since(home, from, s)) {
    if (f.kind === 'stock.drawn' && f.data.to === home && `s:${f.data.stock}` === g.what && (by === null || isFrom(by, f.data.from, s))) carried += f.data.n;
    if (f.kind === 'shared' && isPerson(g.who) && !f.who.includes(g.who) && !f.act?.to.includes(g.who)) for (const x of f.act?.give ?? []) if (x.what === g.what && x.who === home) shared += x.n ?? 0;
  }
  return Math.max(shared, carried);
}

function holds(who: Ref, what: Ref, s: S): boolean | null {
  if (isPlace(what)) {
    const p = s.slices.land.places[base(what)];
    if (!p) return null;
    return who.startsWith('w:') ? p.answersTo === who : isPerson(who) ? p.holder === who || (p.answersTo !== null && headOf(who, s)?.id === p.answersTo) : null;
  }
  if (what.startsWith('j:')) {
    const seat = /^j:seat-([1-7])$/.exec(what);
    return seat ? s.slices.court.seats[Number(seat[1]) - 1] === who : s.slices.court.posts[what as `j:${string}`]?.who === who;
  }
  if (what.startsWith('w:')) return isPerson(who) ? headOf(who, s)?.id === what : null;
  if (what.startsWith('b:')) return s.slices.war.bands[what as `b:${string}`]?.captain === who;
  if (what === 't:seat') return isPerson(who) && s.slices.court.seats.includes(who);
  return null;
}
const ASKED: readonly FactKind[] = ['asked', 'vow.made', 'post.given', 'war.called'];

/** Null: nobody can say. */
export function isSo(g: Goal, from: Minute, s: S): boolean | null {
  const yes = plainly({ ...g }, from, s);
  return yes === null ? null : yes !== (g.not === true);
}
function plainly(g: Goal, from: Minute, s: S): boolean | null {
  const { who, what } = g;
  switch (g.that) {
    case 'gets': return what === null ? null : what.startsWith('s:') ? given(g, from, s) >= (g.n ?? 1) : holds(who, what, s);
    case 'holds': return what === null ? null : holds(who, what, s);
    case 'loses': {
      if (what === null) return null;
      if (!what.startsWith('s:')) { const has = holds(who, what, s); return has === null ? null : !has; }
      const home = homeOf(who, s);
      return home === null ? null : happened(home, from, s, ['stock.drawn', 'raid.done'], (f) => (f.kind === 'stock.drawn' ? f.data.from === home && f.data.to !== home : f.kind === 'raid.done' && f.where === home));
    }
    case 'dies': return isPerson(who) ? !alive(who, s) : null;
    case 'learns': return isPerson(who) && isFact(what) ? lastHeard(who, what, s) !== null : null;
    case 'marries': return isPerson(who) ? (s.slices.court.people[who]?.kin ?? []).some((k) => k.as === 'spouse' && (what === null || k.who === what)) : null;
    case 'comes': case 'returns': return isPerson(who) && isPlace(what) ? placeOf(who, s) === base(what) || happened(who, from, s, ['came'], (f) => f.by === who && f.where === base(what)) : null;
    case 'is-away': return isPerson(who) ? placeOf(who, s) !== (isPlace(what) ? base(what) : seatOf(who, s)) : null;
    case 'stays':
      if (isPlace(who) && what?.startsWith('w:')) return holds(what, who, s);
      if (!isPerson(who) || what === null) return isPerson(who) ? alive(who, s) : null;
      if (isPlace(what)) return alive(who, s) && placeOf(who, s) === base(what);
      if (isPerson(what)) return alive(who, s) && placeOf(who, s) === placeOf(what, s);
      return what.startsWith('w:') ? powerOf(who, s) === what : holds(who, what, s);
    case 'pays':
      if (isPerson(what)) return happened(what, from, s, ['shared', 'judged', 'stock.drawn'], (f) => f.by === who || f.act?.by === who);
      return what === 's:silver' || what === 's:grain' || what === 's:hands' ? happened(who, from, s, ['stock.drawn', 'mustered', 'tenth.paid'], () => true) : null;
    case 'is-asked': return isPerson(who) ? happened(who, from, s, ASKED, (f) => f.by !== who && f.act?.to.includes(who) === true) || (what !== null && what.startsWith('w:') && s.slices.rivals.powers[what as PowerId]?.council.includes(who) === true) : null;
    default: return null;
  }
}
/** Whom a goal does something for: its person, or whoever holds and speaks for its place. */
export const forWhom = (g: Goal, s: S): PersonId[] => {
  if (isPerson(g.who)) return [g.who];
  const p = isPlace(g.who) ? s.slices.land.places[base(g.who)] : undefined;
  return p ? [p.holder, p.voice].filter((x): x is PersonId => x !== null) : [];
};
