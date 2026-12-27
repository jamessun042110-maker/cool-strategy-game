/** Whom a custom holds for, and that every custom of the country which changes an answer has its rule here. */
import { describe, expect, it } from 'vitest';
import type { Act, PersonId } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { stanceOf } from '../../src/who.ts';
import { CUSTOMS, instead, owes } from '../../src/usages/index.ts';
import { DAY, goal, say, World, YOU } from '../world.ts';

const ANN: PersonId = 'p:ann', FAR: PersonId = 'p:far';
const world = (...ids: string[]): World => {
  const w = new World();
  w.s.slices.land.usages = ids.map((id) => ({ people: 'n:river', id }));
  w.person(ANN, 'LSI-CNDH');
  w.person(FAR, 'LSI-CNDH', { people: 'n:salt' });
  w.now = 20 * DAY;
  return w;
};
const ask = (w: World): Act => w.act('ask', [ANN], { say: say('guard', 'l:ferry') });

describe('the customs of a people', () => {
  it('each has a rule', () => {
    const rows = content.usages.filter((u) => u.hook === 'decide').map((u) => u.rule).sort();
    expect(rows.length).toBeGreaterThan(0);
    expect(Object.keys(CUSTOMS).sort()).toEqual(expect.arrayContaining(rows));
  });
  it('hold for whoever is of that people, for everybody if they belong to the country, and for nobody if they were not dealt', () => {
    const w = world('third-no');
    expect(instead(w.kit, ANN, ask(w), w.s)?.because[0].line).toBe('custom.third-no.told');
    expect(instead(w.kit, FAR, ask(w), w.s)).toBeNull();
    w.s.slices.land.usages = [{ people: null, id: 'third-no' }];
    expect(instead(w.kit, FAR, ask(w), w.s)?.does).toBe('refuses');
    w.s.slices.land.usages = [];
    expect(instead(w.kit, ANN, ask(w), w.s)).toBeNull();
  });
  it('put off until the morning only what weighs something', () => {
    const w = world('night-between'), put = (more: Partial<Act>): string | undefined => instead(w.kit, ANN, w.act('ask', [ANN], more), w.s)?.does;
    expect(put({ say: say('guard', 'l:ferry') })).toBe('stalls');
    expect(put({ want: [goal('gets', YOU, 's:grain', 200)] })).toBe('stalls');
    expect(put({ want: [goal('gets', YOU, 's:grain', 1)] })).toBeUndefined();
    expect(put({ about: 'l:ferry' })).toBeUndefined();
  });
  it('forget a debt when its time is over', () => {
    const w = world('even-hands'), gift = w.fact('shared', null);
    for (const who of [ANN, FAR]) w.s.slices.mind.stances[who] = [{ ...stanceOf(who, YOU, w.s), owes: [{ fact: gift.id, size: 2 }] }];
    const left = (who: PersonId): number => owes(who, stanceOf(who, YOU, w.s), w.s).length;
    expect([left(ANN), left(FAR)]).toEqual([1, 1]);
    w.now += 91 * DAY;
    expect([left(ANN), left(FAR)]).toEqual([0, 1]);
  });
});
