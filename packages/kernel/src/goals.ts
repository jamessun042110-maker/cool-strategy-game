/** Is it so, as far as somebody has heard? A leader who waits for something stops waiting when they know it, not when it happens. */
import type { Fact, Goal, PersonId, PlaceId, Ref } from '@holds/contracts';
import { base, type S } from './look.ts';

type Test = (f: Fact, g: Goal) => boolean | null;
const names = (f: Fact, who: Ref): boolean => f.by === who || (f.who as Ref[]).includes(who);
const at = (f: Fact, what: Ref | null): boolean => what === null || (f.where !== null && base(f.where) === base(what as PlaceId));
const moves: Test = (f, g) => {
  if (f.kind === 'came' && f.by === g.who) return at(f, g.what);
  if (f.kind === 'set-out' && f.by === g.who) return false;
  if (f.kind === 'band.arrived' && f.data.band === g.who) return at(f, g.what);
  if (f.kind === 'band.left' && f.data.band === g.who) return false;
  return null;
};
const has: Test = (f, g) => {
  if ((f.kind === 'place.joined' || f.kind === 'place.left') && f.where === g.what) return f.data.to === g.who;
  if (f.kind === 'post.given' && f.data.post === g.what) return names(f, g.who);
  if (f.kind === 'stock.drawn' && g.what === `s:${f.data.stock}` && f.data.to !== null) return names(f, g.who) || f.data.to === g.who;
  if (f.kind === 'shared' && f.who.includes(g.who as PersonId)) return true;
  if (f.kind === 'title.raised' && g.what === `h:${f.data.title}`) return f.data.of === g.who || names(f, g.who);
  return null;
};
/** Once is enough: whoever has been over the border has crossed it, also when they have gone home again. */
const crossed: Test = (f, g) => (f.kind === 'border.crossed' && (f.data.by === g.who || names(f, g.who)) && (f.data.over === g.what || at(f, g.what)) ? true : null);
const lost: Test = (f, g) => {
  if ((f.kind === 'place.left' || f.kind === 'place.joined') && f.where === g.what) return f.data.to !== g.who;
  if (f.kind === 'post.taken' && f.data.post === g.what) return true;
  return null;
};
const kind = (...kinds: Fact['kind'][]): Test => (f, g) => (kinds.includes(f.kind) && names(f, g.who) ? true : null);

/** The newest news that says yes or no decides. Null: it says nothing about this. */
const TESTS: Partial<Record<Goal['that'], Test>> = {
  comes: moves, returns: moves, stays: moves,
  'is-away': (f, g) => { const here = moves(f, { ...g, what: g.what }); return here === null ? null : !here; },
  holds: has, gets: has, loses: lost, crosses: crossed,
  dies: kind('person.died'), marries: kind('person.married'), breaks: kind('vow.broken'), pays: kind('tenth.paid', 'shared', 'stock.drawn'),
  moves: kind('war.called', 'mustered'), 'is-asked': kind('asked', 'order.given'),
};

export function isSo(g: Goal, who: PersonId, s: S): boolean {
  const heard = s.slices.court.heard[who] ?? [];
  if (g.that === 'learns') return g.who === who && heard.some((h) => h.fact === g.what) !== (g.not === true);
  const test = TESTS[g.that];
  if (!test) return false;
  for (let i = heard.length - 1; i >= 0; i--) {
    const f = s.facts[heard[i]!.fact], says = f ? test(f, g) : null;
    if (says !== null) return says !== (g.not === true);
  }
  return false;
}
