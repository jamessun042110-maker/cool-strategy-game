/** Leagues, and what follows a death. Rivals 2 writes this half. */
import type { Json, Kit, PlaceId, PowerId, RivalsApi } from '@holds/contracts';
import { headed, join, nothing, type Half } from '../half.ts';
import { bows, lacks } from './bows.ts';
import { arrives, atTheGate, beaten, flee, learns, said, settle, takenIn, whoClaims } from './claims.ts';
import { onDue, onFact, onNews } from './course.ts';
import { gaveIn, goes, gone, weighs } from './lesser.ts';
import { begin, bounds, died, funeral, grown, heard, keeps, orphaned, remembered, spoken, walks, year } from './heirs.ts';
import { lostFor } from './still.ts';
import { came } from './won.ts';
import { agreed, hears, month, months, silence, wedded, writes, yields } from './suit.ts';

export { allies, bound } from './pacts.ts';
export { threats } from './threat.ts';
export { convene } from './convene.ts';
export { names, still } from './still.ts';

/** What others ask rulers about: why one of them would answer to another one, what would move him, and who has come over to somebody. */
export const service = ({ ask }: Kit): RivalsApi => ({
  bows: (who, asked, s) => bows({ ask, s }, who, asked),
  lacks: (who, asked, s) => lacks({ ask, s }, who, asked),
  came: (to, knower, s) => came({ ask, s }, to, knower),
});

const as = <T>(d: Json): T => d as unknown as T;
export const league: Half = {
  begin: (setup, c, cast) => join(c, [begin(setup, c, cast), months(c)]),
  due(d, c) {
    switch (d.what) {
      case 'heir.year': { const x = as<{ of: PowerId }>(d.data); return join(c, [year(x, c), weighs({ of: x.of, cause: null }, c)]); }
      case 'heir.weigh': return weighs(as(d.data), c);
      case 'heir.word': return remembered(as(d.data), c);
      case 'heir.funeral': return funeral(as(d.data), c);
      case 'heir.grown': return grown(as(d.data), c);
      case 'heir.bounds': return bounds(as<{ of: `w:${string}` }>(d.data).of, c);
      case 'heir.walk': return walks(as(d.data), c);
      case 'claim.think': return whoClaims(as(d.data), c);
      case 'claim.say': return arrives(as(d.data), c);
      case 'claim.settle': return settle(as(d.data), c);
      case 'claim.flee': return flee(as(d.data), c);
      case 'league.letters': return month(c);
      case 'league.writes': return writes(as<{ at: PlaceId }>(d.data).at, c);
      case 'league.silence': return silence(as(d.data), c);
      // Nobody has married within a year. Nobody owes anything.
      case 'league.wedding': return nothing(c);
      case 'league.yields': return yields(as(d.data), c);
      default: return onDue(d, c);
    }
  },
  hear(f, c) {
    const first = onFact(f, c);
    switch (f.kind) {
      case 'person.died': return join(c, [first, died(f, c)]);
      case 'said': return join(c, [first, said(f, c)]);
      case 'yielded': return join(c, [first, gaveIn(f, c)]);
      case 'named': return join(c, [first, spoken(f, c)]);
      case 'place.left': case 'place.joined': return join(c, [first, beaten(f, c), orphaned(f, c), gone(f, c)]);
      case 'ruler.named': return join(c, [first, keeps(f, c)]);
      case 'came': return join(c, [first, atTheGate(f, c)]);
      case 'answered': case 'vow.made': return join(c, [first, takenIn(f, c), agreed(f, c)]);
      case 'person.married': return join(c, [first, wedded(f, c)]);
      default: return first;
    }
  },
  news(who, h, c) {
    const f = c.s.facts[h.fact];
    switch (f?.kind) {
      case 'person.died': return heard(who, f, c);
      case 'place.left': return learns(who, f, c);
      case 'ruler.named': { const w = headed(c.mine.powers, who); return join(c, [learns(who, f, c), onNews(who, f, c), w?.under === f.data.of ? weighs({ of: w.id, cause: f.id }, c) : undefined]); }
      case 'league.ended': case 'answered': return onNews(who, f, c);
      case 'said': return goes(who, f, c);
      case 'yielded': return hears(who, f, c);
      case 'field.lost': case 'field.won': return lostFor(who, f, c);
      default: return nothing(c);
    }
  },
};
