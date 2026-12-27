/** On the last day of the ninth month anybody may charge anybody, the dead and the leader too. Whoever comes, answers and makes it good has it mended for all who were there. */
import type { Act, Fact, FactId, Goal, PersonId, PlaceId } from '@holds/contracts';
import { asksOf } from '../person/decide.ts';
import { couldGive, isWrong, outcome, toward } from '../person/goals.ts';
import { DAY, homeOf, isFact, isKin, leaderOf, openInjury, placeAt, placeIn, type S, stanceOf, whereIs, YEAR } from '../who.ts';
import { alive, breach, type Custom, type Day, dayInWeek, type Does, dueAt, HOUR, hurtBy, inPlace, keeps, nothing, SEASON, tells, together } from './common.ts';

const ID = 'dead-in-court', HEARING = 269, NOTICE = 7, SILVER = 10;
const act = (by: PersonId, verb: Act['verb'], to: PersonId[], at: PlaceId, more: Partial<Act>): Act =>
  ({ by, verb, to, venue: 'hall', at, before: [], about: null, say: null, give: [], want: [], until: null, ...more });
const weight = (injury: FactId, s: S): number => Math.max(0, ...(s.facts[injury]?.charges ?? []).filter((c) => c.harm).map((c) => c.size));
/** Whoever judges there, if it is not a matter of their own. */
const judge = (at: PlaceId | null, s: S): PersonId | null => { const voice = placeAt(at, s)?.voice ?? null; return alive(voice, s) && keeps(voice, ID, s) ? voice : null; };

interface Charged { who: PersonId; whom: PersonId; injury: FactId; at: PlaceId }
/** Who could charge whom, and where. The heaviest first. */
function charges(s: S): Charged[] {
  const out: Charged[] = [], all = s.slices.mind.stances;
  for (const who of (Object.keys(all) as PersonId[]).sort()) {
    const home = alive(who, s) && keeps(who, ID, s) ? homeOf(who, s) : null, at = home && placeIn(home), by = judge(at, s);
    if (at && by && by !== who) for (const x of all[who]!) { const injury = openInjury(x); if (injury && x.about !== by && s.facts[injury]) out.push({ who, whom: x.about, injury, at }); }
  }
  return out.map((x, i) => ({ x, i })).sort((a, b) => weight(b.x.injury, s) - weight(a.x.injury, s) || a.i - b.i).map(({ x }) => x);
}
/** What would make it good: something that can be handed over, and otherwise silver. */
function verdict(who: PersonId, whom: PersonId, at: PlaceId, s: S): Goal {
  const asks = asksOf(who, act(whom, 'ask', [who], at, {}), s).find((g) => g.what !== null && !g.what.startsWith('t:') && !g.not && couldGive(whom, g, s));
  return asks ?? { that: 'gets', who, what: 's:silver', n: SILVER };
}
const hears = (who: PersonId, whom: PersonId, injury: FactId, at: PlaceId, by: PersonId, s: S): Act =>
  act(by, 'judge', [whom], at, { before: inPlace(at, s).filter((x) => x !== by && x !== whom), about: injury, want: [verdict(who, whom, at, s)], cause: [injury] });

/** A judgement of such a day, wherever it was given. */
const isHearing = (f: Fact, s: S): boolean => f.act?.verb === 'judge' && f.kind === 'judged' && Math.floor((f.at % YEAR) / DAY) === HEARING && !!f.by && !!f.where && placeAt(f.where, s)?.voice === f.by && keeps(f.by, ID, s);
const open = (who: PersonId, injury: FactId, s: S): boolean => !!s.slices.mind.stances[who]?.some((x) => x.injuries.some((i) => i.fact === injury && !i.repairedBy));
const fulfils = (want: Goal, f: Fact, s: S): boolean => outcome(f, s).some((g) => toward(want, g) === 1 && (g.n ?? 0) >= (want.n ?? 0));

export const deadInCourt: Custom = {
  counts: (who, asked, s) => (asked.by === leaderOf(s) ? stanceOf(who, asked.by, s).injuries.find((i) => !i.repairedBy && hurtBy(ID, who, i.fact, s))?.fact ?? null : null),
  dates: (s, until) => { const t = dayInWeek(HEARING - NOTICE, s, until); return t === null ? [] : [dueAt(t + 7 * HOUR, { id: ID, what: 'charge' })]; },
  due: (_k, d, s) => (d.what === 'charge' ? summons(s) : hearing(d, s)),
  news(_k, who, f, s) {
    const you = leaderOf(s), about = f.act?.about;
    if (isHearing(f, s)) return isFact(about) && !f.who.includes(you) && open(who, about, s) ? { ...nothing(), heals: [[who, about, f.id]] } : null;
    if (f.by !== you) return null;
    // The leader stands up and names a deed of their own.
    const here = whereIs(who, s), deed = isFact(about) ? s.facts[about] : undefined;
    if (deed && deed.by === you && isWrong(deed) && f.act?.verb === 'tell' && f.act.venue === 'hall' && here && judge(here, s) === who && Math.floor((f.at % YEAR) / DAY) === HEARING) {
      const whom = inPlace(here, s).find((x) => x !== who && open(x, deed.id, s));
      return whom && !heard(s).some((j) => j.at === f.at || Math.floor(j.at / YEAR) === Math.floor(f.at / YEAR)) ? { ...nothing(), acts: [hears(whom, you, deed.id, placeIn(here), who, s)] } : null;
    }
    const good = heard(s).filter((j) => j.seenBy.includes(who) && j.act!.want[0] && fulfils(j.act!.want[0], f, s)).map((j) => j.act!.about as FactId).filter((x) => open(who, x, s));
    return good.length > 0 ? { ...nothing(), heals: good.map((x) => [who, x, f.id]) } : null;
  },
};
/** What the leader was told to do on such a day, within the season. */
function heard(s: S): Fact[] {
  const list = s.about[leaderOf(s)] ?? [], out: Fact[] = [];
  for (let i = list.length - 1; i >= 0; i--) {
    const f = s.facts[list[i]!];
    if (!f || s.slices.time.now - f.at > SEASON) break;
    if (f.who.includes(leaderOf(s)) && isHearing(f, s)) out.push(f);
  }
  return out;
}
/** A week before, whoever has suffered most by the leader sends word that they will be charged. Everybody else is charged on the day. */
function summons(s: S): Does {
  const out = nothing(), you = leaderOf(s), all = charges(s), day = Math.floor(s.slices.time.now / DAY) * DAY + NOTICE * DAY + 10 * HOUR, taken = new Set<PersonId>();
  for (const x of all) {
    // Nobody answers more than one a year, and one matter is enough for a place.
    if (taken.has(x.whom) || out.dues.some((d) => (d.data as unknown as Day).at === x.at)) continue;
    taken.add(x.whom);
    out.dues.push(dueAt(day, { id: ID, what: 'hearing', who: x.who, fact: x.injury, at: x.at }));
    if (x.whom !== you) continue;
    out.facts.push(...tells(ID, x.who, [x.injury], s));
    out.acts.push(act(x.who, 'ask', [you], whereIs(x.who, s) ?? x.at, { venue: together(x.who, you, s) ? 'hall' : 'letter', about: x.injury, want: [{ that: 'comes', who: you, what: x.at }], until: day, cause: [x.injury] }));
  }
  return out;
}
function hearing(d: Day, s: S): Does | null {
  const { who, fact, at } = d, you = leaderOf(s), by = judge(at, s), there = at ? inPlace(at, s) : [];
  const whom = who && fact ? s.slices.mind.stances[who]?.find((x) => x.injuries.some((i) => i.fact === fact && !i.repairedBy))?.about : undefined;
  if (!at || !fact || !alive(who, s) || !by || !there.includes(by) || !whom) return null;
  if (whom === you && !there.includes(you)) return { ...nothing(), facts: [breach(ID, who, you, 1, fact, s, false)] };
  // For the dead somebody of their own answers.
  const answers = there.includes(whom) ? whom : alive(whom, s) ? null : there.find((x) => x !== by && x !== who && isKin(x, whom, s)) ?? null;
  return answers ? { ...nothing(), acts: [hears(who, answers, fact, at, by, s)] } : null;
}
