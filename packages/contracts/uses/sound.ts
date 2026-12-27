/** Sound: everything that can be heard comes out of two Views, the one before and the one now. State, codes and Mind are never asked. */
import type { Face, KnownPlace, PersonId, View } from '@holds/contracts';

/** Somebody comes in when they are in the room or at its door and were in neither before. They are heard first and seen afterwards. */
export const inside = (v: View): PersonId[] => [
  ...v.door.map((d) => d.who.id),
  ...(v.woken?.by ? [v.woken.by] : []),
  ...(v.scene.kind === 'meeting' && v.scene.venue !== 'letter' ? [...v.scene.who, ...(v.scene.behind ?? []).flatMap((b) => b.who ?? [])] : []),
  ...(v.scene.kind === 'end' ? v.scene.who.map((f) => f.id) : []),
].filter((id) => id !== v.me.id);
export const comesIn = (before: View, now: View): PersonId[] => { const was = inside(before); return [...new Set(inside(now))].filter((id) => !was.includes(id)); };

/** An empty stool where somebody sat: one snip of the shears, and a part of the music fewer. A new seat is no leaving. */
export const goes = (before: View, now: View): Face[] => before.table.flatMap((f) => (f && !now.table.some((x) => x?.id === f.id) ? [f] : []));

/** The seven parts belong to the seven stools, and the tune to whoever sits there. */
export const parts = (v: View): (PersonId | null)[] => v.table.map((f) => f?.id ?? null);

/** Thread is pulled out when the leader hears that a place answers somebody else, in the order in which the news arrived. */
export const pulled = (before: View, now: View): KnownPlace[] => {
  const was = new Map(before.places.map((p) => [p.id, p.whose.value]));
  return now.places.filter((p) => (was.get(p.id) ?? null) !== null && was.get(p.id) !== p.whose.value).sort((a, b) => a.whose.asOf - b.whose.asOf);
};
/** A place that did something for its ruler, and was seen doing it, is sewn tight. So it is heard, too. */
export const tight = (p: KnownPlace): boolean => p.proven;

/** Which scale of the three, and the root in Hz, which stays between 110 and 147. */
export const root = (v: View): number => 110 + ((((v.look.root - 110) % 38) + 38) % 38);
