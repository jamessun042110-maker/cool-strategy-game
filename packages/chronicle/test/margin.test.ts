import { describe, expect, it } from 'vitest';
import type { PersonId, Said, VoiceApi } from '@holds/contracts';
import { gossip, objectOf, whose } from '../src/margin.ts';
import { bench, HOME, YOU } from './bench.ts';

const voice: Pick<VoiceApi, 'text'> = { text: (x: Said) => `${x.key} ${x.slots.who}` }, mute: Pick<VoiceApi, 'text'> = { text: (x) => `(${x.key})` };

describe('the thing beside a picture', () => {
  it('belongs to one person of the house for good, and stands for whoever was really behind the deed three times in four', () => {
    const b = bench(3), cook: PersonId = 'p:steward', thing = objectOf(cook, b.c);
    b.s.slices.court.people[cook]!.home = HOME;
    expect(objectOf(cook, b.c)).toBe(thing);
    expect(objectOf('p:boatmaster', b.c)).not.toBe(thing);
    let right = 0;
    for (let i = 0; i < 400; i++) if (gossip([b.fact('told', null, { by: cook })], [YOU], b.c) === thing) right++;
    expect(right).toBeGreaterThan(260);
    expect(right).toBeLessThan(340);
    expect(gossip([b.fact('told', null, { by: cook })], [YOU, cook], b.c), 'who stands in the picture is no gossip').toBeNull();
  });
  it('is named by the child, if anybody has words for it, and no word is said of what it means', () => {
    const b = bench(), thing = objectOf('p:steward', b.c);
    expect(whose(thing, b.s, voice)).toEqual({ who: b.mine.child, key: 'margin.whose', text: 'margin.whose p:steward', fact: null, at: b.s.slices.time.now });
    expect(whose(null, b.s, voice)).toBeNull();
    expect(whose('nobody has this', b.s, voice)).toBeNull();
    expect(whose(thing, b.s, mute)).toBeNull();
  });
});
