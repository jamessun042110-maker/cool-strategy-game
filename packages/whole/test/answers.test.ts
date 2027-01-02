/** What the page offers as a whole answer has to be something that can be done. */
import { expect, it } from 'vitest';
import { content } from '@holds/contracts/content';
import { diceOf, copy, whole } from '@holds/whole';
import { anything } from '@holds/whole/robot';
import { SETUP } from './play.ts';

it('goes through as it stands, and there are never more than four', () => {
  const k = whole(content, [], { silent: true }), wrong: string[] = [];
  for (let seed = 1; seed <= 6; seed++) {
    const s = k.begin(seed, { ...SETUP, lastNight: [] });
    for (let i = 0; i < 100 && !s.slices.chronicle.end; i++) {
      const v = k.view(s, s.slices.court.leader), answers = v.answers ?? [];
      if (answers.length === 1 || answers.length > 4) wrong.push(`World ${seed}, act ${i}: ${answers.length} answers`);
      for (const x of answers) {
        const t = k.play(copy(s), copy(x.act));
        if (t.happened.some((id) => { const f = t.state.facts[id]; return f?.kind === 'cannot' && f.by === x.act.by; })) wrong.push(`World ${seed}, act ${i}: "${x.says.key}" cannot be done`);
      }
      k.play(s, anything.choose(v, diceOf(seed + i)));
    }
  }
  expect(wrong).toEqual([]);
});
