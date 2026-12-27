/** Faces: what a portrait reads from the View, and where a posture comes from. Nothing else about a person reaches a picture. */
import type { Bearing, Face, Int, View } from '@holds/contracts';

/** Fourteen heads. Whoever deals seeds gives people who will stand side by side different remainders. */
export const HEADS = 14;
export const headOf = (f: Pick<Face, 'seed'>): Int => ((f.seed % HEADS) + HEADS) % HEADS;

/** Everybody a screen may have to draw, each once. */
export const faces = (v: View): Face[] => [...new Map([...v.table, ...v.door.map((d) => d.who), ...v.people.map((p) => p.who), ...(v.scene.kind === 'end' ? v.scene.who : [])].flatMap((f) => (f ? [[f.id, f] as const] : []))).values()];

/** Which way somebody at the table looks: -1 far to the left, 1 far to the right, null at the player. */
export function look(v: View, seat: Int): number | null {
  const at = v.table[seat]?.bearing.at ?? null, there = at === null ? -1 : v.table.findIndex((f) => f?.id === at);
  return there < 0 || there === seat ? null : (there - seat) / 6;
}

/** The first four are held before others, the last four near somebody. A missing one is a posture given up. */
export const HALL: readonly Bearing['habit'][] = ['square', 'sideways', 'upright', 'set-back'];
