/** The two customs that stand between a question and its answer: content/world/customs.md, Mind, `decide`. */
import { describe, expect, it } from 'vitest';
import { DAY, goal, YOU } from '../world.ts';
import { ANN, boat, FERRY, guard, HOUR, Village, words } from './village.ts';

describe('the third no', () => {
  const POLITE = 'refuses custom.third-no.told';
  it('says no twice out of politeness, and the third time what they think', () => {
    const w = new Village('third-no');
    w.lives(ANN);
    expect(words(w.asks(ANN, boat))).toBe(POLITE);
    expect(words(w.asks(ANN, boat)), 'in the same breath it is the same no').toBe(POLITE);
    w.now += 4 * HOUR;
    expect(words(w.asks(ANN, boat))).toBe(POLITE);
    w.now += 4 * HOUR;
    expect(w.asks(ANN, boat).because.map((r) => r.line)).not.toContain('custom.third-no.told');
  });
  it('is no answer at all: nothing weighs on them, and nobody is hurt', () => {
    const w = new Village('third-no');
    w.lives(ANN);
    const plain = new Village();
    plain.lives(ANN);
    const heavy = { want: [goal('gets', YOU, 'l:ferry')], before: ['p:bo' as const] };
    for (const v of [w, plain]) { v.lives('p:bo'); v.asks(ANN, heavy); }
    expect(w.s.slices.mind.inner[ANN]).toBeUndefined();
    expect(w.s.slices.mind.stances[ANN]).toBeUndefined();
  });
  it('counts one thing at a time, and not a question, an order or a call', () => {
    const w = new Village('third-no');
    w.lives(ANN);
    for (let i = 0; i < 2; i++) { w.asks(ANN, boat); w.now += 4 * HOUR; }
    expect(words(w.asks(ANN, { want: [goal('gets', YOU, 's:grain', 5)] }))).toBe(POLITE);
    expect(words(w.asks(ANN, { about: FERRY }))).not.toBe(POLITE);
    expect(words(w.asks(ANN, { ...guard, verb: 'order' }))).not.toBe(POLITE);
  });
  it('is over after a season, and does not hold under siege or for another people', () => {
    const w = new Village('third-no');
    w.lives(ANN);
    w.lives('p:far', 'LSI-CNDH', { people: 'n:salt' });
    expect(words(w.asks('p:far', boat))).not.toBe(POLITE);
    for (let i = 0; i < 2; i++) { w.asks(ANN, boat); w.now += DAY; }
    w.now += 91 * DAY;
    expect(words(w.asks(ANN, boat))).toBe(POLITE);
    w.s.slices.war.sieges.push({ at: FERRY, by: 'w:you', since: 0, halfRations: false, offer: null });
    w.now += DAY;
    expect(words(w.asks(ANN, boat))).not.toBe(POLITE);
  });
  it('is broken by asking again after a third no: it hurts once, and they say so', () => {
    const w = new Village('third-no');
    w.lives(ANN, 'LSI-CNDH', {}, { line: goal('is-asked', ANN) });
    for (let i = 0; i < 2; i++) { w.asks(ANN, guard); w.now += 4 * HOUR; }
    expect(w.asks(ANN, guard).does).toBe('refuses');
    w.s.slices.mind.cards[ANN]!.line = goal('loses', 't:rest');
    w.now += 4 * HOUR;
    const d = w.asks(ANN, guard);
    expect(d.because.map((r) => r.line)).toContain('custom.third-no.broken');
    expect(w.signs('custom.third-no.broken')).toHaveLength(1);
    expect(w.signs('custom.third-no.broken')[0]!.seenBy, 'their answer says it, and nobody says it twice').toEqual([ANN]);
    w.now += 4 * HOUR;
    w.asks(ANN, guard);
    expect(w.signs('custom.third-no.broken')).toHaveLength(1);
  });
});

describe('a night between', () => {
  const TOLD = 'stalls custom.night-between.told', PRESSED = 'refuses custom.night-between.broken';
  const evening = (...ids: string[]): Village => { const w = new Village(...ids); w.lives(ANN); w.now = 10 * DAY + 19 * HOUR; return w; };
  it('answers the next morning, without being asked again', () => {
    const w = evening('night-between');
    expect(words(w.asks(ANN, guard))).toBe(TOLD);
    w.pass(1);
    expect(w.answered).toHaveLength(2);
    expect(w.answered[1]!.because.map((r) => r.line)).not.toContain('custom.night-between.told');
    expect(w.s.facts[w.s.about[ANN]!.at(-1)!]!.at % DAY).toBe(7 * HOUR);
  });
  it('has slept over how it was asked', () => {
    const w = evening('night-between'), loud = { ...guard, before: ['p:bo' as const, 'p:cy' as const, 'p:di' as const], venue: 'hall' as const };
    for (const x of loud.before) w.lives(x);
    w.asks(ANN, loud);
    w.pass(1);
    expect(w.answered.at(-1)!.because.map((r) => r.kind)).not.toContain('manner');
  });
  it('is broken by pressing them on the same day, and that counts from then on', () => {
    const w = evening('night-between'), free = evening('night-between');
    for (const v of [w, free]) v.asks(ANN, guard);
    w.now += 2 * HOUR;
    expect(words(w.asks(ANN, guard))).toBe(PRESSED);
    expect(w.signs('custom.night-between.broken')).toHaveLength(1);
    const before = w.answered.length;
    w.pass(1);
    expect(w.answered, 'a no is a no, and nobody comes with an answer in the morning').toHaveLength(before);
    expect(words(w.asks(ANN, guard))).toBe(TOLD);
    w.pass(1);
    free.pass(1);
    expect(w.answered.at(-1)!.because.some((r) => r.line === 'custom.night-between.broken')).toBe(true);
    expect(free.answered.at(-1)!.because.some((r) => r.line === 'custom.night-between.broken')).toBe(false);
  });
  it('lets small things, orders and the night before through', () => {
    const w = evening('night-between');
    expect(words(w.asks(ANN, { ...guard, verb: 'order' }))).not.toBe(TOLD);
    expect(words(w.asks(ANN, { about: FERRY }))).not.toBe(TOLD);
    // Two hours after midnight still belongs to the evening before.
    w.asks(ANN, guard);
    w.now = 11 * DAY + 2 * HOUR;
    expect(words(w.asks(ANN, guard))).toBe(PRESSED);
  });
  it('waits for you to ask if you have gone', () => {
    const w = evening('night-between');
    w.asks(ANN, guard);
    w.body(YOU, 'l:hill');
    w.pass(3);
    expect(w.answered).toHaveLength(1);
    w.body(YOU);
    expect(words(w.asks(ANN, guard))).not.toBe(TOLD);
  });
});
