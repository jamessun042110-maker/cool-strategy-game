/** The page and its sound. Nothing waits for a sound but a face: whoever comes in is heard first and seen a moment later. */
import { openSound, type Sound } from '@holds/sound';
import type { PersonId, View } from '@holds/contracts';
import { noteError } from './clicks.ts';
import type { Settings } from './types.ts';

let sound: Sound | null = null, last: View | null = null, ran = false, levels = '';
const comes = new Map<PersonId, number>();

/** Before anything is drawn. `kept` is what the desk remembers of the sound: who brings what along. */
export function hearPage(view: View | null, running: boolean, settings: Settings, kept: unknown): void {
  sound ??= openSound((e) => noteError(e, true));
  const now = `${settings.music}${settings.sounds}`;
  if (now !== levels) { levels = now; sound.levels(settings.music, settings.sounds); }
  if (view === last && running === ran && view !== null) return;
  if (last === null && view !== null) sound.open(kept);
  last = view;
  ran = running;
  for (const [who, ms] of Object.entries(sound.hear(view, running))) comes.set(who as PersonId, performance.now() + ms);
}
export const soundKept = (): unknown => sound?.kept();
/** So many milliseconds until this person may be seen. */
export const unseen = (who: PersonId | undefined): number => (who === undefined ? 0 : Math.max(0, (comes.get(who) ?? 0) - performance.now()));
