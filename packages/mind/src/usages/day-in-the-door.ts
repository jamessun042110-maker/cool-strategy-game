/** Whoever has wronged one of them can stand in their door from first light until dark, without men and without a word. That mends one thing, once. */
import type { Fact, FactId, PersonId, PlaceId } from '@holds/contracts';
import { DAY, isPerson, leaderOf, openInjury, placeIn, powerOf, type S, stanceOf, whereIs } from '../who.ts';
import { alive, breach, came, type Custom, dueAt, firstly, HOUR, inPlace, keeps, line, nothing, saysYes } from './common.ts';

const ID = 'day-in-the-door', LIGHT = 6 * HOUR, DARK = 18 * HOUR, WATCH = 4 * HOUR;
const isDoor = (at: PlaceId): boolean => at.endsWith('/door');
/** The leader keeps a watch open there, for nobody in particular. */
const stands = (f: Fact, s: S): boolean => f.kind === 'waited' && f.by === leaderOf(s) && f.act?.verb === 'see' && f.act.to.length === 0 && isDoor(f.act.at);
/** Whose door it is: of whoever was named, and otherwise of whoever there has most to forgive. */
function whose(f: Fact, s: S): PersonId | null {
  const about = f.act!.about, you = leaderOf(s), hurt = (x: PersonId): boolean => keeps(x, ID, s) && openInjury(stanceOf(x, you, s)) !== null;
  if (isPerson(about)) return hurt(about) ? about : null;
  const p = s.slices.land.places[placeIn(f.act!.at)], there = inPlace(placeIn(f.act!.at), s);
  return [p?.holder, p?.voice, ...there].find((x): x is PersonId => !!x && there.includes(x) && hurt(x)) ?? null;
}
const mended = (who: PersonId, s: S): boolean => stanceOf(who, leaderOf(s), s).injuries.some((i) => { const f = i.repairedBy ? s.facts[i.repairedBy] : undefined; return !!f && stands(f, s); });
/** The heaviest is what they stand there for. */
function heaviest(who: PersonId, s: S): FactId | null {
  const size = (id: FactId): number => Math.max(0, ...(s.facts[id]?.charges ?? []).filter((c) => c.harm).map((c) => c.size));
  return stanceOf(who, leaderOf(s), s).injuries.filter((i) => !i.repairedBy).reduce<FactId | null>((best, i) => (best === null || size(i.fact) > size(best) ? i.fact : best), null);
}
/** What the leader has done today, from first light on. */
function* since(t: number, s: S): Generator<Fact> {
  const list = s.about[leaderOf(s)] ?? [];
  for (let i = list.length - 1; i >= 0; i--) { const f = s.facts[list[i]!]; if (!f || f.at < t) return; if (f.by === leaderOf(s)) yield f; }
}

export const dayInTheDoor: Custom = {
  /** Whoever says no because of what was done to them can say in the same breath what would end it. */
  turns(_k, who, asked, d, s) {
    const wound = saysYes(d.does) || asked.by !== leaderOf(s) ? undefined : d.because.find((r) => r.kind === 'injury' && r.line.startsWith('because.'));
    return wound && !mended(who, s) && !came(ID, 'told', s) ? { ...d, because: firstly({ ...wound, line: line(ID, 'told') }, d.because.filter((r) => r !== wound)) } : d;
  },
  news(_k, who, f, s) {
    const t = f.at % DAY;
    if (!stands(f, s) || t < LIGHT || t >= LIGHT + WATCH || whose(f, s) !== who || mended(who, s)) return null;
    return { ...nothing(), dues: [dueAt(f.at - t + DARK, { id: ID, what: 'dusk', who, fact: f.id, at: f.act!.at })] };
  },
  due(_k, d, s) {
    const { who, fact, at } = d, you = leaderOf(s), now = s.slices.time.now, here = whereIs(you, s), injury = who && heaviest(who, s);
    if (!fact || !at || !alive(who, s) || !injury || mended(who, s)) return null;
    const watches = new Set<number>(), light = now - DARK + LIGHT;
    let spoke = false;
    for (const f of since(light, s)) { if (stands(f, s) && f.act!.at === at) watches.add(Math.floor((f.at - light) / WATCH)); else if (f.act?.by === you && f.act.to.length > 0) spoke = true; }
    if (watches.size < 3 || !here || placeIn(here) !== placeIn(at)) return { ...nothing(), facts: [breach(ID, who, you, 1, fact, s)] };
    const own = powerOf(you, s), men = Object.values(s.slices.war.bands).some((b) => typeof b.at === 'string' && placeIn(b.at) === placeIn(at) && (b.captain === you || (own !== null && b.of === own)));
    return spoke || men ? null : { ...nothing(), heals: [[who, injury, fact]] };
  },
};
