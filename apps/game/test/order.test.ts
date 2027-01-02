/** What an order leaves to whoever is told. docs/taste, "Left to Daro": the first three gaps of each aim, and none moves up when one is filled. */
import { describe, expect, it } from 'vitest';
import type { Aim, Form, PersonId, PlaceId, Ref } from '@holds/contracts';
import { begin, needs, nextGap, unsaid } from '../src/game/draft.ts';
import { LEFT } from '../src/words.ts';

const form = (more: Partial<Form> = {}): Form => ({
  verb: 'order', at: 'l:eel-weir', venue: 'table', to: ['p:nessit'], about: ['l:nine-kilns', 'l:eel-weir/gate'], aims: ['take', 'open', 'find-out', 'decide-yourself'], parts: ['aim', 'about', 'at', 'by', 'means', 'doNot', 'ifThen', 'tellMe', 'why'],
  costs: 0, full: 60, seenBy: [], nots: [{ aim: 'burn', about: null }], means: { stock: { grain: 4 }, bands: [], people: [] }, goals: { sign: [{ that: 'holds', who: 'p:you' }], why: ['f:x'] }, ...more,
}) as Form;
const draft = (f: Form, aim?: Aim, about?: string, parts = {}) => ({ ...begin(f, {}), to: ['p:nessit' as PersonId], ...(aim ? { aim } : {}), ...(about ? { about: about as Ref } : {}), parts });
const left = (f: Form, d: ReturnType<typeof draft>) => unsaid(f, d).left.map(([p]) => p);

describe('an order', () => {
  it('cannot be said before it says what, and about what', () => {
    const f = form();
    expect(needs(f, draft(f))).toBe('aim');
    expect(needs(f, draft(f, 'take'))).toBe('about');
    expect(needs(f, draft(f, 'take', 'l:nine-kilns'))).toBeNull();
    expect(needs(f, draft(f, 'decide-yourself'))).toBeNull();
  });
  it('leaves at most three decisions open, and none moves up when one is made', () => {
    const f = form(), three = LEFT.take!.map(([p]) => p);
    expect(left(f, draft(f, 'take', 'l:nine-kilns'))).toEqual(three);
    expect(left(f, draft(f, 'take', 'l:nine-kilns', { at: 'l:the-ford' }))).toEqual(three.slice(1));
  });
  it('opens the next decision after each choice, and never one that was made', () => {
    const f = form();
    expect(nextGap(f, draft(f, 'take', 'l:nine-kilns'), 'about')).toBe('at');
    expect(nextGap(f, draft(f, 'take', 'l:nine-kilns', { at: 'l:the-ford' }), 'at')).toBe('means');
    expect(nextGap(f, draft(f, 'take', 'l:nine-kilns', { at: 'l:the-ford' }), 'ifThen')).toBeNull();
  });
  it('asks where only for an aim that has places', () => {
    const f = form({ ats: { open: [{ at: 'l:eel-weir/barn' as PlaceId }] } });
    expect(left(f, draft(f, 'open', 'l:eel-weir/gate'))).toContain('at');
    expect(left(f, draft(f, 'find-out', 'l:eel-weir/gate'))).not.toContain('at');
  });
});
