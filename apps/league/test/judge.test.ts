/** Somebody plays a reign on the screen. What it is worth is found out from the report alone. */
import { expect, it } from 'vitest';
import { campaign, held, isOver, playerCalled, world } from '@holds/robots';
import { content } from '@holds/contracts/content';
import { copy, saveOf, whole } from '@holds/whole';
import { judged, saveIn, standsAt } from '../src/judge.ts';

const w = world(5), k = whole(content, [], { silent: true }), { s, acts } = campaign(k, { world: w, who: await playerCalled('attentive'), days: 60 });
const save = saveOf(k, { build: 'x', ...w, acts }, s);

it('finds the reign in a report of the page, in one of play, and in a bare copy', () => {
  for (const x of [save, { report: 1, save, said: 'odd' }, { play: 1, page: { report: 1, save } }]) expect(saveIn(JSON.stringify(x))).toEqual(save);
  expect(() => saveIn(JSON.stringify({ play: 1, page: null }))).toThrow('no reign');
});
it('says on which day the reign stands, and whether these rules still make the same of it', () => {
  expect(standsAt(save)).toEqual({ day: Math.floor(s.slices.time.now / 1440), same: true, over: false });
  expect(standsAt({ ...save, hash: 'another' }).same).toBe(false);
});
it('looks at everybody on the same day, and plays the rest of a reign that was put down as one who does nothing', async () => {
  const day = standsAt(save).day, mine = await judged({ save, who: null, day, years: 2 }), { places, households } = held(s);
  expect(mine).toMatchObject({ who: 'this reign', day, then: { places, households } });
  const rest = campaign(k, { world: w, who: await playerCalled('idle'), from: { s: copy(s), acts, at: [] }, after: 2 }).s;
  expect(isOver(rest)).toBe(true);
  expect(mine.after).toMatchObject({ households: held(rest).households });
}, 60_000);
