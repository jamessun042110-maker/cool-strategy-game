/** An order that comes back in two hands reads as one sentence, and says whose each word is. */
import { describe, expect, it } from 'vitest';
import type { Act, Line, PersonId, PlaceId, Sentence } from '@holds/contracts';
import { inTwoHands } from '../src/read.ts';
import { view } from './canned.ts';

const v = view('night-two'), daro = 'p:nessit' as PersonId;
const places = v.places.map((p) => p.id as PlaceId);
const say = (more: Partial<Sentence>): Sentence => ({ aim: 'take', about: places[1]!, at: null, by: null, means: { stock: {}, bands: [], people: [] }, doNot: null, ifThen: null, tellMe: null, why: null, left: [], ...more });
const act = (more: Partial<Sentence>, rest: Partial<Act> = {}): Act => ({ by: v.me.id, verb: 'order', to: [daro as PersonId], at: places[0]!, venue: 'table', before: [], about: null, say: say(more), give: [], want: [], until: null, ...rest });
const read = (o: NonNullable<Line['order']>) => inTwoHands(v, o).filter((x) => x.how !== 'yours').map((x) => `${x.how}: ${x.text}`);
const burn = { aim: 'burn', about: null } as unknown as Sentence['doNot'];

describe('an order that comes back', () => {
  it('is wholly yours, sewn under, when it was done as you said it', () => {
    const o = { given: act({}), did: act({}), silent: [] };
    expect(read(o).every((x) => x.startsWith('done'))).toBe(true);
    expect(inTwoHands(v, o).map((x) => x.text).join('')).toMatch(/^\w+, .+\.$/);
  });
  it('leaves your words standing when it was done sooner than asked', () => {
    const got = read({ given: act({ by: v.now + 12 * 1440 }), did: act({ by: v.now + 9 * 1440 }), silent: [] });
    expect(got.some((x) => x.startsWith('crossed'))).toBe(false);
    expect(got.some((x) => x.startsWith('theirs: already'))).toBe(true);
  });
  it('leaves your words standing when they took more along than asked', () => {
    const means = (hands: number, grain = 0) => ({ stock: { hands, ...(grain ? { grain } : {}) }, bands: [], people: [] });
    expect(read({ given: act({ means: means(60) }), did: act({ means: means(60, 4) }), silent: [] }).some((x) => x.startsWith('crossed'))).toBe(false);
    expect(read({ given: act({ means: means(60) }), did: act({ means: means(30) }), silent: [] }).some((x) => x.startsWith('crossed'))).toBe(true);
  });
  it('says where they sleep as a sentence of its own', () => {
    const gate = 'l:eel-weir/gate' as PlaceId, barn = 'l:eel-weir/barn' as PlaceId;
    const whole = inTwoHands(v, { given: act({ aim: 'open', about: gate }), did: act({ aim: 'open', about: gate, at: barn }), silent: [] });
    expect(whole.find((x) => x.how === 'theirs')?.text).toMatch(/^They sleep in .+\.$/);
    expect(whole.map((x) => x.text).join('')).not.toMatch(/ \./);
  });
  it('shows a later day beside yours', () => {
    const got = read({ given: act({ by: v.now + 9 * 1440 }), did: act({ by: v.now + 12 * 1440 }), silent: [] });
    expect(got.some((x) => x.startsWith('crossed'))).toBe(true);
    expect(got.some((x) => x.startsWith('theirs'))).toBe(true);
  });
  it('says which of your words got no word back', () => {
    const got = read({ given: act({ doNot: burn }), did: act({ doNot: null }), silent: ['doNot'] });
    expect(got.filter((x) => x.startsWith('unsaid'))).toHaveLength(1);
  });
  it('crosses nothing when you left it to them', () => {
    const got = read({ given: act({ aim: 'decide-yourself' }), did: act({ aim: 'open' }), silent: [] });
    expect(got.some((x) => x.startsWith('crossed'))).toBe(false);
    expect(got.at(-1)).toMatch(/^theirs: [A-Z]/);
  });
  it('has nothing in their hand when nothing was done', () => {
    expect(inTwoHands(v, { given: act({}), did: null, silent: [] }).every((x) => x.how === 'yours')).toBe(true);
  });
});
