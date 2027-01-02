/**
 * Chronicle: news is counted as it goes round, a deed that enough outsiders talk of is sewn, the back says why, and at the end they come.
 * The real thing stands in packages/chronicle. This file shows which fields of the contract it lives on.
 */
import type { Act, CourtApi, Ctx, Due, Fact, FactId, Form, Heard, Line, Outcome, PersonId, Picture, Said, Slices, State, View, VoiceApi } from '@holds/contracts';

type C = Ctx<'chronicle'>;
type Sewn = Slices['chronicle']['pictures'][number];
const nothing = (c: C, ...dues: Due[]): Outcome<'chronicle'> => ({ mine: c.mine, facts: [], dues, acts: [] });

/** `hear`: something happened that could be sewn. A deed that nobody is told of gets no news, and so it never counts for anything. */
export function listen(f: Fact, c: C): Outcome<'chronicle'> {
  (c.mine.talk ??= []).push({ fact: f.id, heard: 0, among: {} });
  return nothing(c);
}
/** `news`: somebody has heard of it. Counted at once, because Court cuts their list short again. `known` is what the old woman heard, true or not. */
export function heard(who: PersonId, h: Heard, c: C): Outcome<'chronicle'> {
  const t = c.mine.talk?.find((x) => x.fact === h.fact), p = c.s.slices.court.people[who];
  if (!t || !p) return nothing(c);
  if (who === c.mine.sewer) t.known = h;
  else if (!c.s.slices.court.seats.includes(who)) {
    const [all, retold] = t.among[p.people] ?? [0, 0];
    t.heard++;
    t.among[p.people] = [all + 1, retold + (h.how === 'saw' ? 0 : 1)];
  }
  return nothing(c);
}

/** `due`: the words are chosen once, when it is sewn, and are kept as a `Said`. The text is made from them whenever somebody looks. */
export function sew(f: Fact, said: Said, c: C): Outcome<'chronicle'> {
  const t = c.mine.talk?.find((x) => x.fact === f.id), { sewer } = c.mine;
  if (!t?.known || t.heard < c.tune('chronicle.sew.points')) return nothing(c);
  const cast = [...(f.by ? [f.by] : []), ...f.who.filter((p) => p !== f.by)];
  const picture: Sewn = {
    at: f.at, shows: 'short-measure', scrap: 'grain sack', cast, sizes: cast.map(() => 10), places: f.where ? [f.where] : [],
    loose: t.known.how !== 'saw', sewnBy: sewer, margin: 'spoon', behind: [f.id, ...f.cause], finished: false, said,
  };
  c.mine.pictures.push(picture);
  return nothing(c);
}

/** `see`: what led to it, each in the words of whoever had the reason. What the leader has not heard, or has heard wrongly, is left out. */
export function back(p: Pick<Picture, 'behind'>, s: Readonly<State>, ask: { court: Pick<CourtApi, 'knows'>; voice: Pick<VoiceApi, 'text'> }): Line[] {
  const { leader } = s.slices.court;
  return p.behind.flatMap((id): Line[] => {
    const f = s.facts[id], told = ask.court.knows(leader, id, s), reason = f?.because?.[0];
    if (!f || !reason || !told || JSON.stringify(told.as) !== JSON.stringify(f.data)) return [];
    const said: Said = { at: f.at, who: f.by, key: reason.line, slots: {}, fact: reason.fact, because: reason };
    return [{ who: f.by, text: ask.voice.text(said, s), key: said.key, fact: f.id as FactId, at: f.at }];
  }).slice(0, 3);
}

/** Each visitor decides from what they really hold, and that is one gesture. Whoever is there now stands in `who`, and their gesture is the last in `did`. */
export function theyCome(c: C): Pick<View, 'scene'> | null {
  const { end } = c.mine, who = end?.visitors[end.gone];
  if (!end || !who) return null;
  const leader = c.s.slices.court.leader, stance = c.s.slices.mind.stances[who]?.find((x) => x.about === leader);
  const hurt = stance?.injuries.some((i) => !i.repairedBy) ?? false;
  (end.did ??= []).push({ who, how: hurt ? 'unpicked' : stance && stance.owes.length > 0 ? 'mended' : 'stood', at: null });
  return { scene: { kind: 'end', stage: end.stage, who: [c.ask.court.face(who, leader, 'hall', c.s)], said: [], did: end.did, codes: {}, nearest: c.ask.mind.nearestCode(stance?.picture ? [stance.picture] : []) } };
}
/**
 * `can`: while the reign is over the leader waits for the next one to come, and may leave last words, which come back as `named`.
 * The visitors take a day or two. Only after the last of them do the thirty years begin, so whoever wants the back of the finished cloth waits on until
 * `slices.chronicle.end.stage` is `the-back`.
 */
export const waits = (form: Form, next: Act['until']): Form[] => (typeof next === 'number' ? [{ ...form, verb: 'wait', untils: [next] }, { ...form, verb: 'name' }] : []);
