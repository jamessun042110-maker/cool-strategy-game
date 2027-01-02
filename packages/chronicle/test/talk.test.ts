import { describe, expect, it } from 'vitest';
import type { Fact, PersonId } from '@holds/contracts';
import { forget, heard, listen, talkOf, waiting } from '../src/talk.ts';
import { AWAY, bench, DAY, tune, YOU, type Bench } from './bench.ts';

const [KIT, MARSH] = AWAY as [PersonId, PersonId];
const tell = (b: Bench, who: PersonId, f: Fact, how: 'saw' | 'told' = 'told', as = f.data): void => heard(who, b.hears(who, f, { how, as, from: how === 'saw' ? null : KIT }), b.c, tune);
/** A quarrel of two strangers: no word was broken, and nobody from the table is in it. */
const quarrel = (b: Bench): Fact => { const f = b.fact('quarrel', null, { by: b.strangers(2)[0]!, who: [b.strangers(2)[1]!] }); listen(f, b.c); return f; };
const points = (b: Bench): number | undefined => waiting(b.c, tune)[0]?.points;

describe('what is talked about', () => {
  it('counts one point for each outsider, twelve at most, and three for the first of its kind', () => {
    const b = bench(), f = quarrel(b);
    tell(b, 'p:priest', f);
    tell(b, YOU, f);
    expect(points(b)).toBe(3);
    for (const p of b.strangers(5)) tell(b, p, f);
    expect(points(b)).toBe(8);
    for (const p of b.strangers(30).slice(5)) tell(b, p, f);
    expect(points(b)).toBe(15);
  });
  it('does not count the house, the same person twice, or whoever hears of it after sixty days', () => {
    const b = bench(), f = quarrel(b), [one, two] = b.strangers(2) as [PersonId, PersonId];
    for (const p of ['p:priest', YOU, 'p:steward', 'p:doorkeeper'] as PersonId[]) tell(b, p, f);
    expect(points(b)).toBe(3);
    tell(b, one, f);
    tell(b, one, f);
    expect(points(b)).toBe(4);
    b.later(61);
    tell(b, two, f);
    expect(points(b)).toBe(4);
  });
  it('waits for the old woman to hear of it, and never tells the leader anything they have not heard', () => {
    const b = bench(), f = quarrel(b);
    for (const p of b.strangers(12)) tell(b, p, f);
    expect(waiting(b.c, tune)).toEqual([]);
    tell(b, 'p:priest', f);
    expect(waiting(b.c, tune), 'the leader does not know').toEqual([]);
    tell(b, YOU, f);
    expect(waiting(b.c, tune)).toHaveLength(1);
  });
  it('hears in the kitchen what anybody under the same roof has heard, the surest of them first, and nothing from the leader', () => {
    const b = bench(), f = b.fact('place.burned', { households: 60 }, { by: MARSH });
    listen(f, b.c);
    talkOf(f.id, b.c)!.open = true;
    tell(b, KIT, f, 'saw');
    expect(waiting(b.c, tune), 'who lives elsewhere does not sit in her kitchen').toEqual([]);
    tell(b, 'p:steward', f, 'told', { households: 200 });
    expect(waiting(b.c, tune)[0]).toMatchObject({ d: { n: 200 }, t: { known: { from: 'p:steward', how: 'told' } } });
    tell(b, 'p:doorkeeper', f, 'saw');
    tell(b, 'p:steward', f, 'told', { households: 300 });
    expect(waiting(b.c, tune)[0]).toMatchObject({ d: { n: 60 }, t: { known: { from: 'p:doorkeeper', how: 'saw' } } });
  });
  it('sews what she has heard, and what she saw herself before what she was told', () => {
    const b = bench(), f = b.fact('place.burned', { households: 60 }, { by: MARSH });
    listen(f, b.c);
    talkOf(f.id, b.c)!.open = true;
    tell(b, 'p:priest', f, 'told', { households: 200 });
    expect(waiting(b.c, tune)[0]!.d.n).toBe(200);
    tell(b, 'p:priest', f, 'saw');
    tell(b, 'p:priest', f, 'told', { households: 300 });
    expect(waiting(b.c, tune)[0]!.d.n).toBe(60);
  });
  it('shows a deed as the leader was told it, so that the hem finds nobody out, and as it was when the reign is over', () => {
    const b = bench(), f = b.fact('person.died', { of: 'violence', old: false } as never, { by: MARSH, who: [KIT] });
    listen(f, b.c);
    tell(b, 'p:steward', f, 'saw');
    tell(b, YOU, f, 'told', { of: 'accident', old: false } as never);
    expect(waiting(b.c, tune)[0]).toMatchObject({ d: { marks: expect.arrayContaining(['accident']) }, known: { how: 'told' } });
    tell(b, YOU, f, 'told');
    expect(waiting(b.c, tune)[0], 'somebody owned up').toMatchObject({ d: { marks: expect.arrayContaining(['violence']) }, known: { how: 'saw' } });
    tell(b, YOU, f, 'told', { of: 'accident', old: false } as never);
    b.mine.end = {} as never;
    expect(waiting(b.c, tune)[0]!.d.marks).toContain('violence');
  });
  it('does not take hearsay for what somebody in the house has counted', () => {
    const b = bench(), f = b.fact('place.burned', { households: 60 }, { by: MARSH });
    listen(f, b.c);
    talkOf(f.id, b.c)!.open = true;
    heard('p:steward', b.hears('p:steward', f, { how: 'counted' }), b.c, tune);
    tell(b, 'p:priest', f, 'told', { households: 200 });
    expect(waiting(b.c, tune)[0]).toMatchObject({ d: { n: 60 }, known: { how: 'counted' } });
  });
  it('would rather sew something she has not sewn lately, and a loss before a victory', () => {
    const b = bench(), all: [Fact, Fact] = [quarrel(b), b.fact('person.married', null, { by: b.strangers(4)[2]!, who: [b.strangers(4)[3]!] })];
    listen(all[1], b.c);
    for (const f of all) for (const p of [YOU, 'p:priest', ...b.strangers(9)] as PersonId[]) tell(b, p, f);
    expect(waiting(b.c, tune).map((w) => w.d.shows)).toEqual(['quarrel', 'marriage']);
    b.mine.pictures.push({ at: b.s.slices.time.now - 400 * DAY, shows: 'quarrel', scrap: 'linen', cast: [], sizes: [], places: [], loose: false, sewnBy: 'p:priest', margin: null, behind: [], finished: true });
    expect(waiting(b.c, tune).map((w) => w.d.shows)).toEqual(['marriage', 'quarrel']);
  });
  it('sews one event once, whatever else came of it in the same minute, and lets people go on talking of it', () => {
    const b = bench(), f = b.fact('field.won', { of: 'w:you', over: 'w:stairs', men: [400, 420], lost: 12 } as never, { by: KIT, who: [MARSH] }), g = b.fact('field.lost', { of: 'w:stairs', over: 'w:you', men: [420, 400], lost: 90 } as never, { by: MARSH, who: [KIT] });
    for (const x of [f, g]) { listen(x, b.c); for (const p of [YOU, 'p:priest', ...b.strangers(9)] as PersonId[]) tell(b, p, x); }
    expect(waiting(b.c, tune).length).toBeGreaterThan(0);
    b.mine.pictures.push({ at: b.s.slices.time.now, shows: 'line', scrap: 'linen', cast: [], sizes: [], places: [], loose: false, sewnBy: 'p:priest', margin: null, behind: [f.id], finished: false });
    expect(waiting(b.c, tune)).toEqual([]);
    expect(b.talk().map((t) => t.fact)).toContain(f.id);
  });
  it('forgets after sixty days what nobody talks about, but keeps the best of it for an empty year', () => {
    const b = bench(), one = quarrel(b), two = quarrel(b);
    for (const f of [one, two]) for (const p of [YOU, 'p:priest'] as PersonId[]) tell(b, p, f);
    tell(b, b.strangers(1)[0]!, two);
    b.later(61);
    forget(b.c, tune);
    expect(b.talk().map((t) => t.fact)).toEqual([two.id]);
    b.later(400);
    forget(b.c, tune);
    expect(b.talk()).toEqual([]);
  });
});
