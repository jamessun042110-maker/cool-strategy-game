/** The content that a reign in Mongolia is played with. Until World's people of the camp stand in it, eleven of them are here, as Tempo's tests have them. */
import type { Content, Figure } from '@holds/contracts';
import { steppe } from '@holds/contracts/content';

const HOME = 'l:blue-lake' as const, THEIRS = 'l:khorkhonag' as const;
const CAMP: readonly [id: string, sex: 'f' | 'm', age: number, home: Figure['home'], of: Figure['of'], as: Figure['as']][] = [
  ['mother', 'f', 47, HOME, 'w:you', 'household'], ['kadan', 'm', 24, HOME, 'w:you', 'household'], ['yadir', 'm', 28, HOME, 'w:you', 'household'], ['arslan', 'm', 45, HOME, 'w:you', 'captain'],
  ['maral', 'f', 38, HOME, 'w:you', 'household'], ['chagan', 'm', 58, HOME, 'w:you', 'council'], ['olar', 'm', 34, HOME, 'w:you', 'household'], ['checheken', 'f', 6, HOME, 'w:you', 'household'],
  ['esen', 'f', 63, THEIRS, 'w:jadaran', 'household'], ['taki', 'm', 17, THEIRS, 'w:jadaran', 'household'], ['bolad', 'm', 36, THEIRS, 'w:jadaran', 'council'],
];
const people = CAMP.filter(([id]) => !steppe.figures?.some((f) => f.id === `p:${id}`))
  .map(([id, sex, age, home, of, as]): Figure => ({ id: `p:${id}`, name: id.slice(0, 1).toUpperCase() + id.slice(1), sex, people: 'n:mongol', born: 1190 - age, home, of, as, kin: [], skill: {}, card: {}, tells: [] }));
export const mongolia: Content = { ...steppe, figures: [...(steppe.figures ?? []), ...people] };
