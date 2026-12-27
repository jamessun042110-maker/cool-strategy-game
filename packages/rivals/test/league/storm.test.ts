/** What the readers found who let whole families die in every order. Each fault has its case here. */
import { describe, expect, it } from 'vitest';
import type { PersonId, PowerId } from '@holds/contracts';
import { DAY } from '../play.ts';
import { choosing, headOf, turns } from './country.ts';
import { Reign, type Likes } from './family.ts';

const WELL: PowerId = 'w:white-well', OXWAIT: PowerId = 'w:oxwait', HOLLOW: PowerId = 'w:hollow-way', well = headOf('white-well'), ox = headOf('oxwait'), hollow = headOf('hollow-way');
const ulla: PersonId = 'p:ulla', bren: PersonId = 'p:bren', aunt: PersonId = 'p:aunt', cousin: PersonId = 'p:cousin';
const likes = (...pairs: [PersonId, PersonId, number][]): Likes => (a, b) => pairs.find((p) => p[0] === a && p[1] === b)?.[2] ?? 0;
const named = (w: Reign): PersonId[] => w.rows('ruler.named').map((x) => x.f.who[0]!);
const taken = (w: Reign, who: PersonId): Reign => { w.s.slices.war.taken[who] = { by: OXWAIT, since: w.now }; return w; };
const freed = (w: Reign, who: PersonId): Reign => { delete w.s.slices.war.taken[who]; return w; };
/** No realm is without a ruler. */
const whole = (w: Reign): void => { for (const p of Object.values(w.s.slices.land.places)) if (p.answersTo) expect([p.answersTo, w.power(p.answersTo).head]).not.toEqual([p.answersTo, null]); };

describe('a seat that is kept for a child, when more goes wrong', () => {
  /** Bren is so old, an aunt keeps the seat, and her own child would like it. */
  const start = (age: number, refuses = false, likes_: Likes = () => 0, second = 0): Reign => {
    const w = new Reign(likes_, (who, asked) => (who === aunt && asked.by === bren && asked.verb === 'ask' ? (refuses ? 'refuses' : 'usual') : null)).custom(WELL, 'eldest').has(well, bren, 'child', age).has(well, aunt, 'sibling', 50).has(aunt, cousin, 'child', 20);
    return (second > 0 ? w.has(well, ulla, 'child', second) : w).dies(well).days(12);
  };

  it('is kept by a holder if nobody of the house or the council is left', () => {
    const w = new Reign().custom(WELL, 'eldest').has(well, bren, 'child', 9);
    w.power(WELL).council = [];
    w.dies(well).days(12);
    w.dies(w.power(WELL).head!).days(12);
    expect(['p:holder-five-elms', 'p:holder-ash-hill']).toContain(w.power(WELL).head);
    expect(w.days(8 * 360).power(WELL).head).toBe(bren);
  });

  it('passes over a child who rules somewhere else by then, and their own land keeps its ruler', () => {
    const w = start(15, true, likes(['p:holder-five-elms', bren, 5])).days(370), [claim] = w.rows('claim.made');
    w.soon(turns(w.now + 1, 'l:five-elms', claim!.is.as)).days(3).dies(aunt).days(12);
    expect(w.power(WELL).head).not.toBe(bren);
    expect(w.power(claim!.is.as).head).toBe(bren);
    whole(w);
  });

  it('is not lost because the child is a prisoner on their birthday', () => {
    const w = taken(start(15).days(300), bren).days(80);
    expect(w.power(WELL).head).toBe(aunt);
    expect(freed(w, bren).days(15).power(WELL).head).toBe(bren);
  });

  it('is not lost because the child is a prisoner when the keeper is buried', () => {
    const w = freed(taken(start(12), bren).dies(aunt).days(12), bren);
    expect(w.power(WELL)).toMatchObject({ heir: bren });
    expect(w.power(WELL).head).not.toBe(cousin);
    expect(w.days(5 * 360).power(WELL).head).toBe(bren);
  });

  it('goes to the next child if the first one dies while the keeper is being buried', () => {
    const w = start(14, false, () => 0, 12).dies(aunt).days(3).dies(bren).days(9);
    expect(w.power(WELL)).toMatchObject({ heir: ulla });
    expect(w.power(WELL).head).not.toBe(cousin);
    expect(w.days(5 * 360).power(WELL).head).toBe(ulla);
  });

  it('is theirs if they are grown before the keeper is in the ground', () => {
    const w = start(15).days(340), born = w.s.slices.court.people[bren]!.born + 16 * 360 * DAY;
    w.until(born - 3 * DAY).dies(aunt).days(12);
    expect(w.power(WELL).head).toBe(bren);
  });

  it('is a claim and no more if the last place falls in those days, and it is theirs and not the keeper\'s', () => {
    const w = new Reign(() => 0, () => 'refuses').custom(HOLLOW, 'eldest').has(hollow, bren, 'child', 14).has(hollow, aunt, 'sibling', 50).has(aunt, cousin, 'child', 20).dies(hollow).days(12);
    w.dies(aunt).days(3).soon(turns(w.now + 1, 'l:hollow-way', OXWAIT)).days(20);
    expect(w.power(HOLLOW).head).toBeNull();
    expect(w.days(3 * 360).power(HOLLOW).head).toBe(bren);
    expect(named(w)).not.toContain(cousin);
  });
});

describe('a claim that comes to nothing, or to more than anybody thought', () => {
  it('leaves nothing behind for a child', () => {
    const w = new Reign(likes(['p:holder-tall-barns', bren, 3])).custom(OXWAIT, 'eldest').has(ox, ulla, 'child', 40).has(ox, bren, 'child', 38).has(bren, cousin, 'child', 18).dies(ox).days(47), [claim] = w.rows('claim.made');
    w.dies(bren).days(60);
    expect(w.power(claim!.is.as).head).toBeNull();
    expect(named(w)).toEqual([ulla]);
  });

  it('is a realm with an empty seat if a place comes over to somebody who was named elsewhere, and somebody follows there', () => {
    const w = new Reign(likes(['p:holder-tall-barns', bren, 3]), () => null, 1, choosing).custom(OXWAIT, 'eldest').has(ox, ulla, 'child', 30).has(ox, bren, 'child', 25)
      .custom(WELL, 'sister').has(well, aunt, 'sibling', 50, { sex: 'f' });
    w.s.slices.court.people[aunt]!.kin.push({ who: bren, as: 'child' });
    w.dies(ox).days(4).dies(well).days(12);
    const [claim] = w.rows('claim.made');
    expect(w.power(WELL).head).toBe(bren);
    expect(w.power(claim!.is.as).head).toBeNull();
    w.soon(turns(w.now + 1, 'l:tall-barns', claim!.is.as)).days(20);
    whole(w);
    expect(w.dies(w.power(claim!.is.as).head!).days(12).power(claim!.is.as).head).not.toBeUndefined();
  });
});

describe('whoever was away', () => {
  it('rules from the day on which they hear that they were named, and rides home', () => {
    const w = new Reign().custom(WELL, 'eldest').has(well, ulla, 'child', 25, { home: 'l:oxwait' });
    w.s.slices.time.bodies[ulla]!.doing = { act: 'a:0', until: 12 * DAY, away: true } as never;
    w.dies(well).days(11);
    const turn = (): boolean => w.s.slices.time.queue.some((q) => 'due' in q.what && q.what.due.what === 'turn.now' && q.what.due.data === WELL);
    expect(w.power(WELL).head).toBe(ulla);
    expect(w.s.slices.court.heard[ulla]?.some((h) => h.fact === w.rows('ruler.named')[0]!.f.id) ?? false).toBe(false);
    expect(turn()).toBe(false);
    w.s.slices.time.bodies[ulla]!.doing = null;
    expect(w.days(30).s.slices.time.bodies[ulla]!.at).toBe('l:white-well');
  });

  it('does not flee before they have heard that everything is lost', () => {
    const w = new Reign(() => 0, () => 'refuses').days(1);
    w.s.slices.time.bodies[hollow]!.at = 'l:salt-pans';
    w.soon(turns(w.now + 1, 'l:hollow-way', OXWAIT));
    const lost = (): number => w.s.slices.court.heard[hollow]!.find((h) => w.s.facts[h.fact]?.kind === 'place.left')?.at ?? 0, out = (): number | undefined => w.made('set-out').find((f) => f.by === hollow)?.at;
    w.days(150);
    expect(out()).toBeDefined();
    expect(lost() === 0 ? w.now - 25 * DAY : lost()).toBeLessThan(out()!);
  });
});

it('a new ruler begins the flight anew, and gives each court its month', () => {
  const w = new Reign(() => 0, () => 'refuses').custom(HOLLOW, 'eldest').has(hollow, ulla, 'child', 30).days(1);
  w.soon(turns(w.now + 1, 'l:hollow-way', OXWAIT)).days(12).dies(hollow).days(90);
  const asked = w.made('asked').filter((f) => f.by === ulla).map((f) => f.at);
  expect(asked.length).toBeGreaterThan(1);
  for (let i = 1; i < asked.length; i++) expect(asked[i]! - asked[i - 1]!).toBeGreaterThan(25 * DAY);
});
