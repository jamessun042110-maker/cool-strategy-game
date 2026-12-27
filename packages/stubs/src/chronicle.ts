import type { Make, PersonId } from '@holds/contracts';
import { nothing } from './common.ts';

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
    due: (_d, c) => nothing(c),
    hear(f, c) {
      if (f.kind === 'person.died' && f.who.includes(c.s.slices.court.leader)) c.mine.end = { stage: 'the-back', visitors: [], gone: 0 };
      return nothing(c);
    },
    see(who, c) {
      if (!c.mine.end || who !== c.s.slices.court.leader) return {};
      return { hem: [], myByNames: [], scene: { kind: 'end', stage: c.mine.end.stage, who: [], said: [], did: [], codes: {}, nearest: null } };
    },
  },
});
