import { describe, expect, it } from 'vitest';
import type { Fact } from '@holds/contracts';
import { whole } from '@holds/whole';
import { behind } from '../src/behind.ts';
import { deedOf, shown } from '../src/deeds.ts';
import { Reign } from '../../whole/test/play.ts';
import { act, AWAY, bench, comes, content, grain, HOME, YOU } from './bench.ts';

const [KIT, MARSH] = AWAY as [`p:${string}`, `p:${string}`];

describe('which deed gets which picture', () => {
  it('sews a broken word as what was missing: goods, somebody who did not come, or the word itself', () => {
    const b = bench(), broken = (give: Parameters<typeof act>[3]) => deedOf(b.fact('vow.broken', { vow: b.vow(act('promise', YOU, [KIT], give)).id }, { by: YOU, who: [KIT] }), b.s)!;
    expect(broken({ give: [grain(40, KIT)] })).toMatchObject({ shows: 'short-measure', cast: [YOU, KIT], n: 40 });
    expect(broken({ give: [comes(YOU, HOME)] })).toMatchObject({ shows: 'arriving-late', cast: [YOU, KIT] });
    expect(broken({ give: [{ that: 'stays', who: YOU, what: HOME }] }).shows).toBe('broken-oath');
    expect(broken({ give: [comes(MARSH, HOME)] }).shows, 'somebody else did not come').toBe('broken-oath');
  });
  it('does not put somebody in the picture who only heard the promise and gets nothing', () => {
    const b = bench(), v = b.vow(act('promise', YOU, [KIT], { give: [grain(40, MARSH)] }));
    expect(deedOf(b.fact('vow.broken', { vow: v.id }, { by: YOU, who: [KIT] }), b.s)!.cast).toEqual([YOU]);
  });
  it('knows a town that opened its gate from a town that was taken', () => {
    const b = bench(), siege = b.fact('siege.set', null, { by: MARSH, where: 'l:cold-kitchen' }), where = 'l:cold-kitchen';
    expect(deedOf(siege, b.s)!.shows).toBe('gate-shut');
    expect(deedOf(b.fact('gate.opened', null, { by: KIT, who: [MARSH], where, act: act('order', KIT, [MARSH]) }), b.s)!.shows).toBe('gate-opened');
    expect(deedOf(b.fact('gate.opened', null, { by: MARSH, who: [KIT], where, cause: [siege.id] }), b.s)!.shows).toBe('entering');
  });
  it('keeps a wrong number wrong', () => {
    const b = bench(), f = b.fact('place.burned', { households: 60 }, { by: MARSH });
    expect(deedOf(f, b.s, { households: 200 })!.n).toBe(200);
    expect(deedOf(f, b.s)!.n).toBe(60);
  });
  it('says when it was and whether the leader stands in it', () => {
    const b = bench(), d = deedOf(b.fact('quarrel', null, { at: 7 * 43200 + 23 * 60, by: KIT, who: [YOU] }), b.s)!;
    expect(d.marks).toEqual(expect.arrayContaining(['harvest', 'night', 'yours']));
    expect(d.marks).not.toContain('you');
  });
  it('finds a known picture and living people for whatever happens in three played reigns', () => {
    const met = new Set<string>();
    for (const seed of [2, 7, 11]) {
      const r = new Reign(whole(content), seed);
      const seen = new Set<string>();
      for (let i = 0; i < 12; i++) {
        r.random(40, seed * 1000 + i * 40);
        for (const f of Object.values(r.s.facts) as Fact[]) {
          if (seen.has(f.id)) continue;
          seen.add(f.id);
          const d = deedOf(f, r.s);
          if (!d) continue;
          met.add(d.shows);
          expect(shown, f.kind).toContain(d.shows);
          for (const p of d.cast) expect(r.s.slices.court.people[p], `${f.kind} puts ${p} into a picture`).toBeDefined();
          expect(new Set(d.cast).size).toBe(d.cast.length);
          const why = behind(f, r.s);
          expect(why[0]).toBe(f.id);
          expect(why.length).toBeLessThanOrEqual(8);
          expect(why.every((id) => id in r.s.facts)).toBe(true);
        }
      }
    }
    expect(met.size).toBeGreaterThan(4);
  }, 60000);
});
