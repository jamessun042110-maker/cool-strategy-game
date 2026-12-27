/** Seven compositions of my own, for the canned views and as examples. A file of the same name in content/motifs/hem takes the place of each. */
import type { Motif } from '@holds/contracts';

const ground = (y = 905): Motif['strokes'][number] => ({ path: `M30 ${y}C260 ${y - 14} 480 ${y + 12} 700 ${y - 4}C800 ${y - 10} 900 ${y + 6} 970 ${y}`, stitch: 'stem', thread: 'clay', angle: -1 });
const picture = (shows: string, anchors: Motif['anchors'], strokes: Motif['strokes'] = [ground()]): Motif => ({ id: `hem.${shows}`, strokes, anchors });

export const compositions: Readonly<Record<string, Motif>> = Object.fromEntries([
  picture('gate-opened', { 'put-1.gate-open': [585, 900], 'cast-2.points.left': [905, 915], 'cast-1.gives': [370, 915], 'crowd-1.carries': [105, 910] }),
  picture('oath', { 'put-1.stone': [500, 905], 'cast-1.lays': [235, 915], 'cast-2.lays.left': [765, 915] }),
  picture('short-measure', { 'put-1.half-sack': [540, 905], 'put-2.half-sack.left': [660, 930], 'cast-2.gives': [250, 915], 'cast-1.stands.left': [880, 915] }),
  picture('counted', { person: [520, 0], 'put-1.gate-open': [330, 900], 'put-2.half-sack': [560, 905], 'put-3.sack': [450, 925], 'put-4.sack': [545, 940], 'cast-1.counts': [300, 915], 'crowd-1.begs.left': [745, 915], 'crowd-2.begs.left': [890, 905], 'cast-2.stands': [120, 915] }),
  picture('marriage', { 'put-1.table': [500, 905], 'put-2.loaf': [500, 615], 'cast-1.gives': [190, 915], 'cast-2.gives.left': [810, 915] }),
  picture('standard-leaving', { person: [540, 0], 'put-1.standard.left': [330, 720], 'cast-1.rides.left': [270, 880], 'cast-3.spear.left': [900, 890], 'cast-2.points.left': [690, 925] }),
  picture('rout', { person: [540, 0], 'put-1.stairs': [770, 905], 'cast-1.runs.left': [230, 915], 'put-2.fallen-standard': [800, 950], 'cast-2.runs.left': [600, 840] }),
].map((m) => [m.id.slice(4), m]));
