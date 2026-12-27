/** A campaign is a seed, a setup and a list of acts. Everything else can be played again. */
import type { Act, Int, Kernel, Save, Setup, State } from '@holds/contracts';
import { copy } from './plain.ts';

/** `snapshot`: with the state itself, so that a late reign opens at once. */
export function saveOf(k: Kernel, of: { build: string; seed: Int; setup: Setup; acts: readonly Act[] }, s: State, snapshot = false): Save {
  const save: Save = { build: of.build, seed: of.seed, setup: of.setup, acts: [...of.acts], hash: k.hash(s) };
  return snapshot ? { ...save, snapshot: { after: of.acts.length, state: copy(s) } } : save;
}
/** `same`: false if these rules make something else of the same acts. `from`: how many acts did not have to be played. */
export interface Opened { state: State; same: boolean; from: Int }
export function open(k: Kernel, save: Save, useSnapshot = true): Opened {
  const shot = useSnapshot && save.snapshot && save.snapshot.after <= save.acts.length ? save.snapshot : null;
  let state = shot ? copy(shot.state) : k.begin(save.seed, save.setup);
  for (const act of save.acts.slice(shot?.after ?? 0)) state = k.play(state, copy(act)).state;
  return { state, same: k.hash(state) === save.hash, from: shot?.after ?? 0 };
}
