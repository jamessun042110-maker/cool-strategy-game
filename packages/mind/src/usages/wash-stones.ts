/** In the morning, at the washing, people say what they would not say indoors, as long as it is about somebody else and nobody hears from whom you have it. */
import type { Act, Dice, Fact, FactId, PersonId, PlaceId, Silence } from '@holds/contracts';
import { concerns } from '../person/decide.ts';
import { between, DAY, leaderOf, placeIn, type S, whereIs } from '../who.ts';
import { alive, breach, type Custom, type Day, type Does, dueAt, forOnly, HOUR, hurtBy, inPlace, isQuestion, keeps, knows, nothing, saysYes, tells, together } from './common.ts';

const ID = 'wash-stones', NOON = 12 * HOUR, SECRET = 30 * DAY;
const atStones = (at: PlaceId | null | undefined): at is PlaceId => !!at && at.endsWith('/stones');
const isWash = (a: Act, at: number): boolean => atStones(a.at) && at % DAY < NOON && a.venue !== 'letter';
/** Their own doing they keep to themselves also with wet hands. */
const loosens = (who: PersonId, x: Silence, a: Act, s: S): boolean => x.about === a.by && a.about !== null && s.facts[x.fact]?.by !== who && concerns(s.facts[x.fact], a.about);
const shift = (who: PersonId, a: Act, by: -1 | 1, s: S): Does | null => {
  const all = s.slices.mind.silences[who] ?? [], next = all.map((x) => (x.rung > 1 && loosens(who, x, a, s) ? { ...x, rung: Math.min(4, x.rung + by) as Silence['rung'] } : x));
  return next.some((x, i) => x !== all[i]) ? { ...nothing(), silences: [[who, next]] } : null;
};
/** What the leader had from this person when that was done, from there. `only`: and from nobody else. */
function secrets(who: PersonId, at: number, s: S): { fact: FactId; said: FactId; only: boolean }[] {
  const you = leaderOf(s), out: { fact: FactId; said: FactId; only: boolean }[] = [], heard = (s.slices.court.heard[you] ?? []).filter((h) => h.at <= at);
  for (const f of between(who, you, s)) {
    if (at - f.at > SECRET) break;
    if (f.at > at || f.kind !== 'answered' || f.by !== who || !f.act || !isWash(f.act, f.at)) continue;
    for (const h of heard) if (h.from === who && h.at === f.at) out.push({ fact: h.fact, said: f.id, only: heard.every((x) => x.fact !== h.fact || x.from === who) });
  }
  return out;
}
/** Their yes to listening there, as long as nothing has come after it: another task they took on, a post, or its last day. */
function listens(who: PersonId, s: S): Fact | null {
  const list = s.about[who] ?? [], now = s.slices.time.now, you = leaderOf(s);
  for (let i = list.length - 1; i >= 0; i--) {
    const f = s.facts[list[i]!];
    if (f?.kind === 'post.given' && f.who.includes(who)) return null;
    if (f?.kind === 'answered' && f.by === who && f.act?.by === you && f.act.say && saysYes(f.data.does)) return isEar(f) && now <= (f.act.say.by ?? now) ? f : null;
  }
  return null;
}
const isEar = (f: Fact): boolean => f.act?.say?.aim === 'find-out' && stones(f) !== null;
/** Whoever is busy with something else hears nothing. */
const isFree = (who: PersonId, s: S): boolean => { const act = s.slices.time.bodies[who]?.doing?.act; return !act || act.verb === 'wait' || act.say?.aim === 'find-out'; };
const stones = (f: Fact): PlaceId | null => { const say = f.act?.say, about = say?.about as PlaceId | null | undefined; return atStones(about) ? about : atStones(say?.at) ? say.at : null; };
const tomorrow = (s: S, day: Partial<Day>): Does['dues'] => [dueAt((Math.floor(s.slices.time.now / DAY) + 1) * DAY + 8 * HOUR, { id: ID, what: 'morning', ...day })];
const telling = (by: PersonId, to: PersonId, at: PlaceId, venue: Act['venue'], fact: FactId): Act =>
  ({ by, verb: 'tell', to: [to], venue, at, before: [], about: fact, say: null, give: [], want: [], until: null, cause: [fact] });
/** One of those who wash there says something to whoever has been sent to listen. */
function gossip(who: PersonId, at: PlaceId, s: S, dice: Dice): Act | null {
  const you = leaderOf(s), all = inPlace(placeIn(at), s).filter((x) => x !== who && x !== you && keeps(x, ID, s))
    .flatMap((x) => (s.slices.mind.silences[x] ?? []).filter((y) => y.about === you && y.rung <= 3 && s.facts[y.fact] && s.facts[y.fact]!.by !== x && !knows(who, y.fact, s)).map((y) => ({ x, fact: y.fact })));
  const one = all.length > 0 ? dice.pick(all, 'wash', who, String(Math.floor(s.slices.time.now / DAY))) : null;
  return one ? telling(one.x, who, at, 'hall', one.fact) : null;
}

export const washStones: Custom = {
  /** Everybody asks everybody there. */
  takes: (_k, who, f) => (f.kind === 'asked' && !!f.act?.to.includes(who) && isQuestion(f.act) && isWash(f.act, f.at) ? { ...f, charges: [] } : null),
  news(_k, who, f, s) {
    const act = f.act, you = leaderOf(s);
    if (!act) return null;
    if (f.kind === 'asked' && act.to.includes(who) && isQuestion(act) && isWash(act, f.at)) return shift(who, act, -1, s);
    // Several who listen in one place come one after the other, and whoever comes second with the same thing stays silent.
    if (f.kind === 'said' && f.by !== you && act.verb === 'tell' && atStones(act.at) && act.to.includes(who) && listens(who, s)) return { ...nothing(), dues: [dueAt(f.at + HOUR + 5 * inPlace(placeIn(act.at), s).indexOf(who), { id: ID, what: 'brings', who, fact: act.about as FactId })] };
    if (f.by !== you || forOnly(act, who)) return null;
    // Naming them is as bad as using what nobody else could have said.
    const out = secrets(who, f.at, s).find((x) => (act.about === x.said && act.verb !== 'ask') || act.say?.why === x.said || (x.only && (act.say?.why === x.fact || (act.verb === 'judge' && act.about === x.fact))));
    return out && !hurtBy(ID, who, out.said, s) ? { ...nothing(), facts: [breach(ID, who, you, 1, f.id, s, true, [], [out.said])] } : null;
  },
  answers(_k, who, f, s) {
    if (f.act?.by === leaderOf(s) && isEar(f) && f.kind === 'answered' && saysYes(f.data.does)) return { ...nothing(), dues: tomorrow(s, { who, at: stones(f), fact: f.id }) };
    if (!f.act || !isQuestion(f.act)) return null;
    if (isWash(f.act, f.at)) return shift(who, f.act, 1, s);
    return f.act.by === leaderOf(s) && f.because?.[0].line.startsWith('quiet.') ? { ...nothing(), facts: tells(ID, null, [f.id], s) } : null;
  },
  due(_k, d, s, dice): Does | null {
    const { who, at, fact } = d, you = leaderOf(s), here = who && whereIs(who, s);
    if (!alive(who, s)) return null;
    if (d.what === 'brings') return fact && here && !knows(you, fact, s) ? { ...nothing(), acts: [telling(who, you, here, together(who, you, s) ? 'table' : 'letter', fact)] } : null;
    if (!at || listens(who, s)?.id !== fact) return null;
    const says = here && placeIn(here) === placeIn(at) && isFree(who, s) ? gossip(who, at, s, dice) : null;
    return { ...nothing(), acts: says ? [says] : [], dues: tomorrow(s, { who, at, fact }) };
  },
};
