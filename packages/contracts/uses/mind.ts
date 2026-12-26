/** Mind: somebody hears of an act and reads it, and is later ordered to a ford: they decide, and fill what was left open. */
import type {
  Act, Because, Decision, Fact, Fn, Goal, Inner, Int, MindApi, PersonId, Reading, Reason, Sentence, Stance, State, System,
} from '@holds/contracts';

const none = (): Record<Fn, Int> => ({ F: 0, S: 0, E: 0, R: 0, I: 0, T: 0, P: 0, L: 0 });
const stranger = (about: PersonId): Stance => ({
  about, sentence: { line: 'sentence.none', from: [] }, owes: [], injuries: [], seenDoneToOthers: [],
  picture: { far: none(), near: none() }, pleased: {},
});
const rested: Inner = { load: 0, started: 0, fuel: 1, sore: 0, eased: 0, mood: null };
const QUARTER = 90 * 1440;

/** The reading of one fact. A kindness through one function works once in 90 days, a harm always counts. */
export const read: MindApi['read'] = (who, fact, s): Reading => {
  const actor = fact.by ?? s.slices.court.leader;
  const old = s.slices.mind.stances[who]?.find((x) => x.about === actor) ?? stranger(actor);
  const inner = s.slices.mind.inner[who] ?? rested;
  const loaded = (by: Int): Inner => ({ ...inner, load: Math.max(0, Math.min(10, inner.load + by)) });
  const loudest = [...fact.charges].sort((a, b) => b.size - a.size)[0];
  if (!loudest) return { who, fact: fact.id, as: 'nothing', stance: old, inner, step: 0, because: [reason('habit', 0, fact)] };

  const onMe = loudest.on.includes(who);
  if (loudest.mode === 'pressed' && onMe) {
    const injuries = [...old.injuries, { fact: fact.id, repairedBy: null }];
    const as = fact.act?.venue === 'hall' ? 'insult' : 'wrong';
    return { who, fact: fact.id, as, stance: { ...old, injuries }, inner: loaded(1), step: -1, because: [reason('injury', -2, fact, loudest.fn)] };
  }
  const last = old.pleased[loudest.fn];
  const again = last !== undefined && fact.at - last < QUARTER;
  const stance: Stance = again ? old : { ...old, pleased: { ...old.pleased, [loudest.fn]: fact.at } };
  return {
    who, fact: fact.id, as: again ? 'nothing' : 'kindness', stance, inner: loaded(again ? 0 : -1), step: again ? 0 : 1,
    because: [reason('want', 1, fact, loudest.fn)],
  };
};
const reason = (kind: Reason['kind'], weight: Int, f: Fact | null, fn: Fn | null = null): Reason =>
  ({ kind, weight, fact: f?.id ?? null, fn, line: `because.${kind}.${fn ?? 'any'}` });

/** News is read by whoever it reaches, at the minute it reaches them, and as they heard it. */
export const mind: System<'mind'> = {
  owns: 'mind',
  begin: (_setup, c) => ({ mine: c.mine, facts: [], dues: [], acts: [] }),
  due: (_d, c) => ({ mine: c.mine, facts: [], dues: [], acts: [] }),
  hear: (_f, c) => ({ mine: c.mine, facts: [], dues: [], acts: [] }),
  news(who, h, c) {
    const f = c.s.facts[h.fact];
    if (!f || f.by === who) return { mine: c.mine, facts: [], dues: [], acts: [] };
    const r = read(who, { ...f, data: h.as } as Fact, c.s);
    const others = (c.mine.stances[who] ?? []).filter((x) => x.about !== r.stance.about);
    c.mine.stances[who] = [...others, r.stance];
    c.mine.inner[who] = r.inner;
    c.mine.landed[who] = { fact: f.id, step: r.step };
    return { mine: c.mine, facts: [], dues: [], acts: [] };
  },
};

/** The answer carries its reasons, and says who was asking: `about.by`. */
export function decide(who: PersonId, asked: Act, s: Readonly<State>): Decision {
  const stance = s.slices.mind.stances[who]?.find((x) => x.about === asked.by) ?? stranger(asked.by);
  const card = s.slices.mind.cards[who];
  const why: Reason[] = [];
  for (const i of stance.injuries) if (!i.repairedBy) why.push({ ...reason('injury', -2, null), fact: i.fact });
  if (card && asked.give.some((g) => sameGoal(g, card.want))) why.push(reason('want', 1, null));
  const landed = s.slices.mind.landed[who], heard = landed && s.facts[landed.fact];
  if (heard && landed.step !== 0 && heard.by === asked.by && heard.at === s.slices.time.now) why.push(reason('manner', landed.step, heard));
  why.sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight));
  const willing = why.reduce((n, r) => n + r.weight, 0);
  const because: Because = [why[0] ?? reason('order', 0, null), ...why.slice(1, 3)];
  if (willing < 0) return { by: who, about: asked, does: 'asks-for', asksFor: card?.settlesFor ?? null, hides: null, because };
  let how: Decision['does'] = 'usual';
  if (willing === 1) how = 'own-way';
  if (willing > 1) how = 'as-you-would';
  return { by: who, about: asked, does: how, asksFor: null, hides: null, because };
}
const sameGoal = (a: Goal, b: Goal): boolean => a.that === b.that && a.who === b.who && a.what === b.what;

/** Every gap is filled by who they are. What comes back is ordinary acts, and one reason for them. */
export function fill(who: PersonId, told: Sentence, s: Readonly<State>, answer?: Decision): { does: Act[]; because: Because } {
  const here = s.slices.time.bodies[who]?.at;
  const at = told.at ?? (typeof here === 'string' ? here : 'l:nowhere');
  const hurry = told.left.includes('by');
  const say: Sentence = { ...told, at, by: hurry ? s.slices.time.now + 1440 : told.by, left: [] };
  const go: Act = { by: who, verb: 'go', to: [], venue: 'road', at, before: [], about: told.about, say, give: [], want: [], until: null };
  return { does: [answer ? { ...go, cause: answer.about.cause ?? [] } : go], because: answer?.because ?? [reason('manner', 1, null)] };
}
