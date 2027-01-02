import type { Content, LandApi, PersonId, Place, PlaceId, PowerId } from '@holds/contracts';
import type { Country } from './land.ts';

/**
 * The real country as the stand-ins play it: every land is a place, every realm has its head at its seat, and somebody lives in every other land and holds it.
 * Nobody claims anything yet, and a land that is called `force` stays so.
 */
export function steppeOf({ lands = [], realms = [], figures = [], ways = [] }: Content): Country {
  const heads: Record<PlaceId, PersonId> = {}, whose: Record<PlaceId, { to: PowerId; held: Place['held'] }> = {}, more: Country['more'] = {}, number = new Map(lands.map((l, i) => [l.id, i]));
  for (const w of realms) {
    heads[w.seat] = w.head ?? (w.id === 'w:you' ? 'p:you' : `p:head-${w.id.slice(2)}`);
    for (const x of w.lands) whose[x.at] = { to: w.id, held: x.held };
  }
  for (const l of lands) more[l.id] = {
    name: l.name, people: l.people ?? 'n:nobody', wall: l.wall, held: whose[l.id]?.held ?? null, gift: l.good[0] ?? null,
    claimed: realms.filter((w) => w.claims.includes(l.id)).map((w) => ({ by: w.id, rests: null })),
    ...(l.people === null ? { holder: null, voice: null } : {}),
  };
  return {
    places: lands.map((l) => [l.id.slice(2), l.x, l.y, l.kind, l.tents, whose[l.id]?.to ?? null]), heads, more,
    roads: ways.map((r) => [number.get(r.a)!, number.get(r.b)!, r.kind, r.days.summer, r.over]),
    others: figures.filter((f) => heads[f.home] !== f.id).map((f) => ({ id: f.id, as: f.as, at: f.home, people: f.people, of: f.of, figure: true as const })),
    figures: figures.map((f) => f.id),
  };
}
/** The lands that touch each other, with the stretches of border between them. */
export const besides = ({ edges = [] }: Content): NonNullable<LandApi['beside']> => {
  const all: Record<PlaceId, { at: PlaceId; over: (typeof edges)[number]['id'][] }[]> = {};
  for (const e of edges) for (const [a, b] of [e.sides, [...e.sides].reverse()]) if (a && b) {
    const list = (all[a] ??= []), known = list.find((x) => x.at === b);
    if (known) known.over.push(e.id); else list.push({ at: b, over: [e.id] });
  }
  return (at) => all[at] ?? [];
};
