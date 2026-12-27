/** A reign written down by role, so that somebody can play it again among other people: my steward, the nearest town that is not mine. */
import { readFileSync } from 'node:fs';
import type { Act, Aim, Int, PersonId, PlaceId, Ref, Sentence, Venue, Verb } from '@holds/contracts';
import { DAY } from './campaign.ts';
import type { Look } from './look.ts';

export interface Step {
  day: Int;
  verb: Verb;
  venue: Venue;
  to: string[];
  at: string | null;
  about: string | null;
  aim: Aim | null;
  stock: Sentence['means']['stock'];
  bands: boolean;
  give: { what: `s:${'grain' | 'silver'}`; n: Int }[];
}
/** Whoever sits with the leader or holds something, each with every role that would describe them. The first one that fits is written down. */
function* roles(l: Look): Generator<[string, Ref]> {
  if (l.seat) yield ['my seat', l.seat];
  for (const [i, p] of l.places.filter((x) => x.id !== l.seat).entries()) yield [`my place ${i}`, p.id];
  for (const [i, p] of l.others.entries()) yield [`other place ${i}`, p.id];
  for (const p of l.v.people) if (p.post && p.at?.value === l.seat) yield [`my ${p.post}`, p.who.id];
  for (const [i, p] of l.v.table.entries()) if (p) yield [`seat ${i}`, p.id];
  for (const [i, p] of l.rulers.entries()) yield [`ruler ${i}`, p];
  for (const [kind, all] of [['my place', l.places.filter((x) => x.id !== l.seat)], ['other place', l.others]] as const)
    for (const [i, p] of all.entries()) { if (p.holder) yield [`holder of ${kind} ${i}`, p.holder.value]; if (p.voice) yield [`voice of ${kind} ${i}`, p.voice.value]; }
  for (const [i, p] of l.company.entries()) yield [`guest ${i}`, p];
}
const roleOf = (l: Look, x: Ref | null): string | null => { for (const [role, ref] of roles(l)) if (ref === x) return role; return null; };
const inRole = (l: Look, role: string): Ref | null => { for (const [r, ref] of roles(l)) if (r === role) return ref; return null; };

/** Null for whatever only makes sense in its own world: an answer in a talk, a wait, a rumour. */
export function stepOf(l: Look, a: Act): Step | null {
  if (l.talk || ['wait', 'ask', 'tell', 'see', 'refuse'].includes(a.verb)) return null;
  const at = a.at.includes('/') ? (a.at.slice(0, a.at.indexOf('/')) as PlaceId) : a.at;
  return {
    day: Math.floor(l.now / DAY), verb: a.verb, venue: a.venue, to: a.to.flatMap((p) => roleOf(l, p) ?? []), at: a.verb === 'go' ? roleOf(l, at) : null, about: roleOf(l, a.say?.about ?? a.about), aim: a.say?.aim ?? null,
    stock: a.say?.means.stock ?? {}, bands: (a.say?.means.bands.length ?? 0) > 0, give: a.give.flatMap((g) => (g.what === 's:grain' || g.what === 's:silver' ? [{ what: g.what, n: g.n ?? 1 }] : [])),
  };
}
/** The same thing done here, or null if nobody and nothing here fits. */
export function again(l: Look, x: Step): Act | null {
  const to = x.to.map((r) => inRole(l, r)), at = x.at ? inRole(l, x.at) : null, about = x.about ? inRole(l, x.about) : null;
  if (to.some((p) => p === null) || (x.at && !at) || (x.about && !about)) return null;
  // Nobody goes for nothing to where they already are. In the winner's world it was a journey.
  if (x.verb === 'go' && !x.aim && at === l.here) return null;
  return l.do(x.verb, {
    venue: x.venue, ...(to.length > 0 ? { to: to as PersonId[] } : {}), ...(at ? { at: at as PlaceId } : {}), ...(about ? { about } : {}), ...(x.aim ? { aim: x.aim } : {}), stock: x.stock, ...(x.bands ? { bands: 'all' as const } : {}),
    give: x.give,
  });
}

/** Where the night keeps the steps of its winner. Without them nobody can copy anything. */
export const winner = (): Step[] | null => { const file = process.env['HOLDS_WINNER']; return file ? (JSON.parse(readFileSync(file, 'utf8')) as Step[]) : null; };
