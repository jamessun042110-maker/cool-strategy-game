/** Sound: everything that can be heard comes out of two Views, the one before and the one now. State, codes and Mind are never asked. */
import type { KnownPlace, PersonId, View } from '@holds/contracts';

/** Somebody comes in when they are in the room or at its door and were in neither before. They are heard first and seen afterwards. */
export const inside = (v: View): PersonId[] => [
  ...v.door.map((d) => d.who.id),
  ...(v.woken?.by ? [v.woken.by] : []),
  ...(v.scene.kind === 'meeting' && v.scene.venue !== 'letter' ? [...v.scene.who, ...(v.scene.behind ?? []).flatMap((b) => b.who ?? [])] : []),
  ...(v.scene.kind === 'end' ? v.scene.who.map((f) => f.id) : []),
].filter((id) => id !== v.me.id);
export const comesIn = (before: View, now: View): PersonId[] => { const was = inside(before); return [...new Set(inside(now))].filter((id) => !was.includes(id)); };

/**
 * Gone for good is whoever once sat at the table and is nowhere now, or has lost their post: dead or out of service, as far as the leader has
 * heard. That is one snip of the shears, once nobody speaks. An empty stool alone says too little, because they may be on the road.
 */
export const isGone = (before: View, now: View, who: PersonId): boolean => {
  const p = now.people.find((x) => x.who.id === who), was = before.people.find((x) => x.who.id === who);
  return p !== undefined && !now.table.some((f) => f?.id === who) && (p.at === null || (p.post === null && (was?.post ?? null) !== null));
};
/** While somebody speaks, or the accounts lie on the table, there is no map, and neither thread nor shears are heard. */
export const speaks = (v: View): boolean => v.scene.kind !== 'map' || v.woken !== null || v.pause !== null;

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
