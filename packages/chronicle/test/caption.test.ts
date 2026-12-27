import { describe, expect, it } from 'vitest';
import type { PersonId, VoiceLine } from '@holds/contracts';
import { captions, fits, hash, spelled } from '../src/caption.ts';
import { deedOf, type Deed } from '../src/deeds.ts';
import { act, AWAY, bench, content, grain, YOU, type Bench } from './bench.ts';

const [KIT] = AWAY as [PersonId], line = (key: string, text: string, did?: VoiceLine['when']['did']): VoiceLine => ({ key, text, when: did ? { did } : {}, slots: [...text.matchAll(/\{(\w+)\}/g)].map((x) => x[1]!) });
const LEADER = line('caption.leader', 'THE WARDEN');
const deed = (more: Partial<Deed> = {}): Deed => ({ shows: 'gift', cast: [YOU, KIT], marks: [], ...more });
const gift = (b: Bench) => b.fact('shared', null, { by: YOU, who: [KIT], act: act('share', YOU, [KIT], { give: [grain(12, KIT)] }) });
const many = (words: ReturnType<typeof captions>, b: Bench, d: Deed, tone: 'fond' | 'flat' | 'sour' = 'flat'): Set<string> => new Set(Array.from({ length: 40 }, () => words.text(words.choose(d, tone, gift(b), b.c))));

describe('the words under a picture', () => {
  it('fits three lines of eighteen, and breaks only at a space or a hyphen', () => {
    expect(fits('X'.repeat(18))).toBe(true);
    expect(fits('X'.repeat(19))).toBe(false);
    expect(fits('AAAAAAAAAA BBBBBBBBBB CCCCCCCCCC')).toBe(true);
    expect(fits('AAAAAAAAAA BBBBBBBBBB CCCCCCCCCC DDDDDDDDDD')).toBe(false);
    expect(fits('AAAAAAAAAA TWENTY-EIGHT')).toBe(true);
  });
  it('spells a number and never rounds one', () => {
    expect([1, 12, 21, 40, 100, 112, 443, 2218].map(spelled)).toEqual(['one', 'twelve', 'twenty-one', 'forty', 'one hundred', 'one hundred and twelve', 'four hundred and forty-three', 'two thousand two hundred and eighteen']);
    expect(spelled(0)).toBeNull();
  });
  it('calls the leader by their office and everybody else by name', () => {
    const b = bench(3), words = captions([LEADER, line('caption.gift.flat', '{a} PASSED {b} ON THE STAIR.')]);
    expect(words.text(words.choose(deed(), 'flat', gift(b), b.c))).toBe(`THE WARDEN PASSED ${b.s.slices.court.people[KIT]!.name.toUpperCase()} ON THE STAIR.`);
  });
  it('says only what is true of this deed', () => {
    const b = bench(3), words = captions([LEADER, line('caption.gift.flat', 'PLAIN.'), line('caption.gift.flat', '{n} OF THEM.'), line('caption.gift.flat.winter', 'SNOW.'), line('caption.gift.flat.you', 'OURS.'), line('caption.gift.flat', 'AN OFFER.', 'offer'), line('caption.gift.sour', 'SOUR.')]);
    expect([...many(words, b, deed())]).toEqual(['PLAIN.']);
    expect([...many(words, b, deed({ n: 12, marks: ['winter'] }))].sort()).toEqual(['PLAIN.', 'SNOW.', 'TWELVE OF THEM.']);
    expect([...many(words, b, deed(), 'sour')]).toEqual(['SOUR.']);
    expect([...many(words, b, deed(), 'fond')]).toEqual(['PLAIN.']);
  });
  it('says the first of the heaviest deeds plainly, and only the first', () => {
    const b = bench(3), words = captions([line('caption.raid.flat', 'THE POTS WENT TOO.'), line('caption.raid.sour', 'SOUR.'), line('caption.raid.plain', 'THEY WERE ROBBED.')]), d = deed({ shows: 'raid' });
    expect([...many(words, b, d, 'sour')]).toEqual(['THEY WERE ROBBED.']);
    b.mine.pictures.push({ at: 0, shows: 'raid', scrap: 'linen', cast: [], sizes: [], places: [], loose: false, sewnBy: 'p:priest', margin: null, behind: [], finished: true });
    expect([...many(words, b, d, 'sour')].sort()).toEqual(['SOUR.', 'THEY WERE ROBBED.']);
  });
  it('leaves out a number that has no room', () => {
    const b = bench(3), words = captions([line('caption.gift.flat', 'PLAIN.'), line('caption.gift.flat', '{n} SACKS WENT OVER THE FORD IN ONE DAY.')]);
    expect([...many(words, b, deed({ n: 12 }))].sort()).toEqual(['PLAIN.', 'TWELVE SACKS WENT OVER THE FORD IN ONE DAY.']);
    expect([...many(words, b, deed({ n: 2218 }))]).toEqual(['PLAIN.']);
  });
  it('does not sew the same words twice while there are others, nor two short sentences after two', () => {
    const b = bench(3), words = captions(content.lines), said: string[] = [];
    for (let i = 0; i < 40; i++) {
      const f = gift(b), of = words.choose(deedOf(f, b.s)!, 'flat', f, b.c);
      b.mine.pictures.push({ at: f.at, shows: 'gift', scrap: 'linen', cast: [YOU], sizes: [10], places: [], loose: false, sewnBy: 'p:priest', margin: null, behind: [], finished: false, said: of });
      said.push(of.key);
    }
    const could = content.lines.filter((l) => /^caption\.gift\.(flat|plain)$/.test(l.key) && l.when.did !== 'order.done').length;
    expect(could).toBeGreaterThan(2);
    expect(new Set(said.slice(0, could)).size).toBe(could);
    // Then those that have rested longest.
    for (let i = could; i < said.length; i++) expect(said.slice(i - Math.floor(could / 2), i)).not.toContain(said[i]);
    const two = captions([line('caption.gift.flat', 'ONE. TWO.'), line('caption.gift.flat', 'THREE. FOUR.'), line('caption.gift.flat', 'ONLY ONE.')]), c = bench(3);
    c.mine.pictures.push({ ...b.mine.pictures[0]!, said: { ...b.mine.pictures[0]!.said!, key: `caption.gift.flat#${hash('ONE. TWO.').toString(36)}` } });
    expect([...many(two, c, deed())]).toEqual(['ONLY ONE.']);
  });
  it('gives its lines the same ids as Voice, so that a saved caption is found again', () => {
    const b = bench(3), words = captions(content.lines), f = gift(b), said = words.choose(deedOf(f, b.s)!, 'flat', f, b.c);
    const of = content.lines.find((l) => `${l.key}#${hash(l.text).toString(36)}` === said.key)!;
    expect(of.key).toMatch(/^caption\.gift\.(?:flat|plain)/);
    expect(words.text(JSON.parse(JSON.stringify(said)))).toBe(words.text(said));
  });
});
