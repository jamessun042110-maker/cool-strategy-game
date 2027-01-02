/** Walking into the workshops and quarters of one's own camp (city.md): whom one finds there, what one sees, and what there waits for a word. */
import type { CraftId, FactId, Form, Line, LineKey, PersonId, PlaceId, QuarterId, Visit } from '@holds/contracts';
import { boss } from '../demand.ts';
import { alive, byId, type C, grown, onRoad, whereIs } from '../look.ts';
import { present } from '../step.ts';
import { campMatters } from './page.ts';

interface Spot { id: CraftId | QuarterId; spot: PlaceId; who: PersonId[] }
/** Everywhere in this camp where somebody belongs, with up to three of them who are at home. */
function spotsOf(at: PlaceId, c: C): Spot[] {
  const { city } = c.s.slices.land, me = boss(c), home = (list: (PersonId | null | undefined)[]): PersonId[] => [...new Set(list)].filter((x): x is PersonId => !!x && x !== me && alive(x, c.s) && !onRoad(x, c.s) && whereIs(x, c.s) === at).slice(0, 3);
  // Where nobody has been named for it, somebody who lives here shows the khan round, each time another one.
  const room = present(at, c).filter((x) => x !== me && grown(x, c.s)).sort(byId), anybody = (i: number): PersonId[] => (room.length > 0 ? [room[i % room.length]!] : []);
  return [
    ...Object.values(city?.crafts ?? {}).filter((x) => x.at === at).map((x) => ({ id: x.id, spot: x.spot, who: home([x.head, ...(x.known ?? [])]) })),
    ...Object.values(city?.quarters ?? {}).filter((x) => x.at === at).map((x) => ({ id: x.id, spot: x.spot, who: home([x.speaker]) })),
  ].sort((a, b) => byId(a.id, b.id)).map((x, i) => (x.who.length > 0 ? x : { ...x, who: anybody(i) })).filter((x) => x.who.length > 0);
}
/** One of them can be seen where they work or live. It takes a watch, like every talk that one goes to. */
export const visitForms = (here: PlaceId, c: C, form: (f: Pick<Form, 'verb' | 'at' | 'venue'> & Partial<Form>) => Form): Form[] =>
  (c.mine.meeting ? [] : spotsOf(here, c).map((x) => form({ verb: 'see', at: x.spot, venue: 'table', to: x.who, upTo: 3 })));
/** What the leader sees there. At most two matters, and only those in which somebody who belongs here has a part. */
export function visitOf(c: C, line: (key: LineKey, more: { who: PersonId | null; fact: FactId | null; slots: Record<string, string> }) => Line): { visit?: Visit } {
  const m = c.mine.meeting, at = m?.at, place = at && (at.slice(0, at.indexOf('/')) as PlaceId), x = place ? spotsOf(place, c).find((y) => y.spot === at) : undefined;
  if (!m || !x) return {};
  const signs = (c.ask.land.signs?.(x.id, boss(c), c.s) ?? []).slice(0, 5).map((s) => ({ what: s.what, who: s.who, line: line(s.key, { who: s.who, fact: s.fact, slots: s.slots }) }));
  const matters = campMatters(c).filter((y) => { const a = Object.values(c.mine.open).find((o) => o.signs.includes(`news=${y.about}`)); return Object.values(a?.roles ?? {}).some((p) => p && x.who.includes(p as PersonId)); });
  return { visit: { what: x.id, signs, matters: matters.slice(0, 2).map((y) => ({ about: y.about, line: y.line, otherwise: y.otherwise! })) } };
}
