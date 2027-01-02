import type { Make, PersonId } from '@holds/contracts';
import { due, nothing, YEAR } from './common.ts';

/** No deed is sewn, and nobody gets a by-name. When the leader is dead, the reign is over. */
export const chronicle: Make<'chronicle'> = () => ({
  system: {
    owns: 'chronicle',
    begin(_setup, c) {
      const home = (Object.keys(c.s.slices.court.people) as PersonId[]).filter((p) => p !== c.s.slices.court.leader).sort();
      c.mine.sewer = home[0] ?? c.mine.sewer;
      c.mine.child = home[1] ?? c.mine.child;
      return nothing(c);
    },
    due(_d, c) {
      if (c.mine.end) c.mine.end.stage = 'the-back';
      return nothing(c);
    },
    hear(f, c) {
      if (f.kind !== 'person.died' || !f.who.includes(c.s.slices.court.leader)) return nothing(c);
      c.mine.end = { stage: 'years-after', visitors: [], gone: 0 };
      return { ...nothing(c), dues: [due('chronicle', 'the-back', c.s.slices.time.now + 30 * YEAR)] };
    },
    see(who, c) {
      if (!c.mine.end || who !== c.s.slices.court.leader) return {};
      return { hem: [], myByNames: [], scene: { kind: 'end', stage: c.mine.end.stage, who: [], said: [], did: [], codes: {}, nearest: null } };
    },
  },
});
