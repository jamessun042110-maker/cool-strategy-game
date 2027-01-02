/** Whoever has wronged one of them can stand in their door from first light until dark, without men and without a word. That mends one thing, once. */
import type { Fact, FactId, Int, PersonId, PlaceId } from '@holds/contracts';
import { DAY, homeOf, isPerson, leaderOf, openInjury, placeIn, powerOf, type S, stanceOf, whereIs } from '../who.ts';
import { alive, breach, came, type Custom, dueAt, firstly, HOUR, hurtSince, keeps, line, nothing, saysYes } from './common.ts';

const ID = 'day-in-the-door', LIGHT = 6 * HOUR, DARK = 18 * HOUR, WATCH = 4 * HOUR, SHORT = 2 * HOUR, PAUSE = 30;
const startOf = (t: Int): Int => t - (t % DAY);
/** The leader keeps a watch open there, for nobody in particular. */
const stands = (f: Fact, s: S): boolean => f.kind === 'waited' && f.by === leaderOf(s) && f.act?.verb === 'see' && f.act.to.length === 0 && f.act.at.endsWith('/door');
const mended = (who: PersonId, s: S): boolean => stanceOf(who, leaderOf(s), s).injuries.some((i) => { const f = i.repairedBy ? s.facts[i.repairedBy] : undefined; return !!f && stands(f, s); });
const sizeOf = (id: FactId | null, s: S): Int => Math.max(0, ...(id ? s.facts[id]?.charges ?? [] : []).filter((c) => c.harm).map((c) => c.size));
/** The heaviest is what they stand there for. */
const heaviest = (who: PersonId, s: S): FactId | null =>
  stanceOf(who, leaderOf(s), s).injuries.filter((i) => !i.repairedBy).reduce<FactId | null>((best, i) => (best === null || sizeOf(i.fact, s) > sizeOf(best, s) ? i.fact : best), null);
/** Whose door it is: of whoever was named and lives there, and otherwise of whoever there has most to forgive and has not done so yet. */
function whose(f: Fact, s: S): PersonId | null {
  const about = f.act!.about, you = leaderOf(s), at = placeIn(f.act!.at);
  const hurt = (x: PersonId): boolean => { const home = homeOf(x, s); return !!home && placeIn(home) === at && alive(x, s) && keeps(x, ID, s) && openInjury(stanceOf(x, you, s)) !== null && !mended(x, s); };
  if (isPerson(about)) return hurt(about) ? about : null;
  return (Object.keys(s.slices.mind.stances) as PersonId[]).filter(hurt).sort().reduce<PersonId | null>((a, b) => (a === null || sizeOf(heaviest(b, s), s) > sizeOf(heaviest(a, s), s) ? b : a), null);
}
/** What has happened around the leader, or in a place, between two minutes, the first of it first. */
function during(ref: PersonId | PlaceId, from: Int, to: Int, s: S): Fact[] {
  const list = s.about[ref] ?? [], out: Fact[] = [];
  for (let i = list.length - 1; i >= 0; i--) { const f = s.facts[list[i]!]; if (!f || f.at < from) break; if (f.at <= to) out.unshift(f); }
  return out;
}
/** A watch lasts until the next change. Whoever comes shortly before one stays through the next as well. */
const ends = (t: Int): Int => { const next = t + WATCH - ((t - SHORT) % WATCH); return next - t < SHORT ? next + WATCH : next; };
/** Until when they stood there without a break, beginning with the first watch of the day. Null if nobody was there by then. */
function until(who: PersonId, at: PlaceId, light: Int, s: S): Int | null {
  const you = leaderOf(s), now = s.slices.time.now, dusk = light + DARK - LIGHT, doing = s.slices.time.bodies[you]?.doing;
  const all = during(you, light - WATCH, dusk, s).filter((f) => stands(f, s) && f.act!.at === at && whose(f, s) === who);
  if (!all[0] || all[0].at >= light + WATCH) return null;
  let end = all[0].at;
  for (const f of all) if (f.at <= end + PAUSE) end = Math.max(end, ends(f.at));
  // In quiet times one watch is as long as a week, and they may still be at it.
  return doing?.act.verb === 'see' && doing.act.to.length === 0 && doing.act.at === at && doing.began <= end + PAUSE ? Math.max(end, now) : end;
}
const SILENT = new Set<Fact['kind']>(['waited', 'vow.kept', 'vow.broken', 'vow.released']);
const spoke = (at: PlaceId, light: Int, s: S): boolean =>
  during(leaderOf(s), light, light + DARK - LIGHT, s).some((f) => f.by === leaderOf(s) && !SILENT.has(f.kind) && !!f.act && f.act.by === f.by && f.act.to.length > 0 && f.act.venue !== 'letter' && !!f.where && placeIn(f.where) === placeIn(at));
/** Men of the leader's stood in the place on that day, or do now. */
function armed(at: PlaceId, light: Int, s: S): boolean {
  const you = leaderOf(s), own = powerOf(you, s), here = placeIn(at);
  return Object.values(s.slices.war.bands).some((b) => typeof b.at === 'string' && placeIn(b.at) === here && (b.captain === you || (own !== null && b.of === own)))
    || during(here, light, light + DARK - LIGHT, s).some((f) => (f.kind === 'band.left' || f.kind === 'band.arrived') && own !== null && (f.data.of ?? s.slices.war.bands[f.data.band]?.of) === own);
}

export const dayInTheDoor: Custom = {
  /** Whoever says no because of what was done to them can say in the same breath what would end it. */
  turns(_k, who, asked, d, s) {
    const wound = saysYes(d.does) || asked.by !== leaderOf(s) ? undefined : d.because.find((r) => r.kind === 'injury' && r.line.startsWith('because.'));
    return wound && !mended(who, s) && !came(ID, 'told', s) ? { ...d, because: firstly({ ...wound, line: line(ID, 'told') }, d.because.filter((r) => r !== wound)) } : d;
  },
  /** It ends at dusk. Whoever only hears of it later judges by what they are told. */
  news(_k, who, f, s) {
    if (!stands(f, s) || whose(f, s) !== who) return null;
    return { ...nothing(), dues: [dueAt(Math.max(startOf(f.at) + DARK, s.slices.time.now), { id: ID, what: 'dusk', who, fact: f.id, at: f.act!.at })] };
  },
  due(_k, d, s) {
    const { who, fact, at } = d, you = leaderOf(s), now = s.slices.time.now, f = fact ? s.facts[fact] : undefined, injury = who && heaviest(who, s);
    if (!f || !fact || !at || !alive(who, s) || !injury || mended(who, s)) return null;
    const day = startOf(f.at), light = day + LIGHT, dusk = day + DARK, end = until(who, at, light, s), here = whereIs(you, s) === at;
    if (end === null || spoke(at, light, s) || armed(at, light, s)) return null;
    if (end >= dusk && (here || now > dusk)) return { ...nothing(), heals: [[who, injury, fact]] };
    // They have seen it with their own eyes, and only today.
    return now === dusk && !here && f.seenBy.includes(who) && !hurtSince(ID, who, day, s) ? { ...nothing(), facts: [breach(ID, who, you, 1, fact, s)] } : null;
  },
};
