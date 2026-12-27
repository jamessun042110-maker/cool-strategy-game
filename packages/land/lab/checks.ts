/** What a country must be before somebody may be woken in it: docs/plan/land-and-rivals.md, section 2, "Reject the seed", and the nine ways of section 15. */
import type { Fact, FactKind, FactOf, Int, PlaceId, Power, PowerId, State } from '@holds/contracts';
import type { Way } from '../src/deal/rulers.ts';
import { recent } from '../src/ties/asking.ts';
import { daysBetween, FAR, fromOne, ways } from '../src/ways.ts';

const DAY = 1440, YEAR = 360 * DAY;
export const yours = (s: Readonly<State>): Power => Object.values(s.slices.rivals.powers).find((w) => w.head === 'p:you')!;
const inOrder = (a: string, b: string): number => (a < b ? -1 : 1);
/** The four places round the town that somebody is woken in. */
export function around(s: Readonly<State>): PlaceId[] {
  const { land } = s.slices, home = yours(s), w = ways(land);
  return Object.values(land.places).filter((p) => p.answersTo !== home.id).sort((a, b) => daysBetween(w, home.seat, a.id) - daysBetween(w, home.seat, b.id) || inOrder(a.id, b.id)).slice(0, 4).map((p) => p.id);
}

/** Everything that is wrong with it. */
export function faults(s: Readonly<State>): string[] {
  const { land, rivals } = s.slices, home = yours(s), summer = ways(land), winter = ways(land, 'winter'), out: string[] = [], bad = (yes: boolean, what: string): void => { if (yes) out.push(what); };
  const powers = Object.values(rivals.powers), size = (w: Power): Int => Object.values(land.places).filter((p) => p.answersTo === w.id).length, great = powers.filter((w) => size(w) >= 10);
  const longest = Math.max(...summer.days.flat()), snowed = winter.days[winter.at[home.seat]!]!.filter((d) => d >= FAR).length;
  bad(longest >= FAR, 'a place nobody can reach in summer');
  bad(longest < 12 || longest > 19, 'too small or too wide');
  bad(snowed > 12, 'too much is cut off in winter');
  bad(great.length !== 2 || great.some((w) => daysBetween(summer, home.seat, w.seat) < 4), 'the great powers');
  bad(around(s).some((p) => daysBetween(summer, home.seat, p) > 3) || new Set(around(s).map((p) => land.places[p]!.answersTo)).size < 3, 'the neighbours');
  bad(users(s, home.seat) < 8, 'nobody needs the crossing');
  return out;
}
/** For how many places the way to the nearest market leads to this one. */
function users(s: Readonly<State>, at: PlaceId): Int {
  const { land } = s.slices, w = ways(land), market = (id: PlaceId): boolean => { const p = land.places[id]!; return p.kind === 'harbour' || p.gift === 'crossing' || p.households >= 900; };
  return w.ids.filter((id) => {
    if (id === at || market(id)) return false;
    const row = fromOne(w.next, w.at[id]!), best = Math.min(...w.ids.map((to, i) => (market(to) ? row[i]! : FAR)));
    return row[w.at[at]!] === best;
  }).length;
}

/** Which of the nine ways are open near the start on the first day. What only Court or War knows is asked of what they have made of the deal. */
export function open(s: Readonly<State>): Way[] {
  const { land, rivals, court, war } = s.slices, home = yours(s), w = ways(land), powers = Object.values(rivals.powers).filter((x) => x.id !== home.id && x.head !== null), places = Object.values(land.places), now = s.slices.time.now;
  const near = (x: Power, days: Int): boolean => daysBetween(w, home.seat, x.seat) <= days, of = (id: PowerId): typeof places => places.filter((p) => p.answersTo === id);
  const great = powers.filter((x) => of(x.id).length >= 10), men = (id: PowerId): Int => Object.values(war.bands).reduce((n, b) => n + (b.of === id ? b.men : 0), 0);
  const past = (years: Int, ...kinds: FactKind[]): Fact[] => Object.values(s.facts).filter((f): f is Fact => f !== undefined && f.at >= now - years * YEAR && kinds.includes(f.kind));
  const treaty = (a: Power, b: Power): boolean => Object.values(court.vows).some((v) => v.state === 'open' && ((v.by === a.head && v.to.includes(b.head!)) || (v.by === b.head && v.to.includes(a.head!))));
  const hurt = past(2, 'vow.broken') as FactOf<'vow.broken'>[], got: Way[] = [], when = (yes: boolean, way: Way): void => { if (yes) got.push(way); };
  when(powers.some((x) => near(x, 4) && !great.some((g) => g !== x && treaty(x, g)) && hurt.some((f) => f.by === x.head)), 'conqueror');
  when(places.filter((p) => p.answersTo && p.answersTo !== home.id && daysBetween(w, home.seat, p.id) <= 3 && daysBetween(w, p.id, rivals.powers[p.answersTo]!.seat) >= 5 && recent(s, p.id, now - 2 * YEAR, 'raid.done').length > 0).length >= 3, 'shield');
  when(users(s, home.seat) >= 8, 'gate');
  when(powers.filter((x) => places.some((p) => p.answersTo === x.id && daysBetween(w, home.seat, p.id) <= 5) && men(x.id) * 20 < of(x.id).reduce((n, p) => n + p.households, 0)).length >= 2, 'sharer');
  const small = powers.filter((x) => !great.includes(x) && near(x, 4)), alone = places.filter((p) => p.answersTo === null && daysBetween(w, home.seat, p.id) <= 4);
  when(small.length + alone.length >= 5 && hurt.length >= 2, 'arbiter');
  const above = home.under ? rivals.powers[home.under] : undefined, head = above?.head ? court.people[above.head] : undefined;
  when(!!above && !!head && (above.heir === null || head.born <= now - 50 * YEAR), 'loyal-hand');
  const people = land.places[home.seat]!.people, theirs = places.filter((p) => p.people === people), lords = [...new Set(theirs.flatMap((p) => (p.answersTo ? [p.answersTo] : [])))];
  when(theirs.length >= 12 && lords.length >= 3 && lords.some((id) => court.people[rivals.powers[id]!.head ?? 'p:']?.people !== people), 'voice');
  const strength = great.map((g) => men(g.id));
  when(great.length === 2 && great.every((g) => places.some((p) => p.answersTo === g.id && daysBetween(w, home.seat, p.id) <= 6)) && Math.min(...strength) * 4 >= Math.max(...strength) * 3 && !treaty(great[0]!, great[1]!), 'broker');
  return got;
}
