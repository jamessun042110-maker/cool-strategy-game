/** What is known of the matters of the camp: which are open, what was decided in those that are over, and what the camp has learned from it. */
import type { Affair, FactId, PersonId, PlaceId } from '@holds/contracts';
import { boss } from '../demand.ts';
import { ageOf, alive, base, byId, type C, grown, headed, isPerson, near } from '../look.ts';
import { get } from '../night/keep.ts';
import { seatOfLeader } from '../out.ts';
import { type Answer, type Habit, type Matter, MATTERS, type Part, type Plays } from './table.ts';

const CAMP = 'camp.';
export const isCamp = (kind: string | undefined): boolean => !!kind?.startsWith(CAMP);
export interface Case { c: C; a: Affair; m: Matter; R: Record<Part, PersonId>; me: PersonId; seat: PlaceId; /** The news by which it reached the leader. */ f: FactId | null; until: number }

function caseOf(a: Affair, c: C): Case | null {
  const m = MATTERS.find((x) => CAMP + x.id === a.kind), { one, other, who } = (a.roles ?? {}) as Partial<Record<Part, PersonId>>;
  if (!m || !isPerson(one) || !isPerson(other) || !isPerson(who)) return null;
  return { c, a, m, R: { one, other, who }, me: boss(c), seat: seatOfLeader(c), f: get({ a }, 'news') as FactId | null, until: a.notBefore };
}
/** All of this reign, the oldest first. */
export const casesOf = (c: C): Case[] => Object.values(c.mine.open).filter((a) => isCamp(a.kind)).map((a) => caseOf(a, c)).filter((x): x is Case => x !== null).sort((x, y) => x.a.moved - y.a.moved || byId(x.a.id, y.a.id));
export const ruled = (x: Case): string | null => get(x, 'ruled');
/** Those about which the leader has heard and that still wait for a word. */
export const waiting = (c: C): Case[] => casesOf(c).filter((x) => x.f !== null && ruled(x) === null && x.until > c.s.slices.time.now && alive(x.R.one, c.s) && alive(x.R.other, c.s));
export const line = (x: Case, tail: string): string => `${CAMP}${x.m.id}.${tail}`;

const answerOf = (x: Case): Answer | null => x.m.answers.find((y) => y.id === ruled(x)) ?? null;
/** What the khan has decided in the same manner three times running is what everybody expects from then on. One ruling of another kind ends it. */
export function customOf(c: C): Habit | null {
  const last = casesOf(c).filter((x) => ruled(x) !== null && get(x, 'by') === 'me').map((x) => answerOf(x)?.habit ?? null).slice(-3);
  return last.length === 3 && last.every((h) => h === last[0]) ? (last[0] ?? null) : null;
}

/** Whoever has a part in this matter, each of them once. Null: it cannot be told here. */
export function castOf(m: Matter, c: C): Record<Part, PersonId> | null {
  const { people, posts } = c.s.slices.court, seat = seatOfLeader(c), me = boss(c), own = headed(me, c.s), busy = new Set<PersonId>([me, ...waiting(c).flatMap((x) => [x.R.one, x.R.other])]), found: Partial<Record<Part, PersonId>> = {};
  const all = (Object.keys(people) as PersonId[]).filter((x) => alive(x, c.s)).sort(byId), from = (x: PersonId): PlaceId => base(people[x]!.home);
  const theirs = (): PersonId[] => near(seat, 12, c.s).filter((at) => { const w = c.s.slices.land.places[at]?.answersTo; return !!w && w !== own; }).flatMap((at) => all.filter((x) => from(x) === at && headed(x, c.s) === null));
  const fits = (x: PersonId, p: Plays): boolean => !busy.has(x) && grown(x, c.s) && (!p.sex || people[x]!.sex === p.sex) && ageOf(x, c.s) >= (p.least ?? 0) && ageOf(x, c.s) <= (p.most ?? 200);
  for (const part of ['one', 'other', 'who'] as const) {
    const p = m.parts[part], post = p.post ? Object.values(posts).filter((j) => j.job === p.post && j.of === own && j.who).map((j) => j.who as PersonId) : [];
    // Whoever holds the post speaks for it, whatever their name is.
    const who = post.find((x) => !busy.has(x) && alive(x, c.s)) ?? (people[p.id] && alive(p.id, c.s) && !busy.has(p.id) && (p.from === 'rival' || from(p.id) === seat) ? p.id : undefined)
      ?? (p.from === 'nobody' ? undefined : (p.from === 'rival' ? theirs() : all.filter((x) => from(x) === seat)).find((x) => fits(x, p)));
    if (!who) return null;
    found[part] = who;
    busy.add(who);
  }
  return found as Record<Part, PersonId>;
}
