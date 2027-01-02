import { describe, expect, it } from 'vitest';
import type { Fact, Kit, PersonId } from '@holds/contracts';
import { byNames } from '../src/bynames.ts';
import { make } from '../src/index.ts';
import { captions } from '../src/caption.ts';
import { heard, listen } from '../src/talk.ts';
import { AWAY, bench, content, tune, YOU, type Bench } from './bench.ts';

const [KIT, MARSH] = AWAY as [PersonId, PersonId], names = byNames(content.lines, captions(content.lines));
const burned = (b: Bench): Fact => { const f = b.fact('place.burned', { households: 60 }, { by: YOU, where: 'l:cold-kitchen' }); listen(f, b.c); return f; };
const tell = (b: Bench, f: Fact, all: PersonId[], retold: number): void => all.forEach((p, i) => heard(p, b.hears(p, f, { how: i < retold ? 'told' : 'saw' }), b.c, tune));

describe('what a people calls somebody', () => {
  it('takes eight of one people who have heard of it, two of them from somebody else', () => {
    for (const [ears, retold, named] of [[7, 7, 0], [8, 1, 0], [8, 2, 1]] as const) {
      const b = bench(5);
      tell(b, burned(b), b.strangers(ears), retold);
      names.call(b.c, tune);
      expect(b.mine.byNames.length, `${ears} heard, ${retold} from others`).toBe(named);
    }
    const b = bench(5), f = burned(b);
    tell(b, f, [...b.strangers(5), ...b.strangers(5, 'n:salt')], 10);
    names.call(b.c, tune);
    expect(b.mine.byNames, 'five of the hills and five of the coast are no people').toEqual([]);
  });
  it('is said by somebody of that people who has heard of it, about the deed itself', () => {
    const b = bench(5), f = burned(b), all = b.strangers(9);
    tell(b, f, all, 9);
    names.call(b.c, tune);
    const [l] = names.of(YOU, b.s);
    expect(l).toMatchObject({ who: all[0], key: 'byname.burned', fact: f.id, at: f.at });
    expect(l!.text).not.toMatch(/[{}]/);
    expect(l!.text.length).toBeLessThanOrEqual(22);
    expect(names.of(KIT, b.s)).toEqual([]);
  });
  it('may come from a deed that hangs on the wall already', () => {
    const b = bench(5), f = burned(b), { system } = make({ content, tune } as unknown as Kit), all = b.strangers(12);
    const news = (who: PersonId[]): void => { for (const p of who) system.news!(p, b.hears(p, f, { how: 'told' }), b.c); };
    news([YOU, 'p:steward', ...all.slice(0, 6), ...b.strangers(6, 'n:salt')]);
    system.due!({ at: b.s.slices.time.now, to: 'chronicle', what: 'needle', data: null }, b.c);
    expect(b.mine.pictures.map((p) => p.behind[0])).toEqual([f.id]);
    expect(b.mine.byNames.filter((x) => x.people === 'n:hill')).toEqual([]);
    b.later(5);
    news(all.slice(6));
    names.call(b.c, tune);
    expect(b.mine.byNames.map((x) => x.from)).toContain(f.id);
  });
  it('gives way only to a deed that is told half as much again', () => {
    const b = bench(5), one = burned(b);
    tell(b, one, b.strangers(10), 10);
    names.call(b.c, tune);
    const won = (ears: number): Fact => { const f = b.fact('field.won', { of: 'w:you', over: null, men: [400, 420], lost: 12 }, { by: YOU, who: [MARSH] }); listen(f, b.c); tell(b, f, b.strangers(ears), ears); names.call(b.c, tune); return f; };
    won(14);
    expect(b.mine.byNames.map((x) => x.from)).toEqual([one.id]);
    const two = won(15);
    expect(b.mine.byNames.map((x) => x.from)).toEqual([two.id]);
  });
  it('gives no two people the same name', () => {
    const b = bench(5), all = [YOU, KIT, MARSH, ...b.strangers(20, 'n:salt')].slice(0, 12);
    for (const by of all) { const f = b.fact('place.burned', { households: 60 }, { by, where: null }); listen(f, b.c); tell(b, f, b.strangers(8), 8); }
    names.call(b.c, tune);
    const texts = all.flatMap((p) => names.of(p, b.s).map((l) => l.text));
    expect(texts.length).toBeGreaterThan(1);
    expect(new Set(texts).size).toBe(texts.length);
  });
  it('has names for every deed it knows', () => {
    const named = new Set(content.lines.filter((l) => l.key.startsWith('byname.')).map((l) => l.key.slice(7)));
    const source = ['burned', 'raid-warned', 'raid-unwarned', 'gate-opened-to', 'storm', 'gate-shut', 'gift', 'shared-much', 'shared-little', 'vow-kept', 'vow-broken', 'field-won-few', 'field-won', 'field-lost', 'field-refused', 'judged-self', 'judged-hard', 'judged-well', 'sent-another', 'kept-waiting', 'came-in-person', 'post-to-stranger', 'post-taken', 'tenth-heavy', 'bridge', 'granary', 'wall', 'work-stopped', 'married', 'fostered-in', 'call-answered', 'call-unanswered', 'league', 'let-go', 'took-us-in'];
    expect(source.filter((x) => !named.has(x))).toEqual([]);
  });
});
