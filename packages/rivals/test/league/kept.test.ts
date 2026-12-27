/** What the readers found who tried to break successions. Each fault has its case here. */
import { describe, expect, it } from 'vitest';
import type { PersonId, PowerId } from '@holds/contracts';
import { follows } from '../../src/league/customs.ts';
import { DAY, YOU } from '../play.ts';
import { choosing, headOf, turns } from './country.ts';
import { Reign, type Likes } from './family.ts';

const WELL: PowerId = 'w:white-well', OXWAIT: PowerId = 'w:oxwait', BOATS: PowerId = 'w:low-boats', well = headOf('white-well'), ox = headOf('oxwait');
const ulla: PersonId = 'p:ulla', bren: PersonId = 'p:bren', aunt: PersonId = 'p:aunt', cousin: PersonId = 'p:cousin';
const likes = (...pairs: [PersonId, PersonId, number][]): Likes => (a, b) => pairs.find((p) => p[0] === a && p[1] === b)?.[2] ?? 0;
const named = (w: Reign): PersonId[] => w.rows('ruler.named').map((x) => x.f.who[0]!);
const band = (w: Reign, of: PowerId, at: string, men: number): void => { w.s.slices.war.bands[`b:${at}`] = { id: `b:${at}`, of, captain: `p:holder-${at}`, from: `l:${at}`, men, mounted: false, at: `l:${at}`, homeBy: null, food: 0, unpaid: 0 }; };
const heads = (w: Reign): PersonId[] => Object.values(w.s.slices.rivals.powers).flatMap((p) => p.head ?? []);
const among = (w: Reign, id: string): Reign => { w.s.slices.land.usages.push({ people: null, id }); return w; };

describe('a seat that is kept for a child', () => {
  const start = (age: number, refuses: boolean, likes_: Likes = () => 0): Reign => new Reign(likes_, (who, asked) => (who === aunt && asked.by === bren && asked.verb === 'ask' ? (refuses ? 'refuses' : 'usual') : null))
    .custom(WELL, 'eldest').has(well, bren, 'child', age).has(well, aunt, 'sibling', 50);

  it('is given back however long it was kept', () => {
    const w = start(10, false).dies(well).days(12);
    expect(w.power(WELL)).toMatchObject({ head: aunt, heir: bren });
    expect(w.days(6 * 360).power(WELL)).toMatchObject({ head: bren });
  });

  it('is claimed when it is not given back, long after the naming', () => {
    const w = start(14, true, likes(['p:holder-five-elms', bren, 5])).dies(well).days(12 + 2 * 360 + 30);
    expect(w.power(WELL).head).toBe(aunt);
    expect(w.rows('claim.made').map((x) => x.f.by)).toEqual([bren]);
  });

  it('is kept by somebody else if the first one dies, and never goes to the children of whoever kept it', () => {
    const w = start(14, false).has(aunt, cousin, 'child', 20).dies(well).days(60).dies(aunt).days(12), [, next] = w.rows('ruler.named');
    expect(next!.is.after).toBe(aunt);
    expect(w.power(WELL).heir).toBe(bren);
    expect(w.days(2 * 360).power(WELL).head).toBe(bren);
    expect(new Set(heads(w)).size).toBe(heads(w).length);
  });

  it('is kept for the next child if the first one dies', () => {
    const w = start(14, false).has(well, cousin, 'child', 12).dies(well).days(20).dies(bren).days(5);
    expect(w.power(WELL)).toMatchObject({ head: aunt, heir: cousin });
    expect(w.days(4 * 360 + 30).rows('ruler.named').map((x) => x.f.who[0])).toEqual([aunt, cousin]);
  });

  it('is kept even if there is nobody of the house to do it', () => {
    const w = new Reign().custom(WELL, 'eldest').has(well, bren, 'child', 9);
    w.power(WELL).council = [];
    expect(w.dies(well).days(12).power(WELL)).toMatchObject({ heir: bren });
    expect(w.power(WELL).head).not.toBe(bren);
  });
});

describe('a name said before others', () => {
  const start = (): Reign => new Reign(likes([well, bren, 5])).custom(WELL, 'word').has(well, ulla, 'child', 25).has(well, bren, 'child', 20);
  const there = (w: Reign, but: PersonId): PersonId[] => (Object.keys(w.s.slices.time.bodies) as PersonId[]).filter((x) => x !== well && x !== but && w.s.slices.court.people[x] && w.s.slices.time.bodies[x]!.at === 'l:white-well');
  const says = (w: Reign, who: PersonId): Reign => w.soon({ at: w.now + 1, to: 'rivals', what: 'test.acts', data: { by: well, verb: 'name', to: [who], venue: 'hall', at: 'l:white-well', before: there(w, who), about: WELL, say: null, give: [], want: [], until: null } });

  it('is what everybody expects from then on, and is not forgotten while two of them live', () => {
    const w = says(start(), bren).days(2);
    expect(w.power(WELL).heir).toBe(bren);
    expect(named(w.days(2400).dies(well).days(12))).toEqual([bren]);
  });

  it('is worth nothing when fewer than two of those who heard it live', () => {
    const w = says(start(), bren).days(2), heard = w.made('named')[0]!.seenBy.filter((x) => x !== well && x !== bren && x !== ulla);
    expect(heard.length).toBeGreaterThan(2);
    for (const x of heard) w.s.slices.court.people[x]!.dead = w.now;
    expect(named(w.dies(well).days(12))).toEqual([ulla]);
  });

  it('does not put a child on the seat without somebody who keeps it', () => {
    const w = says(start().has(well, cousin, 'child', 9), cousin).days(2).dies(well).days(12);
    expect(w.power(WELL)).toMatchObject({ heir: cousin });
    expect(w.power(WELL).head).not.toBe(cousin);
  });
});

describe('at the bier', () => {
  it('whoever is not there is passed over, and only where that is the custom', () => {
    const start = (): Reign => { const w = new Reign().custom(WELL, 'eldest').has(well, ulla, 'child', 25, { home: 'l:oxwait' }).has(well, bren, 'child', 20); w.s.slices.time.bodies[ulla]!.doing = { act: 'a:0', until: w.now + 60 * DAY, away: true } as never; return w; };
    expect(named(start().dies(well).days(12))).toEqual([ulla]);
    expect(named(among(start(), 'at-the-bier').dies(well).days(12))).toEqual([bren]);
  });

  it('a captain whom the others would choose rides there like the kin', () => {
    const w = among(new Reign().custom(OXWAIT, 'muster').has(ox, ulla, 'child', 25), 'at-the-bier');
    band(w, OXWAIT, 'tall-barns', 200);
    expect(named(w.dies(ox).days(12))).toEqual(['p:holder-tall-barns']);
  });
});

it('a new ruler goes round where that is the custom, and nobody can say they never came', () => {
  const start = (id: string): Reign => among(new Reign(likes(['p:holder-tall-barns', bren, 3])).custom(OXWAIT, 'eldest').has(ox, ulla, 'child', 30).has(ox, bren, 'child', 25, { home: 'l:tall-barns' }), id).dies(ox).days(100);
  const w = start('walks-bounds'), been = new Set(w.made('came').filter((f) => f.by === ulla).map((f) => f.where));
  expect([...been].sort()).toEqual(['l:long-marsh', 'l:mill-end', 'l:nine-kilns', 'l:oxwait', 'l:sallow-weir', 'l:tall-barns']);
  expect(w.s.slices.time.bodies[ulla]!.at).toBe('l:oxwait');
  expect(w.days(300).rows('claim.made').filter((x) => x.is.places)).toEqual([]);
  expect(start('none').made('came').filter((f) => f.by === ulla)).toEqual([]);
});

it('an heir who rules beside somebody for a year calls no league, except against an attacker', () => {
  const start = (id: string): Reign => among(new Reign(() => 0, () => 'stalls').custom(WELL, 'eldest').has(well, ulla, 'child', 30), id).dies(well).days(20);
  const asked = (w: Reign): number => w.calls(WELL, 'w:grey-stairs').days(6).made('asked').filter((f) => f.by === ulla).length;
  expect(asked(start('none'))).toBeGreaterThan(0);
  expect(asked(start('year-of-two'))).toBe(0);
  expect(asked(start('year-of-two').soon(turns(21 * DAY, 'l:ash-hill', 'w:grey-stairs')).days(20))).toBeGreaterThan(0);
  expect(asked(start('year-of-two').days(365))).toBeGreaterThan(0);
});

describe('somebody who could have been named', () => {
  it('can be a captain without any kin', () => {
    const w = new Reign(likes(['p:holder-nine-kilns', 'p:holder-mill-end', 5])).custom(OXWAIT, 'muster');
    for (const b of Object.values(w.s.slices.war.bands)) if (b.of === OXWAIT) delete w.s.slices.war.bands[b.id];
    band(w, OXWAIT, 'tall-barns', 60); band(w, OXWAIT, 'mill-end', 50);
    w.dies(ox).days(30);
    expect(named(w)).toEqual(['p:holder-tall-barns']);
    expect(w.rows('claim.made').map((x) => x.f.by)).toEqual(['p:holder-mill-end']);
  });

  it('is named when the one who was preferred dies, whatever they have claimed since, and nobody rules two powers', () => {
    const w = new Reign(likes(['p:holder-tall-barns', bren, 3])).custom(OXWAIT, 'eldest').has(ox, ulla, 'child', 30).has(ox, bren, 'child', 25).dies(ox).days(17);
    expect(w.rows('claim.made')).toHaveLength(1);
    expect(named(w.dies(ulla).days(12))).toEqual([ulla, bren]);
    expect(heads(w).filter((x) => x === bren)).toHaveLength(1);
    expect(w.days(60).power(OXWAIT).head).toBe(bren);
  });

  it('says nothing before they have heard who was named, and has no rider to send', () => {
    const w = new Reign(likes(['p:holder-tall-barns', bren, 3])).custom(OXWAIT, 'eldest').has(ox, ulla, 'child', 30).has(ox, bren, 'child', 25, { home: 'l:salt-pans' }).dies(ox).days(90), [claim] = w.rows('claim.made'), said = w.fact(claim!.f.cause[0]!);
    expect(w.s.slices.court.heard[bren]!.find((h) => h.fact === w.rows('ruler.named')[0]!.f.id)!.at).toBeLessThan(said.at);
    expect(said.act).toMatchObject({ verb: 'tell', venue: 'table', at: 'l:tall-barns' });
  });

  it('rides to their share when they hear of it, and not before', () => {
    const w = new Reign().custom(OXWAIT, 'division').has(ox, ulla, 'child', 30).has(ox, bren, 'child', 25, { home: 'l:salt-pans' }).dies(ox).days(11);
    expect(w.rows('claim.made').map((x) => x.f.who[0])).toEqual([bren]);
    expect(w.s.slices.time.bodies[bren]!.at).toBe('l:salt-pans');
    expect(w.days(40).s.slices.time.bodies[bren]!.at).toBe(w.rows('claim.made')[0]!.is.places![0]);
  });
});

it('a realm falls apart where custom divides it, with nobody lifting a hand', () => {
  const w = new Reign(() => 0, () => null, 1, choosing).custom(OXWAIT, 'division').has(ox, ulla, 'child', 30).has(ox, bren, 'child', 25).dies(ox).days(80), [claim] = w.rows('claim.made');
  const of = (id: PowerId): string[] => Object.values(w.s.slices.land.places).filter((p) => p.answersTo === id).map((p) => p.id).sort();
  expect(of(claim!.is.as)).toEqual([...claim!.is.places!].sort());
  expect(of(OXWAIT)).toHaveLength(6 - claim!.is.places!.length);
  expect(w.power(claim!.is.as)).toMatchObject({ head: bren });
  expect(w.power(claim!.is.as).claims).toBeUndefined();
});

describe('a realm that was won by a claim', () => {
  const won = (): Reign => {
    const w = new Reign(likes(['p:holder-tall-barns', bren, 3])).custom(OXWAIT, 'eldest').has(ox, ulla, 'child', 30).has(ox, bren, 'child', 25).dies(ox).days(20), { as } = w.rows('claim.made')[0]!.is;
    for (const x of ['tall-barns', 'mill-end', 'nine-kilns']) w.soon(turns(w.now + 1, `l:${x}`, as));
    return w.days(45);
  };
  it('is a realm like any other, with a council, and somebody follows', () => {
    const w = won(), { as } = w.rows('claim.made')[0]!.is;
    expect(w.power(as)).toMatchObject({ head: bren, council: ['p:holder-mill-end', 'p:holder-nine-kilns', 'p:holder-tall-barns'] });
    expect(w.power(as).heir).not.toBeNull();
    w.dies(bren).days(12);
    expect(w.power(as).head).not.toBeNull();
  });

  it('is not lost because another claim comes to nothing', () => {
    const w = won(), { as } = w.rows('claim.made')[0]!.is;
    w.dies(ulla).days(80);
    expect(w.power(as).claims).toBeUndefined();
    expect(heads(w)).toContain(bren);
  });
});

describe('whoever has lost everything', () => {
  const HOLLOW: PowerId = 'w:hollow-way', hollow = headOf('hollow-way');
  const start = (): Reign => new Reign(() => 0, (who, asked) => (asked.by === hollow || asked.by === ulla ? 'usual' : null)).custom('w:hollow-way', 'eldest').has(hollow, ulla, 'child', 30).days(1);
  const falls = (w: Reign, at = 'hollow-way', to: PowerId = OXWAIT): Reign => w.soon(turns(w.now + 1, `l:${at}`, to));
  it('rides when they are let go, if they were a prisoner on that day', () => {
    const w = start();
    w.s.slices.war.taken[hollow] = { by: OXWAIT, since: w.now };
    falls(w).days(30);
    expect(w.made('asked').filter((f) => f.by === hollow)).toEqual([]);
    delete w.s.slices.war.taken[hollow];
    w.days(40);
    expect(w.power(HOLLOW).seat).not.toBe('l:hollow-way');
  });

  it('leaves it to their child, if it falls before they are buried', () => {
    const w = falls(start().dies(hollow).days(5)).days(40);
    expect(w.power(HOLLOW)).toMatchObject({ head: ulla });
    expect(w.power(HOLLOW).seat).not.toBe('l:hollow-way');
  });

  it('rides on when their host loses the town, and is at home again when they have one', () => {
    const w = falls(start()).days(30), host = w.power(HOLLOW).seat;
    falls(w, host.slice(2)).days(40);
    expect(w.power(HOLLOW).seat).not.toBe(host);
    falls(w, 'hollow-way', HOLLOW).days(2);
    expect(w.power(HOLLOW)).toMatchObject({ head: hollow, seat: 'l:hollow-way' });
  });
});

describe('a people that has never had a place', () => {
  it('has rulers like any other, and is no guest in anybody\'s house', () => {
    const w = new Reign(() => 0, () => 'usual'), boats = headOf('low-boats');
    w.soon({ at: w.now + 1, to: 'rivals', what: 'test.acts', data: { by: boats, verb: 'go', to: [], venue: 'road', at: 'l:two-ovens', before: [], about: null, say: null, give: [], want: [], until: null } }).days(20);
    expect(w.s.slices.time.bodies[boats]!.at).toBe('l:two-ovens');
    expect(w.power(BOATS).seat).toBe('l:black-spring');
    expect(w.dies(boats).days(12).power(BOATS).head).not.toBeNull();
  });
});

it('you take somebody in by a promise about what they asked', () => {
  const hollow = headOf('hollow-way'), w = new Reign(likes([hollow, YOU, 9])).days(1);
  w.soon(turns(w.now + 1, 'l:hollow-way', OXWAIT)).days(12);
  const [asked] = w.made('asked').filter((f) => f.by === hollow && f.who.includes(YOU));
  expect(w.s.slices.time.bodies[hollow]!.at).toBe('l:two-ovens');
  w.do('promise', { venue: 'table', to: [hollow], about: asked!.id });
  expect(w.days(60).power('w:hollow-way')).toMatchObject({ head: hollow, seat: 'l:two-ovens' });
});

it('your own power is no exception', () => {
  // Whether the story goes on after you is for others to say. If it does, this is who follows.
  const w = new Reign().has(YOU, ulla, 'child', 25);
  expect(w.inside((c) => follows(c, c.mine.powers['w:you']!, YOU).heir)).toBe(ulla);
});
