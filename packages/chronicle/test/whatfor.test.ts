import { describe, expect, it } from 'vitest';
import type { PersonId, PlaceId, Said, Stance, VoiceApi } from '@holds/contracts';
import { again, became, keepWords, questions, unsewn, WHAT_FOR } from '../src/whatfor.ts';
import type { Sewn } from '../src/look.ts';
import { act, AWAY, bench, DAY, grain, YOU, type Bench } from './bench.ts';

const [KIT, MARSH, FORD] = AWAY as [PersonId, PersonId, PersonId];
/** Says the key itself, with whatever stands in the gaps, except where nobody has written anything. */
const voice: Pick<VoiceApi, 'text'> = { text: (x: Said) => (x.key.endsWith('unsure') ? `(${x.key})` : [x.key, ...Object.values(x.slots)].join(' ')) };
function promises(b: Bench, more: Parameters<typeof act>[3] = {}, vow: Parameters<Bench['vow']>[1] = {}) {
  const words = act('promise', YOU, [KIT, MARSH], { give: [grain(60, KIT)], ...more }), v = b.vow(words, vow);
  return { v, f: b.fact('vow.made', { vow: v.id }, { by: YOU, who: words.to, act: words }) };
}
function sewn(b: Bench, f: { id: `f:${string}` }): Sewn {
  const p: Sewn = { at: 0, shows: WHAT_FOR, scrap: 'linen', cast: [YOU], sizes: [10], places: [], loose: false, sewnBy: b.mine.sewer, margin: null, behind: [f.id], finished: false, said: { at: 0, who: b.mine.sewer, key: 'caption.what-for.flat', slots: {}, fact: f.id, because: null } };
  b.mine.pictures.push(p);
  return p;
}
const feels = (b: Bench, who: PersonId, more: Partial<Stance>): void => { b.s.slices.mind.stances[who] = [{ about: YOU, sentence: { line: 'sentence.none', from: [] }, owes: [], injuries: [], seenDoneToOthers: [], picture: { far: {}, near: {} }, pleased: {}, ...more } as unknown as Stance]; };

describe('what the leader came for', () => {
  it('is a promise without a date, before others, from the first days or in answer to a question', () => {
    const early = (b: Bench): Bench => { b.s.slices.time.now = DAY + 370; return b; };
    let b = early(bench());
    expect(unsewn(b.s)).toBeNull();
    const { f } = promises(b);
    expect(unsewn(b.s)).toMatchObject({ f: { id: f.id }, d: { shows: WHAT_FOR, cast: [YOU, KIT, MARSH] } });
    sewn(b, f);
    expect(unsewn(b.s), 'once').toBeNull();
    for (const [says, words, vow] of [['with a date', {}, { due: 9 * DAY }], ['alone', { to: [KIT] }, {}], ['an oath', {}, { kind: 'oath' }]] as const) {
      b = early(bench());
      promises(b, words as never, vow as never);
      expect(unsewn(b.s), says).toBeNull();
    }
    b = bench();
    b.s.slices.time.now = 90 * DAY;
    promises(b);
    expect(unsewn(b.s), 'months later').toBeNull();
    const asked = promises(b, { about: 'f:what-for' });
    expect(unsewn(b.s)?.f.id).toBe(asked.f.id);
  });
  it('keeps the words of that day, and what became of them', () => {
    const b = bench(), { v, f } = promises(b), p = sewn(b, f), other = promises(b);
    b.s.slices.voice.said.push({ at: 0, who: YOU, key: 'own', slots: { text: 'Sixty sacks. You have my word.' }, fact: f.id, because: null });
    keepWords(p, b.s);
    b.s.slices.voice.said = [];
    expect(questions([], b.s, voice).map((l) => [l.who, l.key, l.text])).toEqual([[YOU, 'end.came-for', 'Sixty sacks. You have my word.'], [b.mine.sewer, 'end.became.open', 'end.became.open']]);
    became(b.fact('vow.broken', { vow: other.v.id }), b.c);
    expect(p.behind).toEqual([f.id]);
    const kept = b.fact('vow.kept', { vow: v.id }, { at: 500 * DAY });
    became(kept, b.c);
    expect(p.behind).toEqual([f.id, kept.id]);
    expect(questions([], b.s, voice)[1]).toMatchObject({ key: 'end.became.kept', fact: kept.id, at: 500 * DAY });
  });
  it('says who has the place that was spoken of, and says so if nobody ever heard what for', () => {
    const b = bench(), at = 'l:thin-acre' as PlaceId, { f } = promises(b, { give: [{ that: 'holds', who: YOU, what: at }] });
    expect(questions([], b.s, voice).map((l) => l.key)).toEqual(['end.became.unsaid']);
    sewn(b, f);
    b.s.slices.land.places[at]!.holder = FORD;
    expect(questions([], b.s, voice).at(-1)!.text).toBe(`end.became.holder ${at} ${FORD}`);
    b.s.slices.land.places[at]!.holder = YOU;
    expect(questions([], b.s, voice).map((l) => l.key)).toEqual(['end.came-for', 'end.became.open']);
  });
});
describe('who would come again', () => {
  it('follows from what they hold, and whoever holds nothing is not asked', () => {
    const b = bench(), f = b.fact('shared', null, { by: YOU, who: [KIT] }).id, hurt = { fact: f, repairedBy: null };
    expect(again(KIT, b.s)).toBeNull();
    feels(b, KIT, { owes: [{ fact: f, size: 1 }] });
    feels(b, MARSH, { injuries: [hurt] });
    feels(b, FORD, { injuries: [hurt], owes: [{ fact: f, size: 3 }] });
    expect([KIT, MARSH, FORD].map((p) => again(p, b.s))).toEqual([{ would: 'yes', fact: f }, { would: 'no', fact: f }, { would: 'unsure', fact: f }]);
    expect(questions([MARSH, FORD, KIT, 'p:steward'], b.s, voice).slice(1).map((l) => [l.who, l.key]), 'a line that nobody wrote is not shown').toEqual([[MARSH, 'end.again.no'], [KIT, 'end.again.yes']]);
    feels(b, MARSH, { injuries: [{ fact: f, repairedBy: f }], sentence: { line: 'sentence.fair.good', from: [] } });
    expect(again(MARSH, b.s)).toEqual({ would: 'yes', fact: null });
    b.s.slices.court.people[MARSH]!.dead = 1;
    expect(again(MARSH, b.s)?.would, 'also of the dead, because it is asked about then').toBe('yes');
  });
});
