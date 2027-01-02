import { describe, expect, it } from 'vitest';
import type { Card, Code, PersonId } from '@holds/contracts';
import { makeCard, renew } from '../src/person/card.ts';
import { couldGive, ownerOf, toward } from '../src/person/goals.ts';
import { country } from './country.ts';
import { DAY, dice, goal, YOU } from './world.ts';

const worlds = [1, 2, 3, 4].map(country), all = worlds.flatMap(({ w, cards }) => [...cards].map(([who, card]) => ({ w, who, card })));
const share = (n: number): number => Math.round((100 * n) / all.length);

describe('a life', () => {
  it('is the same whenever it is made, whatever the letters', () => {
    const { w, cards } = worlds[0]!, who: PersonId = 'p:ferry-3-a', p = w.s.slices.court.people[who]!, [type, , accent] = p.code!.split('-');
    w.now = 900 * DAY;
    for (const order of ['DCNH', 'HNCD', 'NHDC']) expect(makeCard({ ...p, code: [type, order, accent].filter(Boolean).join('-') as Code }, w.s, dice(1))).toEqual(cards.get(who));
    w.now = 0;
  });
  it('names only people who live, and never the leader as a friend', () => {
    for (const { w, who, card } of all) for (const x of [...card.talksTo, ...card.trusts, ...card.caresFor, ...card.watches]) {
      expect(w.s.slices.court.people[x]?.dead).toBeNull();
      expect([who, YOU]).not.toContain(x);
    }
  });
  it('has wishes that do not fight each other', () => {
    for (const { card } of all) {
      expect(card.want).not.toEqual(card.settlesFor);
      expect(toward(card.want, card.fear)).not.toBe(1);
      expect(toward(card.want, card.line)).not.toBe(1);
      expect(card.trusts.length).toBeGreaterThan(0);
      expect(card.watches.length).toBeGreaterThan(1);
    }
  });
  it('leaves a ruler something to wish for, also in quiet years', () => {
    for (const [i, { w }] of worlds.entries()) for (const again of [undefined, '1', '2', '3', '4', '5', '6']) {
      const seed = i + 1, head = w.s.slices.court.people[w.s.slices.rivals.powers['w:hills']!.head!]!, { want, settlesFor } = makeCard(head, w.s, dice(seed), again);
      for (const g of [want, settlesFor]) { expect(g.that === 'holds' && g.what === null).toBe(false); if (g.what === 's:silver') expect(g.n).toBeGreaterThan(20); }
    }
  });
  it('wants what costs others, or nobody can give', () => {
    const yours = all.filter(({ w, who }) => w.s.slices.land.places[w.s.slices.court.people[who]!.home]!.answersTo === 'w:you');
    const none = Math.round((100 * yours.filter(({ w, card }) => !couldGive(YOU, card.want, w.s)).length) / yours.length);
    const costs = all.filter(({ w, who, card }) => (card.want.that === 'gets' && card.want.what !== null && ![null, who].includes(ownerOf(card.want.what, w.s))) || card.want.not || card.want.that === 'pays').length;
    expect(none).toBeGreaterThanOrEqual(20);
    expect(none).toBeLessThanOrEqual(45);
    expect(share(costs)).toBeGreaterThanOrEqual(12);
    expect(share(costs)).toBeLessThanOrEqual(40);
  });
  it('gives no type a wish of its own', () => {
    const kind = (c: Card): string => `${c.want.that} ${(c.want.what ?? '-')[0]}${c.want.what?.startsWith('t:') || c.want.what?.startsWith('s:') ? c.want.what : ''}`, by: Record<string, Record<string, number>> = {}, sum: Record<string, number> = {}, of: Record<string, number> = {};
    for (const { w, who, card } of all) {
      const type = w.s.slices.court.people[who]!.code!.slice(0, 3);
      (by[kind(card)] ??= {})[type] = (by[kind(card)]![type] ?? 0) + 1;
      sum[kind(card)] = (sum[kind(card)] ?? 0) + 1;
      of[type] = (of[type] ?? 0) + 1;
    }
    for (const k in by) for (const t in of) {
      const expected = (sum[k]! * of[t]!) / all.length;
      if (expected >= 12) expect([k, t, (by[k]![t] ?? 0) <= 2 * expected]).toEqual([k, t, true]);
    }
  });
  it('leaves about half of them another door', () => {
    const doors = share(all.filter((x) => x.card.elsewhere.length > 0).length), dates = share(all.filter((x) => x.card.ownDate).length);
    expect(doors).toBeGreaterThan(35);
    expect(doors).toBeLessThan(65);
    expect(Math.abs(dates - 40)).toBeLessThan(6);
  });
  it('goes on: whoever has got it wants something else, and dreads to lose it', () => {
    const { w, cards } = country(9), post = 'j:judge@l:mill' as const;
    let changed = 0, n = 0;
    for (const [who, old] of [...cards].slice(0, 120)) {
      const me = w.s.slices.court.people[who]!, card: Card = { ...old, want: goal('gets', who, post) };
      w.post('judge', null, 'l:mill');
      expect(renew(card, me, w.s, dice(9), 4)).toEqual(card);
      w.post('judge', who, 'l:mill');
      const next = renew(card, me, w.s, dice(9), 4);
      n++;
      if (next === card) continue;
      changed++;
      expect(next.want).not.toEqual(card.want);
      expect(next.fear).toEqual(goal('loses', who, post));
      expect(toward(next.want, next.settlesFor)).toBe(0);
      expect([next.line, next.trusts, next.rolls]).toEqual([card.line, card.trusts, card.rolls]);
    }
    expect(changed / n).toBeGreaterThan(0.7);
  });
});
