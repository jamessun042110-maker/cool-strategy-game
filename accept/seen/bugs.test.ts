/** Every bug that was found and repaired is played again for ever. `node tools/play/replay.ts <report> --keep=B-<number>` puts one here. */
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import type { Act, Save } from '@holds/contracts';

const folder = path.join(import.meta.dirname, 'bugs');
const bugs = readdirSync(folder).filter((f) => f.endsWith('.json')).sort();

if (bugs.length === 0) it.skip('no bug is kept yet', () => undefined);
it.each(bugs)('%s does not come back', async (file) => {
  const { save, tried, said } = JSON.parse(readFileSync(path.join(folder, file), 'utf8')) as { save: Save; tried: Act | null; said: string };
  const [{ whole }, { content }] = await Promise.all([import('@holds/whole'), import('@holds/contracts/content')]);
  const k = whole(content);
  let s = k.begin(save.seed, save.setup);
  for (const act of [...save.acts, ...(tried ? [tried] : [])]) s = k.play(s, act).state;
  // When the rules change, an old reign may go another way. It must still go somewhere: there is always something to do.
  expect(k.view(s, s.slices.court.leader).can.length, said).toBeGreaterThan(0);
}, 60_000);
