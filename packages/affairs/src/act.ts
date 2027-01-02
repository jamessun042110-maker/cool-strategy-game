/** From a way that somebody might try to the act that would do it: where, to whom, face to face or by letter. */
import type { Act, Affair, Goal, PersonId, PlaceId, Ref, Way } from '@holds/contracts';
import { act, base, byId, type C, headed, isPerson, isPlace, near, seatOf, sentence, sort, whereIs } from './look.ts';
import { put, type Roles } from './roles.ts';

const HOSTILE = new Set(['take', 'raid', 'burn', 'collect', 'hold', 'govern', 'bring', 'chase', 'cross', 'open']);
export const isHostile = (a: Act | null): boolean => !!a?.say && HOSTILE.has(a.say.aim);
/** Done, and not only said or asked for. Whoever leaves, builds, takes, or simply does not pay has done something. */
const WORDS = new Set(['ask', 'offer', 'tell', 'show', 'promise', 'swear', 'threaten', 'see', 'name', 'wait']);
export const isDeed = (a: Pick<Act, 'verb'>): boolean => !WORDS.has(a.verb);
/** It only prepares something else. Everything else that is done has settled the matter, as far as whoever did it is concerned. */
export const prepares = (a: Act | null): boolean => !a?.say || ['find-out', 'count', 'send-word'].includes(a.say.aim);

/** What somebody can put on the table. A small share of what their own place has, so that everybody can pay what they offer. */
function gift(who: PersonId, to: PersonId, c: C, key: string): Goal[] {
  const home = whereIs(who, c.s), here = home ? c.s.slices.land.places[home] : undefined;
  const has = (['silver', 'grain', 'hands'] as const).filter((x) => (here?.stock[x] ?? 0) >= 20);
  const stock = has.length > 0 ? c.dice.pick(has, 'gift', key) : 'grain';
  return [{ that: 'gets', who: to, what: `s:${stock}`, n: Math.max(5, Math.min(stock === 'grain' ? 120 : 20, Math.floor((here?.stock[stock] ?? 0) / 10))) }];
}
/** Where a thing is to be found: the place itself, the place of a person or a band, and otherwise where they are themselves. */
export function whereOf(ref: Ref | null, me: PersonId, c: C): PlaceId | null {
  if (isPlace(ref)) return ref;
  if (isPerson(ref)) return whereIs(ref, c.s);
  if (ref && sort(ref) === 'w') return c.s.slices.rivals.powers[ref as `w:${string}`]?.seat ?? null;
  if (ref && sort(ref) === 'b') { const b = c.s.slices.war.bands[ref as `b:${string}`]?.at; return typeof b === 'string' ? base(b) : null; }
  if (ref && sort(ref) === 'j') return c.s.slices.court.posts[ref as `j:${string}`]?.at[0] ?? null;
  return whereIs(me, c.s);
}

/** Nobody can be asked about something they have not heard of. Then it is about the place or the person behind it. */
function known(ref: Ref | null, them: PersonId, c: C): Ref | null {
  const f = ref && sort(ref) === 'f' ? c.s.facts[ref as `f:${string}`] : undefined;
  if (!f || c.ask.court.knows(them, f.id, c.s)) return ref;
  const of = f.act?.about ?? null;
  return of && sort(of) !== 'f' ? of : f.where && base(f.where);
}

/** Null if the way needs somebody or something that is not there. */
export function toAct(a: Pick<Affair, 'id' | 'of' | 'wish' | 'since'> & { roles?: Roles }, way: Way, by: PersonId, c: C): Act | null {
  const roles = a.roles ?? {}, here = whereIs(by, c.s);
  const about = way.about ? put(way.about, roles) : (a.wish.what ?? a.wish.who);
  const to = way.to ? put(way.to, roles) : way.verb === 'go' ? null : put('p:$leader', roles);
  if (!here || about === null || (way.verb !== 'go' && (to === null || to === by))) return null;
  const cause = a.since ? { cause: [a.since] } : {};
  const aim = way.aim;

  if (way.verb === 'go') {
    const at = whereOf(about, by, c);
    if (!at) return null;
    const say = aim ? sentence(aim, about, at) : null;
    if (say && (aim === 'raid' || aim === 'take' || aim === 'burn' || aim === 'chase')) {
      say.means.bands = Object.values(c.s.slices.war.bands).filter((b) => b.captain === by || (headed(by, c.s) === b.of && typeof b.at === 'string' && base(b.at) === here)).map((b) => b.id).sort(byId).slice(0, 2);
    }
    return act({ by, verb: 'go', at, venue: 'road', about, say, want: [a.wish], ...cause });
  }

  const them = to as PersonId, there = seatOf(them, c.s) === null ? whereIs(them, c.s) : whereIs(them, c.s) === null ? null : (c.s.slices.court.leader === them ? seatOf(them, c.s) : whereIs(them, c.s));
  if (!there) return null;
  // Rulers write, and so does everybody to whom the way is longer than three days. The rest come themselves.
  const comes = there !== here && headed(by, c.s) === null && near(here, 3, c.s).includes(there);
  const letter = there !== here && !comes;
  const subject = known(about, them, c), wish: Goal = { ...a.wish, what: a.wish.what && known(a.wish.what, them, c) === a.wish.what ? a.wish.what : null };
  return act({
    by, verb: way.verb, to: [them], at: letter ? here : there, venue: letter ? 'letter' : way.verb === 'name' || way.verb === 'show' ? 'hall' : headed(them, c.s) ? 'hall' : 'table', about: subject,
    say: aim ? sentence(aim, subject, whereOf(subject, by, c)) : null,
    want: [wish], give: ['offer', 'promise', 'swear'].includes(way.verb) ? gift(by, them, c, a.id) : [], ...cause,
  });
}
