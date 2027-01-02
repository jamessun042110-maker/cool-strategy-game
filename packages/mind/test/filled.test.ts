/** Every part of an order that somebody filled in themselves keeps its reason (people.md, section 7). */
import { describe, expect, it } from 'vitest';
import type { Aim, Code, Decision, Gap, PersonId, Ref, Sentence } from '@holds/contracts';
import { fill } from '../src/person/fill.ts';
import { DAY, goal, say, World, YOU } from './world.ts';

const ANN: PersonId = 'p:ann', BEN: PersonId = 'p:ben', OPEN: Gap[] = ['about', 'at', 'by', 'means', 'doNot', 'ifThen', 'tellMe', 'why'];
function town(code: Code, life: Parameters<World['person']>[3] = {}): World {
  const w = new World();
  w.now = 400 * DAY;
  w.place('l:ferry', { holder: YOU, answersTo: 'w:you' });
  w.person(ANN, code, {}, { ownDate: null, protects: null, ...life });
  w.person(BEN, 'SEI-HNCD');
  return w;
}
const order = (aim: Aim, about: Ref | null, more: Partial<Sentence> = {}): Sentence => say(aim, about, more);
const deed = (w: World, told: Sentence, does: Decision['does']): Sentence =>
  fill(w.kit, ANN, told, w.s, { by: ANN, does, because: [{ kind: 'habit', weight: 0, fact: null, fn: null, line: 'because.habit' }], asksFor: null, hides: null, about: w.act('order', [ANN], { say: told }) }).does.find((x) => x.verb === 'go')!.say!;
const lines = (x: Sentence): string[] => Object.values(x.because ?? {}).map((r) => r.line).sort();

describe('why a part was filled as it was', () => {
  it('names the part, the source and the side of them it comes from', () => {
    const x = deed(town('SLE-DCNH', { want: goal('gets', ANN, 't:seat') }), order('feed', 'l:ferry', { left: OPEN.filter((g) => g !== 'about') }), 'own-way');
    expect(lines(x)).toContain('why.means.own.F1');
    expect(lines(x)).toContain('why.day.own.F1');
  });
  it('speaks only of what was left to them and really filled', () => {
    for (const code of ['SLE-DCNH', 'LII-NHDC', 'SEI-HNCD', 'IEE-CHDN'] as Code[]) for (const does of ['as-you-would', 'own-way', 'usual', 'says-yes-does-little'] as const) {
      const left: Gap[] = ['by', 'doNot', 'ifThen'], x = deed(town(code), order('feed', 'l:ferry', { at: 'l:ferry', means: { stock: { grain: 40 }, bands: [], people: [] }, left }), does);
      for (const gap of Object.keys(x.because ?? {}) as Gap[]) { expect(left).toContain(gap); expect(x[gap]).not.toBeNull(); }
      expect(x.because?.by).toBeDefined();
    }
    expect(deed(town('SLE-DCNH'), order('feed', 'l:ferry', { left: [] }), 'usual').because).toBeUndefined();
  });
  it('goes back to what was done the last time', () => {
    const w = town('LSI-NHDC'), was = order('feed', 'l:ferry', { at: 'l:ferry', by: 300 * DAY, means: { stock: { grain: 33 }, bands: [], people: [] }, tellMe: 'when-done', left: [] });
    const f = w.fact('order.done', { aim: 'feed', how: 'usual' } as never, { by: ANN, who: [ANN], act: w.act('go', [], { by: ANN, say: was }), at: 300 * DAY });
    const x = deed(w, order('feed', 'l:ferry', { left: ['means', 'tellMe'] }), 'usual');
    expect(x.means.stock.grain).toBe(33);
    expect(x.because?.means).toMatchObject({ line: 'why.means.last.L1', fact: f.id });
  });
  it('tells a day of their own from a day by habit', () => {
    const day = (own: boolean): string => deed(town('LSI-NHDC', own ? { ownDate: { at: 430 * DAY, what: BEN } } : {}), order('feed', 'l:ferry', { left: ['by'] }), 'own-way').because!.by!.line;
    expect([day(true).split('.')[2], day(false).split('.')[2]]).toEqual(['want', 'own']);
  });
  it('the day allows for the cart, if they bring grain', () => {
    const day = (aim: Aim): number => {
      const w = town('LSI-NHDC');
      w.place('l:far', {});
      w.s.slices.time.bodies[ANN] = { at: 'l:ferry', doing: null, paused: null, then: [] };
      w.kit.ask.land.travel = (_from, _to, pace) => ({ minutes: pace === 'cart' ? 9 * DAY : DAY, via: [] });
      return deed(w, order(aim, 'l:far', { at: 'l:far', left: ['means', 'by'] }), 'usual').by! - w.now;
    };
    expect(day('feed')).toBeGreaterThan(9 * DAY);
    expect(day('find-out')).toBeLessThan(5 * DAY);
  });
  it('the least goes back to what makes them stop', () => {
    expect(deed(town('EII-HNCD'), order('feed', 'l:ferry', { left: ['means'] }), 'says-yes-does-little').because?.means?.line).toBe('why.means.least.F7');
  });
});
