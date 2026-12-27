/** Every place says in one line why it answers to whom it does, as far as somebody knows. */
import { expect, it } from 'vitest';
import type { PersonId, PlaceId, PowerId, Tie } from '@holds/contracts';
import { ctxOf, emptyState, kitWith } from '../lab/state.ts';
import { stays } from '../src/stays.ts';

const YOU: PowerId = 'w:you', tie = (kind: Tie['kind'], firm: 1 | 2, rests: Tie['rests'] = []): Tie => ({ kind, to: YOU, carrier: 'p:you', firm, rests, ending: null });
/** What `p:you` is told about the mill, whose holder and voice have these ties as far as they have heard. */
function why(ties: Partial<Record<PersonId, Tie[]>>, now: PowerId | null = YOU, holder: PersonId = 'p:pell'): unknown {
  const s = emptyState(1), at: PlaceId = 'l:mill';
  s.slices.rivals.powers = { [YOU]: { id: YOU, name: YOU, head: 'p:you', seat: 'l:seat', council: [], heir: null, under: null, custom: 'custom.eldest' } };
  const p = { id: at, holder, voice: 'p:sivra', answersTo: now } as never, asked: unknown[] = [];
  const c = ctxOf(s, kitWith({ voice: { text: (said: { key: string }) => `<${said.key}>` } as never }));
  const line = stays(c, { ties: (who, _to, _s, knower) => { asked.push(knower); return ties[who] ?? []; } }, 'p:you', { whose: { value: YOU, saidBy: null, asOf: 0, how: 'told' } }, p);
  return line && [line.key, line.fact, line.text, new Set(asked).size];
}
it('names the firmest tie of the two who matter there, and the fact it rests on', () => {
  expect(why({ 'p:pell': [tie('need', 1), tie('name', 1, ['f:1'])], 'p:sivra': [tie('office', 2, ['f:2'])] })).toEqual(['stays.office', 'f:2', '<stays.office>', 1]);
});
it('prefers what somebody did to what everybody can see', () => { expect(why({ 'p:pell': [tie('need', 2), tie('name', 2, ['f:1'])] })).toEqual(['stays.name', 'f:1', '<stays.name>', 1]); });
it('says so if nobody knows of anything', () => { expect(why({})).toEqual(['stays.habit', null, '<stays.habit>', 1]); });
it('says nothing about a seat, or about a place that has turned since', () => { expect([why({}, YOU, 'p:you'), why({}, null)]).toEqual([null, null]); });
