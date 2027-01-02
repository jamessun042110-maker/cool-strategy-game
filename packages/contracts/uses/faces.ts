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

/**
 * The words of `Face.wears` that a portrait shows. Any other word is not seen on the person, and does no harm.
 * `from` says who gave it. Only a cloak shows it: from you it has the hem in your thread.
 */
export const WEARS = [
  'cloak', 'headcloth', 'knotted-cloth', 'back-cloth',
  'keys', 'shrine key', 'lamp', 'tally cord', 'mourning thread', 'scar',
  // Taken off at a table and under a roof.
  'scale coat', 'horse bridle',
  // Their people's own, for whoever has nothing else round the neck. A gift to somebody of another people says more.
  'door-peg', 'reed-whistle',
] as const;
/**
 * The same for people of the first map, 1190. `office` is a clerk of the Jin, `plates` a coat of laced leather, `court` a lady of the Tangut court.
 * Whoever wears `office` always has a sheet and a brush at hand, and `falcon` sits on the fist. `hat off` says: I am in your hand. Whoever has no `rank` is dealt one.
 */
export const WEARS_1190 = ['smith', 'office', 'plates', 'helmet', 'shaman', 'court', 'cross', 'winter', 'hat off', 'bare', 'falcon'] as const;
/** 0 has few animals, 1 has enough, 2 is of a good house, 3 rules. It is seen in cloth, belt and fur. */
export const rank = (n: 0 | 1 | 2 | 3): string => `rank ${n}`;
/** Whoever holds a post from the hand of this lord. Their thread is at the wrists and the neck: 0 is yours, the others follow the order of the rivals. */
export const cuff = (lord: Int): string => `cuff ${lord}`;
/** A rope from shoulder to hip, with a knot for every voyage. */
export const voyages = (n: Int): string => `voyages ${n}`;
