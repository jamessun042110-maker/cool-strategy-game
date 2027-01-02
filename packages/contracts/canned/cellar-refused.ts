/** 22:10, still in the cellar and before his men. You offered that the man is heard on the 4th. *Why?* beside a refusal is an `ask` and costs a breath. */
import type { View } from '@holds/contracts';
import { moment, on, pose } from './parts/say.ts';
import { cellar, toOddoc } from './parts/cellar.ts';
import { oddoc } from './parts/eel-weir.ts';

const NOW = on(1, 22, 10);
const { line, saw } = moment(NOW);
const before = cellar(NOW);

export const view = {
  ...before,
  people: before.people.map((p) => (p.who.id === 'p:oddoc' ? { ...p, who: { ...oddoc, bearing: pose('still') } } : p)),
  scene: {
    kind: 'meeting', venue: 'hall', who: ['p:oddoc'], leaving: false,
    behind: [{ of: 'p:oddoc', who: null, men: saw(5) }],
    said: [
      line('p:oddoc', "We caught this man on the riverbank tonight. He was holding the old warden's cloak, and the old warden was dead in the water. We think he killed him. My men want him hanged now.", 'night.cellar.oddoc', { fact: 'f:cellar', at: on(1, 22, 5) }),
      line('p:oddoc', "No. My men carried the old warden's body out of the river tonight. They want this man punished now, and I can't ask them for less.", 'answer.refuses.settle', { fact: 'f:cellar', act: 1 }),
    ],
  },
  can: toOddoc(NOW, false),
} satisfies View;
