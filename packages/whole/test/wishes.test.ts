/** Small things that single teams asked the clock for. */
import { describe, expect, it } from 'vitest';
import type { Act, Due, Form, NewFact, PersonId, PlaceId, PowerId, WarApi } from '@holds/contracts';
import { stubs } from '@holds/stubs';
import type { More } from '@holds/whole';
import { DAY, HOME, Reign, say, stubbed, YOU } from './play.ts';

const THIN: PlaceId = 'l:thin-acre', STAIRS: PlaceId = 'l:grey-stairs', STEWARD: PersonId = 'p:steward', PRIEST: PersonId = 'p:priest', FOE: PersonId = 'p:head-grey-stairs', THEIRS: PowerId = 'w:grey-stairs';
const act = (by: PersonId, x: Partial<Act>): Act => ({ by, verb: 'go', to: [], venue: 'road', at: HOME, before: [], about: null, say: null, give: [], want: [], until: null, cause: [], ...x });
/** The stand-in for War with one thing on the calendar, and something more in its api. */
const war = (due: () => { acts?: Act[]; facts?: NewFact<'person.died'>[] }, more: Partial<WarApi> = {}): NonNullable<More['instead']> => ({
  war: (kit) => {
    const { api, system } = stubs.war(kit), plan: Due = { at: 8 * DAY + 480, to: 'war', what: 'test', data: null };
    return { api: { ...api, ...more }, system: { ...system,
      begin: (setup, c, cast) => { const o = system.begin(setup, c, cast); return { ...o, dues: [...o.dues, plan] }; },
      due: (d, c) => (d.what === 'test' ? { mine: c.mine, facts: [], dues: [], acts: [], ...due() } : system.due(d, c)) } };
  },
});

describe('the first minute', () => {
  it('finds somebody where a system has put them, and they can go home', () => {
    const r = new Reign(stubbed({ instead: { affairs: (kit) => {
      const { system } = stubs.affairs(kit);
      return { system: { ...system, begin: (setup, c, cast) => ({ ...system.begin(setup, c, cast), here: { [FOE]: `${HOME}/gate` }, acts: [act(FOE, { at: STAIRS })] }) } };
    } } }));
    expect(r.s.slices.time.bodies[FOE]).toMatchObject({ doing: { act: { at: STAIRS } } });
    r.until(5 * DAY);
    expect(r.s.slices.time.bodies[FOE]!.at).toBe(STAIRS);
  });
});

describe('a place with others round it', () => {
  it('lets nobody out, and the leader sees no way', () => {
    const r = new Reign(stubbed({ instead: war(() => ({ acts: [act(STEWARD, { at: THIN })] }), { shut: () => true }) }));
    expect(r.view.can.filter((f) => f.verb === 'go' && !f.at.startsWith(HOME))).toEqual([]);
    r.until(9 * DAY);
    expect(r.made('cannot').at(-1)).toMatchObject({ by: STEWARD, because: [{ line: 'cannot.no-way' }] });
  });
});

describe('whoever is held', () => {
  it('goes where their guards take them, and nowhere by themselves', () => {
    const host = say({ aim: 'come-back', means: { stock: {}, bands: [], people: [STEWARD] } });
    const r = new Reign(stubbed({ instead: war(() => ({ acts: [act(FOE, { at: STAIRS, say: host }), act(PRIEST, { at: THIN })] })) }));
    Object.assign(r.s.slices.war.taken, { [STEWARD]: { by: THEIRS, since: 0 }, [PRIEST]: { by: THEIRS, since: 0 } });
    r.s.slices.time.bodies[FOE]!.at = HOME;
    r.until(14 * DAY);
    expect(r.s.slices.time.bodies[STEWARD]!.at).toBe(STAIRS);
    expect(r.s.slices.time.bodies[PRIEST]!.at).toBe(HOME);
  });
  it('is led away from whatever they were at, the leader as well', () => {
    for (const who of [STEWARD, YOU]) {
      const host = say({ aim: 'come-back', means: { stock: {}, bands: [], people: [who] } });
      const r = new Reign(stubbed({ instead: war(() => ({ acts: [act(FOE, { at: STAIRS, say: host })] })) }));
      r.s.slices.war.taken[who] = { by: THEIRS, since: 0 };
      r.s.slices.time.bodies[FOE]!.at = HOME;
      const body = r.s.slices.time.bodies[who]!;
      if (who !== YOU) body.doing = { act: act(who, { verb: 'wait', venue: 'hall', until: 90 * DAY }), began: 0, ends: 90 * DAY };
      for (let i = 0; i < 40 && r.now < 14 * DAY; i++) r.wait(14 * DAY);
      expect(r.s.slices.time.bodies[who]!.at, who).toBe(STAIRS);
    }
  });
  it('can talk to whoever holds them, also if nobody has sat down', () => {
    const r = new Reign(stubbed({ instead: { war: (kit) => { const x = stubs.war(kit); return { ...x, system: { ...x.system, can: () => [offer] } }; } } }));
    const offer: Form = { verb: 'offer', at: HOME, venue: 'table', to: [STEWARD], about: [], aims: [], parts: [], costs: 0, full: null, seenBy: [] };
    const has = (): boolean => r.view.can.some((f) => f.verb === 'offer' && f.venue === 'table' && f.to.includes(STEWARD));
    expect(has()).toBe(false);
    r.s.slices.war.taken[YOU] = { by: THEIRS, since: 0 };
    expect(has()).toBe(true);
  });
});

describe('a march', () => {
  it('can have a day and bread, and with bread it is as slow as the carts', () => {
    const r = new Reign(stubbed()), f = r.form('go', (x) => x.at === 'l:cold-kitchen' && x.aims.includes('take')), band = f.means!.bands[0]!;
    expect(f.parts).toContain('by');
    expect(f.full).toBeGreaterThan(f.costs);
    const march = (grain: number): number => {
      const x = new Reign(stubbed());
      x.do('go', { at: f.at, about: f.at, say: say({ aim: 'take', about: f.at, by: 30 * DAY, means: { stock: grain > 0 ? { grain } : {}, bands: [band], people: [] } }) }, (y) => y.aims.includes('take'));
      const out = x.made('set-out').find((y) => y.by === YOU)!;
      return (out.data as { due: number }).due - out.at;
    };
    expect(march(20)).toBeGreaterThan(march(0));
  });
});

describe('a talk', () => {
  it('is over when the last one in it dies', () => {
    const dead: NewFact<'person.died'> = { kind: 'person.died', at: 8 * DAY + 480, where: HOME, by: null, who: [PRIEST], act: null, data: { of: 'illness' }, charges: [], cause: [], seenBy: [STEWARD] };
    const r = new Reign(stubbed({ instead: war(() => ({ facts: [dead] })) }));
    r.until(8 * DAY + 475);
    r.do('see', { to: [PRIEST], venue: 'table' });
    expect(r.view.scene.kind).toBe('meeting');
    while (r.now < 8 * DAY + 480) r.do('ask', { to: [PRIEST], about: THIN });
    expect(r.s.slices.affairs.meeting).toBeNull();
  });
});

describe('whoever was sent', () => {
  it('comes home when it is done', () => {
    const r = new Reign(stubbed());
    r.do('order', { to: [STEWARD], venue: 'table', about: THIN, say: say({ aim: 'count', about: THIN }) });
    r.until(12 * DAY);
    expect(r.made('order.done').some((f) => f.by === STEWARD)).toBe(true);
    expect(r.made('came').filter((f) => f.by === STEWARD).map((f) => f.where)).toEqual([THIN, HOME]);
    expect(r.s.slices.time.bodies[STEWARD]).toMatchObject({ at: HOME, doing: null });
  });
});

describe('whoever sits with the leader', () => {
  it('says what they want in the minute in which they come in', () => {
    const wish = act(PRIEST, { verb: 'ask', to: [YOU], venue: 'table', want: [{ that: 'gets', who: PRIEST, what: 's:grain', n: 5 }] });
    const r = new Reign(stubbed({ instead: { affairs: (kit) => {
      const { system } = stubs.affairs(kit);
      return { system: { ...system, act: { ...system.act, see: (a, c) => { const o = system.act!.see!(a, c); return { ...o, acts: [...o.acts, wish] }; } } } };
    } } }));
    r.until(8 * DAY + 480);
    const asked = r.do('see', { to: [PRIEST], venue: 'table' }).find((f) => f.kind === 'asked');
    expect(asked).toMatchObject({ by: PRIEST, at: 8 * DAY + 480 });
  });
});
