import { describe, expect, it } from 'vitest';
import type { PowerId } from '@holds/contracts';
import { leagues, shareOf } from '../../src/league/pacts.ts';
import { DAY } from '../play.ts';
import { headOf, turns } from './country.ts';
import { Country } from './play.ts';

const GREY: PowerId = 'w:grey-stairs', WELL: PowerId = 'w:white-well';
const well = headOf('white-well'), sarn = headOf('sarn-ford'), grey = headOf('grey-stairs');

describe('a league', () => {
  it('can be seen coming, at the seat of whoever calls and of whoever is asked', () => {
    const w = new Country(() => 'stalls').calls(WELL, GREY).days(8), signs = w.made('sign').filter((f) => f.data.line.startsWith('sign.league'));
    expect(signs.map((f) => f.data.line)).toEqual(expect.arrayContaining(['sign.league.envoys', 'sign.league.received']));
    for (const f of signs) { expect(f.cause.length).toBeGreaterThan(0); expect(f.seenBy).not.toContain(well); }
  });

  it('is made ten days after the first yes, with everybody who has said yes by then', () => {
    const w = new Country((who) => (who === sarn || who === headOf('cold-kitchen') ? 'as-you-would' : 'refuses')).calls(WELL, GREY, { at: 'l:red-ford' }).days(20);
    const [made] = w.rows('league.made');
    expect(made!.f).toMatchObject({ by: well, who: expect.arrayContaining([sarn]) });
    expect(made!.is).toMatchObject({ against: GREY });
    expect(made!.f.cause.map((id) => w.fact(id).kind)).toContain('vow.made');
    expect(made!.f.because![0].kind).toBe('fear');
    expect(leagues(w)[0]!.members.map((m) => m.with)).toContain(sarn);
  });

  it('ends when the enemy has lost the place it was for and those it promised', () => {
    const w = new Country((who) => (who === sarn ? 'usual' : 'refuses')).calls(WELL, GREY, { at: 'l:red-ford' }).days(20), share = shareOf(leagues(w)[0]!.members[0]!)!;
    w.soon(turns(w.now + DAY, 'l:red-ford', WELL)).days(3);
    expect(w.rows('league.ended')).toEqual([]);
    w.soon(turns(w.now + DAY, share, 'w:sarn-ford')).days(2);
    expect(w.rows('league.ended').map((x) => x.is.how)).toEqual(['aim-met']);
  });

  it('ends after sixty days without a march, on its last day, and with the death of its commander', () => {
    const start = (): Country => new Country((who) => (who === sarn ? 'usual' : 'refuses'));
    const idle = start().calls(WELL, GREY, { at: 'l:red-ford' }).days(120);
    expect(idle.rows('league.ended').map((x) => x.is.how)).toEqual(['idle']);
    const guard = start().calls(WELL, GREY).days(300);
    expect(guard.rows('league.ended')).toEqual([]);
    guard.days(100);
    expect(guard.rows('league.ended').map((x) => x.is.how)).toEqual(['date']);
    expect(Object.values(guard.s.slices.court.vows).filter((v) => v.kind === 'treaty').every((v) => v.state === 'released')).toBe(true);
  });
});
