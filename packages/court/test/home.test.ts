/** Whoever was sent out is home again when it is done. */
import { expect, it } from 'vitest';
import type { PersonId, PlaceId } from '@holds/contracts';
import { answering, DAY, placeOf, PLAINLY, Reign, SEAT, stubbed, YOU } from './play.ts';

const STEWARD: PersonId = 'p:steward', PRIEST: PersonId = 'p:priest', THERE: PlaceId = 'l:thin-acre', yes = answering(() => 'as-you-would');
const sent = (r: Reign, who: PersonId, aim: 'find-out' | 'guard'): void => { r.do('order', { to: [who], about: THERE, say: { ...PLAINLY, aim, about: THERE, at: THERE } }); };

it('goes home when there is nothing left to do, and stays where somebody told them to stand guard', () => {
  const r = new Reign(stubbed({ mind: yes }), 1);
  sent(r, STEWARD, 'find-out');
  sent(r, PRIEST, 'guard');
  const facts = r.until(r.now + 30 * DAY);
  expect(facts.some((f) => f.kind === 'came' && f.by === STEWARD && f.where === THERE)).toBe(true);
  expect(placeOf(STEWARD, r.s)).toBe(SEAT);
  expect(placeOf(PRIEST, r.s)).toBe(THERE);
  expect(facts.some((f) => f.kind === 'order.done' && f.by === STEWARD && r.knows(YOU, f.id))).toBe(true);
});
it('goes home by themselves if nobody thinks of them any more', () => {
  const r = new Reign(stubbed({ mind: yes }), 1);
  r.s = JSON.parse(JSON.stringify(r.s)) as typeof r.s;
  r.s.slices.time.bodies[STEWARD]!.at = THERE;
  r.until(r.now + 20 * DAY);
  expect(placeOf(STEWARD, r.s)).toBe(SEAT);
});
