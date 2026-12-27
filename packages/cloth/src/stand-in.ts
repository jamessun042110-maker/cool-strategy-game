/** A composition of my own that has no file in content/motifs/hem yet. A file of the same name takes its place. */
import type { Motif } from '@holds/contracts';

const ground: Motif['strokes'][number] = { path: 'M30 905C260 891 480 917 700 901C800 895 900 911 970 905', stitch: 'stem', thread: 'clay', angle: -1 };

export const compositions: Record<string, Motif> = {
  counted: { id: 'hem.counted', strokes: [ground], anchors: { person: [520, 0], 'put-1.gate-open': [330, 900], 'put-2.half-sack': [560, 905], 'put-3.sack': [450, 925], 'put-4.sack': [545, 940], 'cast-1.counts': [300, 915], 'crowd-1.begs.left': [745, 915], 'crowd-2.begs.left': [890, 905], 'cast-2.stands': [120, 915] } },
};
