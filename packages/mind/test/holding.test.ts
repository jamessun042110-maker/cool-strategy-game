/** What holds somebody, by the numbers of docs/plan/land-and-rivals.md, section 8: one loss, and who leaves on which day. */
import { describe, expect, it } from 'vitest';
import type { Code, FactId, PersonId, PowerId, Reason, Tie } from '@holds/contracts';
import { hold } from '../src/person/hold.ts';
import { DAY, World } from './world.ts';

const LEAVES: Reason = { kind: 'others-gone', weight: -1, fact: null, fn: 'E', line: 'because.others-gone' }, SEEN: Reason = { kind: 'presence', weight: 2, fact: null, fn: 'F', line: 'because.presence' };
const tie = (kind: Tie['kind'], firm: 1 | 2, ending: FactId | null = null): Tie => ({ kind, to: 'w:you', carrier: 'p:you', firm, rests: [], ending });
function margin(code: Code, ties: Tie[], burdens: number, more: { doors?: PowerId[]; leans?: Reason[] } = {}): { margin: number; days: number; first: string } {
  const w = new World(), who: PersonId = w.person('p:one', code), facts = Array.from({ length: burdens }, () => w.fact('starved', { households: 9 }).id);
  w.s.slices.rivals.powers['w:you'] = { id: 'w:you', name: 'power.you', head: 'p:you', seat: 'l:ferry', council: [], heir: null, under: null, custom: 'custom.none' };
  const h = hold(w.kit, who, 'w:you', ties, facts, more.doors ?? [], more.leans ?? [], w.s);
  return { margin: h.margin, days: h.after / DAY, first: h.because[0].kind };
}

describe('one loss followed through', () => {
  it('Nine Kilns: no tie and one burden', () => {
    expect(margin('LSI-NHCD', [], 1)).toMatchObject({ margin: -1, days: 6, first: 'burden' });
    expect(margin('IEE-CDNH', [], 1)).toMatchObject({ margin: -1, days: 0 });
    expect(margin('LSI-NHCD', [], 1, { leans: [SEEN] }).margin).toBe(1);
  });
  it('Sallow Weir: a thin tie of need, and a thin word', () => {
    expect(margin('SEE-DCNH', [tie('need', 1)], 2)).toMatchObject({ margin: 0, days: 1 });
    expect(margin('SEE-DCNH', [tie('need', 1)], 2, { leans: [LEAVES] }).margin).toBe(-1);
    expect(margin('EII-HNCD', [tie('word', 1)], 1).margin).toBe(1);
    expect(margin('EII-HNCD', [tie('word', 1, 'f:lost')], 1, { doors: ['w:ruvane'], leans: [LEAVES] }).margin).toBe(-1);
    expect(margin('EII-HNCD', [tie('word', 2, 'f:lost')], 1, { doors: ['w:ruvane'], leans: [LEAVES] }).margin).toBe(1);
  });
  it('Oxwait: a thin office, and a neighbour gone, and two', () => {
    const office = [tie('office', 1)];
    expect(margin('ILI-NCDH', office, 1)).toMatchObject({ margin: 1, days: 6 });
    expect(margin('ILI-NCDH', office, 1, { leans: [LEAVES] }).margin).toBe(0);
    expect(margin('ILI-NCDH', office, 1, { leans: [LEAVES, LEAVES, LEAVES] }).margin).toBe(-2);
  });
  it('from load 7 on nobody waits', () => {
    const w = new World();
    w.person('p:one', 'LSI-NHCD');
    w.s.slices.mind.inner['p:one'] = { load: 7, started: 0, fuel: 1, sore: 0, eased: 0, mood: null };
    expect(hold(w.kit, 'p:one', 'w:you', [], [], [], [], w.s).after).toBe(0);
  });
});
