import { expect, it } from 'vitest';
import type { FactId } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { copy, open, PARTS, saveOf, whole } from '@holds/whole';
import { begun, DAY, Reign, SETUP, stubbed, YOU } from './play.ts';

const k = stubbed();

it('a saved reign opens as the same world, played again or from its picture', () => {
  const r = new Reign(k, 2).random(250), of = { build: 'test', seed: 2, setup: { ...SETUP, lastNight: [] }, acts: r.acts };
  const save = copy(saveOf(k, of, r.s)), shot = copy(saveOf(k, of, r.s, true));
  expect(open(k, save)).toMatchObject({ same: true, from: 0 });
  expect(open(k, shot)).toMatchObject({ same: true, from: r.acts.length });
  expect(open(k, shot, false).same).toBe(true);
  expect(open(k, { ...save, hash: '0' }).same).toBe(false);
});

it('a world read back from a file goes on like the one that was never saved', () => {
  const r = new Reign(k, 4).random(120), again = new Reign(k, 4, copy(r.s));
  for (let i = 0; i < 6; i++) { r.random(40, 100 + i); again.random(40, 100 + i); }
  expect(k.hash(again.s)).toBe(k.hash(r.s));
});

it('looking changes nothing', () => {
  const r = new Reign(k, 9).random(60), before = k.hash(r.s);
  for (const who of Object.keys(r.s.slices.court.people)) k.view(r.s, who as typeof YOU);
  k.ledger(r.s, YOU);
  expect(k.hash(r.s)).toBe(before);
});

it('a whole reign ends with the death of its leader, and thirty more years can be watched', () => {
  const r = new Reign(k, 3).random(5000);
  expect(r.view.scene.kind).toBe('end');
  expect(new Set(r.view.can.map((f) => f.verb))).toEqual(new Set(['wait']));
  const last = r.now, years = r.form('wait').untils!.at(-1) as number;
  expect(years - last).toBe(30 * 360 * DAY);
  r.wait(years);
  expect(r.now).toBe(years);
}, 60_000);

it('what nobody holds on to is forgotten after three years, and nothing points to it any more', () => {
  const r = new Reign(k, 6);
  for (let i = 0; i < 4000 && r.now < 5 * 360 * DAY; i++) r.random(1, i);
  const early = Object.values(r.s.facts).filter((f) => f!.at < 360 * DAY).length, all = Object.keys(r.s.facts).length;
  expect(early).toBeLessThan(all / 10);
  for (const [ref, ids] of Object.entries(r.s.about)) for (const id of ids!) expect(r.s.facts[id as FactId], `${ref} names ${id}`).toBeDefined();
}, 60_000);

it('every part can be taken out alone, and what is left still plays', () => {
  for (const name of PARTS) {
    const one = whole(content, [name]);
    expect(one.view(begun(one), YOU).can.length, name).toBeGreaterThan(5);
  }
});
