/** Customs about who would be let in: a guest is a door, and a debt shuts one. */
import type { PersonId, Place, State } from '@holds/contracts';
import { recent } from '../src/ties/asking.ts';
import { YEAR } from './common.ts';

/** Who has eaten your salt may pass. The evening belongs to one person, the first of those who were there. */
export const saltPasses = (s: Readonly<State>, at: Place, ruler: PersonId): boolean => at.holder !== null
  && recent(s, at.holder, s.slices.time.now - YEAR + 1, 'met').some((f) => f.data?.evening === true && f.by === ruler && f.who[0] === at.holder);

/** Nobody comes over to somebody they owe that much, however near and however kind. */
export const owingShuts = (s: Readonly<State>, at: Place, ruler: PersonId): boolean => [at.holder, at.voice].some((who) => who !== null
  && (s.slices.mind.stances[who] ?? []).some((o) => o.about === ruler && o.owes.some((d) => d.size >= 2)));
