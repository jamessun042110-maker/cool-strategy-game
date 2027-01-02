/** Twenty reigns as somebody would send them: played with pauses and wrong turns, written to a file, and read by somebody else. */
import { describe, expect, it } from 'vitest';
import type { Act, Save } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { diceOf, open, saveOf, whole } from '@holds/whole';
import { anything } from '@holds/whole/robot';

const fresh = (): ReturnType<typeof whole> => whole(content);
function sent(seed: number): string {
  const k = fresh(), dice = diceOf(seed), setup = { first: seed % 2 === 0, lastNight: [], rivals: (seed % 3) as 0 | 1 | 2 }, acts: Act[] = [];
  let s = k.begin(seed, setup), shot: Save['snapshot'];
  for (let i = 0; i < 60 && !s.slices.chronicle.end; i++) {
    const days = k.run(s, anything.choose(k.view(s, s.slices.court.leader), diceOf(100 * seed + i)));
    let day = days.next(false);
    while (!day.done) day = days.next(dice.chance(200, 'stop', String(i), String(s.slices.time.now)));
    s = day.value.state;
    acts.push(day.value.act);
    if (i === 30) shot = saveOf(k, { build: 'then', seed, setup, acts }, s, true).snapshot;
  }
  return JSON.stringify({ ...saveOf(k, { build: 'then', seed, setup, acts }, s), ...(shot ? { snapshot: shot } : {}) });
}

describe('a reign somebody sent', () => {
  it.each(Array.from({ length: 20 }, (_, i) => i + 1))('number %i comes to the same moment, from its first act and from its snapshot', (seed) => {
    const file = sent(seed), k = fresh();
    expect(open(k, JSON.parse(file) as Save, false).same).toBe(true);
    const late = open(k, JSON.parse(file) as Save);
    expect([late.same, late.from]).toEqual([true, 31]);
  }, 30_000);
});
