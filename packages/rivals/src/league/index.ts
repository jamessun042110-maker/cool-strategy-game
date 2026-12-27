/** Leagues, and what follows a death. Rivals 2 writes this half. */
import { nothing, type Half } from '../half.ts';
import { onDue, onFact, onNews } from './course.ts';

export { allies, bound } from './pacts.ts';
export { threats } from './threat.ts';
export { convene } from './convene.ts';

export const league: Half = {
  due: onDue,
  hear: onFact,
  news(who, h, c) {
    const f = c.s.facts[h.fact];
    return f?.kind === 'league.ended' || f?.kind === 'ruler.named' || f?.kind === 'answered' ? onNews(who, f, c) : nothing(c);
  },
};
