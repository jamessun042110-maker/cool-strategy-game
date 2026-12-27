/** What can be seen and heard of somebody: docs/plan/people.md, section 17. */
import { describe, expect, it } from 'vitest';
import type { Bearing, Code, Meeting, Venue } from '@holds/contracts';
import { bearing, manner } from '../src/person/show.ts';
import { goal, World, YOU } from './world.ts';

const NEAR: Code = 'ESE-DHCN';
/** Somebody who has lived under the leader's roof for years. */
function somebody(code: Code, load = 0, life: Parameters<World['person']>[3] = {}): World {
  const w = new World();
  w.person('p:one', code, { home: 'l:ferry/house' }, life);
  w.s.slices.court.people[YOU]!.home = 'l:ferry/house';
  w.s.slices.mind.pairs['p:one|p:you'] = { since: -2000 * 1440, hardship: 'f:flood', flipsAt: 40, parts: 0 };
  w.s.slices.mind.inner['p:one'] = { load, started: 0, fuel: 1, sore: 0, eased: 0, mood: null };
  return w;
}
const sits = (w: World, venue: Venue): Bearing => bearing(w.kit, 'p:one', venue, w.s);

describe('how somebody speaks', () => {
  it('the first letter in the hall, the second up close, none in a letter', () => {
    const w = somebody(NEAR);
    expect((['hall', 'table', 'road', 'letter'] as const).map((v) => manner('p:one', v, w.s).letter)).toEqual(['D', 'H', 'H', null]);
  });
  it('reaches for the strained function, and from load 7 for its own ground', () => {
    expect(manner('p:one', 'hall', somebody('ILE-CDHN').s)).toMatchObject({ fn: 'P', pull: null, state: 'steady', speaks: { reachesFor: ['I', 'P'], never: 'R' } });
    expect(manner('p:one', 'hall', somebody('ILE-CDHN-T').s)).toMatchObject({ fn: 'T', pull: 'T' });
    expect(manner('p:one', 'hall', somebody('ILE-CDHN-T', 8).s)).toMatchObject({ fn: 'L', letter: null, state: 'bare', speaks: { words: [1, 8], directness: 3 } });
    expect(manner('p:one', 'hall', somebody('ILE-CDHN', 10).s).state).toBe('broken');
  });
});

describe('how somebody sits', () => {
  it('has a posture by letter and distance, and none once the letters are gone', () => {
    expect([sits(somebody(NEAR), 'hall').habit, sits(somebody(NEAR), 'table').habit]).toEqual(['square', 'cup-in-hands']);
    expect(sits(somebody(NEAR, 7), 'hall').habit).toBeUndefined();
  });
  it('shows load at four, five or eight, by letter', () => {
    const tired = (code: Code, load: number, v: Venue = 'hall'): number => sits(somebody(code, load), v).tired;
    expect([tired('ESE-DHCN', 3), tired('ESE-DHCN', 4), tired('ESE-CHDN', 4), tired('ESE-HDCN', 4), tired('ESE-HDCN', 5)]).toEqual([0, 1, 1, 0, 1]);
    expect([tired('ESE-NHDC', 6), tired('ESE-NHDC', 7), tired('ESE-NHDC', 8), tired('ESE-DHCN', 7), tired('ESE-NHDC', 10)]).toEqual([0, 0, 2, 2, 3]);
  });
  it('slumps and hides their face only among those who are near', () => {
    expect([sits(somebody(NEAR, 8), 'table').pose, sits(somebody(NEAR, 10), 'table').pose]).toEqual(['slumped', 'face-in-hands']);
    expect(['slumped', 'face-in-hands']).not.toContain(sits(somebody(NEAR, 8), 'hall').pose);
  });
  it('looks at the door with one breath of patience left, and for no other reason', () => {
    const w = somebody(NEAR);
    w.s.slices.affairs.meeting = { venue: 'hall', at: 'l:ferry', who: [YOU, 'p:one'], breath: 5, patience: { 'p:one': 1 }, said: [], opened: true } satisfies Meeting;
    expect(sits(w, 'hall').pose).toBe('looking-at-door');
  });
  it('turns away from an open injury at the table, and only sets the jaw in the hall', () => {
    const w = somebody(NEAR), f = w.does('judge', ['p:one'], { want: [goal('loses', 'p:one', 's:silver', 20)] }, 'judged');
    w.reads('p:one', f);
    w.now += 30 * 1440;
    w.s.slices.mind.stances['p:one']![0]!.injuries = [{ fact: f.id, repairedBy: null }];
    expect([sits(w, 'table').pose, sits(w, 'hall').pose]).toEqual(['turned-away', 'jaw-set']);
  });
  it('is quiet when nothing has happened', () => {
    expect([sits(somebody(NEAR), 'hall').pose, sits(somebody(NEAR), 'table').pose]).toEqual(['still', 'hands-busy']);
  });
});
