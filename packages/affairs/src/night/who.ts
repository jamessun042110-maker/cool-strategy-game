/** Who is who in the first night. World's people come by their id. Where one of them does not live, whoever fits best takes the part. */
import type { PersonId, PlaceId } from '@holds/contracts';
import { boss } from '../demand.ts';
import { keeper } from '../door.ts';
import { ageOf, alive, base, byId, type C, grown, headed, near } from '../look.ts';

export const ROLES = ['lamp', 'captain', 'chief', 'other', 'cousin', 'mother', 'brother', 'friend', 'elder', 'spy', 'herder', 'child'] as const;
export type Role = (typeof ROLES)[number];
export type Cast = Record<Role, PersonId>;

const NAMED: Record<Role, PersonId> = {
  lamp: 'p:maral', captain: 'p:arslan', chief: 'p:chagan', other: 'p:jamuka', cousin: 'p:bolad', mother: 'p:mother', brother: 'p:kadan', friend: 'p:yadir',
  elder: 'p:esen', spy: 'p:taki', herder: 'p:olar', child: 'p:checheken',
};
/** The lines say he or she, because what has happened does. */
const SEX: Partial<Record<Role, 'f' | 'm'>> = { lamp: 'f', mother: 'f', elder: 'f', spy: 'm', herder: 'm', child: 'f' };

/** Everybody the night has a part for, each of them once. Null: too few people live here. */
export function castOf(seat: PlaceId, c: C): Cast | null {
  const { people, posts } = c.s.slices.court, me = boss(c), own = headed(me, c.s), found: Partial<Cast> = {}, used = new Set<PersonId>([me]);
  const all = (Object.keys(people) as PersonId[]).filter((x) => alive(x, c.s)).sort(byId), from = (x: PersonId): PlaceId => base(people[x]!.home);
  const here = all.filter((x) => from(x) === seat), away = near(seat, 12, c.s).filter((x) => c.s.slices.land.places[x]?.answersTo !== own).flatMap((at) => all.filter((x) => from(x) === at));
  const posted = (job: string): PersonId[] => Object.values(posts).filter((j) => j.job === job && j.of === own && j.who).map((j) => j.who as PersonId);
  const kin = (as: string): PersonId[] => (people[me]?.kin ?? []).filter((k) => k.as === as).map((k) => k.who), aged = (list: PersonId[], least: number, most: number): PersonId[] => list.filter((x) => ageOf(x, c.s) >= least && ageOf(x, c.s) <= most);
  const place = c.s.slices.land.places[seat], rulers = away.filter((x) => headed(x, c.s) !== null);
  const FIT: Record<Role, () => (PersonId | null | undefined)[]> = {
    lamp: () => [keeper(c), ...here], captain: () => [...posted('watch_captain'), ...here], chief: () => [place?.voice, place?.holder, ...here], other: () => rulers,
    cousin: () => away.filter((x) => headed(x, c.s) === null), mother: () => [...kin('parent'), ...aged(here, 45, 99)], brother: () => [...kin('sibling'), ...aged(here, 18, 40)], friend: () => aged(here, 18, 50),
    elder: () => aged(away, 45, 99), spy: () => aged(away, 16, 35), herder: () => here, child: () => all.filter((x) => from(x) === seat && ageOf(x, c.s) < 15),
  };
  for (const role of ROLES) {
    const fits = (x: PersonId | null | undefined): x is PersonId => !!x && alive(x, c.s) && !used.has(x) && (role === 'child' || role === 'spy' || grown(x, c.s));
    const list = [NAMED[role], ...FIT[role]()].filter(fits), sex = SEX[role], who = list.find((x) => x === NAMED[role] || !sex || people[x]?.sex === sex) ?? list[0];
    if (!who) return null;
    found[role] = who;
    used.add(who);
  }
  return found as Cast;
}
