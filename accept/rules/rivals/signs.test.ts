/** Whoever is struck by a rival could have known. That is what makes a loss fair, and it is a promise to the player (docs/VERDICTS.md 30). */
import { expect } from 'vitest';
import type { Fact } from '@holds/contracts';
import { blows, DAY, fond, once, proof, seeds, Stage, type Blow } from './stage.ts';

const lived = once((seed: number) => new Stage({ seed, says: fond('arms') }).until(720));
const hits = (): { x: Stage; b: Blow }[] => seeds(4).flatMap((seed) => blows(lived(seed)).map((b) => ({ x: lived(seed), b })));
/**
 * What could be noticed of a blow in the year before: a sign about the house that strikes, at a place of theirs or at the place that is struck. A muster is in
 * the plan's list of signs, so a call to arms and the men who came for it count too.
 */
const signs = (x: Stage, b: Blow): Fact[] => x.facts('sign', 'war.called', 'mustered').filter((f) => {
  const theirs = [f.by, ...f.who].some((p) => p !== null && x.houses(p).has(b.by));
  return f.at <= b.at && f.at > b.at - 360 * DAY && (theirs || (f.where !== null && (f.where.split('/')[0] === b.where || x.houses(f.where).has(b.by))));
});

// Rivals 11, step 7: at least 10 days lie between the first sign and the blow. Hay is bought and a daughter comes home, and not only the
// council sees that.
proof('ten days before a blow at the latest there was something to be seen, and somebody saw it who neither rules nor sits on that council', () => {
  expect(hits().length, 'nobody has attacked anybody').toBeGreaterThan(0);
  for (const { x, b } of hits()) {
    const early = signs(x, b).filter((f) => f.at <= b.at - 10 * DAY), inOnIt = (p: Fact['seenBy'][number]): boolean => x.rulers.has(p) || x.sat.get(b.by)!.has(p);
    expect(early.length, `${b.by} fell on ${b.where} on day ${Math.floor(b.at / DAY)} out of a clear sky`).toBeGreaterThan(0);
    expect(early.flatMap((f) => f.seenBy).filter((p) => !inOnIt(p)), `nobody could have told ${b.where} what was coming`).not.toEqual([]);
  }
});

// The contract on `sign`: a line for whoever notices it, and the true cause in `cause`. VERDICTS 30: it was there to be read, so somebody was there.
proof('every sign has a line, a true cause and somebody who could notice it', () => {
  const made = seeds(4).flatMap((seed) => lived(seed).moves.flatMap((m) => m.facts)).filter((f) => f.kind === 'sign');
  expect(made.length, 'two years without a sign').toBeGreaterThan(0);
  for (const f of made) {
    expect((f.data as { line: string }).line).toMatch(/\S/);
    expect(f.cause.length).toBeGreaterThan(0);
    expect(f.seenBy.length).toBeGreaterThan(0);
  }
});
