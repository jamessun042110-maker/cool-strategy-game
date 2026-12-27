import { expect, it } from 'vitest';
import type { Fact, FactId, FactKind, PowerId } from '@holds/contracts';
import type { C } from '../../src/half.ts';
import { rated, threats, type Threat } from '../../src/league/threat.ts';
import type { Half } from '../../src/half.ts';
import { league } from '../../src/league/index.ts';
import { DAY, withRulers } from '../play.ts';
import { country, headOf, turns } from './country.ts';
import { court } from './court.ts';
import { Country, mindful } from './play.ts';

const GREY: PowerId = 'w:grey-stairs', WELL: PowerId = 'w:white-well', HOLLOW: PowerId = 'w:hollow-way', OXWAIT: PowerId = 'w:oxwait', well = headOf('white-well'), hollow = headOf('hollow-way');

/** Asks what a ruler fears on the day when the due comes, inside the rules, as the ruler's own turn would. */
function fears(w: Country, who: PowerId): Threat[] {
  let found: Threat[] = [];
  const spy: Half = { due: (d, c) => { if (d.what === 'test.fear') found = rated(c, c.mine.powers[who]!, c.view(c.mine.powers[who]!.head!)); return { mine: c.mine, facts: [], dues: [], acts: [] }; } };
  const k = withRulers({ instead: { land: country, court, mind: mindful(() => null) } }, { plan: spy, league });
  const again = Object.assign(Object.create(Country.prototype) as Country, { k, s: w.s });
  again.soon({ at: w.now + 1, to: 'rivals', what: 'test.fear', data: null }).until(w.now + 2);
  return found;
}
const size = (list: Threat[], of: PowerId): Threat => list.find((t) => t.of === of)!;
/** Something that happened, known to these people. */
function happened<K extends FactKind>(w: Country, kind: K, more: Partial<Fact>, ...know: Fact['seenBy']): FactId {
  const id: FactId = `f:test-${Object.keys(w.s.facts).length}`, f = { id, kind, at: w.now - DAY, where: null, by: null, who: [], act: null, charges: [], cause: [], seenBy: know, data: null, ...more } as Fact;
  w.s.facts[id] = f;
  for (const ref of [f.by, ...f.who, f.where, ...Object.values(f.data ?? {})]) if (typeof ref === 'string' && ref.includes(':')) (w.s.about[ref as 'p:x'] ??= []).push(id);
  return id;
}

it('nobody is feared for their size alone', () => {
  const w = new Country(), list = fears(w, WELL);
  expect(list[0]).toMatchObject({ of: GREY, parts: [2, 0, 0, 0] });
  expect(list.every((t) => t.size < 8)).toBe(true);
  expect(size(list, OXWAIT).parts[0]).toBe(0);
});

it('a ruler who unseats others and breaks words is, and the reasons are facts they know of', () => {
  const w = new Country();
  w.soon(turns(w.now + DAY, 'l:hollow-way', OXWAIT)).days(12);
  const lie = happened(w, 'vow.broken', { by: headOf('oxwait'), data: { vow: 'v:1' } }, hollow, headOf('low-ferry'));
  const ferry = fears(w, 'w:low-ferry'), of = size(ferry, OXWAIT);
  expect(of.parts).toEqual([3, 2, 1, 0]);
  expect(of.rests).toContain(lie);
  expect(of.rests.map((id) => w.fact(id).kind)).toContain('place.joined');
  // Far away nobody has heard of the lie, and their men are no danger there.
  expect(size(fears(w, WELL), OXWAIT).parts[2]).toBe(0);
});

it('a false report makes a false enemy', () => {
  const w = new Country(), before = size(fears(w, WELL), GREY).size;
  // The deed never happened as they were told. They have it from somebody, so they count it.
  happened(w, 'vow.broken', { by: headOf('grey-stairs'), data: { vow: 'v:2' } }, well);
  expect(size(fears(w, WELL), GREY).size).toBeGreaterThan(before);
  expect(size(fears(w, HOLLOW), GREY).parts[2]).toBe(0);
});

it('a threat begins at eight, and is counted twice where they listen most', () => {
  const w = new Country();
  const grey = headOf('grey-stairs');
  for (let i = 0; i < 3; i++) happened(w, 'vow.broken', { by: grey, data: { vow: `v:${i}` } }, well);
  expect(fears(w, WELL)[0]).toMatchObject({ of: GREY, parts: [2, 0, 3, 0], size: 5 });
  const hears = (fn: string): C => ({ ask: { mind: { manner: () => ({ fn }) }, court: { knows: () => null }, land: { travel: () => ({ minutes: DAY, via: [] }) } }, s: w.s }) as unknown as C;
  const list = (fn: string): Threat[] => threats(hears(fn), w.s.slices.rivals.powers[WELL]!, w.view(well));
  expect(list('L')).toMatchObject([{ of: GREY, size: 8 }]);
  expect(list('T')).toEqual([]);
});
