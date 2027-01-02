/** The first post that is empty: three people who could have it, on one morning that somebody at the door names beforehand. */
import type { Act, PersonId, PlaceId, PostId } from '@holds/contracts';
import { alive, base, type C, DAY, due, goal, leaderOf, nothing, now, type Out, placeOf, postsOf, seatOf } from '../look.ts';
import { postAt } from '../say/posts.ts';
import type { House } from './people.ts';

interface Morning { post: PostId; who: PersonId[]; at: PlaceId; day: number }
const act = (a: Pick<Act, 'by' | 'verb' | 'venue' | 'at'> & Partial<Act>): Act => ({ to: [], before: [], about: null, say: null, give: [], want: [], until: null, ...a });
/** The game begins in the evening. 14:00 of the first whole day, and 10:00 on one between the third and the sixth. */
export function begins(h: House, c: C): Out {
  const day = c.dice.int(3, 6, 'candidates') * DAY + 10 * 60, m: Morning = { post: postAt(h.vacant, h.seat), who: h.candidates, at: h.seat, day }, last = h.candidates[2]!;
  const way = c.ask.land.travel(c.mine.people[last]!.home, h.seat, 'foot', 0, c.s), data = m as never;
  return { ...nothing(c), dues: [due('candidates.named', DAY + 14 * 60, data), due('candidates.leave', Math.max(6 * 60, day - (way?.minutes ?? DAY) - 60), data), due('candidates.stand', day, data), due('candidates.go', day + STAYS * DAY, data)] };
}
/** Whoever has not been taken goes home after so many days. */
const STAYS = 6;
export function step(what: string, data: unknown, c: C): Out {
  const m = data as Morning, me = leaderOf(c.s), out = nothing(c), door = c.mine.doorkeeper, there = m.who.filter((x) => alive(x, c.s)), home = placeOf(me, c.s) === base(m.at), stranger = m.who[2]!;
  if (what === 'candidates.go') {
    const from = c.mine.people[stranger]?.home, open = !c.mine.posts[m.post]?.who && !home;
    // The leader is not back yet, and the post is still empty. They wait a little longer.
    if (open) return { ...out, dues: [due(what, now(c.s) + STAYS * DAY, data as never)] };
    if (from && alive(stranger, c.s) && placeOf(stranger, c.s) === base(m.at) && base(from) !== base(m.at) && postsOf(stranger, c.s).length === 0) out.acts.push(act({ by: stranger, verb: 'go', venue: 'road', at: base(from) }));
    return out;
  }
  if (c.mine.posts[m.post]?.who || there.length === 0) return out;
  // Whoever leads is out. They come back the next morning, and the one after that.
  if (what === 'candidates.stand' && !home) return { ...out, dues: [due(what, now(c.s) + DAY, data as never)] };
  // Nobody sends a rider after the leader because of an empty post. It is said when they are home.
  if (what === 'candidates.named' && !home) return now(c.s) + DAY < m.day ? { ...out, dues: [due(what, now(c.s) + DAY, data as never)] } : out;
  if (what === 'candidates.named' && door) out.acts.push(act({
    by: door, verb: 'tell', to: [me], venue: 'table', at: base(m.at), about: m.post, claims: goal('comes', there[0]!, base(m.at)),
    say: { aim: 'send-word', about: m.post, at: base(m.at), by: m.day, means: { stock: {}, bands: [], people: there }, doNot: null, ifThen: null, tellMe: null, why: null, left: [] },
  }));
  const last = m.who[2]!;
  if (what === 'candidates.leave' && alive(last, c.s) && placeOf(last, c.s) !== base(m.at)) out.acts.push(act({ by: last, verb: 'go', venue: 'road', at: base(m.at) }));
  // The third came about something else. Somebody has to notice them.
  if (what === 'candidates.stand') for (const who of m.who.slice(0, 2)) if (alive(who, c.s) && placeOf(who, c.s) === base(m.at)) out.acts.push(act({
    by: who, verb: 'offer', to: [me], venue: 'hall', at: seatOf(me, c.s), before: there.filter((x) => x !== who && placeOf(x, c.s) === base(m.at)), about: m.post,
    give: [goal('stays', who, base(m.at))], want: [goal('holds', who, m.post)],
  }));
  return out;
}
/** Everybody who is here, or on the way here, because of an empty post. */
export const comers = (c: C): ReadonlySet<PersonId> => new Set(c.s.slices.time.queue.flatMap((q) => ('due' in q.what && q.what.due.to === 'court' && q.what.due.what.startsWith('candidates.') ? (q.what.due.data as unknown as Morning).who : [])));
