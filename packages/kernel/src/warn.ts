/** What it means to send riders under arms over a border. Only in a country with borders, and only from what this person knows. */
import type { Form, KnownPlace, Line, PersonId, PlaceId, PowerId, State, Whereabouts } from '@holds/contracts';
import { lineOf } from './forms.ts';
import { base, headOf } from './look.ts';
import type { Rules } from './rules.ts';

/** Null if there are no borders, or nobody's riders to send. Each land is looked up once, however many forms name it. */
export function warner(r: Rules, s: State, who: PersonId): ((f: Form) => { at: PlaceId; line: Line }[]) | null {
  const edges = r.content.edges, mine = headOf(who, s);
  if (!edges?.length || !mine) return null;
  const known = new Map<PlaceId, KnownPlace>(), seen = new Map<string, Line | null>();
  const places = (): typeof known => {
    if (known.size === 0) for (const p of r.each.find((x) => x.name === 'land')!.see(who, r.ctxOf(s)).places ?? []) known.set(p.id, p);
    return known;
  };
  const { powers } = s.slices.rivals;
  /** Whose border it is, if that power is at peace with this one and neither answers to the other. */
  const stranger = (at: PlaceId): PowerId | null => {
    const whose = places().get(at)?.whose.value ?? null;
    return whose === null || whose === mine.id || powers[whose]?.under === mine.id || mine.under === whose || r.ask.war.atWar?.(mine.id, whose, s) ? null : whose;
  };
  const look = (at: PlaceId, from: Whereabouts): Line | null => {
    const way = r.ask.land.travel(from, at, 'foot', s.slices.time.now, s);
    const steps = [typeof from === 'string' ? base(from) : from.road[0], ...(way?.via ?? []), at];
    // Riders who already stand in somebody's land cross nothing by staying there.
    const first = steps.findIndex((x, i) => i > 0 && stranger(x) !== null && stranger(x) !== stranger(steps[i - 1]!));
    if (first < 0) return null;
    const of = stranger(steps[first]!)!, over = edges.find((e) => e.sides.includes(steps[first]!) && e.sides.includes(steps[first - 1]!));
    const head = powers[of]?.head, land = places().get(steps[first]!);
    return lineOf(r, s, over?.name ? 'warn.border.named' : 'warn.border', {}, {
      power: powers[of]?.name ?? '', land: land?.name ?? '', ...(head ? { head: s.slices.court.people[head]?.name ?? '' } : {}), ...(over?.name ? { border: over.name } : {}),
    });
  };
  return (f) => {
    if (!f.means?.bands.length) return [];
    const named = f.verb === 'go' ? [f.at] : [...Object.values(f.ats ?? {}).flat().map((x) => x.at), ...f.about.filter((x): x is PlaceId => x.startsWith('l:'))];
    const from = s.slices.war.bands[f.means.bands[0]!]?.at ?? mine.seat;
    return [...new Set(named.map(base))].flatMap((at) => {
      const key = `${at} ${typeof from === 'string' ? from : from.road.join(' ')}`;
      if (!seen.has(key)) seen.set(key, look(at, from));
      const line = seen.get(key);
      return line ? [{ at, line }] : [];
    });
  };
}
