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
  it('keeps what is known of those who really lived, and deals the rest around it', () => {
    const { w } = worlds[0]!, who: PersonId = 'p:ferry-3-a', p = w.s.slices.court.people[who]!, known = { want: goal('gets', who, 'l:hill'), fear: goal('loses', who, 'l:ferry'), protects: null };
    for (let seed = 1; seed <= 20; seed++) {
      const card = makeCard(p, w.s, dice(seed), undefined, known), own = makeCard(p, w.s, dice(seed));
      expect(card).toMatchObject(known);
      expect(toward(card.settlesFor, known.want)).toBe(0);
      expect(toward(card.settlesFor, known.fear)).not.toBe(1);
      expect([card.talksTo, card.trusts, card.caresFor, card.rolls]).toEqual([own.talksTo, own.trusts, own.caresFor, own.rolls]);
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
  it('deals no wish against what is known, not on the first day and not later', () => {
    const { w } = worlds[0]!, who: PersonId = 'p:ferry-3-a', p = w.s.slices.court.people[who]!, wished = new Map<string, Card['want']>();
    for (let seed = 1; seed <= 60; seed++) { const { want } = makeCard(p, w.s, dice(seed)); wished.set(JSON.stringify(want), want); }
    for (const g of wished.values()) for (let seed = 1; seed <= 20; seed++) {
      for (const as of ['line', 'fear', 'settlesFor'] as const) { const c = makeCard(p, w.s, dice(seed), undefined, { [as]: g }); expect([as, g, toward(g, c.want) === 1]).toEqual([as, g, false]); }
      const old = { ...makeCard(p, w.s, dice(seed)), want: goal('gets', who, 's:silver', 1), line: g };
      w.fact('shared', null, { by: YOU, who: [who], at: w.now, act: w.act('share', [who], { give: [goal('gets', who, 's:silver', 1)] }) });
      const next = renew(old, p, w.s, dice(seed), seed);
      expect([g, toward(g, next.want) === 1]).toEqual([g, false]);
    }
  });
  it('lets a power dread to lose its land as long as it has it', () => {
    const { w, cards } = worlds[1]!, head = w.s.slices.rivals.powers['w:hills']!.head!, seat = w.s.slices.rivals.powers['w:hills']!.seat, fear = goal('loses', 'w:hills', seat), card = { ...cards.get(head)!, fear };
    expect(renew(card, w.s.slices.court.people[head]!, w.s, dice(1), 1).fear).toEqual(fear);
  });
  it('has no walls and fields in it where people follow their herds', () => {
    const { w } = country(1), { places } = w.s.slices.land, of = (): Set<string> => new Set(Object.values(w.s.slices.court.people).filter((p) => p.code && p.born <= -17 * 518400).flatMap((p) => { const c = makeCard(p, w.s, dice(1)); return [c.want, c.settlesFor].map((g) => (g.what ?? '').replace(/^l:[a-z]+(?=.)/, 'l:')); }));
    const before = of();
    for (const p of Object.values(places)) Object.assign(p, { kind: 'pasture', held: 'sworn', wall: 0 });
    const after = of();
    expect(['l:/field', 's:horses'].map((x) => [before.has(x), after.has(x)])).toEqual([[true, false], [false, true]]);
    expect(after.has('l:/wall')).toBe(false);
  });
  it('makes no ruler dream of people far away, or larger than their own', () => {
    for (const far of [true, false]) {
      const { w } = country(1), head = w.s.slices.court.people[w.s.slices.rivals.powers['w:hills']!.head!]!, wants = (): string[] => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].flatMap((n) => { const c = makeCard(head, w.s, dice(n), 'again'); return [c.want, c.settlesFor].flatMap((g) => (g.that === 'holds' && g.who.startsWith('w:') ? [g.who] : [])); });
      w.s.slices.rivals.powers['w:small'] = { id: 'w:small', name: 'w:small', head: 'p:mill-9-b', seat: 'l:mill', council: [], heir: null, under: null, custom: '' } as never;
      w.place('l:moor', { answersTo: 'w:small', households: 5 });
      if (!far) w.s.slices.land.roads.push({ id: 'r:moor', a: 'l:moor', b: 'l:salt', kind: 'road', days: { summer: 1, winter: 2 } });
      expect([far, new Set(wants()).has('w:small'), new Set(wants()).has('w:you')]).toEqual([far, !far, false]);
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
