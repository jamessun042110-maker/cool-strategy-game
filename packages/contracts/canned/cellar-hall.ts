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
    said: [line('p:oddoc', 'Six of us carried the warden out of the water. This one had his cloak.', 'night.cellar.oddoc', { fact: 'f:cellar' })],
  },
  can: toOddoc(NOW, false),
} satisfies View;
