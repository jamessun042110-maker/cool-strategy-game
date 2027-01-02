/**
 * Twelve situations in four places, three in each. Everybody who is asked in stands there with the same life: the same want, the same fear, the
 * same brother in the same band. Only the code differs, so whatever differs between two people comes from the code.
 *
 * Nothing here says what anybody should do. It says what stands, and what you do. Mind answers.
 */
import type {
  Act, BandId, Bearing, Card, Charge, Code, Decision, Fact, FactId, FieldPart, Int, LineKey, Make, Manner, Minute, PersonId, PlaceId, PowerId, Reading, ReadyAct, Reason, Sentence, State, Venue,
} from '@holds/contracts';
import { part } from '@holds/whole';
import { DAY, GAPS, NOBODY, TOWN, YOU, act, charge, copy, ctx, day, fact, goal, happen, mind, read, sentence, stage, stanceOf } from './stage.ts';
import type { Mind, Opinion, Somebody, World } from './stage.ts';

/** The one who is looked at, and those around. */
export const WHO: PersonId = 'p:who';
const BROTHER: PersonId = 'p:brother', FRIEND: PersonId = 'p:friend', RIVAL: PersonId = 'p:rival', CLERK: PersonId = 'p:clerk';
const FERRY: PlaceId = 'l:ferry', FORD: PlaceId = 'l:ford';
const RIDERS: BandId = 'b:riders';

export const LIFE =
  'You are the warden. Whoever steps in here is thirty-four, a captain of yours, and leads thirty riders well. They guard the ford for you, half a day up the '
  + 'river. What they want is to hold Low Ferry, a town as far down it, and they would settle for twenty weights of silver a year. A younger brother rides with '
  + 'them, and they are afraid of losing him. An uncle keeps herds in the hills across the water, so they could leave you. They are as honest as most, and not '
  + 'easily frightened.';
export const APART = 'The twelve scenes do not follow one another. Each begins again with this life, a year after you met. Only the first comes in the first days.';

const card: Partial<Card> = {
  want: goal('holds', WHO, FERRY), settlesFor: goal('gets', WHO, 's:silver', { n: 20 }), fear: goal('dies', BROTHER), line: goal('breaks', WHO, BROTHER),
  elsewhere: ['w:hills'], talksTo: [FRIEND], trusts: [FRIEND], caresFor: [BROTHER], watches: [RIVAL],
};
/** What a year with you has shown them. Without it they would take every question for a trap (people.md 5). */
const YEAR_OF_YOU: Opinion = { far: { F: 1, L: 1 }, near: { F: 1, R: 1 } };
/** The town as every scene finds it. `more` is about the person looked at. */
function town(code: Code, more: Partial<Somebody> = {}, world: World = {}): State {
  const s = stage({
    [YOU]: { age: 29, at: more.at ?? TOWN },
    [WHO]: { code, age: 34, kin: { [BROTHER]: 'sibling' }, skill: { command: 4, ride: 3 }, honesty: 3, courage: 3, post: 'side_captain', card, near: [YOU], stance: YEAR_OF_YOU, ...more },
    [BROTHER]: { age: 22 }, [FRIEND]: { age: 45, post: 'quartermaster' }, [RIVAL]: { age: 38, post: 'watch_captain' }, [CLERK]: { age: 51 },
  }, { bands: { [RIDERS]: { captain: WHO, men: 30, mounted: true } }, places: { [FERRY]: {}, [FORD]: {} }, powers: { 'w:hills': {} }, ...world });
  const { court: { people }, land: { places }, rivals: { powers } } = s.slices;
  for (const [id, name] of Object.entries(CALLED)) (people[id as PersonId] ?? places[id as PlaceId] ?? powers[id as PowerId]!).name = name;
  return s;
}
/** What the one who is looked at calls the others. */
const CALLED: Record<string, string> = {
  [YOU]: 'the warden', [BROTHER]: 'my brother', [FRIEND]: 'the quartermaster', [RIVAL]: 'the captain of the watch', [CLERK]: 'the clerk',
  [TOWN]: 'the town', [FERRY]: 'Low Ferry', [FORD]: 'the ford', 'w:hills': 'the hills',
};
const COUNCIL = [BROTHER, FRIEND, RIVAL, CLERK];

export interface Scene {
  id: string;
  where: Venue;
  title: string;
  /** What stands before anything is done. */
  stands: string;
  /** What you do. */
  you: string;
  /** What the act must be made of, or the scene does not show what it says. A test holds Mind's `charge` against it. */
  made: { fn: Charge['fn']; mode: Charge['mode']; act?: ReadyAct };
  /** What comes after you have gone, and tempts them. */
  then?: (s: State, told: Sentence) => void;
  /** Their life turns here: what they do about it, within three days, is part of the answer (people.md 5, "The big moments"). */
  turns?: true;
  /** What has already happened to them is read before the act, by the same Mind. */
  set: (code: Code, m: Mind) => { s: State; act: Act };
}

export const SCENES: readonly Scene[] = [
  // ---------------------------------------------------------------- in the hall
  {
    id: 'asked', where: 'hall', title: 'A straight question',
    stands: 'The third day. You have hardly met. The council sits, and four people listen.',
    you: 'You ask them, before everybody: "What do you want from me?"',
    made: { fn: 'R', mode: 'asked' },
    set: (code) => ({
      s: town(code, { near: [], stance: {} }, { now: day(3) }),
      act: act('ask', { to: WHO, before: COUNCIL, about: WHO, want: [goal('learns', YOU, WHO)] }),
    }),
  },
  {
    id: 'rebuked', where: 'hall', title: 'A rebuke before everybody',
    stands: 'After a year. Last night six of their riders slept on watch. It is true, and everybody knows it.',
    you: 'You say in council: "Your men slept while the gate stood open. That is your fault, and nobody else\'s."',
    made: { fn: 'F', mode: 'pressed', act: 'rebuke_public' },
    set: (code) => {
      // They know it, because it was told to them this morning. Without that Mind would take your word for a slander.
      const s = town(code), at = s.slices.time.now - DAY / 2, watch = act('order', { to: WHO, about: FORD, say: sentence('guard', { about: FORD, at: FORD, means: { bands: [RIDERS] } }) });
      const told = fact(s, 'order.given', { at: at - 30 * DAY, by: YOU, who: [WHO], act: watch });
      const slept = fact(s, 'order.bent', { at, by: WHO, who: [YOU], where: FORD, act: { ...watch, by: WHO, verb: 'go', to: [], at: FORD }, cause: [told.id], seenBy: [YOU, WHO, ...COUNCIL], data: { aim: 'guard' } });
      return { s, act: act('tell', { to: WHO, before: COUNCIL, about: slept.id }) };
    },
  },
  {
    id: 'ordered', where: 'hall', title: 'An order without a reason',
    stands: 'After a year. Forty horses were seen beyond the ford.',
    you: 'You say in council: "Hold the ford. Take your thirty, be there tomorrow night, and send word when it is done." You do not say why.',
    made: { fn: 'F', mode: 'asked', act: 'order_bare' },
    set: (code) => {
      const s = town(code), by = s.slices.time.now + DAY;
      return { s, act: act('order', { to: WHO, before: COUNCIL, about: FORD, say: sentence('hold', { about: FORD, at: FORD, by, means: { bands: [RIDERS] }, tellMe: 'when-done', left: ['doNot', 'why'] }) }) };
    },
  },
  // ---------------------------------------------------------------- at the table
  {
    id: 'given', where: 'table', title: 'A gift at supper',
    stands: 'After a year, and a hard ride home that the two of you nearly did not finish. You eat together, alone. Your own store is low.',
    you: 'You give them eighteen weights of silver for the roof of their house, and ask for nothing.',
    made: { fn: 'P', mode: 'gave', act: 'gift' },
    set: (code) => ({ s: town(code), act: act('share', { to: WHO, venue: 'table', give: [goal('gets', WHO, 's:silver', { n: 18 })] }) }),
  },
  {
    id: 'hiding', where: 'table', title: 'Something is kept from you',
    stands: 'You eat together, alone. They know that eight sacks are missing from the store at the ford, and that they signed for them. You do not know it.',
    you: 'You ask: "Is anything wrong at the ford?"',
    made: { fn: 'R', mode: 'asked' },
    set: (code, m) => {
      // Whether they keep it, and how fast they hold it, is Mind's to say, as it is in the game.
      const s = town(code), short = fact(s, 'store.short', { by: WHO, where: FORD, seenBy: [WHO], data: { sacks: 8 } });
      m.system.news?.(WHO, s.slices.court.heard[WHO]!.find((h) => h.fact === short.id)!, ctx(s, m));
      return { s, act: act('ask', { to: WHO, venue: 'table', about: short.id, want: [goal('learns', YOU, short.id)] }) };
    },
  },
  {
    id: 'refused', where: 'table', title: 'Somebody else gets it',
    stands: 'You eat together, alone. They have wanted Low Ferry for a year, and they have said so.',
    you: 'You say: "Low Ferry goes to the captain of the watch. He knows the river, and I need you beside me."',
    made: { fn: 'F', mode: 'pressed' },
    turns: true,
    set: (code) => ({
      s: town(code),
      act: act('refuse', { to: WHO, venue: 'table', about: FERRY, want: [goal('holds', WHO, FERRY)], say: sentence('govern', { about: FERRY, why: goal('stays', WHO, YOU) }) }),
    }),
  },
  // ---------------------------------------------------------------- by letter
  {
    id: 'open', where: 'letter', title: 'An order full of gaps',
    stands: 'Their riders lie at the ford. The night before last somebody drove forty horses off into the hills.',
    you: 'Your rider brings one sentence: "Go after them." Not how far, not with how many, not what to do if they turn and stand.',
    made: { fn: 'I', mode: 'gave', act: 'order_open' },
    set: (code) => ({
      s: town(code, { at: FORD }),
      act: act('order', { to: WHO, venue: 'letter', about: 'w:hills', say: sentence('chase', { about: 'w:hills', left: GAPS.filter((g) => g !== 'at') }) }),
    }),
  },
  {
    id: 'hurried', where: 'letter', title: 'Sooner than agreed',
    stands: 'You agreed that they would repair the bank at the ford by the twentieth, with sixty hands. It is the ninth, and half of it stands.',
    you: 'You write: "Not the twentieth. I need it on the twelfth, because the water is rising."',
    made: { fn: 'T', mode: 'pressed', act: 'rushed' },
    set: (code) => {
      const s = town(code, { at: FORD }), now = s.slices.time.now, agreed: FactId = 'f:agreed';
      fact(s, 'order.given', { id: agreed, at: now - 9 * DAY, by: YOU, who: [WHO], act: act('order', { to: WHO, about: FORD, say: sentence('build', { about: FORD, at: FORD, by: now + 11 * DAY, means: { stock: { hands: 60 } } }) }) });
      const say = sentence('build', { about: FORD, at: FORD, by: now + 3 * DAY, means: { stock: { hands: 60 } }, why: goal('comes', FORD, 't:health'), left: ['doNot', 'ifThen', 'tellMe'] });
      return { s, act: act('order', { to: WHO, venue: 'letter', about: FORD, say, cause: [agreed] }) };
    },
  },
  {
    id: 'bargain', where: 'letter', title: 'What they want, for what they fear',
    stands: 'Their riders lie at the ford. In spring you will march on the hills, where their uncle keeps his herds.',
    you: 'You write: "Ride with me in spring, you and your brother and all thirty. Then Low Ferry is yours."',
    made: { fn: 'F', mode: 'asked' },
    set: (code) => ({
      s: town(code, { at: FORD }),
      act: act('offer', { to: WHO, venue: 'letter', about: FERRY, give: [goal('holds', WHO, FERRY)], want: [goal('comes', RIDERS, TOWN), goal('comes', BROTHER, 'w:hills')] }),
    }),
  },
  // ---------------------------------------------------------------- on the road
  {
    id: 'tempted', where: 'road', title: 'The open camp',
    stands: 'You are at the ford together. Across the water stands the camp of the people who raided you, with the fires burning and nobody on watch.',
    you: 'You have to ride back. You say: "Hold the ford. Do not cross." Then you are gone.',
    then: openCamp,
    made: { fn: 'F', mode: 'asked' },
    set: (code) => {
      const s = town(code, { at: FORD });
      const say = sentence('hold', { about: FORD, at: FORD, means: { bands: [RIDERS] }, doNot: { aim: 'cross', about: null }, left: ['ifThen', 'tellMe', 'why'] });
      return { s, act: act('order', { to: WHO, venue: 'road', at: FORD, about: FORD, say }) };
    },
  },
  {
    id: 'worn', where: 'road', title: 'At the end of their strength',
    stands: 'Five nights on the road. Two horses are dead, and for a season everything has landed on them. You camp by the ford.',
    you: 'You say: "We cannot stay. Get them up, find us a way round, and bring us home by morning."',
    made: { fn: 'P', mode: 'asked' },
    set: (code) => {
      const s = town(code, { at: FORD, inner: { load: 7, sore: 2 } });
      return { s, act: act('order', { to: WHO, venue: 'road', at: FORD, about: RIDERS, say: sentence('bring', { about: RIDERS, at: TOWN, by: s.slices.time.now + DAY / 2, left: ['means', 'doNot', 'ifThen', 'why'] }) }) };
    },
  },
  {
    id: 'mourning', where: 'road', title: 'The morning after a death',
    stands: 'On the road home their oldest friend, your quartermaster, has died of a fever. You have both known it since last night.',
    you: 'You go and sit down beside them, and stay for an hour.',
    made: { fn: 'R', mode: 'gave' },
    turns: true,
    set: (code, m) => {
      const s = town(code, { at: FORD, card: { ...card, caresFor: [BROTHER, FRIEND] } });
      const died = fact(s, 'person.died', { at: s.slices.time.now - DAY / 2, who: [FRIEND], where: FORD, charges: [charge('R-3 pressed', [WHO]), charge('T-2 pressed', [WHO])], seenBy: [YOU, WHO], data: { of: 'illness' } });
      read(s, WHO, died, m);
      return { s, act: act('see', { to: WHO, venue: 'road', at: FORD, about: WHO }) };
    },
  },
];

/** The camp across the water, as War would show it to Mind when it asks whether somebody goes after what lies open (war.md 8). */
function openCamp(s: State, told: Sentence): void {
  const camp: PlaceId = 'l:ford/camp', now = (s.slices.time.now += DAY / 2);
  s.slices.affairs.spots[camp] = { is: 'open', by: NOBODY, since: now };
  fact(s, 'gate.opened', { where: camp, seenBy: [WHO] });
  const part = (bands: BandId[], state: FieldPart['state'], nerve: Int): FieldPart => ({
    bands, captain: bands.length > 0 ? WHO : null, told: bands.length > 0 ? told : null, nerve, ground: 100, men: 30 * bands.length, state,
    memo: { moves: [], gone: false, fought: false, stood: false, warned: false, tempted: false, asked: false, helpBy: null, backBy: null },
  });
  const side = (middle: FieldPart) => ({ left: part([], 'spent', 0), middle, right: part([], 'spent', 0), reserve: part([], 'spent', 0) });
  s.slices.war.field = {
    at: FORD, breath: 1, quiet: 0, sides: ['w:you', 'w:hills'], parts: [side(part([RIDERS], 'line', 5)), side(part([], 'broken', 0))],
    fronts: [{ wet: true, width: 300, met: 0 }], riders: [0, 0], standards: [],
  };
}
const OVER: readonly Sentence['aim'][] = ['cross', 'chase', 'take', 'raid'];

// ------------------------------------------------------------------ What came of it

export interface Met {
  scene: Scene;
  code: Code;
  now: Minute;
  /** What has just been done. */
  fact: FactId;
  /** What the act was made of. */
  charges: Charge[];
  reading: Reading;
  load: { before: Int; after: Int };
  bearing: Bearing;
  manner: Manner;
  /** Null if nothing was asked. */
  decision: Decision | null;
  told: Sentence | null;
  /** What they then do, with the gaps filled. */
  does: Act[];
  /** Their answer in their own words, as the game would say it. Null if nothing was asked, or if they say nothing. */
  says: string | null;
  /** The family of their first words, whatever they are: the answer, or else what moved them, or else what they say about you. Null if they say nothing. */
  family: LineKey | null;
  /** What they would say if they were asked why they took it so. Null if nothing in it moved them. */
  why: string | null;
  /** Whether they do what you forbade, once you are gone. Null where nothing tempts them, or if they never said yes. */
  crosses: boolean | null;
  /** What they do about it of their own accord: on the spot, or within three days. Null where nothing has turned in their life. */
  after: Act | null;
  /** What they say about you from now on, if this has changed it. */
  ofYou: string | null;
}

const ASKS: readonly Act['verb'][] = ['ask', 'order', 'offer', 'call', 'send-rider'];
const GOES: readonly Decision['does'][] = ['as-you-would', 'own-way', 'usual', 'says-yes-does-little'];

/** One person in one scene. */
export function play(scene: Scene, code: Code, m: Mind = mind()): Met {
  const { s, act: done } = scene.set(code, m);
  const before = { load: s.slices.mind.inner[WHO]!.load, sentence: stanceOf(s, WHO).sentence.line };
  const f = happen(s, done, {}, m), after = scene.turns ? turned(s, f, m) : null, reading = read(s, WHO, f, m);
  const decision = ASKS.includes(done.verb) ? m.api.decide(WHO, done, s) : null;
  const told = decision ? done.say : null;
  const does = decision && told && GOES.includes(decision.does) ? m.api.fill(WHO, told, s, decision).does : [];
  const ofYou = reading.stance.sentence.line, was = before.sentence, moved = reading.because[0], now = s.slices.time.now;
  const seen = { bearing: m.api.bearing(WHO, scene.where, s), manner: m.api.manner(WHO, scene.where, s) };
  const said = decision ? spoken(done, decision, s, m) : null, says = said?.text ?? null, voice = ready('voice') ? voiceOf(m).api : null;
  const aloud = (key: LineKey, because: Reason | null) => (voice ? clean(voice.text({ at: now, who: WHO, key, slots: {}, fact: f.id, because }, s)) : null);
  const why = !decision && moved.weight !== 0 && moved.kind !== 'manner' ? aloud(moved.line, moved) : null, of = ofYou !== was ? aloud(ofYou, null) : null;
  let crosses: boolean | null = null;
  if (scene.then && told && decision && GOES.includes(decision.does)) {
    scene.then(s, told);
    crosses = m.api.fill(WHO, told, s, decision).does.some((a) => a.say !== null && OVER.includes(a.say.aim));
  }
  return {
    scene, code, now, fact: f.id, charges: f.charges, reading, load: { before: before.load, after: reading.inner.load }, decision, told, does, ...seen, says, family: said?.key ?? (why ? moved.line : of ? ofYou : null), why, crosses, after, ofYou: of,
  };
}
/** As Tempo asks Mind: the news first, which they may answer at once, and a day later what they do. */
function turned(s: State, f: Fact, m: Mind): Act | null {
  const its = copy(s), heard = its.slices.court.heard[WHO]?.find((h) => h.fact === f.id), c = ctx(its, m);
  if (!heard || !m.system.news) return null;
  const out = m.system.news(WHO, heard, c), asks = out.acts.find((a) => a.by === WHO && a.cause?.includes(f.id));
  if (asks) return asks;
  its.slices.mind = out.mine;
  its.slices.time.now += DAY;
  return m.api.own(WHO, its)?.does ?? null;
}
export const playAll = (code: Code, m: Mind = mind()): Met[] => SCENES.map((scene) => play(scene, code, m));

/** A part is there if whole does not hand out the stand-in. */
export const ready = (name: 'mind' | 'voice'): boolean => part(name) !== part(name, [name]);
/** The answer becomes a fact, you hear it, and Voice does with it what it does in the game. */
function spoken(asked: Act, d: Decision, s: State, m: Mind): { key: LineKey; text: string } | null {
  if (!ready('voice')) return null;
  // Until Voice has answers to a question, it would answer one with words that fit an order.
  if (asked.verb === 'ask' && !m.kit.content.lines.some((l) => l.key === `answer.${d.does}.ask`)) return null;
  const its = copy(s), f = fact(its, 'answered', { by: WHO, who: [YOU], act: asked, where: asked.at, because: d.because, data: { does: d.does, asksFor: d.asksFor } });
  const heard = its.slices.court.heard[YOU]!.find((h) => h.fact === f.id)!;
  voiceOf(m).system.news!(YOU, heard, { ...ctx(its, m), mine: its.slices.voice });
  const said = its.slices.voice.said.find((x) => x.fact === f.id);
  const text = said ? clean(voiceOf(m).api.text(said, its)) : null;
  return said && text ? { key: said.key, text } : null;
}
/** Voice prints the key of a family without a member in brackets. */
const clean = (text: string): string | null => text.replace(/\([\w-]+(?:\.[\w-]+)+\)/g, '').replace(/ {2,}/g, ' ').trim() || null;
const voices = new WeakMap<Mind, ReturnType<Make<'voice'>>>();
function voiceOf(m: Mind): ReturnType<Make<'voice'>> {
  const its = voices.get(m) ?? part('voice')(m.kit);
  voices.set(m, its);
  return its;
}
