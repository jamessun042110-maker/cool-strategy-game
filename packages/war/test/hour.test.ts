/** What riders do to each other in an hour, and what comes out of whole days of it. */
import { describe, expect, it } from 'vitest';
import type { Sentence } from '@holds/contracts';
import { diceOf } from '@holds/whole';
import { day, field, host, land, plan, type Plan, ratio, SHAPES, shares, TELL } from '../lab/riders.ts';
import { hour } from '../src/field/hour.ts';
import { PARTS, sentence } from '../src/field/shape.ts';

const d = diceOf(7), grass = { ...land(d, 'x'), wet: [], banks: [[], []] as [[], []], weather: 'dry' as const };
const told = (x: Partial<Record<'left' | 'middle' | 'right', Sentence>>, reserve: Plan['reserve'] = null): Plan => ({ shape: SHAPES[0]!, told: { left: sentence('hold'), middle: sentence('hold'), right: sentence('hold'), ...x }, reserve, to: 'middle', at: 'right' });
const two = (code = 'SEE-CNHD') => ['a', 'b'].map((key) => { const h = host(d, key, 400, { drilled: 7, arrows: 90 }); for (const p of PARTS) { h.nerves[p] = 4; h.codes[p] = code; } return h; }) as [ReturnType<typeof host>, ReturnType<typeof host>];
const still = { fill: (() => ({ does: [], because: [{ kind: 'want', weight: 1, fact: null, fn: null, line: 'x' }] })) as never, band: () => undefined };

describe('An hour', () => {
  it('of arrows never drives anybody off, however long it goes on', () => {
    const shoot = TELL[4]!, hold = TELL[1]!, f = field(two(), [told({ left: shoot, middle: shoot, right: shoot }), told({ left: hold, middle: hold, right: hold })], grass);
    for (let i = 0; i < 9; i++) hour(f, [], still);
    const all = f.field.parts.flatMap((s) => PARTS.map((p) => s[p]));
    expect(all.every((p) => p.state === 'line')).toBe(true);
    expect(Math.min(...all.map((p) => p.nerve))).toBe(1);
  });
  it('spent riding after people who seem to run leaves somebody strung out, and one blow breaks him', () => {
    const r = day(two(), [told({ middle: sentence('draw') }, 'x:middle'), told({ middle: sentence('take') })], grass);
    expect(r.followed[1]).toBeGreaterThan(0);
    expect(r.lost.some((x) => x.side === 1 && x.part === 'middle' && x.why === 'caught-strung-out')).toBe(true);
  });
  it('is enough for somebody behind the line who was told to strike and sees them open', () => {
    const f = field(two(), [told({ middle: sentence('draw') }), told({ middle: sentence('take') })], grass), men = f.field.parts[0].reserve.men;
    f.field.parts[0].reserve.told = sentence('take');
    for (let i = 0; i < 6 && f.field.parts[0].reserve.men > 0; i++) hour(f, [], still);
    expect([men, f.field.parts[0].reserve.men]).toEqual([100, 0]);
  });
});

describe('Many days of it', () => {
  it('give the smaller side between 20 and 33 of a hundred against 1.05 to 1.6 times as many', () => {
    const s = shares(600, ratio(105, 160));
    expect(s.won).toBeGreaterThanOrEqual(20);
    expect(s.won).toBeLessThanOrEqual(33);
    expect(s.nobody).toBeLessThan(25);
  });
  it('have no one sentence for everybody that wins them', () => {
    for (const [i, x] of TELL.entries()) {
      const p: Plan = { ...told({ left: x, middle: x, right: x }, 'need') }, s = shares(300, (dice) => ({ hosts: [host(dice, 'a', 500), host(dice, 'b', 500)], plans: [p, plan(dice, 'pb')] }));
      expect(s.won, `${i}: ${x.aim}`).toBeLessThan(64);
    }
  });
});
