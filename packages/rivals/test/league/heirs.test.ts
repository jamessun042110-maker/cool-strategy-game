import { describe, expect, it } from 'vitest';
import type { PersonId, PowerId } from '@holds/contracts';
import { CUSTOMS, customOf } from '../../src/league/customs.ts';
import { DAY } from '../play.ts';
import { headOf } from './country.ts';
import { Reign, type Likes } from './family.ts';

const WELL: PowerId = 'w:white-well', OXWAIT: PowerId = 'w:oxwait', well = headOf('white-well'), ox = headOf('oxwait');
const ulla: PersonId = 'p:ulla', bren: PersonId = 'p:bren', aunt: PersonId = 'p:aunt', cousin: PersonId = 'p:cousin';
const named = (w: Reign) => w.rows('ruler.named').map((x) => x.f.who[0]);
const likes = (...pairs: [PersonId, PersonId, number][]): Likes => (a, b) => pairs.find((p) => p[0] === a && p[1] === b)?.[2] ?? 0;

it('every people has its own custom, every ruler a house, and nobody asks for a family of yours', () => {
  const w = new Reign(), { powers } = w.s.slices.rivals, { people } = w.s.slices.court, of = new Map<string, Set<string>>();
  for (const p of Object.values(powers)) { const x = people[p.head!]!.people; of.set(x, (of.get(x) ?? new Set()).add(p.custom)); expect(CUSTOMS).toContain(customOf(p)); }
  for (const list of of.values()) expect(list.size).toBe(1);
  expect(new Set([...of.values()].flatMap((x) => [...x])).size).toBe(of.size);
  const kin = Object.values(powers).filter((p) => p.head !== 'p:you').map((p) => people[p.head!]!.kin.length);
  expect(kin.filter((n) => n > 0).length).toBeGreaterThanOrEqual(7);
  expect(people['p:you']!.kin).toEqual([]);
});

describe('when a ruler dies', () => {
  it('nobody rules until the tenth day, and then it is the eldest child who is grown', () => {
    const w = new Reign().custom(WELL, 'eldest').has(well, bren, 'child', 14).has(well, ulla, 'child', 19).has(well, aunt, 'sibling', 50).dies(well).days(5);
    expect(w.power(WELL).head).toBeNull();
    w.days(7);
    const [said] = w.rows('ruler.named');
    expect(w.power(WELL)).toMatchObject({ head: ulla });
    expect(said!.is).toEqual({ of: WELL, after: well, custom: 'custom.follows-eldest.plain' });
    expect(said!.f.where).toBe('l:white-well');
    expect(w.fact(said!.f.cause[0]!).kind).toBe('person.died');
    expect(Math.floor((said!.f.at - w.made('person.died')[0]!.at) / DAY)).toBe(10);
  });

  it('somebody keeps the seat for a child, and gives it back, or does not', () => {
    const start = (keeps: boolean): Reign => new Reign(() => 0, (who, asked) => (who === aunt && asked.verb === 'ask' && asked.by === bren ? (keeps ? 'refuses' : 'usual') : null)).custom(WELL, 'eldest').has(well, bren, 'child', 14).has(well, aunt, 'sibling', 50).dies(well).days(12);
    const w = start(false);
    expect(w.power(WELL)).toMatchObject({ head: aunt, heir: bren });
    w.days(800);
    expect(w.power(WELL)).toMatchObject({ head: bren });
    expect(w.power(WELL).council).toContain(aunt);
    const kept = start(true).days(800);
    expect(kept.power(WELL).head).toBe(aunt);
  });

  it('each custom finds somebody else', () => {
    const house = (w: Reign): Reign => w.has(well, ulla, 'child', 25).has(well, bren, 'child', 20).has(well, aunt, 'sibling', 50, { sex: 'f' }).has(aunt, cousin, 'child', 18);
    const sister = house(new Reign().custom(WELL, 'sister')).dies(well).days(12);
    expect(named(sister)).toEqual([cousin]);
    const muster = house(new Reign(likes(['p:holder-ash-hill', bren, 5], ['p:holder-five-elms', ulla, 3])).custom(WELL, 'muster'));
    for (const [at, men] of [['ash-hill', 40], ['five-elms', 60]] as const) muster.s.slices.war.bands[`b:${at}`] = { id: `b:${at}`, of: WELL, captain: `p:holder-${at}`, from: `l:${at}`, men, mounted: false, at: `l:${at}`, homeBy: null, food: 0, unpaid: 0 };
    // Forty men who like Bren weigh more than sixty who like Ulla a little, and either captain would have most of all if they liked themselves alone.
    expect(muster.inside((c) => c.mine.powers[WELL]!.custom)).toBe('custom.follows-muster.plain');
    muster.dies(well).days(12);
    expect(named(muster)).toEqual(['p:holder-five-elms']);
    const shrine = house(new Reign(likes(['p:holder-old-toll', bren, 4])).custom(WELL, 'shrine'));
    shrine.s.slices.land.places['l:old-toll']!.kind = 'shrine';
    expect(named(shrine.dies(well).days(12))).toEqual([bren]);
  });

  it('a ruler who may choose says a name before others once they are of an age to think of it', () => {
    const start = (): Reign => new Reign(likes([well, bren, 5])).custom(WELL, 'word').has(well, ulla, 'child', 25).has(well, bren, 'child', 20).has(well, aunt, 'sibling', 50).has(well, cousin, 'foster', 17);
    const w = start();
    w.s.slices.court.people[well]!.born = w.now - 50 * 360 * DAY;
    w.days(40);
    expect(w.made('named').filter((f) => f.by === well).map((f) => f.who[0])).toContain(bren);
    expect(named(w.dies(well).days(12))).toEqual([bren]);
    const silent = start();
    silent.s.slices.court.people[well]!.born = silent.now - 30 * 360 * DAY;
    expect(named(silent.days(40).dies(well).days(12))).toEqual([ulla]);
  });

  it('a realm is shared out where custom says so, each child with the places nearest to theirs', () => {
    const w = new Reign().custom(OXWAIT, 'division').has(ox, ulla, 'child', 30).has(ox, bren, 'child', 25).has(ox, cousin, 'child', 20).dies(ox).days(12);
    expect(w.power(OXWAIT).head).toBe(ulla);
    const claims = w.rows('claim.made'), all = claims.flatMap((x) => x.is.places ?? []);
    // Custom gives it to them. Nobody has asked for it.
    expect(claims.map((x) => [x.f.by, x.f.who[0]])).toEqual([[null, bren], [null, cousin]]);
    expect(new Set(all).size).toBe(all.length);
    expect(all).not.toContain('l:oxwait');
    for (const x of claims) { const p = w.power(x.is.as); expect(p).toMatchObject({ claims: OXWAIT, head: x.f.who[0], seat: x.is.places![0] }); expect(p.sewn).toBeDefined(); }
  });

  it('without any kin it is somebody of the council', () => {
    const w = new Reign().custom(WELL, 'eldest').dies(well).days(12);
    expect(w.power(WELL).head).not.toBeNull();
    expect(w.s.slices.court.people[w.power(WELL).head!]!.dead).toBeNull();
  });
});

describe('customs of single peoples', () => {
  const among = (w: Reign, id: string): Reign => { w.s.slices.land.usages.push({ people: null, id }); return w; };
  it('those who carried the bier are remembered', () => {
    const w = among(new Reign().custom(WELL, 'eldest').has(well, ulla, 'child', 25, { home: 'l:oxwait' }).has(well, bren, 'child', 20).has(well, aunt, 'sibling', 50), 'at-the-bier');
    w.s.slices.war.taken[ulla] = { by: OXWAIT, since: w.now };
    const [said] = w.dies(well).days(12).rows('ruler.named');
    expect(said!.f.who[0]).toBe(bren);
    expect(said!.f.who).toContain(aunt);
    const rode = among(new Reign().custom(WELL, 'eldest').has(well, ulla, 'child', 25, { home: 'l:far-gate' }).has(well, bren, 'child', 20), 'at-the-bier');
    expect(named(rode.dies(well).days(12))).toEqual([ulla]);
  });

  it('a place the new ruler never came to may choose again after a year', () => {
    const w = among(new Reign(likes(['p:holder-five-elms', bren, 4])).custom(WELL, 'eldest').has(well, ulla, 'child', 25).has(well, bren, 'child', 20), 'walks-bounds').dies(well).days(16);
    // Bren found a friend at once. That claim came to nothing, and a year later there is another one, for the place of this people nobody has come to. Ash Hill belongs to another people.
    expect(w.rows('claim.made').map((x) => x.is.places)).toEqual([undefined]);
    // Whoever is kept at home, for a year, goes round nowhere.
    w.s.slices.time.bodies[ulla]!.doing = { act: 'a:0', until: w.now + 380 * DAY, away: false } as never;
    w.days(390);
    expect(w.rows('claim.made').map((x) => x.is.places)).toEqual([undefined, ['l:five-elms']]);
  });
});
