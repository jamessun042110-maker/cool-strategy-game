/** Looking things up in the world, always from what the kernel keeps for a name and never over all facts. */
import type { Ctx, Fact, FactId, FactKind, Heard, Int, Minute, Outcome, PersonId, PlaceId, PowerId, Slices, Stance, State } from '@holds/contracts';

export const DAY = 1440, MONTH = 43200, YEAR = 518400;
/** The minute of a year in which a picture is finished and its corner can be turned. */
export const MIDWINTER = 315 * DAY + 360;
export type S = Readonly<State>;
export type C = Ctx<'chronicle'>;
export type Sewn = Slices['chronicle']['pictures'][number];

export const nothing = (c: C): Outcome<'chronicle'> => ({ mine: c.mine, facts: [], dues: [], acts: [] });
export const base = (at: PlaceId): PlaceId => at.split('/')[0] as PlaceId;
export const leaderOf = (s: S): PersonId => s.slices.court.leader;
export const alive = (who: PersonId, s: S): boolean => s.slices.court.people[who]?.dead === null;
export const homeOf = (who: PersonId, s: S): PlaceId | null => { const at = s.slices.court.people[who]?.home; return at ? base(at) : null; };
export const headOf = (w: PowerId | null | undefined, s: S): PersonId | null => (w ? s.slices.rivals.powers[w]?.head ?? null : null);
export const powerOf = (who: PersonId, s: S): PowerId | null => {
  for (const id in s.slices.rivals.powers) if (s.slices.rivals.powers[id as PowerId]!.head === who) return id as PowerId;
  return null;
};
export const holderOf = (at: PlaceId | null, s: S): PersonId | null => { const p = at ? s.slices.land.places[base(at)] : undefined; return p?.holder ?? p?.voice ?? null; };
/** The facts that led to this one, and are still known. */
export const causes = (f: Fact, s: S): Fact[] => f.cause.flatMap((id) => s.facts[id] ?? []);
export const caused = (f: Fact, s: S, ...kinds: FactKind[]): Fact | undefined => causes(f, s).find((x) => kinds.includes(x.kind));
/** Reign years are counted from one midwinter to the next. */
export const yearOf = (at: Minute): Int => Math.floor((at - MIDWINTER) / YEAR);
export const seasonOf = (at: Minute): string => ['spring', 'summer', 'harvest', 'winter'][Math.floor((((at % YEAR) + YEAR) % YEAR) / (3 * MONTH))]!;
export const isNight = (at: Minute): boolean => { const clock = ((at % DAY) + DAY) % DAY; return clock >= 1320 || clock < 360; };
/** The seven at the table, and everybody who lives where the leader lives. What only they know is no talk yet. */
export const isOfTheHouse = (who: PersonId, s: S): boolean => s.slices.court.seats.includes(who) || homeOf(who, s) === homeOf(leaderOf(s), s);
/** They saw it, or counted it themselves. */
export const sure = (h: Heard): boolean => h.how === 'saw' || h.how === 'counted';
export const uniq = <T>(all: readonly T[]): T[] => [...new Set(all)];
export const byId = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

export const stanceOf = (who: PersonId, about: PersonId, s: S): Stance | null => s.slices.mind.stances[who]?.find((x) => x.about === about) ?? null;
/** How she sews somebody. Something not made good counts more than anything they did for her. */
export type Tone = 'fond' | 'flat' | 'sour';
export function toneOf(who: PersonId, about: PersonId | undefined, s: S): Tone {
  const x = about && about !== who ? stanceOf(who, about, s) : null;
  if (!x) return 'flat';
  if (x.injuries.some((i) => !i.repairedBy) || x.sentence.line.endsWith('.bad')) return 'sour';
  return x.owes.length > 0 || x.sentence.line.endsWith('.good') ? 'fond' : 'flat';
}
/** The first no of somebody who was brought up to say it. It is politeness, and the real answer comes later. */
export const polite = (f: Fact): boolean => f.kind === 'answered' && f.because?.[0].line === 'custom.third-no.told';
