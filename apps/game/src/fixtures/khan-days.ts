import { view as home } from './khan-home.ts';
import { P, line, on } from './khan.ts';

const now = on(11, 0, 27);
export const view = { ...home, now, gear: 'run' as const, can: [], matters: home.matters.slice(1, 3),
  meanwhile: [line(P.kadan.id, 'Kadan is back with thirty-six of the forty horses. Two of his men are wounded.', on(9, 0, 26)), line(null, 'The iron came. All four fires are burning again.', on(16, 0, 24)), line(P.mother.id, 'The first lambs of the widows are strong enough to walk.', on(8, 0, 23))] };
