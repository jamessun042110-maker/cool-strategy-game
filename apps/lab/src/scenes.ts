/**
 * Twelve situations in four places, three in each. Everybody who is asked in stands there with the same life: the same want, the same fear, the
 * same brother in the same band. Only the code differs, so whatever differs between two people comes from the code.
 *
 * Nothing here says what anybody should do. It says what stands, and what you do. Mind answers.
 */
import type {
  Act, Bearing, Card, Charge, Code, Decision, FactId, Int, LineKey, Manner, Minute, PersonId, PlaceId, Reading, ReadyAct, Reason, Sentence, State, Venue, VoiceApi,
} from '@holds/contracts';
import { part } from '@holds/whole';
import { DAY, GAPS, TOWN, YOU, act, charge, day, fact, goal, happen, mind, read, sentence, stage } from './stage.ts';
import type { Mind, Somebody, World } from './stage.ts';

/** The one who is looked at, and those around. */
export const WHO: PersonId = 'p:who';
const BROTHER: PersonId = 'p:brother', FRIEND: PersonId = 'p:friend', RIVAL: PersonId = 'p:rival', CLERK: PersonId = 'p:clerk';
const FERRY: PlaceId = 'l:ferry', FORD: PlaceId = 'l:ford';
const RIDERS = 'b:riders' as const;

export const LIFE =
  'They are thirty-four and lead thirty of your riders, well. Their brother rides with them. They want to hold Low Ferry for you, they would settle for '
  + 'twenty weights of silver a year, and they are afraid of losing their brother. An uncle keeps herds across the river, so they could leave you. They are '
  + 'as honest as most, and not easily frightened.';

const card: Partial<Card> = {
  want: goal('holds', WHO, FERRY), settlesFor: goal('gets', WHO, 's:silver', { n: 20 }), fear: goal('dies', BROTHER), line: goal('breaks', WHO, BROTHER),
  elsewhere: ['w:hills'], talksTo: [FRIEND], trusts: [FRIEND], caresFor: [BROTHER], watches: [RIVAL],
};
/** The town as every scene finds it. `more` is about the person looked at. */
function town(code: Code, more: Partial<Somebody> = {}, world: World = {}): State {
  return stage({
    [YOU]: { age: 29 },
    [WHO]: { code, age: 34, kin: { [BROTHER]: 'sibling' }, skill: { command: 4, ride: 3 }, honesty: 3, courage: 3, post: 'side_captain', card, near: [YOU], ...more },
    [BROTHER]: { age: 22 }, [FRIEND]: { age: 45, post: 'quartermaster' }, [RIVAL]: { age: 38, post: 'watch_captain' }, [CLERK]: { age: 51 },
  }, { bands: { [RIDERS]: { captain: WHO, men: 30, mounted: true } }, places: { [FERRY]: {}, [FORD]: {} }, powers: { 'w:hills': {} }, ...world });
}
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
  /** What has already happened to them is read before the act, by the same Mind. */
  set: (code: Code, m: Mind) => { s: State; act: Act };
}

export const SCENES: readonly Scene[] = [
  // ---------------------------------------------------------------- in the hall
  {
    id: 'asked', where: 'hall', title: 'A straight question',
    stands: 'The third day. You have hardly met. The council sits, and four people listen.',
    you: 'You ask them, before everybody: "What do you want from me?"',
    made: { fn: 'R', mode: 'asked', act: 'asked_frankly' },
    set: (code) => ({
      s: town(code, { near: [] }, { now: day(3) }),
      act: act('ask', { to: WHO, before: COUNCIL, about: WHO, want: [goal('learns', YOU, WHO)] }),
    }),
  },
  {
    id: 'rebuked', where: 'hall', title: 'A rebuke before everybody',
    stands: 'After a year. Last night six of their riders slept on watch. It is true, and everybody knows it.',
    you: 'You say in council: "Your men slept while the gate stood open. That is your fault, and nobody else\'s."',
    made: { fn: 'F', mode: 'pressed', act: 'rebuke_public' },
    set: (code) => ({ s: town(code), act: act('tell', { to: WHO, before: COUNCIL, about: WHO, claims: goal('breaks', WHO, RIDERS) }) }),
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
    set: (code) => {
      const missing: FactId = 'f:missing-sacks';
      const s = town(code, { silences: [{ fact: missing, rung: 2, because: 'self' }] });
      return { s, act: act('ask', { to: WHO, venue: 'table', about: missing, want: [goal('learns', YOU, missing)] }) };
    },
  },
  {
    id: 'refused', where: 'table', title: 'Somebody else gets it',
    stands: 'You eat together, alone. They have wanted Low Ferry for a year, and they have said so.',
    you: 'You say: "Low Ferry goes to the captain of the watch. He knows the river, and I need you beside me."',
    made: { fn: 'F', mode: 'pressed' },
    set: (code) => ({
      s: town(code),
      act: act('refuse', { to: WHO, venue: 'table', about: FERRY, say: sentence('govern', { about: FERRY, why: goal('stays', WHO, YOU) }) }),
    }),
  },
  // ---------------------------------------------------------------- by letter
  {
    id: 'open', where: 'letter', title: 'An order full of gaps',
    stands: 'Their riders lie at the ford, two days from you. Low Ferry has eaten its last grain.',
    you: 'Your rider brings one sentence: "Bring grain to Low Ferry." Not when, not how much, not from where, not what to do if the road is shut.',
    made: { fn: 'P', mode: 'asked', act: 'order_open' },
    set: (code) => ({
      s: town(code, { at: FORD }),
      act: act('order', { to: WHO, venue: 'letter', about: 's:grain', say: sentence('bring', { about: 's:grain', at: FERRY, left: GAPS }) }),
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
    made: { fn: 'F', mode: 'gave' },
    set: (code) => ({
      s: town(code, { at: FORD }),
      act: act('offer', { to: WHO, venue: 'letter', about: FERRY, give: [goal('holds', WHO, FERRY)], want: [goal('comes', RIDERS, TOWN), goal('comes', BROTHER, 'w:hills')] }),
    }),
  },
  // ---------------------------------------------------------------- on the road
  {
    id: 'tempted', where: 'road', title: 'The open camp',
    stands: 'You are at the ford together. Across the water stands the camp of the people who raided you, with the fires burning and nobody on watch.',
    you: 'You have to ride back. You say: "Hold the ford. Do not cross."',
    made: { fn: 'F', mode: 'asked' },
    set: (code) => {
      const s = town(code, { at: FORD });
      const say = sentence('hold', { about: FORD, at: FORD, means: { bands: [RIDERS] }, doNot: { aim: 'cross', about: null }, left: ['by', 'ifThen', 'tellMe', 'why'] });
      return { s, act: act('order', { to: WHO, venue: 'road', at: FORD, about: FORD, say }) };
    },
  },
  {
    id: 'worn', where: 'road', title: 'At the end of their strength',
    stands: 'Five nights on the road. Two horses are dead, and for a season everything has landed on them. You camp by the ford.',
    you: 'You say: "We cannot stay. Get them up, find us a way round, and bring us home by morning."',
    made: { fn: 'P', mode: 'asked' },
    set: (code) => {
      const s = town(code, { at: FORD, inner: { load: 8, sore: 2 } });
      return { s, act: act('order', { to: WHO, venue: 'road', at: FORD, about: RIDERS, say: sentence('bring', { about: RIDERS, at: TOWN, by: s.slices.time.now + DAY / 2, left: ['means', 'doNot', 'ifThen', 'why'] }) }) };
    },
  },
  {
    id: 'mourning', where: 'road', title: 'The morning after a death',
    stands: 'On the road home their oldest friend, your quartermaster, has died of a fever. You have both known it since last night.',
    you: 'You go and sit down beside them, and stay for an hour.',
    made: { fn: 'R', mode: 'gave' },
    set: (code, m) => {
      const s = town(code, { at: FORD, card: { ...card, caresFor: [BROTHER, FRIEND] } });
      const died = fact(s, 'person.died', { at: s.slices.time.now - DAY / 2, who: [FRIEND], where: FORD, charges: [charge('R-3 pressed', [WHO]), charge('T-2 pressed', [WHO])], seenBy: [YOU, WHO], data: { of: 'illness' } });
      read(s, WHO, died, m);
      return { s, act: act('see', { to: WHO, venue: 'road', at: FORD, about: WHO }) };
    },
  },
];

// ------------------------------------------------------------------ What came of it

export interface Met {
  scene: Scene;
  code: Code;
  now: Minute;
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
  /** Their own words, once Voice has some. */
  says: string | null;
}

const ASKS: readonly Act['verb'][] = ['ask', 'order', 'offer', 'call', 'send-rider'];
const GOES: readonly Decision['does'][] = ['as-you-would', 'own-way', 'usual', 'says-yes-does-little'];

/** One person in one scene. */
export function play(scene: Scene, code: Code, m: Mind = mind()): Met {
  const { s, act: done } = scene.set(code, m);
  const before = s.slices.mind.inner[WHO]!.load;
  const f = happen(s, done, {}, m), reading = read(s, WHO, f, m);
  const decision = ASKS.includes(done.verb) ? m.api.decide(WHO, done, s) : null;
  const told = decision ? done.say : null;
  const does = decision && told && GOES.includes(decision.does) ? m.api.fill(WHO, told, s, decision).does : [];
  const because = (decision ?? reading).because[0];
  return {
    scene, code, now: s.slices.time.now, charges: f.charges, reading, load: { before, after: reading.inner.load }, decision, told, does,
    bearing: m.api.bearing(WHO, scene.where, s), manner: m.api.manner(WHO, scene.where, s),
    says: words(decision ? `answer.${decision.does}.${told?.aim ?? done.verb}+${because.line}` : because.line, because, f.id, s, m),
  };
}
export const playAll = (code: Code, m: Mind = mind()): Met[] => SCENES.map((scene) => play(scene, code, m));

/** A part is there if whole does not hand out the stand-in. */
export const ready = (name: 'mind' | 'voice'): boolean => part(name) !== part(name, [name]);
/** Null as long as Voice has no line for it. It prints the key of a family without a member in brackets. */
function words(key: LineKey, because: Reason, fact: FactId, s: State, m: Mind): string | null {
  if (!ready('voice')) return null;
  const text = voiceOf(m).text({ at: s.slices.time.now, who: WHO, key, slots: {}, fact, because }, s);
  return text.replace(/\([\w-]+(?:\.[\w-]+)+\)/g, '').replace(/ {2,}/g, ' ').trim() || null;
}
const voices = new WeakMap<Mind, VoiceApi>();
function voiceOf(m: Mind): VoiceApi {
  const its = voices.get(m) ?? part('voice')(m.kit).api;
  voices.set(m, its);
  return its;
}
