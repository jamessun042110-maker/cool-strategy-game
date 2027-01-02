/** 22:05 in the cellar. Oddoc has five men behind him, and one on the floor. This is what he shows to everybody. */
import type { View } from '@holds/contracts';
import { moment, on } from './parts/say.ts';
import { cellar, toOddoc } from './parts/cellar.ts';

const NOW = on(1, 22, 5);
const { line, saw } = moment(NOW);

export const view = {
  ...cellar(NOW),
  scene: {
    kind: 'meeting', venue: 'hall', who: ['p:oddoc'], leaving: false,
    behind: [{ of: 'p:oddoc', who: null, men: saw(5) }],
    said: [line('p:oddoc', "We caught this man on the riverbank tonight. He was holding the old warden's cloak, and the old warden was dead in the water. We think he killed him. My men want him hanged now.", 'night.cellar.oddoc', { fact: 'f:cellar' })],
  },
  can: toOddoc(NOW, false),
} satisfies View;
