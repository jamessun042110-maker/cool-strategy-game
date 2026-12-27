/** Two people, a room and a deal: docs/plan/people.md, sections 10 and 13. */
import { describe, expect, it } from 'vitest';
import type { Code, Fn, Person, Setting, Stance } from '@holds/contracts';
import { contact, drawCircle, drawCode, fit, nearestCode, pace, room } from '../src/between/contact.ts';
import { pairKey, read } from '../src/who.ts';
import { T } from '../src/shs/table.ts';
import { dice, World, YOU } from './world.ts';

const MONTH = 43200;
function two(a: Code, b: Code, months: number, more: { hardship?: `f:${string}`; flipsAt?: number } = {}): World {
  const w = new World();
  w.now = 100 * MONTH;
  w.person('p:a', a);
  w.person('p:b', b);
  w.s.slices.mind.pairs[pairKey('p:b', 'p:a')] = { since: w.now - months * MONTH, hardship: more.hardship ?? null, flipsAt: more.flipsAt ?? 54, parts: 9 };
  return w;
}
const seen = (far: Partial<Record<Fn, number>>, near: Partial<Record<Fn, number>> = {}): Stance['picture'] => {
  const none = { F: 0, S: 0, E: 0, R: 0, I: 0, T: 0, P: 0, L: 0 };
  return { far: { ...none, ...far }, near: { ...none, ...near } };
};

describe('two people', () => {
  it('a dual pair takes only through a hardship, and never through time', () => {
    const at = (months: number, hardship?: 'f:flood'): number => { const w = two('ILE-CDHN', 'SEI-HNCD', months, hardship ? { hardship } : {}); return contact(w.kit, 'p:a', 'p:b', w.s); };
    expect([at(1), at(12), at(28)]).toEqual([at(0), at(0), at(0)]);
    expect(at(12, 'f:flood')).toBeGreaterThanOrEqual(6);
    expect(at(12)).toBeLessThan(2);
  });
  it('first impressions mislead: revision looks fine for three months', () => {
    const at = (months: number): number => { const w = two('ILE-CDHN', 'LSI-DCNH', months); return contact(w.kit, 'p:a', 'p:b', w.s); };
    expect(at(1) - at(4)).toBeGreaterThanOrEqual(4);
  });
  it('is not the same both ways, and nobody asks how the leader takes to somebody', () => {
    const w = two('ILE-CDHN', 'LSI-HCDN', 5);
    expect(contact(w.kit, 'p:a', 'p:b', w.s)).not.toBe(contact(w.kit, 'p:b', 'p:a', w.s));
    expect(contact(w.kit, YOU, 'p:a', w.s)).toBe(0);
  });
  it('uses the picture somebody has of the leader', () => {
    const w = two('ILE-CDHN', 'LSI-HCDN', 5);
    const after = (far: Parameters<typeof seen>[0]): number => {
      w.s.slices.mind.stances['p:a'] = [{ about: YOU, sentence: { line: 'sentence.none', from: [] }, owes: [], injuries: [], seenDoneToOthers: [], picture: seen(far), pleased: {} }];
      return contact(w.kit, 'p:a', YOU, w.s);
    };
    expect(new Set((['F', 'S', 'E', 'R', 'I', 'T', 'P', 'L'] as const).map((f) => after({ [f]: 3 }))).size).toBeGreaterThan(3);
  });
  it('works faster or slower together, within bounds', () => {
    const at = (a: Code, b: Code, months: number, hardship?: 'f:flood'): number => { const w = two(a, b, months, hardship ? { hardship } : {}); return pace(w.kit, 'p:a', 'p:b', w.s); };
    expect(at('ILE-CDHN', 'SEI-HCND', 5, 'f:flood')).toBe(60);
    expect(at('ILE-CHDN', 'SEI-HCND', 5, 'f:flood')).toBe(80);
    expect(at('ILE-DCHN', 'SEE-HNCD', 1)).toBe(120);
    expect(at('ILE-DCHN', 'LSI-HNCD', 1)).toBe(140);
    expect(at('ILE-DCHN', 'SEE-NHCD', 1)).toBe(120);
    expect(at('ILE-DHCN', 'SEE-NCHD', 5)).toBe(100);
  });
  it('without relations everybody is as good as anybody', () => {
    const w = new World({ 'mind.relations': 0 });
    w.person('p:a', 'ILE-CDHN');
    w.person('p:b', 'LSI-DCNH');
    expect([contact(w.kit, 'p:a', 'p:b', w.s), pace(w.kit, 'p:a', 'p:b', w.s)]).toEqual([0, 100]);
  });
});

describe('a room', () => {
  it('counts first letters and leaves the leader out', () => {
    const w = new World();
    for (const [i, l] of ['DCNH', 'DNCH', 'CDNH'].entries()) w.person(`p:${i}`, `LSI-${l}`);
    expect(room([YOU, 'p:0', 'p:1', 'p:2'], w.s)).toEqual({ heat: 3, closure: 1, hearing: 1 });
  });
});

describe('the deal', () => {
  const settings: Setting[] = ['town', 'farm', 'court', 'camp', 'market', 'temple', 'workshop', 'town', 'exiles', 'court'];
  it('a first circle speaks in all four ways, and no two are of one kind', () => {
    for (let seed = 0; seed < 300; seed++) {
      const codes = drawCircle(dice(seed), 10, settings), first = codes.map((c) => c.split('-')[1]![0]);
      expect(new Set(first.slice(0, 7)).size).toBe(4);
      expect(new Set(codes.map((c, i) => c.slice(0, 3) + first[i]!)).size).toBe(10);
      for (const type of T.types) expect(codes.filter((c) => c.startsWith(type)).length).toBeLessThanOrEqual(4);
    }
  });
  it('is the same for the same person, and depends on where they work', () => {
    expect(drawCode('p:a', 'town', dice(5))).toBe(drawCode('p:a', 'town', dice(5)));
    const share = (setting: Setting): number => Array.from({ length: 2000 }, (_, i) => drawCode(`p:${i}`, setting, dice(1))).filter((c) => c.startsWith('LSI')).length;
    expect(share('camp')).toBeGreaterThan(share('market') + 100);
  });
  it('reads back what it writes', () => {
    for (let i = 0; i < 200; i++) { const c = drawCode(`p:${i}`, 'market', dice(2)); expect(read(c).order.join('')).toBe(c.split('-')[1]); }
  });
  it('says what a post costs, and how much somebody overstates', () => {
    const posts = new World().kit.content.posts, who = (code: Code): Person => ({ code } as Person);
    expect(posts).toHaveLength(18);
    expect(fit(who('SEE-CDHN'), posts.find((p) => p.id === 'quartermaster')!).loadPerSeason).toBe(4);
    for (const p of posts) { const says = fit(who('ILE-CDHN'), p).says; expect(Math.abs(says)).toBeLessThanOrEqual(2); }
  });
  it('names the code a conduct comes nearest to', () => {
    expect(nearestCode([])).toBeNull();
    expect(nearestCode([seen({ F: 3, E: 2, L: -1 }, { R: 1 }), seen({ F: 2 }, { R: 1, T: -1 })])).toMatch(/^[A-Z]{3}-[DCNH]{4}$/);
  });
});
