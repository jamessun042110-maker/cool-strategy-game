/** Replay, tried on a kernel made up for it: its whole world is a number that every act changes. */
import { expect, it } from 'vitest';
import type { Act, Kernel, Save, State, View } from '@holds/contracts';
import { again, find, moment } from '../src/again.ts';
import { view as night } from '@holds/contracts/canned/night-map';

const act = (words: string): Act => ({ by: 'p:you', verb: 'name', to: [], venue: 'hall', at: 'l:a', before: [], about: null, say: null, give: [], want: [], until: null, words });
/** `turn` is what the rules multiply by. Another number is another build. */
const kernel = (turn: number): Kernel => {
  const n = (s: State) => s.seed;
  return {
    begin: (seed) => ({ v: 1, seed, slices: { court: { leader: 'p:you' } }, facts: {}, about: {}, ext: {} }) as unknown as State,
    play: (s, a) => {
      if (a.words === 'break') { s.seed = -1; throw new Error('no such bridge'); }
      s.seed = (n(s) * turn + a.words!.length) % 1_000_003;
      return { state: s, happened: [], act: a };
    },
    run: () => { throw new Error('not here'); },
    view: (s) => ({ ...night, now: n(s) }) as View,
    ledger: () => [],
    book: () => ({ entries: [], more: false }),
    hash: (s) => `h${n(s)}`,
  };
};
const played = (k: Kernel, acts: Act[], cut?: number): Save => {
  const setup = { first: true, lastNight: [], rivals: 0 } as const;
  let s = k.begin(7, { ...setup, lastNight: [] });
  let snapshot: Save['snapshot'];
  acts.forEach((a, i) => { if (i === cut) snapshot = { after: i, state: structuredClone(s) }; s = k.play(s, a).state; });
  return { build: 'x', seed: 7, setup: { ...setup, lastNight: [] }, acts, hash: k.hash(s), ...(snapshot && { snapshot }) };
};
const acts = ['go', 'see him', 'promise bread', 'wait'].map(act);

it('gives the same moment with the same rules', () => {
  const save = played(kernel(31), acts);
  const got = again(kernel(31), { save, tried: null });
  expect(got).toMatchObject({ how: 'same', acts: 4, from: 'the beginning', hash: save.hash });
  expect(got.view?.now).toBe(Number(save.hash.slice(1)));
});

it('says so when the rules have changed, and goes on from midwinter if that still fits', () => {
  expect(again(kernel(33), { save: played(kernel(31), acts), tried: null }).how).toBe('other');
  const save = played(kernel(31), acts, 2);
  // A build that differs only in how a reign begins.
  const other: Kernel = { ...kernel(31), begin: (seed, setup) => kernel(31).begin(seed + 1, setup) };
  expect(again(other, { save, tried: null })).toMatchObject({ how: 'same', from: 'midwinter', acts: 4 });
  // The snapshot in the save is not used up.
  expect(again(other, { save, tried: null }).how).toBe('same');
});

it('finds the act that broke, whether the page had kept it or not', () => {
  const good = played(kernel(31), acts.slice(0, 2));
  const inside = again(kernel(31), { save: { ...good, acts: [...good.acts, act('break'), act('wait')] }, tried: null });
  expect(inside).toMatchObject({ how: 'broke', broke: { nth: 2 }, acts: 2 });
  expect(inside.view?.now).toBe(Number(good.hash.slice(1)));
  const after = again(kernel(31), { save: good, tried: act('break') });
  expect(after).toMatchObject({ how: 'broke', hash: good.hash, broke: { nth: 2 } });
  expect(after.broke?.error).toContain('no such bridge');
  expect(after.view?.now).toBe(Number(good.hash.slice(1)));
});

it('takes a report of play, a report of the page and a bare reign', () => {
  const save = played(kernel(31), acts);
  const page = { report: 1, said: 'x', save, clicks: [] };
  expect(find({ play: 1, page }).save).toBe(save);
  expect(find(page).save).toBe(save);
  expect(find(save).save).toBe(save);
  expect(() => find({ play: 1, page: null, why: 'The page has no Report.' })).toThrow('The page has no Report.');
  expect(() => find({ a: 1 })).toThrow('neither');
});

it('puts a moment into words for a maker', () => {
  const text = moment(night);
  expect(text).toContain('Eelford, day 1 of month 1, year 1, 22:05');
  expect(text).toContain('see Oddoc');
  expect(text).toContain('go (blocked)');
  expect(text).toContain('the cellar: "The ferrymen have caught a stranger');
});
