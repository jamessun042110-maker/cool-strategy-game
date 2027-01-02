/** Who is at war with whom, and when that is over. */
import type { Fact, FactId, FactKind, PersonId, PlaceId, PowerId, State } from '@holds/contracts';
import { describe, expect, it } from 'vitest';
import { atWar, warOf } from '../src/near.ts';
import { DAY, errands, grass, Reign, say, YOU } from '../lab/reign.ts';

const OURS: PowerId = 'w:you', THEM: PowerId = 'w:grey-stairs', HEAD: PersonId = 'p:head-grey-stairs', HOME: PlaceId = 'l:two-ovens', STAIRS: PlaceId = 'l:grey-stairs';
/** Writes something into the book of the world, as the kernel would. */
function tell(s: State, kind: FactKind, at: number, where: PlaceId, by: PersonId, who: PersonId[], data: Record<string, unknown> | null, more: Partial<Fact> = {}): FactId {
  const id: FactId = `f:t${Object.keys(s.facts).length}`;
  s.facts[id] = { id, at, where, by, who, act: null, charges: [], cause: [], seenBy: [], kind, data, ...more } as Fact;
  for (const x of new Set([where, by, ...who, ...Object.values(data ?? {}).filter((y): y is PowerId => typeof y === 'string' && y.startsWith('w:'))])) (s.about[x] ??= []).push(id);
  return id;
}
const wars = (s: State): boolean[] => [[OURS, THEM], [THEM, OURS]].map(([a, b]) => atWar(a!, b!, { s, mine: s.slices.war } as Parameters<typeof atWar>[2]));

describe('A war', () => {
  const raided = (ago = 5): Reign => { const r = new Reign(); r.until(20 * DAY); tell(r.s, 'raid.done', r.now - ago * DAY, STAIRS, YOU, [HEAD], { of: OURS, took: {} }); return r; };
  it('is one from the first blow, and for ninety days', () => {
    expect(wars(raided().s)).toEqual([true, true]);
    expect(wars(raided(91).s)).toEqual([false, false]);
  });
  it('is over when it is told so, until the next blow, and even if the one who led it has died', () => {
    const r = raided(), call = tell(r.s, 'war.called', r.now - 8 * DAY, HOME, YOU, [], null, { act: { by: YOU, verb: 'call', to: [], venue: 'hall', at: HOME, before: [], about: STAIRS, say: say({ aim: 'raid', about: STAIRS }), give: [], want: [], until: null } });
    tell(r.s, 'war.over', r.now - DAY, HOME, YOU, [HEAD], { how: 'gone-home' }, { cause: [call] });
    expect(wars(r.s)).toEqual([false, false]);
    r.s.slices.rivals.powers[THEM]!.head = 'p:somebody-else';
    expect(wars(r.s)).toEqual([false, false]);
    tell(r.s, 'raid.done', r.now, HOME, HEAD, [YOU], { of: THEM, took: {} });
    expect(wars(r.s)).toEqual([true, true]);
  });
  it('is over with a treaty', () => {
    const r = raided();
    r.s.slices.court.vows['v:peace'] = { id: 'v:peace', kind: 'treaty', by: HEAD, to: [YOU], words: { by: HEAD, verb: 'promise', to: [YOU], venue: 'hall', at: HOME, before: [], about: null, say: null, give: [], want: [], until: null }, heard: [], due: null, state: 'open' };
    tell(r.s, 'vow.made', r.now - DAY, HOME, HEAD, [YOU], { vow: 'v:peace' });
    expect(wars(r.s)).toEqual([false, false]);
  });
});

describe('A border at peace', () => {
  const CAMP: PlaceId = 'l:khorkhonag', JAMUKA: PowerId = 'w:jadaran';
  const rides = (calls: boolean): Reign => {
    const r = new Reign(grass({ instead: { war: errands({ by: 'p:captain-you', at: CAMP, aim: 'hold', bands: ['b:guard-you'], day: 41 }) } }));
    if (calls) r.do('call', { about: CAMP, to: r.form('call', (f) => f.about.includes(CAMP)).to, say: say({ aim: 'take', about: CAMP }) });
    r.until(60 * DAY);
    return r;
  };
  it('is crossed once, by whoever comes over it under arms, and not in a war that has been called', () => {
    const r = rides(false), [crossed] = r.made('border.crossed').filter((f) => f.data.by === 'w:you');
    expect(crossed).toMatchObject({ where: CAMP, by: 'p:captain-you', data: { of: JAMUKA, by: 'w:you' } });
    expect(crossed!.data.over).not.toBeNull();
    expect(r.made('border.crossed').filter((f) => f.data.by === 'w:you').length).toBe(1);
    const war = rides(true);
    expect(war.made('border.crossed').filter((f) => f.data.by === 'w:you')).toEqual([]);
    expect(war.s.facts[warOf('w:you', JAMUKA, { s: war.s, mine: war.s.slices.war } as never)!]!.kind).toBe('war.called');
  });
});
