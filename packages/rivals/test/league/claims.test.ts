import { describe, expect, it } from 'vitest';
import type { PersonId, PowerId } from '@holds/contracts';
import { DAY, YOU } from '../play.ts';
import { headOf, turns } from './country.ts';
import { Reign, type Likes } from './family.ts';

const WELL: PowerId = 'w:white-well', OXWAIT: PowerId = 'w:oxwait', HOLLOW: PowerId = 'w:hollow-way', ox = headOf('oxwait'), hollow = headOf('hollow-way');
const ulla: PersonId = 'p:ulla', bren: PersonId = 'p:bren';
const likes = (...pairs: [PersonId, PersonId, number][]): Likes => (a, b) => pairs.find((p) => p[0] === a && p[1] === b)?.[2] ?? 0;
/** Oxwait has six places and two grown children. Ulla follows. */
const split = (...pairs: [PersonId, PersonId, number][]): Reign => new Reign(likes(...pairs)).custom(OXWAIT, 'eldest').has(ox, ulla, 'child', 30).has(ox, bren, 'child', 25);
const turned = (w: Reign, to: PowerId, ...at: string[]): Reign => { for (const x of at) w.soon(turns(w.now + 1, `l:${x}`, to)); return w.days(1); };

describe('somebody who was passed over', () => {
  it('stands up if a holder takes to them better than to the heir, and not otherwise', () => {
    expect(split().dies(ox).days(30).rows('claim.made')).toEqual([]);
    const w = split(['p:holder-tall-barns', bren, 3]).dies(ox).days(20), [claim] = w.rows('claim.made'), as = claim!.is.as;
    expect(claim!.f).toMatchObject({ by: bren, who: [ulla] });
    expect(w.fact(claim!.f.cause[0]!)).toMatchObject({ kind: 'said', by: bren });
    expect(w.power(as)).toMatchObject({ head: bren, claims: OXWAIT, seat: 'l:tall-barns' });
    // Whoever gets on with the heir leaves it to them.
    expect(split(['p:holder-tall-barns', bren, 3], [bren, ulla, 6]).dies(ox).days(30).rows('claim.made')).toEqual([]);
  });

  it('gives up after forty days if nobody came, and rules a realm of their own if enough did', () => {
    const w = split(['p:holder-tall-barns', bren, 3]).dies(ox).days(20), { as } = w.rows('claim.made')[0]!.is;
    w.days(45);
    expect(w.power(as).head).toBeNull();
    expect(w.power(as).claims).toBeUndefined();
    const two = split(['p:holder-tall-barns', bren, 3]).dies(ox).days(20);
    turned(two, as, 'tall-barns', 'mill-end', 'nine-kilns').days(45);
    expect(two.power(as)).toMatchObject({ head: bren });
    expect(two.power(as).claims).toBeUndefined();
    expect(two.power(OXWAIT).head).toBe(ulla);
  });
});

describe('you', () => {
  it('can claim a realm in which two holders have sworn to you, by saying so to somebody there', () => {
    const w = split(), say = (): void => { w.do('tell', { venue: 'letter', to: ['p:holder-mill-end'], about: OXWAIT, claims: { that: 'holds', who: YOU, what: OXWAIT } }); w.days(8); };
    say();
    expect(w.rows('claim.made')).toEqual([]);
    for (const x of ['mill-end', 'tall-barns']) w.s.slices.court.vows[`v:${x}`] = { id: `v:${x}`, kind: 'oath', by: `p:holder-${x}`, to: [YOU], words: w.made('said')[0]!.act!, heard: [], due: null, state: 'open' };
    say();
    expect(w.rows('claim.made')[0]!.is).toEqual({ of: OXWAIT, as: 'w:you' });
    expect(w.power('w:you')).toMatchObject({ head: YOU, seat: 'l:two-ovens', claims: OXWAIT });
    w.days(60);
    expect(w.power('w:you')).toMatchObject({ head: YOU });
    expect(w.power('w:you').claims).toBeUndefined();
  });
});

describe('a ruler who has lost everything', () => {
  const beaten = (answers: 'usual' | 'refuses'): Reign => {
    const w = new Reign(likes(), (who, asked) => (asked.verb === 'ask' && asked.by === hollow ? answers : null)).custom(OXWAIT, 'eldest').has(ox, ulla, 'child', 30);
    return turned(w, OXWAIT, 'hollow-way');
  };
  it('rides to a court that takes them in, and their seat is there', () => {
    const w = beaten('usual').days(20), asked = w.made('asked').filter((f) => f.by === hollow);
    expect(asked).toHaveLength(1);
    const host = Object.values(w.s.slices.rivals.powers).find((p) => p.head === asked[0]!.who[0])!;
    expect(host.id).not.toBe(OXWAIT);
    expect(w.power(HOLLOW)).toMatchObject({ head: hollow, seat: host.seat });
    expect(w.s.slices.time.bodies[hollow]!.at).toBe(host.seat);
    expect(w.days(60).made('asked').filter((f) => f.by === hollow)).toHaveLength(1);
  });

  it('asks at three gates and no more', () => {
    const w = beaten('refuses').days(200), asked = w.made('asked').filter((f) => f.by === hollow);
    expect(new Set(asked.map((f) => f.who[0])).size).toBe(3);
  });

  it('comes back when whoever beat them has died', () => {
    const w = beaten('usual').days(20);
    w.s.slices.land.places['l:hollow-way']!.holder = 'p:holder-sallow-weir';
    const like = w.dies(ox);
    like.days(40);
    expect(w.rows('claim.made').map((x) => x.is)).toEqual([]);
    const loved = new Reign(likes(['p:holder-sallow-weir', hollow, 4]), (_, asked) => (asked.verb === 'ask' ? 'usual' : null)).custom(OXWAIT, 'eldest').has(ox, ulla, 'child', 30);
    turned(loved, OXWAIT, 'hollow-way').s.slices.land.places['l:hollow-way']!.holder = 'p:holder-sallow-weir';
    loved.days(20).dies(ox).days(40);
    expect(loved.rows('claim.made').map((x) => x.is)).toEqual([{ of: OXWAIT, as: HOLLOW }]);
    expect(loved.power(HOLLOW).claims).toBe(OXWAIT);
    // Nobody came. The same claim is not made again against the same ruler, whatever else goes wrong for them.
    turned(loved.days(60), 'w:cold-kitchen', 'mill-end').days(40);
    expect(loved.power(HOLLOW).claims).toBeUndefined();
    // They are still a guest where they were, and nobody sends them on.
    expect(loved.made('asked').filter((f) => f.by === hollow)).toHaveLength(1);
    expect(loved.rows('claim.made')).toHaveLength(1);
  });
});
