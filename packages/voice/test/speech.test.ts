import { describe, expect, it } from 'vitest';
import { content } from '@holds/contracts/content';
import { view } from '@holds/contracts/canned/night-two';
import { phraser, speaker } from '@holds/voice';
import type { Act, Aim, Goal, PersonId, Ref, Sentence, Verb, View } from '@holds/contracts';
import type { Piece } from '@holds/voice';

const speech = speaker(content.lines), night = { ...view, names: { ...(view as View).names, 'b:drusk': 'the riders of Drusk of Tave' } } as View;
const goal = (that: Goal['that'], who: Ref, what: Ref | null = null, more: Partial<Goal> = {}): Goal => ({ that, who, what, ...more });
const does = (aim: Aim, about: Ref | null = null, more: Partial<Sentence> = {}): Sentence =>
  ({ aim, about, at: null, by: null, means: { stock: {}, bands: [], people: [] }, doNot: null, ifThen: null, tellMe: null, why: null, left: [], ...more });
const act = (verb: Verb, to: PersonId[], more: Partial<Act> = {}): Act =>
  ({ by: 'p:you', verb, to, at: 'l:eel-weir', venue: 'hall', before: [], about: null, say: null, give: [], want: [], until: null, ...more });
const said = (verb: Verb, to: PersonId[], more: Partial<Act> = {}, open: Piece[] = []) => speech(night, act(verb, to, more), open).map((x) => (x.open ? `<${x.text}>` : x.text)).join('');
const NINTH = 8 * 1440 + 600, bank = goal('gets', 'p:drusk', 'l:eel-weir/far-bank'), riders = goal('gets', 'p:you', 'b:drusk', { n: 2 }), CAUGHT = 'p:caught' as PersonId;

describe('what the leader says', () => {
  it('never takes what is wanted for the tool, and never a place for a companion', () => {
    const sacks = { stock: { grain: 200 }, bands: [], people: ['p:harket' as PersonId] };
    expect([
      said('order', ['p:oddoc'], { say: does('collect', 'l:cold-kitchen', { means: sacks }) }),
      said('order', ['p:oddoc'], { say: does('feed', 'l:cold-kitchen', { means: { ...sacks, people: [] } }) }),
      said('order', ['p:oddoc'], { say: does('escort', 'l:cold-kitchen') }),
      said('order', ['p:oddoc'], { say: does('escort', 'p:harket') }),
    ]).toEqual([
      'Oddoc, collect the taxes in that place with Harket and bring two hundred sacks.',
      'Oddoc, feed the people in that place with two hundred sacks.',
      'Oddoc, ride with the people of that place.',
      'Oddoc, ride with Harket.',
    ]);
  });
  it('speaks to somebody, and says what stays the same once', () => {
    expect([
      said('offer', ['p:drusk'], { give: [bank], want: [riders], say: does('hold', 'l:eel-weir/far-bank', { by: NINTH }) }),
      said('offer', ['p:drusk'], { give: [bank, goal('gets', 'p:drusk', 's:grain', { n: 40 })] }),
      said('offer', ['p:oddoc'], { give: [goal('is-asked', CAUGHT, 'f:drowned')], want: [goal('dies', CAUGHT, null, { not: true })] }),
      said('promise', ['p:harket'], { give: [goal('holds', 'l:eel-weir', 's:grain')] }),
      said('promise', ['p:ulpet', 'p:harket'], { give: [goal('is-asked', 'n:river', 'l:eel-weir/yard')] }),
      said('threaten', ['p:drusk'], { want: [goal('moves', 'p:drusk', 'l:eel-weir', { not: true })], give: [goal('loses', 'p:drusk', 'l:eel-weir/far-bank')] }),
      said('judge', ['p:ulpet'], { about: CAUGHT, give: [goal('pays', CAUGHT, 's:silver', { n: 30 }), goal('is-away', CAUGHT, 'l:eel-weir')] }),
      said('judge', [CAUGHT], { about: CAUGHT, give: [goal('pays', CAUGHT, 's:silver', { n: 30 })] }),
    ]).toEqual([
      'Drusk, you get the other side of the river by the 9th. In return, I get two of your riders.',
      'Drusk, I offer you this: you get the other side of the river and forty sacks.',
      'Oddoc, the prisoner gets a hearing about how the old warden drowned. In return, he stays alive.',
      'Harket, I promise: nobody in Eelford goes hungry.',
      'Ulpet, Harket, I promise: the river people are asked before anything is decided.',
      "Drusk, I warn you: you don't come over to us. Otherwise, you lose the other side of the river.",
      'Ulpet, I find the prisoner guilty. He will pay thirty pieces of silver and will leave Eelford and never come back.',
      'I find you guilty. You will pay thirty pieces of silver.',
    ]);
  });
  it('gives an order as a whole, and without its object as well', () => {
    expect([
      said('order', ['p:nessit'], { say: does('find-out', 'f:drowned', { by: NINTH, doNot: { aim: 'promise', about: null }, tellMe: 'when-done' }) }),
      said('order', ['p:nessit'], { say: does('find-out') }), said('ask', ['p:drusk'], { say: does('open', 'l:eel-weir/gate', { by: NINTH }) }), said('ask', ['p:dorrem'], { about: 'f:drowned' }),
      said('refuse', ['p:drusk']), said('refuse', ['p:drusk'], { about: 'l:eel-weir/gate' }), said('see', ['p:ulpet', 'p:harket'], { about: 'f:drowned' }),
    ]).toEqual([
      "Nessit, find out how the old warden drowned by the 9th. And don't promise anything. Tell me when it is done.",
      'Nessit, find out what you can.', 'Drusk, will you open the gate by the 9th?', 'Gorvin, tell me how the old warden drowned.',
      'No, Drusk.', 'No, Drusk. That is my answer about the gate.', "I'm going to see Ulpet and Harket about how the old warden drowned.",
    ]);
  });
  it('reads along while something is missing', () => {
    expect([
      said('offer', ['p:drusk'], {}, ['give', 'want', 'by']), said('offer', ['p:drusk'], { want: [riders] }), said('order', ['p:nessit'], { say: does('find-out') }, ['aim', 'about', 'at', 'why']),
      said('threaten', [], {}, ['to', 'want', 'give']),
    ]).toEqual([
      'Drusk, <what you get> <by when>. In return, <what I get for it>.', 'Drusk, this is what I want from you: I get two of your riders.', 'Nessit, find out <what> <where>. <Why I want it.>',
      '<Who>, I warn you: <what I want>. Otherwise, <what happens otherwise>.',
    ]);
    expect(speech(night, act('offer', ['p:drusk'], { give: [bank] }), ['want']).map((x) => x.piece)).toEqual(['to', null, 'give', null, 'want', null]);
  });
  it('turns names that were told to the leader round, for whoever listens', () => {
    const phrase = phraser(content.lines), v = { ...night, names: { ...night.names, 'f:x': 'what you promised Ulpet', 'f:y': 'what Ulpet promised you' } } as View;
    expect((['f:x', 'f:y', 'v:barn', 'l:eel-weir/barn'] as Ref[]).map((x) => phrase(v, 'about', x, ['p:ulpet']))).toEqual(['what I promised you', 'what you promised me', 'what Nessit promised you', 'your barn']);
    expect((['f:x', 'f:y'] as Ref[]).map((x) => phrase(v, 'about', x))).toEqual(['what I promised Ulpet', 'what Ulpet promised me']);
  });
  it('has a frame and a word for every gap of every verb', () => {
    const verbs = [...new Set(content.lines.filter((l) => l.key.startsWith('phrase.frame.')).map((l) => l.key.split('.')[2]))] as Verb[];
    expect(verbs).toHaveLength(26);
    const all: Piece[] = ['to', 'aim', 'about', 'claim', 'give', 'want', 'at', 'by', 'means', 'until', 'doNot', 'ifThen', 'tellMe', 'why'];
    for (const verb of verbs) { const parts = speech(night, act(verb, []), all); expect(parts.filter((x) => x.piece).map((x) => x.piece).sort(), verb).toEqual([...all].sort()); expect(parts.every((x) => x.text !== ''), verb).toBe(true); }
  });
});
