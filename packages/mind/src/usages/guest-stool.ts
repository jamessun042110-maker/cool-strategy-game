/** On the first night of the eleventh month one stool stays empty. Whoever keeps the most from you may sit there and say all of it, and nobody may use it against them. */
import type { Act, Fact, FactId, Kit, PersonId, PlaceId } from '@holds/contracts';
import { between, DAY, homeOf, leaderOf, placeIn, type S, whereIs, YEAR } from '../who.ts';
import { alive, breach, came, type Custom, type Does, dueAt, dayInWeek, HOUR, keeps, nothing, tells } from './common.ts';

const ID = 'guest-stool', NIGHT = 300, HOURS = 18 * HOUR, SAFE = 60 * DAY, EMPTY = 3 * YEAR;
/** The last such night, once it has begun. */
const lastNight = (s: S): number => { const now = s.slices.time.now, t = Math.floor(now / YEAR) * YEAR + NIGHT * DAY + HOURS; return t <= now ? t : t - YEAR; };
const kept = (who: PersonId, s: S): FactId[] => (s.slices.mind.silences[who] ?? []).filter((x) => x.about === leaderOf(s)).map((x) => x.fact);
const weight = (who: PersonId, s: S): number => kept(who, s).reduce((n, id) => n + Math.max(1, ...(s.facts[id]?.charges ?? []).filter((c) => c.harm).map((c) => c.size)), 0);
/** Where the stool stands. Nobody sits on one that was abused, for three years. */
function table(s: S): PlaceId | null {
  const home = homeOf(leaderOf(s), s);
  return home && s.slices.court.seats.includes(null) && !came(ID, 'broken', s, s.slices.time.now - EMPTY) ? placeIn(home) : null;
}
/** Whoever has the most to say, and can be there by tomorrow night. */
function guest(k: Kit, at: PlaceId, s: S): PersonId | null {
  const near = (who: PersonId): boolean => { const here = whereIs(who, s); return !!here && (placeIn(here) === at || (k.ask.land.travel(here, at, 'foot', s.slices.time.now, s)?.minutes ?? YEAR) <= DAY); };
  const all = (Object.keys(s.slices.mind.silences) as PersonId[]).sort().filter((who) => alive(who, s) && keeps(who, ID, s) && kept(who, s).length > 0 && near(who));
  return all.reduce<PersonId | null>((a, b) => (a === null || weight(b, s) > weight(a, s) ? b : a), null);
}
/** What they said that night. */
const confessed = (who: PersonId, night: number, s: S): FactId[] => {
  const out: FactId[] = [];
  for (const f of between(who, leaderOf(s), s)) { if (f.at < night) break; if (f.by === who && f.at < night + 12 * HOUR && f.act?.verb === 'tell' && f.act.venue === 'table' && f.act.about?.startsWith('f:')) out.push(f.act.about as FactId); }
  return out;
};
/** Judged, sent away, or hurt for it. Whoever has lost a post in those weeks will never believe that it was for something else. */
function used(who: PersonId, f: Fact, said: FactId[]): boolean {
  if ((f.kind === 'post.taken' && f.who.includes(who)) || (f.act?.verb === 'dismiss' && f.act.to.includes(who))) return true;
  const points = [f.act?.about, f.act?.say?.why, ...(f.act?.cause ?? []), ...f.cause];
  return said.some((x) => points.includes(x)) && ((f.act?.verb === 'judge' && f.act.to.includes(who) && f.act.want.length > 0) || f.charges.some((c) => c.harm && c.on.includes(who)));
}

export const guestStool: Custom = {
  dates(s, until) {
    const ahead = dayInWeek(NIGHT - 6, s, until), before = dayInWeek(NIGHT - 1, s, until);
    return [...(ahead === null ? [] : [dueAt(ahead + 8 * HOUR, { id: ID, what: 'near' })]), ...(before === null ? [] : [dueAt(before + 7 * HOUR, { id: ID, what: 'goes' })])];
  },
  due(k, d, s): Does | null {
    const at = table(s), you = leaderOf(s), here = whereIs(you, s), now = s.slices.time.now;
    if (!at) return null;
    if (d.what === 'near') return { ...nothing(), facts: tells(ID, null, [], s) };
    if (d.what === 'goes') {
      const who = guest(k, at, s), from = who && whereIs(who, s);
      if (!who || !from) return null;
      const go: Act = { by: who, verb: 'go', to: [], venue: 'road', at, before: [], about: at, say: null, give: [], want: [], until: null, cause: kept(who, s).slice(0, 1) };
      return { ...nothing(), acts: placeIn(from) === at ? [] : [go], dues: [dueAt(Math.floor(now / DAY) * DAY + DAY + HOURS, { id: ID, what: 'sits', who, at })] };
    }
    const who = d.who, there = who && whereIs(who, s);
    if (!alive(who, s) || !there || placeIn(there) !== at || !here || placeIn(here) !== at) return null;
    const all = s.slices.mind.silences[who] ?? [];
    const says = (fact: FactId): Act => ({ by: who, verb: 'tell', to: [you], venue: 'table', at, before: [], about: fact, say: null, give: [], want: [], until: null, cause: [fact] });
    return { ...nothing(), acts: kept(who, s).map(says), silences: [[who, all.map((x) => (x.about === you ? { ...x, rung: 1 } : x))]] };
  },
  news(_k, who, f, s) {
    const night = lastNight(s);
    if (f.by !== leaderOf(s) || f.at <= night || f.at - night > SAFE || came(ID, 'broken', s, night)) return null;
    const said = confessed(who, night, s);
    return said.length > 0 && used(who, f, said) ? { ...nothing(), facts: [breach(ID, who, f.by, 2, f.id, s)] } : null;
  },
};
