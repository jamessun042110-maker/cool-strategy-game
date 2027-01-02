/** A place that is shut in: with somebody inside who opens, with nobody who does, and with somebody who comes from outside. */
import type { Act, Decision, Make, PersonId, PlaceId, PowerId, State } from '@holds/contracts';
import { stubs } from '@holds/stubs';
import { describe, expect, it } from 'vitest';
import { begins, shut } from '../src/siege.ts';
import { make } from '../src/system.ts';
import { DAY, Reign, say, world, YOU } from '../lab/reign.ts';

const FORD: PlaceId = 'l:red-ford', HOME: PlaceId = 'l:two-ovens', KEEPER: PersonId = 'p:holder-red-ford', GUARD: PersonId = 'p:captain-you', THEIRS: PersonId = 'p:captain-grey-stairs', THEM: PowerId = 'w:grey-stairs';
type Does = Decision['does'];
/** Whoever is asked to open answers as the test wants, and nobody else is touched. */
const minded = (opens: Partial<Record<PersonId, (s: State) => Does>>): Make<'mind'> => (kit) => {
  const real = stubs.mind(kit);
  return { ...real, api: { ...real.api, decide: (who, asked, s) => { const x = opens[who], d = real.api.decide(who, asked, s); return asked.say?.aim === 'open' ? { ...d, does: x ? x(s) : 'refuses', asksFor: null } : d; } } };
};
interface Sent { on: number; by: PersonId; at: PlaceId; bands: string[]; until?: number }
/** Orders that somebody gives on the second morning or later, done as they stand. */
const sent = (...list: Sent[]): Make<'war'> => (kit) => {
  const real = make(kit);
  return { ...real, system: { ...real.system, due: (d, c) => {
    const out = real.system.due(d, c), day = Math.floor(c.s.slices.time.now / DAY);
    if (d.what !== 'day') return out;
    const acts = list.filter((x) => x.on === day).map(({ by, at, bands, until }): Act => ({ by, verb: 'go', to: [], venue: 'road', at, before: [], about: at, say: say({ aim: until === undefined ? 'hold' : 'take', about: at, by: until === undefined ? null : until * DAY, means: { stock: {}, bands: bands as `b:${string}`[], people: [] } }), give: [], want: [], until: null, cause: [] }));
    return { ...out, acts: [...out.acts, ...acts] };
  } } };
};
/** Your guard lies before the ford with a hundred and fifty men, from the fourth day on. */
function lies(opens: Partial<Record<PersonId, (s: State) => Does>>, more: Sent[] = [], until = 100, men = 150): Reign {
  const r = new Reign(world({ instead: { mind: minded(opens), war: sent({ on: 2, by: GUARD, at: FORD, bands: ['b:guard-you'], until }, ...more) } }));
  r.s.slices.war.bands['b:guard-you']!.men = men;
  r.s.slices.war.bands['b:guard-grey-stairs']!.men = 300;
  return r;
}
const ford = (r: Reign) => r.s.slices.land.places[FORD]!.answersTo;

describe('A siege', () => {
  it('begins when a host lies down with a day in the sentence, and nobody storms anything', () => {
    const r = lies({});
    r.until(8 * DAY);
    expect(r.s.slices.war.sieges).toMatchObject([{ at: FORD, by: 'w:you' }]);
    expect(r.made('siege.set').map((f) => [f.where, f.by, f.who])).toEqual([[FORD, GUARD, [KEEPER]]]);
    expect(r.made('field.won', 'field.lost', 'gate.opened')).toEqual([]);
  });
  it('goes on when the war of the besieged is over for them, and ends with a treaty', () => {
    for (const how of ['gone-home', 'treaty'] as const) {
      const r = lies({});
      r.until(8 * DAY);
      const id = `f:over-${how}` as const;
      r.s.facts[id] = { ...r.made('siege.set')[0]!, id, at: r.now, kind: 'war.over', by: 'p:head-grey-stairs', who: [YOU], where: 'l:grey-stairs', cause: [], data: { how } } as never;
      for (const at of ['p:head-grey-stairs', YOU, 'l:grey-stairs'] as const) (r.s.about[at] ??= []).push(id);
      r.until(11 * DAY);
      expect([how, r.s.slices.war.sieges.length]).toEqual([how, how === 'treaty' ? 0 : 1]);
    }
  });
  it('lets somebody through who was set free before the wall', () => {
    const r = lies({});
    r.until(8 * DAY);
    r.s.slices.time.bodies[THEIRS]!.at = FORD;
    expect(shut(THEIRS, r.s)).toBe(true);
    r.s.facts['f:free'] = { ...r.made('siege.set')[0]!, id: 'f:free', at: r.now, kind: 'after.free', who: [THEIRS], where: FORD, data: null } as never;
    (r.s.about[THEIRS] ??= []).push('f:free');
    expect(shut(THEIRS, r.s)).toBe(false);
  });
  it('waits for the last of them, if they are on the last of the road, and goes home if there are none', () => {
    for (const late of [true, false]) {
      const r = new Reign(world({ instead: { mind: minded({}) } }));
      r.until(2 * DAY);
      const { war, time } = r.s.slices, guard = war.bands['b:guard-you']!, act: Act = { by: GUARD, verb: 'go', to: [], venue: 'road', at: FORD, before: [], about: FORD, say: say({ aim: 'take', about: FORD, by: 60 * DAY, means: { stock: {}, bands: ['b:guard-you'], people: [] } }), give: [], want: [], until: null, cause: [] };
      Object.assign(guard, { men: 90, at: FORD });
      Object.assign(war.bands['b:guard-grey-stairs']!, { men: 100, at: FORD });
      time.bodies[GUARD]!.at = FORD;
      war.bands['b:levy-thin-acre'] = { ...guard, id: 'b:levy-thin-acre', captain: 'p:holder-thin-acre', from: 'l:thin-acre', men: late ? 200 : 5, homeBy: 60 * DAY, at: { road: [HOME, FORD], left: r.now - 600, due: r.now + 60 } };
      const out = begins(act, 'w:you', [], { s: r.s, mine: war, ask: { land: stubs.land({ content: {} } as never).api } } as unknown as Parameters<typeof begins>[3]);
      expect([out.dues.map((d) => [d.what, d.at]), out.facts.map((f) => f.kind), war.sieges]).toEqual(late ? [[['siege.set', r.now + 90]], [], []] : [[], ['order.bent'], []]);
    }
  });
  it('is led by your own captain, and the place is yours, even if a friend brought more men', () => {
    const r = lies({ [KEEPER]: () => 'usual' });
    r.until(5 * DAY);
    const { war, time } = r.s.slices, HEAD: PersonId = 'p:head-friend', FRIEND: PowerId = 'w:friend';
    war.bands['b:friend'] = { ...war.bands['b:guard-you']!, id: 'b:friend', of: FRIEND, captain: HEAD, men: 400 };
    r.s.slices.rivals.powers[FRIEND] = { ...r.s.slices.rivals.powers[THEM]!, id: FRIEND, head: HEAD, seat: 'l:long-marsh' };
    r.s.slices.court.people[HEAD] = { ...r.s.slices.court.people[THEIRS]!, id: HEAD };
    time.bodies[HEAD] = { ...structuredClone(time.bodies[THEIRS]!), at: FORD };
    const f = Object.values(r.s.facts)[0]!;
    r.s.facts['f:call'] = { ...structuredClone(f), id: 'f:call', at: r.now, kind: 'war.called', by: YOU, who: [HEAD], data: null, act: { by: YOU, verb: 'call', to: [HEAD], venue: 'hall', at: HOME, before: [], about: FORD, say: say({ aim: 'take', about: FORD }), give: [], want: [], until: null } } as never;
    war.calls = [{ fact: 'f:call', by: YOU, say: say({ aim: 'take', about: FORD }), answers: { [HEAD]: 'full' } }];
    r.until(16 * DAY);
    expect([r.made('gate.opened')[0]!.by, ford(r)]).toEqual([GUARD, 'w:you']);
  });
  it('ends with an open gate if somebody inside has had enough. They are asked every five days', () => {
    const r = lies({ [KEEPER]: (s) => (s.slices.time.now > 12 * DAY ? 'usual' : 'refuses') });
    r.until(13 * DAY);
    expect(ford(r)).toBe(THEM);
    r.until(16 * DAY);
    const [gate] = r.made('gate.opened');
    expect([ford(r), gate!.by, gate!.who, r.s.slices.war.sieges]).toEqual(['w:you', GUARD, [KEEPER], []]);
    expect(r.made('order.done').some((f) => f.by === GUARD && f.data.aim === 'take')).toBe(true);
    expect((gate!.at - r.made('siege.set')[0]!.at) % (5 * DAY)).toBe(0);
  });
  it('lets nobody out but the men who lie there', () => {
    const r = lies({});
    r.until(8 * DAY);
    const { shut } = r.s.slices.war.sieges.length ? make({} as never).api : { shut: undefined };
    for (const who of [KEEPER, GUARD, YOU]) r.s.slices.time.bodies[who]!.at = FORD;
    expect([KEEPER, GUARD, YOU].map((who) => shut!(who, r.s))).toEqual([true, false, false]);
    r.s.slices.war.sieges[0]!.by = THEM;
    expect([KEEPER, GUARD, YOU].map((who) => shut!(who, r.s))).toEqual([false, true, true]);
    expect(r.view.can.some((f) => f.verb === 'go' && !f.blocked && f.at !== FORD)).toBe(false);
    // Whoever they hold goes where they go.
    r.s.slices.war.taken[GUARD] = { by: THEM, since: r.now };
    expect(shut!(GUARD, r.s)).toBe(false);
  });
  it('is over on the morning on which there are fewer outside than inside', () => {
    const r = lies({});
    r.until(8 * DAY);
    r.s.slices.war.bands['b:guard-you']!.men = 40;
    r.s.slices.war.taken[KEEPER] = { by: 'w:you', since: r.now };
    r.until(12 * DAY);
    expect(r.s.slices.war.sieges).toEqual([]);
    expect(r.made('order.bent').find((f) => f.by === GUARD)!.because![0].line).toBe('because.too-few');
    expect(r.bands.find((b) => b.id === 'b:guard-you')!.at).toBe(HOME);
    // Whoever they held goes home with them, to their home.
    expect(r.s.slices.time.bodies[KEEPER]!.at).toBe(HOME);
  });
  it('is not even begun by too few', () => {
    const r = lies({}, [], 100, 50);
    r.until(9 * DAY);
    expect(r.made('siege.set')).toEqual([]);
    expect(r.bands.find((b) => b.id === 'b:guard-you')!.at).toBe(HOME);
  });
  it('is fought out before the walls if somebody comes to their help', () => {
    const r = lies({}, [{ on: 7, by: THEIRS, at: FORD, bands: ['b:guard-grey-stairs'] }]);
    r.until(12 * DAY);
    const [won] = r.made('field.won');
    expect([won!.where, won!.data.of, won!.data.over]).toEqual([FORD, THEM, 'w:you']);
    expect([r.s.slices.war.sieges, ford(r)]).toEqual([[], THEM]);
  });
  it('ends in a storm on the day that was given for it, if there are men enough', () => {
    const r = lies({}, [], 12, 400);
    r.until(14 * DAY);
    expect(r.made('field.won').map((f) => [f.where, f.data.of])).toEqual([[FORD, 'w:you']]);
    expect(ford(r)).toBe('w:you');
  });
  it('shows whoever is inside that the bread runs out, once', () => {
    const r = lies({});
    r.until(9 * DAY);
    r.s.slices.land.places[FORD]!.larder = 100;
    r.s.slices.land.places[FORD]!.stock.grain = 0;
    r.until(20 * DAY);
    const signs = r.made('sign').filter((f) => f.data.line.startsWith('sign.siege.'));
    expect(signs.map((f) => f.data.line).sort()).toEqual(['sign.siege.larder', 'sign.siege.last-bread', 'sign.siege.no-smoke']);
    expect(signs.find((f) => f.data.line === 'sign.siege.larder')!.seenBy).toContain(KEEPER);
    expect(signs.find((f) => f.data.line === 'sign.siege.no-smoke')!.seenBy).toContain(GUARD);
  });
});

describe('You before the walls', () => {
  it('can lie down there until a day, storm it when you like, and then it is yours', () => {
    const r = new Reign(world({ instead: { mind: minded({}) } }));
    r.s.slices.war.bands['b:guard-you']!.men = 400;
    r.until(2 * DAY);
    r.do('go', { at: FORD, about: FORD, say: say({ aim: 'hold', about: FORD, means: { stock: {}, bands: ['b:guard-you'], people: [] } }) }, (f) => f.aims.includes('hold'));
    while (r.view.at !== FORD) r.do('wait', { until: r.now + 240 });
    const form = r.form('go', (f) => f.at === FORD && f.aims.includes('take'));
    r.do('go', { at: FORD, about: FORD, say: say({ aim: 'take', about: FORD, by: r.now + 60 * DAY, means: { stock: {}, bands: ['b:guard-you'], people: [] } }) }, (f) => f.aims.includes('take'));
    expect(form.parts).toContain('by');
    r.until(r.now + 6 * DAY);
    expect(r.s.slices.war.sieges.length).toBe(1);
    r.do('go', { at: FORD, about: FORD, say: say({ aim: 'take', about: FORD, means: { stock: {}, bands: ['b:guard-you'], people: [] } }) }, (f) => f.aims.includes('take'));
    r.do('wait', { until: r.now + 60 });
    expect(r.view.scene.kind).toBe('field');
    r.until(r.now + 3 * DAY);
    for (let i = 0; i < 15 && r.view.scene.kind === 'field'; i++) r.do('stand');
    expect([ford(r), r.s.slices.war.sieges, r.made('field.won')[0]!.by]).toEqual(['w:you', [], YOU]);
  });
});
