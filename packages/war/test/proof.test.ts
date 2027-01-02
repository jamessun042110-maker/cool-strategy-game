/** What must hold over many days: rules nobody may break, and the shares of war.md, section 16. The whole table is `node packages/war/lab/proof.ts`. */
import { describe, expect, it } from 'vitest';
import type { Act } from '@holds/contracts';
import { diceOf } from '@holds/whole';
import { breath, standing } from '../src/field/breath.ts';
import { leader, order } from '../src/field/leader.ts';
import { hasGone, SIDES } from '../src/field/shape.ts';
import { dealt } from '../lab/captains.ts';
import type { Plan } from '../lab/model.ts';
import { against, comesOn, dugIn, equal, flat, matters, random, rank, riding, shares } from '../lab/proof.ts';
import { meet } from '../lab/setup.ts';

/** 140 men and a reserve of 60 against 130 and 70, who come on. */
function small(i: number) {
  const dice = diceOf(9000 + i), code = (who: string): string => dealt(dice, who), nerve = (who: string): number => dice.int(2, 5, who, 'nerve');
  const host = (name: string, middle: number, reserve: number, told: 'hold' | 'take') => ({ leader: name, at: 'middle' as const, parts: {
    middle: { captain: `${name}-m`, code: code(`${name}m`), men: middle, nerve: nerve(`${name}m`), told }, reserve: { captain: `${name}-r`, code: code(`${name}r`), men: reserve, nerve: nerve(`${name}r`), told: 'hold' as const },
  } });
  return { set: meet([host('you', 140, 60, 'hold'), host('ormec', 130, 70, 'take')]), when: dice.int(2, 8, 'when'), to: dice.pick(['middle', 'left'] as const, 'to') };
}

describe('a reserve', () => {
  it('never ends the battle by arriving', () => {
    const came = { join: 0, stand: 0, round: 0 };
    for (let i = 0; i < 3000; i++) {
      const { set: { fight, asks }, when, to } = small(i), f = fight.field;
      for (let t = 1; t <= 10; t++) {
        // At the breath that was dealt, or when nobody stands in the front any more.
        const empty = hasGone(f.parts[0].middle), now = f.parts[0].reserve.state === 'line' && fight.coming.length === 0 && (t >= when || empty), part = empty ? 'middle' : to;
        const mine: Act = now ? order('p:you', 'loose', 'l:ford', `x:${part}`) : order('p:you', 'stand', 'l:ford'), r = breath(fight, [mine, leader(fight, 1)!], asks);
        // Whoever is beaten had somebody who went in this very breath. Nobody is beaten while help is on its way.
        if (r.end?.how === 'beaten') for (const side of SIDES) if (r.end.holds !== side) {
          expect(r.went.some((x) => x.side === side), `day ${i}, breath ${t}`).toBe(true);
          expect(fight.coming.filter((x) => x.side === side && x.act.verb === 'loose')).toEqual([]);
        }
        if (r.end) break;
        expect(standing(f, 0) + fight.coming.length, `day ${i}, breath ${t}`).toBeGreaterThan(0);
        if (now) came[part === 'left' ? 'round' : empty ? 'stand' : 'join']++;
      }
    }
    // The question was asked of every way in which one can arrive.
    for (const times of Object.values(came)) expect(times).toBeGreaterThan(30);
  });
});

describe('over many days', () => {
  const near = (x: number, low: number, high: number): void => { expect(x).toBeGreaterThanOrEqual(low); expect(x).toBeLessThanOrEqual(high); };
  it('the smaller side wins sometimes, and for a reason', () => {
    const three = shares(1500, 105, 160, false), one = shares(1500, 105, 160, true), twice = shares(1500, 200, 200, false);
    for (const x of [three, one]) { near(x.lighter, 20, 33); near(x.caused, 90, 100); near(x.nobody, 0, 25); near(x.long, 60, 100); }
    near(twice.lighter, 0, 9);
  });
  it('it matters when and where the reserve goes, and whether the middle was told', () => {
    near(matters(400), 60, 100);
    const { untold, told } = riding(1500);
    expect(untold - told).toBeGreaterThanOrEqual(5);
  });
  it('a handful behind the line is no reserve, whatever the plan', () => {
    // Robots found it: one man of a hundred stayed behind, counted as a part, and held the field 80 to 7.
    const thin = (front: 'hold' | 'take', middle: 'hold' | 'take', reserve: number): Plan => ({ shape: { left: 34, middle: 32, right: 34 - reserve, reserve }, aims: { left: front, middle, right: front }, noChase: true, at: 'middle', loose: null, to: 'middle' });
    for (const plan of [thin('take', 'hold', 1), thin('take', 'hold', 5), thin('take', 'take', 1)]) expect(against(plan, random(false), 600, equal, 8).won).toBeLessThanOrEqual(65);
    const alone = (middle: number, reserve: number): Plan => ({ shape: { middle, reserve }, aims: { middle: 'hold' }, noChase: true, at: 'middle', loose: 'wait', to: 'left' });
    for (const plan of [alone(99, 1), alone(90, 10)]) expect(against(plan, comesOn, 600, flat, 8).won).toBeLessThanOrEqual(35);
  });
  it.each([['on flat ground', flat, 45], ['behind a bank', dugIn, 65]] as const)('no way of fighting settled on beforehand wins too often against more men, %s', (_, deal, most) => {
    expect(Math.max(...rank(comesOn, deal, 60, 500).map((x) => x.score.won))).toBeLessThanOrEqual(most);
  });
});
