/** One sound as an order that fits into a message, and the place where orders become samples. In the browser a worker does this, in a test nobody has to. */
import { drum, rim } from './drum.ts';
import { blow, type Blown, type ReedName } from './reed.ts';
import type { Where } from './room.ts';
import { pluck, type StringName } from './string.ts';
import { arrival, hammering, type Somebody, type Thing } from './things.ts';
import { cut, stitch, unpick } from './thread.ts';
import type { Samples } from './tone.ts';

export type Making =
  | { does: 'pluck'; on: StringName; f: number; loud: number; key: string }
  | { does: 'blow'; on: ReedName; notes: Blown[]; loud: number; key: string }
  | { does: 'drum' | 'rim'; at: number; loud: number; key: string }
  | { does: 'arrival'; thing: Thing | null; who: Somebody; latch: boolean; key: string }
  | { does: 'stitch'; tight: boolean; key: string }
  | { does: 'unpick' | 'cut' | 'hammering'; key: string };
/** An order with its moment in seconds, how loud it is mixed, where from left (-1) to right (1), and how far away. */
export interface Sounding { at: number; make: Making; gain: number; pan: number; where: Where }

export function make(m: Making): Samples {
  switch (m.does) {
    case 'pluck': return pluck(m.on, m.f, m.loud, m.key);
    case 'blow': return blow(m.on, m.notes, m.loud, m.key);
    case 'drum': return drum(m.at, m.loud, m.key);
    case 'rim': return rim(m.at, m.loud, m.key);
    case 'arrival': return arrival(m.thing, m.who, m.key, m.latch);
    case 'stitch': return stitch(m.tight, m.key);
    case 'unpick': return unpick(m.key);
    case 'cut': return cut(m.key);
    case 'hammering': return hammering(m.key);
  }
}

/** How loud a thing is mixed, in dB. Set by ear-weighed loudness: in the room an arrival stands 4 to 8 above the music, and a stitch hardly at all. */
export const LOUD = { arrival: -1.8, stitch: -4, unpick: -1, cut: 3.5, hammering: -6.5 } as const;
