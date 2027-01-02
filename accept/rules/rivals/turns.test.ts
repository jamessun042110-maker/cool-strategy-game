/** When a ruler sits down to think. Rivals 11: once a season, each on a day of their own, and at once on certain news, but never more often than every twenty days. */
import { expect } from 'vitest';
import type { NewFact, PowerId } from '@holds/contracts';
import { captainOf, count, event, happens, once, proof, rulerAt, RULED, seat, seeds, Stage } from './stage.ts';

const lived = once((seed: number) => new Stage({ seed }).until(720));
const turns = (): { w: PowerId; days: number[] }[] => seeds(2).flatMap((seed) => RULED.map((w) => ({ w, days: lived(seed).turns(w) })));

// Rivals 11: one turn a season, and the id decides on which day. Nobody on this ground lives more than nine days from anybody else.
proof('every ruler thinks about the map in every season, and they do not all do so on the same day', () => {
  for (const { w, days } of turns()) for (const from of [0, 360]) {
    expect(count(days, (d) => d >= from && d < from + 360), `${w} in the year from day ${from}`).toBeGreaterThanOrEqual(3);
  }
  for (const seed of seeds(2)) expect(new Set(RULED.map((w) => lived(seed).turns(w)[0])).size, 'the whole map moves at once').toBeGreaterThanOrEqual(3);
});

// Rivals 11: 20 days at least between two turns, and no more than eight in a year.
proof('nobody thinks twice in twenty days, or more than eight times a year', () => {
  for (const { w, days } of turns()) {
    expect(days.length, `${w} never thinks`).toBeGreaterThan(0);
    days.forEach((d, i) => { if (i > 0) expect(d - days[i - 1]!, `${w} on day ${d}`).toBeGreaterThanOrEqual(19); });
    for (const d of days) expect(count(days, (e) => e >= d && e < d + 360), `${w} from day ${d} on`).toBeLessThanOrEqual(8);
  }
});

/** Something reaches a ruler alone, on a day far from any other turn, and the ruler has not used up the turns of a year. Do they think again within two days? */
function wakes(what: string, news: (w: PowerId, other: PowerId) => NewFact): void {
  let tried = 0;
  for (const seed of seeds(2)) {
    const before = new Stage({ seed }).until(130), after = before.twin().until(230);
    for (const w of RULED) {
      const days = [...before.turns(w), ...after.turns(w)], other: PowerId = w === 'w:kettle' ? 'w:saltby' : 'w:kettle';
      const free = seeds(80).map((i) => 131 + i).find((d) => days.length > 0 && days.every((t) => t <= d - 22 || t >= d + 12));
      if (!free || count(days, (t) => t < free) >= 8) continue;
      const x = before.twin((s) => happens(s, free, news(w, other))).until(free + 4);
      tried++;
      expect(x.turns(w).some((d) => d >= free && d <= free + 2), `${w} heard of ${what} on day ${free} and went on as before`).toBe(true);
    }
  }
  expect(tried, 'no ruler with a quiet month was found').toBeGreaterThanOrEqual(3);
}

// Rivals 11: and at once on news of an attack.
proof('news of an attack makes a ruler think the same day, if they have not done so just before', () => {
  wakes('an attack', (w, by) => event('raid.done', { where: seat(w), by: captainOf(by), data: { of: by, took: { grain: 200 } }, seenBy: [rulerAt(w)] }));
});

// Rivals 11: and at once on news of a death. PLAN 2.8: three armies may come to the funeral, and that is ten days away (Rivals 14).
proof('so does the news that a neighbour who ruled is dead', () => {
  wakes('a death', (w, other) => event('person.died', { where: seat(other), who: [rulerAt(other)], data: { of: 'age' }, seenBy: [rulerAt(w)] }));
});
