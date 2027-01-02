import type { HeadDesign } from './head.ts';

/** A head with nothing special about it. Nobody in the game has it: designs start from here and leave it. */
export const plain: HeadDesign = {
  id: 'plain', fact: 'none',
  levels: [
    [-101, 1, 1, 1, 2], [-98, 26, 28, 36, 2], [-87, 48, 54, 66, 2], [-66, 64, 73, 86, 2.1], [-38, 70, 82, 93, 2.2], [-13, 71, 84, 93, 2.3], [6, 70, 80, 90, 2.3],
    [26, 68, 79, 82, 2.3], [46, 63, 79, 70, 2.3], [64, 55, 78, 54, 2.2], [81, 42, 74, 34, 2.2], [93, 27, 66, 16, 2.1], [100, 12, 48, 6, 2], [102, 3, 26, 2, 2],
  ],
  brow: { y: -20, from: 11, to: 48, arch: 5, tilt: 0, thick: 6, ridge: 5 },
  eye: { x: 29, y: 0, wide: 16, up: 8.5, down: 5.5, tilt: 0.6, bulge: 6, socket: 9, fold: 5, bag: 1, low: [0, 0], lid: 0 },
  nose: { top: -8, dip: 5, tip: 32, base: 42, out: 24, bridge: 7, wide: 10, wings: 14, bump: 0, bumpY: 10, bend: 0, lean: 0, ball: 1 },
  mouth: { y: 61, wide: 24, upper: 5, lower: 7, out: 5, bow: 2, corner: 0, apart: 0, gap: 0 },
  cheek: { x: 45, y: 22, out: 3, hollow: 2, full: 0 },
  chin: { y: 87, out: 6, wide: 16, cleft: 0, second: 0 },
  ear: { y: 12, high: 44, wide: 22, off: 28, lobe: 6, z: -6 },
  neck: { wide: 42, long: 70, apple: 0 },
  fold: 2,
  lines: [],
};
