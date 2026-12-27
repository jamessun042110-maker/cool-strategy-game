/** What everybody does when the game begins, how long they have done it, and what it costs them. */
import type { Casting, Dice, Int, PersonId, PlaceId, Post, PostId, PowerId } from '@holds/contracts';
import { byId, type C, DAY } from '../look.ts';
import { blankPost, doorIs, postAt } from '../say/posts.ts';
import { dealt } from '../life/person.ts';
import { type House, YOU } from './people.ts';

/** They have worked together for one to six years. */
const since = (c: C, id: string): Int => -c.dice.int(360, 6 * 360, 'since', id) * DAY;
function holds(job: string, at: PlaceId, of: PowerId, who: PersonId | null, by: PersonId | null, c: C): void {
  // Where two powers have their seat in one place, each has a steward of its own.
  const first = postAt(job, at), taken = c.mine.posts[first], id = taken && taken.of !== of ? (`${first}/${of.slice(2)}` as PostId) : first, from = who ? since(c, id) : 0;
  if (c.mine.posts[id]) return;
  c.mine.posts[id] = blankPost(id, of, at, { who, since: from, givenBy: by, handedOver: who ? from : null } satisfies Partial<Post>);
}
export function posts(c: C, cast: Casting[], h: House): void {
  const { powers } = c.s.slices.rivals;
  // The old warden gave these, and nobody has taken them back.
  for (const [who, job] of [['p:steward', 'steward'], [h.captain, 'watch_captain'], ['p:priest', 'priest'], ['p:boatmaster', 'factor'], ['p:doorkeeper', 'doorkeeper'], ['p:tollmaster', 'tollmaster'], ['p:horse-master', 'horse_master'], ['p:works', 'works']] as const)
    holds(job, h.seat, YOU, job === h.vacant ? null : who, null, c);
  for (const x of [...cast].sort(byId)) {
    if (!x.of || x.of === YOU) continue;
    const w = powers[x.of], job = x.as === 'captain' ? 'watch_captain' : x.as === 'council' ? x.job : undefined;
    if (job) holds(job, w?.seat ?? x.at, x.of, x.id, w?.head ?? null, c);
    const skill = job && c.content.posts.find((p) => p.id === job)?.skill, p = c.mine.people[x.id];
    if (skill && p) p.skill[skill] = Math.max(p.skill[skill] ?? 0, dealt(c, 'skill', x.id, skill, 'post'));
  }
  against(c);
  c.mine.seats = seats(c.dice, ['p:steward', h.captain, 'p:priest', 'p:boatmaster', 'p:doorkeeper']);
  doorIs(c);
}
/** Two stools are empty, and never the one in the middle. The steward has that one. */
export function seats(dice: Dice, five: readonly PersonId[]): (PersonId | null)[] {
  const row: (PersonId | null)[] = [null, null, null, five[0]!, null, null, null], others = [...five.slice(1)], first = dice.int(0, 5, 'empty'), second = (first + dice.int(1, 5, 'empty', 'two')) % 6;
  const stools = [0, 1, 2, 4, 5, 6].filter((_, i) => i !== first && i !== second);
  for (const stool of stools) row[stool] = others.splice(dice.int(0, others.length - 1, 'stool', String(stool)), 1)[0]!;
  return row;
}
/**
 * Of those who are good at their post at least a third have to work against their own grain to be. If there are fewer, somebody for whom it is hard
 * turns out to be good at it. Nobody's nature is changed for that.
 */
function against(c: C): void {
  const all = Object.values(c.mine.posts).filter((p) => p.who).sort(byId).map((p) => {
    const kind = c.content.posts.find((x) => x.id === p.job), who = c.mine.people[p.who!];
    return kind && who?.code ? { who, skill: kind.skill, hard: c.ask.mind.fit(who, kind).loadPerSeason >= 1 } : null;
  }).filter((x) => x !== null);
  const good = (): typeof all => all.filter((x) => (x.who.skill[x.skill] ?? 0) >= 4);
  for (const x of all) {
    const now = good();
    if (now.filter((y) => y.hard).length * 3 >= now.length && now.length > 0) return;
    if (x.hard && (x.who.skill[x.skill] ?? 0) < 4) x.who.skill[x.skill] = 4;
  }
}
export type { PostId };
