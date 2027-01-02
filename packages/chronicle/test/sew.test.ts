import { beforeAll, describe, expect, it } from 'vitest';
import type { Fact, FactId, Kernel, Kit, PersonId, Picture, State } from '@holds/contracts';
import { copy } from '@holds/whole';
import { make } from '../src/index.ts';
import { shown } from '../src/deeds.ts';
import { MIDWINTER, yearOf } from '../src/look.ts';
import { AWAY, bench, content, DAY, tune, type Bench } from './bench.ts';
import { Reign, withStubs, YOU } from './reign.ts';

const YEAR = 360 * DAY;
let k: Kernel, last: Reign;
const midwinters: { s: State; hem: Picture[] }[] = [], heard = new Set<FactId>();
/** Four years of somebody who does anything that can be done, looked at after every midwinter. */
beforeAll(() => {
  k = withStubs({ instead: { chronicle: make } });
  last = new Reign(k, 8);
  for (let i = 0; i < 6000 && midwinters.length < 4 && !last.s.slices.chronicle.end; i++) {
    const year = yearOf(last.now);
    last.random(1, i);
    for (const h of last.s.slices.court.heard[YOU]!) heard.add(h.fact);
    if (yearOf(last.now) !== year) midwinters.push({ s: copy(last.s), hem: last.view.hem });
  }
}, 120_000);

describe('the hem of a played reign', () => {
  it('has one to six pictures for each year, and at midwinter all are finished', () => {
    expect(midwinters.length).toBeGreaterThanOrEqual(3);
    midwinters.forEach(({ hem }, i) => {
      const before = i === 0 ? 0 : midwinters[i - 1]!.hem.length;
      expect(hem.length - before).toBeGreaterThanOrEqual(1);
      expect(hem.length - before).toBeLessThanOrEqual(6);
      expect(hem.every((p) => p.finished)).toBe(true);
    });
  });
  it('keeps what was sewn as it was sewn', () => {
    const [first] = midwinters, still = midwinters.at(-1)!.hem.slice(0, first!.hem.length);
    expect(still.map((p) => [p.at, p.shows, p.caption.text, p.margin])).toEqual(first!.hem.map((p) => [p.at, p.shows, p.caption.text, p.margin]));
  });
  it('shows a known picture with a caption that names nobody by a gap', () => {
    for (const p of midwinters.at(-1)!.hem) {
      expect(shown).toContain(p.shows);
      expect(p.caption.text).toMatch(/^[A-Z][A-Z0-9 .,'?&-]+$/);
      expect(p.sizes).toHaveLength(p.cast.length);
      expect(p.caption.key).toMatch(new RegExp(`^caption\\.${p.shows}\\.`));
    }
  });
  it('sews nothing the leader has not heard, and says on the back only what really was so', () => {
    let lines = 0;
    for (const { s, hem } of midwinters) for (const p of hem) {
      if (p.caption.fact) expect(heard.has(p.caption.fact), `${p.shows} is not known to the leader`).toBe(true);
      expect(p.back.length).toBeLessThanOrEqual(3);
      for (const l of p.back) {
        const f = s.facts[l.fact as FactId]!;
        lines++;
        expect(p.behind).toContain(f.id);
        expect([l.who, l.at]).toEqual([f.by, f.at]);
        expect(['back.deed', f.because?.[0].line]).toContain(l.key);
      }
    }
    expect(lines).toBeGreaterThan(0);
  });
  it('keeps the reasons for as long as the picture hangs there, though everything else is forgotten after three years', () => {
    for (const p of midwinters.at(-1)!.hem) for (const id of p.behind) expect(last.s.facts[id], `${p.shows} has lost ${id}`).toBeDefined();
  });
  it('goes on from a copy as if it had never been saved', () => {
    const at = midwinters[0]!.s, one = new Reign(k, 8, copy(at)).random(80, 50), two = new Reign(k, 8, copy(at)).random(80, 50);
    expect(k.hash(one.s)).toBe(k.hash(two.s));
    expect(k.hash(at)).toBe(k.hash(midwinters[0]!.s));
  });
  it('is sewn by midwinter of the leader\'s first year too', () => {
    expect(midwinters[0]!.s.slices.time.now).toBeGreaterThanOrEqual(MIDWINTER);
    expect(midwinters[0]!.s.slices.time.now).toBeLessThan(MIDWINTER + YEAR);
  });
});

describe('a year on the hem', () => {
  const begun = () => { const b = bench(), { system } = make({ content, tune } as unknown as Kit); return { b, system, due: (what: string): void => { system.due!({ at: b.s.slices.time.now, to: 'chronicle', what, data: null }, b.c); }, news: (f: Fact, many: number): void => { system.hear!(f, b.c); for (const p of [YOU, 'p:steward' as const, ...b.strangers(many)]) system.news!(p, b.hears(p, f), b.c); } }; };
  const years = (b: Bench): number[] => b.mine.pictures.map((p) => yearOf(p.at));
  it('does not stand empty because something of the year before was sewn late', () => {
    const { b, due, news } = begun();
    b.s.slices.time.now = MIDWINTER - 10 * DAY;
    const wedding = b.fact('person.married', null, { who: [AWAY[0]!, AWAY[1]!] });
    b.s.slices.time.now = MIDWINTER + 5 * DAY;
    news(wedding, 12);
    due('needle');
    expect(years(b)).toEqual([yearOf(MIDWINTER - 1)]);
    expect(b.mine.pictures[0]!.finished, 'midwinter has passed since the wedding, so its corner can be turned').toBe(true);
    b.later(100);
    news(b.fact('quarrel', null, { by: AWAY[2]!, who: [AWAY[3]!] }), 2);
    b.s.slices.time.now = MIDWINTER + YEAR;
    due('midwinter');
    expect(b.mine.pictures.map((p) => p.shows)).toEqual(['marriage', 'quarrel']);
    b.s.slices.time.now += YEAR;
    due('midwinter');
    expect(b.mine.pictures.at(-1)!.shows, 'and a year without anything has its own picture').toBe('nothing');
  });
  it('leaves a picture of this year unfinished until midwinter', () => {
    const { b, due, news } = begun();
    b.s.slices.time.now = MIDWINTER - 20 * DAY;
    news(b.fact('person.married', null, { who: [AWAY[0]!, AWAY[1]!] }), 12);
    due('needle');
    expect(b.mine.pictures.map((p) => p.finished)).toEqual([false]);
    b.s.slices.time.now = MIDWINTER;
    due('midwinter');
    expect(b.mine.pictures.map((p) => p.finished)).toEqual([true]);
  });
  it('shows something quiet rather than the same thing of the same person for the fourth time', () => {
    const { b, due, news } = begun(), shows: string[] = [];
    b.s.slices.time.now = MIDWINTER;
    for (let i = 0; i < 6; i++) {
      b.later(200);
      news(b.fact('field.none', null, { by: AWAY[0]! }), 1);
      b.later(160);
      due('midwinter');
      shows.push(b.mine.pictures.at(-1)!.shows);
    }
    expect(shows).toContain('nothing');
    expect(shows.filter((x) => x === 'turning-back').length).toBeLessThanOrEqual(4);
    expect(b.mine.pictures).toHaveLength(6);
  });
});

describe('the same kind of deed', () => {
  const begun = () => { const b = bench(), { system } = make({ content, tune } as unknown as Kit), all = b.strangers(12); b.s.slices.time.now = MIDWINTER; return (by: PersonId): number => {
    const f = b.fact('field.won', { of: 'w:you', over: null, men: [400, 420], lost: 12 }, { by, who: [AWAY[4]!] });
    system.hear!(f, b.c);
    for (const p of [YOU, 'p:steward' as const, ...all]) system.news!(p, b.hears(p, f), b.c);
    system.due!({ at: b.s.slices.time.now, to: 'chronicle', what: 'needle', data: null }, b.c);
    b.later(50);
    return b.mine.pictures.filter((p) => p.shows === 'line').length;
  }; };
  it('is sewn again within the year if people talk of it, for somebody else and for the same person', () => {
    const win = begun();
    expect([win(AWAY[0]!), win(AWAY[0]!)]).toEqual([1, 2]);
    expect(win(AWAY[1]!)).toBe(3);
  });
  it('is left out the fourth time it is the same person within the year', () => {
    const win = begun();
    expect([0, 1, 2, 3].map(() => win(AWAY[0]!))).toEqual([1, 2, 3, 3]);
  });
});

describe('the thread', () => {
  it('is thin if neither the leader nor anybody in her kitchen saw it, and then only', () => {
    const sewn = (how: 'saw' | 'told', leaderSaw: boolean): boolean => {
      const b = bench(), { system } = make({ content, tune } as unknown as Kit), f = b.fact('place.burned', { households: 60 }, { by: AWAY[0]!, seenBy: leaderSaw ? [YOU] : [] });
      system.hear!(f, b.c);
      for (const p of [YOU, 'p:steward' as const, ...b.strangers(12)]) system.news!(p, b.hears(p, f, { how: p === 'p:steward' ? how : 'told', from: AWAY[0]! }), b.c);
      system.due!({ at: b.s.slices.time.now, to: 'chronicle', what: 'needle', data: null }, b.c);
      expect(b.mine.pictures).toHaveLength(1);
      return b.mine.pictures[0]!.loose;
    };
    expect([sewn('told', false), sewn('saw', false), sewn('told', true)]).toEqual([true, false, false]);
  });
});
