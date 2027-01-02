/** On the last day of the ninth month anybody may charge anybody, the dead and the leader too. Whoever comes, answers and makes it good has it mended for all who were there. */
import type { Act, Fact, FactId, Goal, PersonId, PlaceId } from '@holds/contracts';
import { asksOf } from '../person/decide.ts';
import { couldGive, isWrong, outcome, toward } from '../person/goals.ts';
import { DAY, homeOf, isFact, isKin, leaderOf, openInjury, placeAt, placeIn, type S, stanceOf, whereIs, YEAR } from '../who.ts';
import { alive, breach, type Custom, type Day, dayInWeek, type Does, dueAt, HOUR, hurtBy, inPlace, keeps, nothing, SEASON, tells, together } from './common.ts';

const ID = 'dead-in-court', HEARING = 269, NOTICE = 7, SILVER = 10, LATE = 20 * HOUR;
const act = (by: PersonId, verb: Act['verb'], to: PersonId[], at: PlaceId, more: Partial<Act>): Act =>
  ({ by, verb, to, venue: 'hall', at, before: [], about: null, say: null, give: [], want: [], until: null, ...more });
const weight = (injury: FactId, s: S): number => Math.max(0, ...(s.facts[injury]?.charges ?? []).filter((c) => c.harm).map((c) => c.size));
/** Whoever judges there: the voice. Nobody judges in the leader's name, so where the leader speaks for the place it is the eldest of those who are there. */
function judge(at: PlaceId | null, s: S, but: readonly PersonId[] = []): PersonId | null {
  const voice = placeAt(at, s)?.voice ?? null, born = (x: PersonId): number => s.slices.court.people[x]?.born ?? 0;
  if (voice !== leaderOf(s)) return alive(voice, s) && keeps(voice, ID, s) && !but.includes(voice) ? voice : null;
  return inPlace(placeIn(at!), s).filter((x) => x !== voice && keeps(x, ID, s) && !but.includes(x)).reduce<PersonId | null>((a, b) => (a === null || born(b) < born(a) ? b : a), null);
}
const isDay = (t: number): boolean => Math.floor((t % YEAR) / DAY) === HEARING;

interface Charged { who: PersonId; whom: PersonId; injury: FactId; at: PlaceId }
/** Who could charge whom, and where. The heaviest first. */
function charges(s: S): Charged[] {
  const out: Charged[] = [], all = s.slices.mind.stances;
  for (const who of (Object.keys(all) as PersonId[]).sort()) {
    const home = alive(who, s) && keeps(who, ID, s) ? homeOf(who, s) : null, at = home && placeIn(home);
    if (at) for (const x of all[who]!) { const injury = openInjury(x); if (injury && s.facts[injury] && judge(at, s, [who, x.about])) out.push({ who, whom: x.about, injury, at }); }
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

/** A judgement of such a day, wherever it was given and whoever speaks for the place by now. It takes a watch, so the last of them fall in the night. */
const isHearing = (f: Fact, s: S): boolean => f.kind === 'judged' && f.act?.verb === 'judge' && (isDay(f.at) || isDay(f.at - 12 * HOUR)) && !!f.by && f.by !== leaderOf(s) && isFact(f.act.about) && !!f.act.cause?.includes(f.act.about) && keeps(f.by, ID, s);
const open = (who: PersonId, injury: FactId, s: S): boolean => !!s.slices.mind.stances[who]?.some((x) => x.injuries.some((i) => i.fact === injury && !i.repairedBy));
/** Only what has been done counts. To promise it is not yet to have made it good. */
const DEEDS = new Set<Fact['kind']>(['shared', 'post.given', 'person.married', 'vow.kept', 'came', 'place.joined', 'place.left', 'seat.moved']);
const fulfils = (want: Goal, f: Fact, s: S): boolean => DEEDS.has(f.kind) && outcome(f, s).some((g) => toward(want, g) === 1 && (g.n ?? 0) >= (want.n ?? 0));

export const deadInCourt: Custom = {
  counts: (who, asked, s) => (asked.by === leaderOf(s) ? stanceOf(who, asked.by, s).injuries.find((i) => !i.repairedBy && hurtBy(ID, who, i.fact, s))?.fact ?? null : null),
  dates: (s, until) => { const t = dayInWeek(HEARING - NOTICE, s, until); return t === null ? [] : [dueAt(t + 7 * HOUR, { id: ID, what: 'charge' })]; },
  due: (_k, d, s) => (d.what === 'charge' ? summons(s) : hearing(d, s)),
  news(_k, who, f, s) {
    const you = leaderOf(s), about = f.act?.about;
    if (isHearing(f, s)) return isFact(about) && open(who, about, s) && f.seenBy.includes(who) ? spoken(who, f, about, s) : null;
    if (f.by !== you) return null;
    // The leader stands up and names a deed of their own.
    if (owns(f, s) && whereIs(who, s) && judge(f.where, s, [you]) === who) {
      const here = placeIn(f.where!), deed = about as FactId, whom = inPlace(here, s).find((x) => x !== who && open(x, deed, s));
      return whom && !judged(s, f) ? { ...nothing(), acts: [hears(whom, you, deed, here, who, s)] } : null;
    }
    const good = heard(s).filter((j) => f.at >= j.at && j.seenBy.includes(who) && j.act!.want[0] && fulfils(j.act!.want[0], f, s)).map((j) => j.act!.about as FactId).find((x) => open(who, x, s));
    return good ? { ...nothing(), heals: [[who, good, f.id]] } : null;
  },
};
/** Everybody but the leader has it behind them once they have stood there and heard it. The leader has to do what was decided. */
function spoken(who: PersonId, f: Fact, about: FactId, s: S): Does | null {
  const you = leaderOf(s), [whom] = f.act!.to;
  if (!whom) return null;
  if (!f.who.includes(whom)) return whom === you && !hurtBy(ID, who, about, s) ? { ...nothing(), facts: [breach(ID, who, you, 1, about, s, false)] } : null;
  return whom === you ? null : { ...nothing(), heals: [[who, about, f.id]] };
}
/** The leader names a wrong of their own aloud on that day, while there is still time to hear it. */
const owns = (f: Fact, s: S): boolean => {
  const deed = isFact(f.act?.about) ? s.facts[f.act.about] : undefined;
  return !!deed && f.by === leaderOf(s) && deed.by === f.by && isWrong(deed) && f.act?.verb === 'tell' && f.act.venue === 'hall' && !!f.where && isDay(f.at) && f.at % DAY <= LATE;
};
/** The facts about the leader within a season, the last of them first. */
function* lately(s: S): Generator<Fact> {
  const list = s.about[leaderOf(s)] ?? [];
  for (let i = list.length - 1; i >= 0; i--) { const f = s.facts[list[i]!]; if (!f || s.slices.time.now - f.at > SEASON) return; yield f; }
}
/** What the leader was told to do on such a day, within the season. */
const heard = (s: S): Fact[] => [...lately(s)].filter((f) => f.who.includes(leaderOf(s)) && f.act?.to.includes(leaderOf(s)) && isHearing(f, s));
/** Nobody answers more than one a year. A deed of their own that they have named already is being judged by now. */
function judged(s: S, but?: Fact): boolean {
  const you = leaderOf(s);
  for (const f of lately(s)) if (f !== but && f.id !== but?.id && ((isHearing(f, s) && f.act!.to.includes(you)) || (owns(f, s) && inPlace(placeIn(f.where!), s).some((x) => open(x, f.act!.about as FactId, s))))) return true;
  return false;
}
/** A week before, whoever has suffered most by the leader sends word that they will be charged. Everybody else is charged on the day. */
function summons(s: S): Does {
  const out = nothing(), you = leaderOf(s), day = Math.floor(s.slices.time.now / DAY) * DAY + NOTICE * DAY + 10 * HOUR, taken = new Set<PersonId>(), brought = new Set<PersonId>(), places = new Set<PlaceId>();
  for (const x of charges(s)) {
    // Nobody answers more than one a year or brings more than one. One matter is enough for a place, but it keeps nobody from charging the leader.
    if (taken.has(x.whom) || brought.has(x.who) || (x.whom !== you && places.has(x.at))) continue;
    taken.add(x.whom);
    brought.add(x.who);
    if (x.whom !== you) places.add(x.at);
    out.dues.push(dueAt(day, { id: ID, what: 'hearing', who: x.who, fact: x.injury, at: x.at }));
    if (x.whom !== you || !alive(you, s)) continue;
    out.facts.push(...tells(ID, x.who, [x.injury], s));
    out.acts.push(act(x.who, 'ask', [you], whereIs(x.who, s) ?? x.at, { venue: together(x.who, you, s) ? 'hall' : 'letter', about: x.injury, want: [{ that: 'comes', who: you, what: x.at }], until: day, cause: [x.injury] }));
  }
  return out;
}
function hearing(d: Day, s: S): Does | null {
  const { who, fact, at } = d, you = leaderOf(s), there = at ? inPlace(at, s) : [];
  const whom = who && fact ? s.slices.mind.stances[who]?.find((x) => x.injuries.some((i) => i.fact === fact && !i.repairedBy))?.about : undefined;
  if (!at || !fact || !alive(who, s) || !whom) return null;
  // For the dead somebody of their own answers.
  const by = judge(at, s, [who, whom]), answers = there.includes(whom) ? whom : alive(whom, s) ? null : there.find((x) => x !== by && x !== who && x !== you && isKin(x, whom, s)) ?? null;
  if (!by || !there.includes(by) || (whom === you && judged(s))) return null;
  if (whom === you && alive(you, s) && !there.includes(you)) return { ...nothing(), facts: [breach(ID, who, you, 1, fact, s, false)] };
  return answers ? { ...nothing(), acts: [hears(who, answers, fact, at, by, s)] } : null;
}
