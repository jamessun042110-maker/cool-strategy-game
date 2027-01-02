import { describe, expect, it } from 'vitest';
import { content } from '@holds/contracts/content';
import { make } from '@holds/voice';
import type { Fact, FactKind, Said, VoiceLine } from '@holds/contracts';
import { relations, wider } from '../src/lines.ts';
import { DAY, NOW, act, ctx, fact, heard, kit, line, people, reason, world } from './cast.ts';

/** The words for deeds and days are real, the lines are made up here. */
const WORDS = content.lines.filter((l) => /^(?:phrase|deed|thing|kin|work)\./.test(l.key));
/** The leader sees or hears one fact. What is said, and what was recorded. */
function when(facts: Fact[], lines: VoiceLine[], more: { from?: `p:${string}`; load?: number; as?: Fact['data'] } = {}) {
  const s = world(...facts), last = facts.at(-1)!, k = kit([...WORDS, ...lines], last.by ? { [last.by]: more.load ?? 0 } : {}), voice = make(k);
  if (more.from) s.slices.court.heard[more.from] = [heard(last.id, null, more.as ?? last.data)];
  voice.system.news!('p:you', heard(last.id, more.from ?? null), ctx(k, s));
  const { said } = s.slices.voice, see = voice.system.see!('p:you', ctx(k, s)).meanwhile!;
  return { s, voice, said, text: see.map((x) => x.text), why: see.map((x) => x.because?.text), see };
}
const oath = fact('f:oath', 'vow.made', 'p:you', {
  at: NOW - 40 * DAY, act: act('p:you', 'swear', { to: ['p:teske'], give: [{ that: 'gets', who: 'l:cold-kitchen', what: 's:grain', n: 40 }] }), data: { vow: 'v:oath' },
});
const refusal = (more: Partial<Record<keyof Fact, unknown>> = {}) => fact('f:no', 'answered', 'p:teske', {
  act: act('p:you', 'order', { to: ['p:teske'], say: { aim: 'open', about: 'l:eel-weir/gate' } as never }), data: { does: 'refuses', asksFor: null },
  because: [reason('owed', 'because.owed.R3', 'f:oath')], ...more,
});

describe('from a fact to a line', () => {
  it('joins an answer and its reason, and says what the oath was', () => {
    const lines = [line('answer.refuses.open', 'Not the gate.'), line('because.owed.R3', '{deed}. Where are they?')];
    const { text, said, why } = when([oath, refusal()], lines);
    expect(text).toEqual(['Not the gate. You gave me your word that Cold Kitchen would get forty sacks. Where are they?']);
    expect(said[0]!.key).toMatch(/^answer\.refuses\.open#\w+\+because\.owed\.R3#\w+$/);
    expect(why).toEqual([undefined]);
  });
  it('lets one line hold both the answer and its reason', () => {
    const lines = [line('answer.refuses.open', 'Not the gate.'), line('because.owed.R3', 'You swore.'), line('answer.refuses', 'You said that {word}. So no.', { reason: 'owed' })];
    expect(when([oath, refusal()], lines.slice(0, 2)).text).toEqual(['Not the gate. You swore.']);
    expect(when([oath, refusal()], lines.map((l) => ({ ...l, key: l.key.replace('.open', '') }))).text).toEqual(['You said that Cold Kitchen would get forty sacks. So no.']);
  });
  it('adds nothing to a line that breaks off, and keeps the reason for a question', () => {
    const { text, why } = when([oath, refusal()], [line('answer.refuses.open', 'No, it is only that the spider'), line('because.owed.R3', 'You swore.')]);
    expect([text, why]).toEqual([['No, it is only that the spider'], ['You swore.']]);
  });
  it('gives no reason to somebody it is kept from', () => {
    const s = world(oath, refusal()), k = kit([...WORDS, line('answer.refuses.open', 'Not the gate.'), line('because.owed.R3', 'You swore.')]), voice = make(k);
    s.slices.mind.silences['p:teske'] = [{ fact: 'f:oath', about: 'p:you', rung: 3, because: 'fear' }];
    voice.system.news!('p:you', heard('f:no'), ctx(k, s));
    expect(voice.api.text(s.slices.voice.said[0]!, s)).toBe('Not the gate.');
  });
  it('makes a yes that means little sound like any other', () => {
    const yes = (does: string) => when([oath, refusal({ data: { does, asksFor: null } })], [line('answer.as-you-would.open', 'It will be open.'), line('because.owed.R3', 'You swore.')]);
    for (const does of ['as-you-would', 'says-yes-does-little']) {
      const { see, said } = yes(does);
      expect([see[0]!.text, see[0]!.because, said[0]!.because, Object.keys(said[0]!.slots)]).toEqual(['It will be open.', undefined, null, []]);
    }
  });
  it('repeats an answer in the words it was given in, and has some for one that was never recorded', () => {
    const lines = [line('answer.refuses.open', 'Not the gate.'), line('answer.refuses.open', 'It stays shut.'), line('because.owed.R3', 'You swore.'), line('tell.answered', '{who} has answered.')];
    const { voice, s, text } = when([oath, refusal()], lines), again = (who: `p:${string}`) => voice.api.text({ at: NOW, who, key: 'tell.answered', slots: {}, fact: 'f:no', because: null }, s);
    expect(again('p:teske')).toBe(text[0]);
    expect(again('p:hesk')).toBe('Teske has answered.');
    s.slices.voice.said = [];
    expect(again('p:teske')).toMatch(/^(?:Not the gate|It stays shut)\.$/);
  });
  it('lets nobody report that somebody else has said yes', () => {
    const lines = [line('tell.answered', '{who} has answered.')], told = (does: string) => when([oath, refusal({ data: { does, asksFor: null } })], lines, { from: 'p:hesk' }).text;
    expect([told('refuses'), told('as-you-would')]).toEqual([['Teske has answered.'], []]);
  });
  it('lets somebody who was told a wrong number say the wrong number', () => {
    const paid = fact('f:tenth', 'tenth.paid', null, { where: 'l:cold-kitchen', data: { to: 'w:you', sacks: 40, due: 40 } });
    const { text } = when([paid], [line('tell.tenth.paid', '{amount} came from {place}, {short} too few.')], { from: 'p:hesk', as: { to: 'w:you', sacks: 28, due: 40 } });
    expect(text).toEqual(['Twenty-eight sacks came from Cold Kitchen, twelve too few.']);
  });
  it('keeps a reason beside a report, and it stays the same', () => {
    const bent = fact('f:bent', 'order.bent', 'p:hesk', { data: { aim: 'bring' }, because: [reason('hurts-loved', 'because.hurts-loved.R4', 'f:oath')] });
    const { s, voice, said, text, why } = when([oath, bent], [line('bent.bring', 'I left them by the fire.'), line('because.hurts-loved.R', 'They were wet through.')]);
    expect([text, why]).toEqual([['I left them by the fire.'], ['They were wet through.']]);
    expect(voice.api.text({ ...said[0]!, key: 'why' }, s)).toBe('They were wet through.');
  });
  it('hears the same reason differently under another question', () => {
    const lines = [line('because.habit.F', 'We always did.'), line('because.theirs', 'It falls to me anyway.'), line('why.bent.habit', 'I do that part as I always do.'), line('answer.usual', 'Yes.'), line('bent.any', 'Done.')];
    const why = [reason('habit', 'because.habit.F1')];
    expect(when([refusal({ data: { does: 'usual', asksFor: null }, because: why })], lines).text).toEqual(['Yes. It falls to me anyway.']);
    expect(when([fact('f:bent', 'order.bent', 'p:hesk', { data: { aim: 'bring' }, because: why })], lines).why).toEqual(['I do that part as I always do.']);
    expect(wider('why.bent.want.I2')).toEqual(['why.bent.want.I2', 'why.bent.want.I', 'why.bent.want', 'because.want.I2', 'because.want.I', 'because.want', 'why.bent']);
  });
  it('says which part of an order came otherwise, and what was filled in', () => {
    const none = { stock: {}, bands: [], people: [] }, base = { aim: 'bring', about: 's:grain', at: null, by: null, means: none, doNot: null, ifThen: null, tellMe: null, why: null, left: [] };
    const told = (told: object, did: object, kind: 'order.done' | 'order.bent' = 'order.bent', at = NOW) => {
      const go = (say: object, by: 'p:you' | 'p:hesk') => act(by, by === 'p:you' ? 'order' : 'go', { to: by === 'p:you' ? ['p:hesk'] : [], say: { ...base, ...say } as never });
      return when([fact('f:order', 'order.given', 'p:you', { at: NOW - 5 * DAY, act: go(told, 'p:you') }), fact('f:back', kind, 'p:hesk', { at, act: go(did, 'p:hesk'), data: { aim: 'bring' }, cause: ['f:order'] })], [
        line('bent.any', 'Not as you said.'), line('done.any', 'Done.'), line('bent.part.means', 'You said {was}. I took {is}.'), line('done.gap.who', "You didn't say who. {is}."), line('done.gap.means', '{is} went.'),
        line('bent.part.where', '{is}. Not {was}.'), line('bent.part.day', 'By {was}, you said. It is {is}.'), line('bent.part.aim', 'You said, {was}. I had to {is}.'), line('bent.part.do-not', "You said, don't {is}. I did."),
      ]).text[0];
    };
    const sacks = (n: number) => ({ means: { ...none, stock: { grain: n } } });
    expect([
      told(sacks(60), sacks(40)), told({}, sacks(40), 'order.done'), told({ aim: 'feed', about: null, left: ['about'] }, { aim: 'feed', about: 'p:harl' }, 'order.done'),
      told({ at: 'l:eel-weir' }, { at: 'l:cold-kitchen' }), told({ by: NOW - 2 * DAY }, {}), told({ aim: 'hold', about: 'l:eel-weir' }, { aim: 'open', about: 'l:eel-weir' }),
      told({ aim: 'hold', about: 'l:eel-weir', doNot: { aim: 'cross', about: null } }, { aim: 'cross', about: 'l:cold-kitchen' }), told({}, {}), told({}, {}, 'order.done'),
    ]).toEqual([
      'You said sixty sacks. I took forty sacks.', 'Forty sacks went.', "You didn't say who. Harl.",
      'Cold Kitchen. Not Eel Weir.', 'By the 29th, you said. It is the 1st.', 'You said, hold Eel Weir. I had to open the gate at Eel Weir.',
      "You said, don't cross Cold Kitchen. I did.", 'Not as you said.', 'Done.',
    ]);
  });
  it('says once that it has been said, and does not say it again', () => {
    const asked = (id: `f:${string}`, does: string, about: string) =>
      fact(id, 'answered', 'p:teske', { act: act('p:you', 'ask', { to: ['p:teske'], about: about as never }), data: { does, asksFor: null } });
    const facts = [asked('f:one', 'stalls', 'f:oath'), asked('f:two', 'stalls', 'f:oath'), asked('f:three', 'stalls', 'p:harl'), asked('f:four', 'refuses', 'p:harl')];
    const s = world(oath, ...facts), k = kit([...WORDS, line('answer.stalls.ask', 'Shut the door first.'), line('answer.stalls.ask', 'You took your time.'), line('answer.refuses.ask', 'No.'), line('again', 'I told you.')]), voice = make(k);
    for (const f of facts) voice.system.news!('p:you', heard(f.id), ctx(k, s));
    const said = s.slices.voice.said.map((x) => x.key.split('#')[0]);
    expect(said).toEqual(['answer.stalls.ask', 'again', 'answer.stalls.ask', 'answer.refuses.ask']);
  });
  it('tells a dodge from not knowing, and names somebody who might', () => {
    const drowned = fact('f:drowned', 'person.died', null, { seenBy: ['p:hesk'] });
    const ask = (does: string) => fact('f:asked', 'answered', 'p:teske', { act: act('p:you', 'ask', { to: ['p:teske'], about: 'f:drowned' }), data: { does, asksFor: null } });
    const lines = [line('answer.as-you-would.ask', 'Sit down.'), line('answer.stalls.ask', 'Shut the door first.'), line('unknown.ask', 'No idea.'), line('unknown.ask.who', 'No. {who} might, {he} was up.')];
    expect(when([drowned, ask('as-you-would')], lines).text).toEqual(['No. Hesk might, he was up.']);
    expect(when([{ ...drowned, seenBy: [] } as typeof drowned, ask('as-you-would')], lines).text).toEqual(['No idea.']);
    expect(when([{ ...drowned, seenBy: ['p:teske'] } as typeof drowned, ask('as-you-would')], lines).text).toEqual(['Sit down.']);
    expect(when([drowned, ask('stalls')], lines).text).toEqual(['Shut the door first.']);
    expect(wider('ask.quiet.yes')).toEqual(['ask.quiet.yes']);
  });
  it('knows what was said and what came of it', () => {
    const broken = (by: `p:${string}`, got?: number) => fact('f:broken', 'vow.broken', by, { where: null, act: act(by, 'swear', { to: ['p:ossimer'], give: [{ that: 'gets', who: 'l:cold-kitchen', what: 's:grain', n: 40 }] }), data: { vow: 'v:oath', ...(got !== undefined && { got }) } });
    const lines = [line('tell.vow.broken', '{doer} told {other} {amount} for {place}. {got} came.'), line('tell.any', 'I hear that {deed}.')];
    expect(when([broken('p:you', 28)], lines, { from: 'p:hesk' }).text).toEqual(['You told Ossimer forty sacks for Cold Kitchen. Twenty-eight came.']);
    expect(when([broken('p:harl')], lines, { from: 'p:hesk' }).text).toEqual(['I hear that Harl gave Ossimer his word that Cold Kitchen would get forty sacks, and it came otherwise.']);
  });
  it('says nothing when somebody is broken, and little when they are bare', () => {
    const lines = [line('answer.refuses.open', 'No, and I have said why three times to everybody who asked.'), line('answer.refuses.open', 'No.')];
    expect(when([oath, refusal()], lines, { load: 10 }).said).toEqual([]);
    expect(when([oath, refusal()], lines, { load: 8 }).text).toEqual(['No.']);
  });
  it('lets nobody speak for a sign', () => {
    const { see } = when([fact('f:sign', 'sign', null, { data: { line: 'sign.passed-over.2' } })], [line('sign.passed-over.2', 'The best cloak, on a plain day.')]);
    expect([see[0]!.who, see[0]!.text]).toEqual([null, 'The best cloak, on a plain day.']);
  });
  it('names a third person and their kin, and never calls you by a pronoun', () => {
    const judged = fact('f:judged', 'judged', 'p:you', { who: ['p:teske'], act: act('p:you', 'judge', { to: ['p:teske'] }) });
    const { text } = when([judged, refusal({ by: 'p:hesk', who: ['p:hesk'], because: [reason('hurts-loved', 'because.hurts-loved.R4', 'f:judged')] })],
      [line('answer.refuses', 'No.'), line('because.hurts-loved.R4', 'Ask {who}, who is {kin}, what {he} thinks. {deed}.')]);
    expect(text).toEqual(['No. Ask Teske, who is my sister, what she thinks. You judged Teske.']);
  });
  it('gives nobody who is dead something to do', () => {
    const judged = fact('f:judged', 'judged', 'p:you', { who: ['p:teske'], act: act('p:you', 'judge', { to: ['p:teske'] }) });
    const no = refusal({ by: 'p:hesk', who: ['p:hesk'], because: [reason('others-punished', 'because.others-punished.S2', 'f:judged')] });
    const s = world(judged, no), k = kit([...WORDS, line('answer.refuses', 'No.'), line('because.others-punished.S2', '{who} is cold, bring {him} something.'), line('because.others-punished.S2', 'I saw what {who} got.')]);
    s.slices.court.people['p:teske']!.dead = NOW - DAY;
    make(k).system.news!('p:you', heard('f:no'), ctx(k, s));
    expect(make(k).api.text(s.slices.voice.said[0]!, s)).toBe('No. I saw what Teske got.');
  });
  it('lets only those who were not there say that they heard it', () => {
    const lines = [line('tell.judged', 'I hear that {deed}.', { did: 'told' }), line('tell.judged', '{deed}.')];
    const judged = (by: `p:${string}`) => fact('f:judged', 'judged', by, { who: ['p:teske'], act: act(by, 'judge', { to: ['p:teske'] }) });
    expect(when([judged('p:harl')], lines, { from: 'p:hesk' }).text).toEqual(['I hear that Harl judged Teske.']);
    expect(when([judged('p:harl')], lines, { from: 'p:teske' }).text).toEqual(['Harl judged me.']);
    expect(when([judged('p:you')], lines, { from: 'p:teske' }).text).toEqual(['You judged me.']);
    // What the leader did is no news to them.
    expect(when([judged('p:you')], lines, { from: 'p:hesk' }).text).toEqual([]);
  });
  it('lets nobody speak who is not there: a day has passed, and the leader works out by themselves what that means', () => {
    const gone = fact('f:gone', 'vow.broken', 'p:harl', { act: act('p:harl', 'swear', { to: ['p:you'], give: oath.act!.give }), data: { vow: 'v:oath', got: 28 } });
    const s = world(gone), k = kit([...WORDS, line('say.swear', 'I swore it.'), line('tell.vow.broken', 'I had believed {doer}.'), line('tell.vow.broken', '{doer} said {amount}. {got} came.')]), voice = make(k);
    voice.system.news!('p:you', { ...heard('f:gone'), how: 'counted' }, ctx(k, s));
    expect(voice.system.see!('p:you', ctx(k, s)).meanwhile).toMatchObject([{ who: null, text: 'Harl said forty sacks. Twenty-eight came.' }]);
  });
  it('greets whoever comes in with their own first words', () => {
    const came = fact('f:came', 'came', 'p:hesk', { data: { from: 'l:cold-kitchen' } });
    expect(when([came], [line('tell.came.me', 'Is that seat free?'), line('say.go', "I'd like to go.")]).text).toEqual(['Is that seat free?']);
  });
  it('puts you on the other side of a quarrel', () => {
    const left = fact('f:left', 'quarrel', 'p:you', { who: ['p:you', 'p:hesk'] });
    expect(when([left], [line('tell.quarrel', '{who} and {to} have fallen out.')], { from: 'p:teske' }).text).toEqual(['Hesk and you have fallen out.']);
  });
});

describe('what is said besides', () => {
  it('keeps the words of the leader, whole, and not what somebody tells of them', () => {
    const order = fact('f:order', 'order.given', 'p:you', { act: act('p:you', 'order', { to: ['p:teske'], say: { aim: 'open', about: 'l:eel-weir/gate', at: null, by: null, means: { stock: {}, bands: [], people: [] } } as never }) });
    const mine = (more = {}) => when([order], content.lines.filter((l) => l.key.startsWith('phrase.')), more);
    expect(mine().see).toEqual([{ who: 'p:you', text: 'Teske, open the gate.', key: 'own', fact: 'f:order', at: NOW }]);
    expect(mine({ from: 'p:hesk' }).said.filter((x) => x.who === 'p:you')).toEqual([]);
    expect(when([{ ...order, act: { ...order.act!, verb: 'go' } } as Fact], []).said).toEqual([]);
  });
  it('lets somebody in the council notice once how it is with them', () => {
    const council = (n: number) => {
      const s = world(refusal(), refusal({ id: 'f:again' })), k = kit([...WORDS, line('answer.refuses', 'No.'), line('answer.refuses', 'Not me.'), line('room.closure.high', 'That is settled, then.')]), voice = make(k);
      (s.slices.affairs as { meeting: unknown }).meeting = { venue: 'hall', who: ['p:you', ...people.slice(0, n)] };
      for (const f of ['f:no', 'f:again'] as const) voice.system.news!('p:you', heard(f), ctx(k, s));
      return s.slices.voice.said.map((x) => [x.who === 'p:teske', x.key.split('#')[0]]);
    };
    expect(council(6)).toEqual([[true, 'answer.refuses'], [false, 'room.closure.high'], [true, 'answer.refuses']]);
    expect(council(4)).toEqual([[true, 'answer.refuses'], [true, 'answer.refuses']]);
  });
});

describe('which line', () => {
  const say = (lines: VoiceLine[], load = 0) => when([oath, refusal()], lines, { load }).text[0];
  it('prefers what fits this person, and never a line whose condition does not hold', () => {
    expect(say([line('answer.refuses.open', 'Any.'), line('answer.refuses.open', 'Exact.', { letter: 'N' }), line('answer.refuses.open', 'Asks?', { letter: 'H' })])).toBe('Exact.');
    expect(say([line('answer.refuses.open', 'Any.'), line('answer.refuses.open', 'Other type.', { type: 'LII' }), line('answer.refuses.open', 'Own type.', { type: 'LSI' })])).toBe('Own type.');
    expect(say([line('answer.refuses.open', 'Shouted.', { state: 'flaring' })])).toBe(undefined);
    expect(say([line('answer.refuses.open', 'Calm.'), line('answer.refuses.open', 'Shouted.', { state: 'flaring' })], 5)).toBe('Shouted.');
  });
  it('drops the place, then the function', () => {
    const why = (key: string) => when([oath, refusal()], [line('answer.refuses', 'No.'), line(key, 'Because.')]).text[0];
    expect(['because.owed.R3', 'because.owed.R', 'because.owed', 'because.owed.R4', 'because.fear'].map(why)).toEqual(['No. Because.', 'No. Because.', 'No. Because.', 'No.', 'No.']);
  });
  it('passes over a line that needs a word the speaker does not have', () => {
    expect(say([line('answer.refuses.open', 'You owe {households}.'), line('answer.refuses.open', 'Not {thing}.')])).toBe('Not the gate.');
  });
  it('never says a line twice in a reign, except when there would be no answer at all', () => {
    const s = world(oath, refusal()), k = kit([...WORDS, ...['One.', 'Two.', 'Three.'].map((t) => line('answer.refuses.open', t))]), voice = make(k);
    const text = (): string => voice.api.text(s.slices.voice.said.at(-1)!, s);
    const all = [0, 1, 2, 3].map((i) => { s.facts[`f:no${i}`] = { ...refusal(), id: `f:no${i}` } as Fact; voice.system.news!('p:you', heard(`f:no${i}`), ctx(k, s)); return text(); });
    expect(new Set(all.slice(0, 3)).size).toBe(3);
    expect(all).toHaveLength(4);
  });
});

describe('text for others', () => {
  const said = (key: string, more: Partial<Said> = {}): Said => ({ at: NOW, who: 'p:teske', key, slots: {}, fact: null, because: null, ...more });
  it('finds the same member of a family every time, fills what the caller knows, and shows what is missing', () => {
    const s = world(), { api } = make(kit([...WORDS, line('blocked.no-rider', 'All {n} riders are out.'), line('blocked.no-rider', 'Nobody is left to send, all {n} are out.')]));
    const text = api.text(said('blocked.no-rider', { slots: { n: 'four' } }), s);
    expect(text).toMatch(/four/);
    expect(api.text(said('blocked.no-rider', { slots: { n: 'four' } }), s)).toBe(text);
    expect(api.text(said('blocked.unwritten'), s)).toBe('(blocked.unwritten)');
  });
});

describe('a line about the speaker\'s own people', () => {
  it('is not for somebody whose brother or sister the player may know', () => {
    const lines = [line('tell.any', 'My sister told me.'), line('tell.any', 'I was told.')], lost = fact('f:lost', 'fire', null);
    for (let day = 0; day < 6; day++) expect(when([{ ...lost, id: `f:lost${day}` }], [...lines], { from: 'p:hesk' }).text).toEqual(['I was told.']);
    expect(relations('My old father, my aunt and my children')).toEqual(['parent.m', 'child.m', 'child.f']);
  });
});

describe('somebody who begins of their own accord', () => {
  const tells = (about: `f:${string}` | null, say: object | null = null) => fact('f:tells', 'said', 'p:teske', { act: act('p:teske', 'tell', { to: ['p:you'], about, say: say as never }) });
  const LINES = [line('say.tell', 'A word with you.'), line('say.tell.done', '{did}. You were out.'), line('say.tell.ban', 'I will. And {ban}.'), line('tell.quarrel', 'They are at it again.')];
  it('says what they have done, and in their own person', () => {
    const did = fact('f:did', 'order.done', 'p:teske', { act: act('p:teske', 'go', { say: { aim: 'open', about: 'l:eel-weir/gate' } as never }), data: { aim: 'open' } as never });
    expect(when([did, tells('f:did')], LINES).text).toEqual(['I opened the gate. You were out.']);
  });
  it('comes with the news itself, and the same news from the same person comes once', () => {
    const news = fact('f:row', 'quarrel', 'p:hesk', { who: ['p:harl'] }), { text, s, voice } = when([news, tells('f:row')], LINES);
    expect(text).toEqual(['They are at it again.']);
    voice.system.news!('p:you', heard('f:row', 'p:teske'), ctx(kit([...WORDS, ...LINES]), s));
    expect(s.slices.voice.said).toHaveLength(1);
  });
  it('is not reported to the leader by others, nor by themselves in other words', () => {
    const asks = fact('f:asks', 'asked', 'p:teske', { act: act('p:teske', 'ask', { to: ['p:you'], about: 'l:eel-weir/store' }) });
    const lines = [line('say.ask', 'A word about the store.'), line('tell.asked', '{who} has asked something.')], { voice, s, text } = when([asks], lines);
    const shown = (who: `p:${string}`) => voice.api.text({ at: NOW, who, key: 'tell.asked', slots: {}, fact: 'f:asks', because: null }, s);
    expect([text, shown('p:teske')]).toEqual([['A word about the store.'], 'A word about the store.']);
    expect(when([asks], lines, { from: 'p:hesk' }).text).toEqual([]);
  });
  it('wants to go home in other words than somewhere else', () => {
    const goes = (about: `l:${string}`, say: object | null) => fact('f:goes', 'set-out', 'p:teske', { act: act('p:teske', 'go', { about, say: say as never }), data: { to: about } as never });
    const lines = [line('say.go', 'I want to go.'), line('say.go.home', 'I would like my own bed.')], home = world().slices.court.people['p:teske']!.home.split('/')[0] as `l:${string}`;
    expect([goes(home, null), goes('l:far', null), goes(home, { aim: 'guard', about: home, at: home }), goes('l:far', { aim: 'come-back', about: 'l:far', at: null })].map((f) => when([f], lines).text[0]))
      .toEqual(['I would like my own bed.', 'I want to go.', 'I want to go.', 'I would like my own bed.']);
  });
  it('says what nobody is to do meanwhile', () => {
    expect(when([tells(null, { aim: 'hold', about: 'l:eel-weir/gate', doNot: { aim: 'take', about: 'l:eel-weir/store' }, by: null, at: null })], LINES).text).toEqual(['I will. And nobody is to take the store.']);
  });
  it('offers something because faith was kept with what they guard', () => {
    const f = fact('f:offer', 'said', 'p:teske', { act: act('p:teske', 'offer', { to: ['p:you'] }), because: [reason('kept-word', 'because.kept-word.R4', 'f:oath')] });
    const lines = [line('say.offer', 'I have something for you.'), line('because.kept-word.own', 'You brought the bowl back.'), line('because.kept-word.R4', 'You kept to it.')];
    expect(when([oath, f], lines).why).toEqual(['You brought the bowl back.']);
  });
});

describe('the first night', () => {
  it('is told by whoever keeps the door, with the sentence that makes it hard, and no other sign is', () => {
    const LINES = [line('night.door', 'Put your boots on.'), line('night.chair.say', 'Torches, on the hill road.'), line('night.chair.why', "That's {who}."), line('sign.rope', 'New rope.')];
    const knock = when([fact('f:knock', 'sign', 'p:hesk', { data: { line: 'night.door' } })], LINES).see[0]!;
    expect([knock.who, knock.text, knock.because]).toEqual(['p:hesk', 'Put your boots on.', undefined]);
    const chair = fact('f:chair', 'sign', 'p:teske', { data: { line: 'night.chair.say' }, because: [{ ...reason('order', 'night.chair.why'), fact: null }] });
    const told = when([chair], LINES, { from: 'p:hesk' }).see[0]!;
    expect([told.who, told.text, told.because?.text]).toEqual(['p:hesk', 'Torches, on the hill road.', "That's Teske."]);
    // Whoever asks for the line by its name gets the one that was said, whatever others there are.
    const more = ['Lights.', 'A light.', 'Torches.', 'Fire on the road.', 'They have torches.'].map((x) => line('night.chair.say', x)), { voice, s, text } = when([chair], [...LINES, ...more], { from: 'p:hesk' });
    for (const who of ['p:hesk', null] as const) expect(voice.api.text({ at: NOW + 9, who, key: 'night.chair.say', slots: {}, fact: 'f:chair', because: null }, s)).toBe(text[0]);
    expect(when([fact('f:rope', 'sign', 'p:teske', { data: { line: 'sign.rope' } })], LINES, { from: 'p:hesk' }).see[0]!.who).toBeNull();
  });
});

describe('a caller that knows only ids', () => {
  it('hands them over, and Voice makes names, he and his of them', () => {
    const s = world(), { api } = make(kit([...WORDS, line('door.debt-due', '{he} owes somebody {at}, and {who} has {his} cloak shut.')]));
    expect(api.text({ at: NOW, who: null, key: 'door.debt-due', slots: { who: 'p:harl', at: 'l:cold-kitchen' }, fact: null, because: null }, s))
      .toBe('He owes somebody at Cold Kitchen, and Harl has his cloak shut.');
  });
});

describe('a price', () => {
  it('is its own reason, unless a custom is behind it', () => {
    const lines = [line('answer.asks-for', 'Forty sacks.'), line('because.asked', 'You asked.'), line('because.owed', 'You swore.'), line('custom.cord.told', 'Nobody tied anything.')];
    const why = (kind: 'order' | 'habit' | 'owed', key: string, weight: number): string[] => when([refusal({ data: { does: 'asks-for', asksFor: null }, because: [{ ...reason(kind, key), weight }] })], lines).text;
    expect([why('order', 'because.order', 0), why('habit', 'because.habit', 0), why('habit', 'custom.cord.told', 0), why('order', 'because.order', 2), why('owed', 'because.owed', 0)]).toEqual([['Forty sacks.'], ['Forty sacks.'], ['Forty sacks. Nobody tied anything.'], ['Forty sacks. You asked.'], ['Forty sacks.']]);
  });
});

describe('a thing that nobody did', () => {
  it('is said once by nobody, and by whoever brings it in their own voice', () => {
    const dry = { ...fact('f:dry', 'sign', null), kind: 'stone.well-dry', data: null } as unknown as Fact;
    const lines = [line('stone.well-dry.told', 'The well has nothing but mud in it.')];
    expect(when([dry], lines).see).toMatchObject([{ who: null, text: 'The well has nothing but mud in it.' }]);
    expect(when([dry], lines, { from: 'p:hesk' }).see[0]).toMatchObject({ who: 'p:hesk' });
  });
  it('is not the same as what somebody was caught at, or a custom', () => {
    const sign = (key: string): Fact => fact('f:x', 'sign', 'p:teske', { who: ['p:hesk', 'p:you'], data: { line: key } }), lines = [line('sign.caught.T', '{who} had six sacks on the wrong cart.'), line('custom.cord.told', 'Nobody tied anything.'), line('sign.rub.loud', '{who} answers too early.')];
    expect(['sign.caught.T', 'custom.cord.told', 'sign.rub.loud'].map((key) => when([sign(key)], lines).see[0]?.who)).toEqual(['p:teske', 'p:hesk', null]);
  });
});

describe('a slot that holds a deed', () => {
  it('means whoever did it, where somebody is asked for', () => {
    const s = world(fact('f:x', 'sign', 'p:harl', { data: { line: 'night.chair.say' } })), { api } = make(kit([...WORDS, line('night.chair.until', 'First light, and {who} walks in.')]));
    expect(api.text({ at: NOW, who: null, key: 'night.chair.until', slots: { who: 'f:x', what: 'f:x' }, fact: 'f:x', because: null }, s)).toBe('First light, and Harl walks in.');
  });
});

describe('where a line is looked for when nobody has written one for this', () => {
  it('goes from the place to the function to the kind, and keeps good and bad', () => {
    expect(wider('because.owed.R4')).toEqual(['because.owed.R4', 'because.owed.R', 'because.owed']);
    expect(wider('sentence.F5.bad')).toEqual(['sentence.F5.bad', 'sentence.F.bad', 'sentence.bad']);
    expect(wider('answer.refuses.open')).toEqual(['answer.refuses.open', 'answer.refuses']);
    expect(wider('answer.as-you-would.ask')).toEqual(['answer.as-you-would.ask']);
  });
  it('ends at a line for any news, because news has to be told', () => {
    expect(wider('tell.vow.broken')).toEqual(['tell.vow.broken', 'tell.vow', 'tell.any']);
    expect(wider('tell.any')).toEqual(['tell.any']);
    expect(wider('tell.stone.well-dry')).toEqual(['tell.stone.well-dry', 'stone.well-dry.told']);
    expect(wider('door.night.chair')).toEqual(['door.night.chair', 'night.chair.say']);
  });
});

describe('what every kind of fact has', () => {
  /** Whoever adds a kind adds a word here, and the test says what is still to be written. */
  const NEVER: readonly string[] = ['person.changed', 'field.breath', 'sign'];
  const KINDS: Record<Exclude<FactKind, `${'body' | 'sky' | 'after' | 'stone'}.${string}`>, true> = {
    'set-out': true, came: true, cannot: true, 'order.done': true, 'order.bent': true, said: true, asked: true, answered: true, shown: true, judged: true, named: true, omen: true,
    sign: true, 'order.given': true, 'stock.drawn': true, 'post.given': true, 'post.taken': true, 'post.empty': true, 'seat.moved': true, hired: true, 'left-service': true,
    'vow.made': true, 'vow.kept': true, 'vow.broken': true, 'vow.released': true, 'person.born': true, 'person.died': true, 'person.married': true, 'person.fostered': true,
    quarrel: true, 'broke-down': true, 'person.changed': true, 'place.left': true, 'place.joined': true, 'place.split': true, 'tie.ending': true, 'moved-house': true, starved: true,
    fire: true, office: true, shared: true, 'tenth.paid': true, 'store.short': true, 'work.done': true, 'work.stopped': true, 'ruler.named': true, 'claim.made': true,
    'league.made': true, 'league.ended': true, 'war.called': true, 'war.over': true, 'call.not-asked': true, mustered: true, 'band.arrived': true, 'band.left': true,
    'enemy-in-sight': true, 'raid.done': true, 'siege.set': true, yielded: true, 'gate.opened': true, 'place.burned': true, 'person.taken': true, 'field.refused': true,
    'field.none': true, 'field.breath': true, 'field.won': true, 'field.lost': true, 'nerve.lost': true, wake: true, unattended: true, held: true, 'told-late': true, told: true,
    met: true, waited: true,
  };
  const bare = (key: string) => content.lines.some((l) => l.key === key && l.slots.length === 0 && Object.keys(l.when).length === 0);
  it('has a name that needs nothing, and words when somebody tells it who knows nothing more', () => {
    const kinds = Object.keys(KINDS).filter((k) => !NEVER.includes(k)), s = world(), api = make(kit([...content.lines])).api;
    expect(kinds.filter((k) => !bare('thing.' + k))).toEqual([]);
    const empty = (kind: string) => ({ ...fact('f:x', kind as FactKind, null, { where: null }), who: [] }) as Fact;
    const says = (kind: string) => { s.facts['f:x'] = empty(kind); return api.text({ at: NOW, who: 'p:hesk', key: 'tell.' + kind, slots: {}, fact: 'f:x', because: null }, s); };
    expect(kinds.filter((k) => /[({]/.test(says(k)))).toEqual([]);
  });
});
