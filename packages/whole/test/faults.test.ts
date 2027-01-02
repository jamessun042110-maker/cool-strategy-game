/** What five independent readers found wrong in the clock. Each of these was once a real fault. */
import { describe, expect, it } from 'vitest';
import type { Act, Due, FactOf, Form, Minute, NewFact, PersonId, PlaceId, State, System, Verb } from '@holds/contracts';
import { stubs } from '@holds/stubs';
import { copy, diceOf, type More } from '@holds/whole';
import { anything } from '@holds/whole/robot';
import { DAY, HOME, kinds, Reign, say, stubbed, YOU } from './play.ts';

const k = stubbed(), WATCH = 240, WEEK = 7 * DAY, at = (day: number, hour: number, minute = 0): Minute => day * DAY + hour * 60 + minute;
const THIN: PlaceId = 'l:thin-acre', COLD: PlaceId = 'l:cold-kitchen', STAIRS: PlaceId = 'l:grey-stairs', STEWARD: PersonId = 'p:steward', PRIEST: PersonId = 'p:priest', KITCHEN: PersonId = 'p:holder-cold-kitchen';
const act = (verb: Verb, x: Partial<Act> = {}): Act => ({ by: YOU, verb, to: [], venue: 'hall', at: HOME, before: [], about: null, say: null, give: [], want: [], until: null, ...x });
const body = (r: Reign, who: PersonId = YOU): NonNullable<State['slices']['time']['bodies'][PersonId]> => r.s.slices.time.bodies[who]!;
const from = (minute: Minute, seed = 1, kernel = k): Reign => { const r = new Reign(kernel, seed); r.until(minute); return r; };
const talk = (r: Reign, who: PersonId = PRIEST): void => { r.do('see', { to: [who], venue: 'table' }); };
const open = (r: Reign): boolean => r.view.scene.kind === 'meeting';
const order = (r: Reign, aim: Parameters<typeof say>[0]['aim'], about: PlaceId, more: Partial<Parameters<typeof say>[0]> = {}): void => { r.do('order', { to: [STEWARD], venue: 'table', about, say: say({ aim, about, ...more }) }); };
/** A letter to Cold Kitchen brings news to the door 960 minutes later, whatever the leader does by then. */
const letter = (r: Reign): Minute => { r.do('ask', { to: [KITCHEN], venue: 'letter', about: COLD }); return r.now + 960; };
/** The stand-in for Rivals, with something added to the calendar. */
const planned = (dues: Due[], due: (d: Due, now: Minute) => { facts?: NewFact<'person.died' | 'sign'>[]; dues?: Due[]; acts?: Act[] }): NonNullable<More['instead']> => ({
  war: (kit) => {
    const { api, system } = stubs.war(kit), added = dues.map((d) => d.what);
    return { api, system: { ...system,
      begin: (setup, c, cast) => { const o = system.begin(setup, c, cast); return { ...o, dues: [...o.dues, ...dues] }; },
      due: (d, c) => (added.includes(d.what) ? { mine: c.mine, facts: [], dues: [], acts: [], ...due(d, c.s.slices.time.now) } : system.due(d, c)) } };
  },
});
const plan = (when: Minute, what = 'test'): Due => ({ at: when, to: 'war', what, data: null });

describe('a save', () => {
  it('opens as the same world, on whatever morning somebody pressed Stop', () => {
    let stops = 0;
    for (const seed of [1, 2, 3, 4]) {
      const r = new Reign(k, seed), saved = new Reign(k, seed), dice = diceOf(seed);
      for (let i = 0; i < 90 && !r.s.slices.chronicle.end; i++) {
        const days = k.run(r.s, anything.choose(r.view, diceOf(seed + i)));
        let step = days.next(false);
        for (let n = 0; !step.done; n++) step = days.next(dice.chance(300, 'stop', String(i), String(n)) && ++stops > 0);
        r.s = step.value.state;
        saved.play(copy(step.value.act));
        expect(k.hash(saved.s), `seed ${seed}, act ${i}, ${step.value.act.verb}`).toBe(k.hash(r.s));
      }
    }
    expect(stops).toBeGreaterThan(50);
  });
  it('holds what was played, and a date that is no number is none', () => {
    const r = from(at(8, 8), 1, stubbed({ watched: false })), f = r.form('promise', (x) => x.venue === 'table'), give = f.goals!.give!.slice(0, 1);
    for (const by of [5, r.now + 0.5]) expect(kinds(r.do('promise', { to: [STEWARD], venue: 'table', give, say: say({ aim: 'promise', by }) }))).toEqual(['cannot']);
    for (const until of [r.now + 0.5, r.now]) expect(kinds(r.do('wait', { until }))).toEqual(['cannot']);
    r.do('promise', { to: [STEWARD], venue: 'table', give, say: say({ aim: 'promise', by: Infinity }) });
    expect(k.hash(copy(r.s))).toBe(k.hash(r.s));
  });
  it('has facts of its own, which nobody changes any more', () => {
    const r = new Reign(k), waits = r.view.door[0]!.who.id;
    talk(r);
    const met = copy(r.made('met').at(-1)!);
    r.do('see', { to: [waits] }, (f) => f.to.includes(waits));
    expect(r.s.slices.affairs.meeting!.who).toContain(waits);
    expect(r.s.facts[met.id]).toEqual(met);
  });
});

describe('an act that was interrupted', () => {
  it('is offered with everything that was said, and going on with it finishes it once', () => {
    const r = new Reign(k);
    r.wait(at(1, 0, 30));
    const news = letter(r);
    r.until(at(1, 14));
    const give = r.form('swear').goals!.give!.slice(0, 1);
    r.do('swear', { to: [PRIEST], give, say: say({ aim: 'promise' }) });
    expect(r.now).toBe(news);
    const f = r.view.can[0]!;
    expect(f.again).toMatchObject({ verb: 'swear', give });
    r.play(f.again!);
    expect(r.now).toBe(news + f.costs);
    expect([r.made('vow.made').length, body(r).paused]).toEqual([1, null]);
  });
  it('ends at the minute it named, if it is a wait', () => {
    const r = from(at(8, 8)), news = letter(r);
    r.wait(at(11, 8));
    expect(r.now).toBe(news);
    for (let n = 0; r.now < at(11, 8); n++) {
      const [f] = r.view.can;
      expect([f!.again?.verb, f!.costs, n < 9]).toEqual(['wait', at(11, 8) - r.now, true]);
      if (n > 0) r.play(f!.again!);
      else for (let i = 0; i < 3; i++) r.do('ask', { to: [STEWARD], venue: 'table', about: HOME });
    }
    expect(r.now).toBe(at(11, 8));
  });
  it('is a journey to somebody, and still arrives', () => {
    const r = from(at(8, 8));
    letter(r);
    r.wait(at(8, 18));
    const f = r.form('see', (x) => x.at === STAIRS), arrives = r.now + f.costs - WATCH;
    r.do('see', { to: f.to.slice(0, 1), at: STAIRS });
    expect([r.now < arrives, open(r)]).toEqual([true, false]);
    expect(r.view.can[0]!.costs).toBe(arrives - r.now + WATCH);
    while (!open(r)) r.play(r.view.can[0]!.again!);
    expect([r.now, r.view.at]).toEqual([arrives, STAIRS]);
  });
  it('is no night of work, if it was a long journey', () => {
    const start = from(at(7, 15)).s;
    const ride = (stopped: boolean): (number | undefined)[] => {
      const x = new Reign(k, 1, copy(start));
      if (stopped) letter(x);
      x.until(at(8, 6, 30));
      x.do('go', { at: STAIRS }, (f) => f.aims.length === 0);
      expect(x.view.can[0]!.again !== undefined).toBe(stopped);
      while (x.view.at !== STAIRS) x.play(x.view.can[0]!.again!);
      return [x.now, x.s.slices.time.nightsAwake, x.s.slices.time.night?.owes];
    };
    expect(ride(true)).toEqual(ride(false));
  });
});

describe('a visit', () => {
  it('is not on offer while it is going on, and only words or a wait move the clock', () => {
    const r = from(at(8, 8));
    talk(r);
    expect(r.view.can.some((f) => f.again)).toBe(false);
    const now = r.now;
    expect(kinds(r.play(body(r).paused!.act))).toEqual(['cannot']);
    expect(r.now).toBe(now);
  });
  it('shows in its forms what is left of it, and that is what passes', () => {
    const r = from(at(8, 8));
    r.do('see', { to: [KITCHEN], at: COLD });
    r.do('ask', { to: [KITCHEN], about: THIN });
    const f = r.form('swear'), now = r.now, { left } = body(r).paused!;
    expect([f.costs, left > 0 && left < WATCH]).toEqual([left, true]);
    r.do('swear', { to: [KITCHEN], give: f.goals!.give!.slice(0, 1), say: say({ aim: 'promise' }) });
    expect([r.now, open(r)]).toEqual([now + left, false]);
  });
  it('lets somebody in, also over the change of a watch', () => {
    const r = new Reign(k), waits = r.view.door[0]!.who.id;
    r.wait(at(1, 1, 57));
    talk(r);
    const ends = r.now + body(r).paused!.left;
    r.do('see', { to: [waits] }, (f) => f.to.includes(waits));
    expect([r.now, r.s.slices.affairs.meeting!.who]).toEqual([at(1, 2, 2), [PRIEST, waits]]);
    expect(r.now + body(r).paused!.left).toBe(ends);
  });
  it('hears news that comes during its last words, before a week runs over it', () => {
    const r = from(at(8, 8)), news = letter(r);
    r.wait(news - 17);
    talk(r, STEWARD);
    while (open(r)) r.do('ask', { to: [STEWARD], about: THIN });
    expect(r.now).toBe(news + 3);
  });
  it('leaves a week that ends at midwinter, or on a morning with a date', () => {
    const r = from(at(312, 8));
    talk(r);
    r.wait();
    while (r.now < at(315, 6)) r.wait();
    expect([r.now, r.view.pause]).toEqual([at(315, 6), 'midwinter']);
    const p = from(at(10, 8)), come = p.form('promise', (x) => x.venue === 'table').goals!.give!.find((g) => g.that === 'comes' && g.what === THIN)!;
    p.do('promise', { to: [STEWARD], venue: 'table', give: [come], say: say({ aim: 'promise', by: at(13, 8) }) });
    talk(p);
    p.wait();
    expect(p.now).toBeLessThan(at(13, 8));
    expect(Object.values(p.s.slices.court.vows)[0]!.state).toBe('open');
  });
  it('gives the rest of the watch back if somebody dies in it', () => {
    const dies: NewFact<'person.died'> = { kind: 'person.died', at: at(1, 10, 7), where: HOME, by: null, who: [PRIEST], act: null, data: { of: 'illness' }, charges: [], cause: [], seenBy: [YOU] };
    const closes = stubbed({ instead: {
      ...planned([plan(dies.at)], () => ({ facts: [dies] })),
      affairs: (kit) => {
        const { system } = stubs.affairs(kit);
        return { system: { ...system, hear: (f, c) => { const o = system.hear(f, c); if (f.kind === 'person.died') c.mine.meeting = null; return o; } } };
      },
    } });
    const r = from(at(1, 10), 1, closes);
    talk(r);
    while (open(r)) r.do('ask', { to: [PRIEST], about: THIN });
    expect(r.now).toBe(at(1, 10, 10));
  });
});

describe('one price', () => {
  it('for an act elsewhere, whatever the gear is by the time somebody arrives', () => {
    const r = from(at(1, 14)), f = r.form('see', (x) => x.at === STAIRS), start = r.now;
    expect(f.costs).toBeLessThan(WEEK);
    r.do('see', { to: f.to.slice(0, 1), at: STAIRS });
    while (!open(r)) r.play(r.view.can[0]!.again!);
    r.wait();
    expect(r.now).toBe(start + f.costs);
  });
  it('for several things by letter, and they take the evening', () => {
    const r = from(at(8, 8)), f = r.form('offer', (x) => x.venue === 'letter'), { give, want } = f.goals!;
    const two = { to: f.to.slice(0, 1), venue: 'letter', give: ['s:grain', 's:silver'].map((what) => give!.find((g) => g.what === what && g.who === f.to[0])!), want: want!.slice(0, 1) } as const;
    expect([f.costs, f.full]).toEqual([0, WEEK]);
    r.do('offer', { ...two, give: [...two.give] });
    expect(r.s.slices.time.evening).toBe(at(15, 8));
    r.s.slices.time.gear = 'run';
    const last = r.do('offer', { ...two, give: [...two.give] });
    expect(kinds(last)).toEqual(['cannot']);
  });
  it('for an order that is explained: one evening in a quiet week, and the line said in passing stays free', () => {
    const r = from(at(8, 10)), why = (): Form => r.form('order', (f) => f.venue === 'table' && f.parts.includes('why'));
    r.s.slices.time.evening = r.now + 3 * DAY;
    expect([why().costs, why().full, why().blocked?.key]).toEqual([0, WEEK, 'blocked.evening']);
    const plain = r.form('order', (f) => f.venue === 'table' && !f.blocked);
    expect([plain.costs, plain.full, plain.parts.includes('why')]).toEqual([0, null, false]);
  });
  it('for marching with a band, which has to be named, and once', () => {
    const r = from(at(8, 8)), f = r.form('go', (x) => x.at === THIN && x.aims.includes('raid')), [band] = f.means!.bands;
    expect(r.form('go', (x) => x.at === THIN && x.aims.includes('hold')).costs).toBe(f.costs + 60);
    for (const bands of [[], [band!, band!]]) expect(kinds(r.do('go', { at: THIN, about: THIN, say: say({ aim: 'raid', about: THIN, means: { stock: {}, bands, people: [] } }) }, (x) => x.aims.includes('raid')))).toEqual(['cannot']);
    for (const stock of [{ arrows: 1 }, { arrows: -5 }, { horses: 1000 }]) expect(kinds(r.do('go', { at: THIN, about: THIN, say: say({ aim: 'raid', about: THIN, means: { stock, bands: [band!], people: [] } }) }, (x) => x.aims.includes('raid')))).toEqual(['cannot']);
    expect(kinds(r.play(act('go', { venue: 'road', at: HOME })))).toEqual(['cannot']);
    expect(r.form('go', (x) => x.at === COLD && x.aims.includes('find-out')).costs).toBeGreaterThan(WATCH);
  });
  it('for a gift that was promised, and not for something else to the same person', () => {
    const r = from(at(8, 8)), f = r.form('share'), grain = f.goals!.give!.find((g) => g.what === 's:grain')!, other = f.goals!.give!.find((g) => g.what !== 's:grain' && g.who === grain.who)!;
    r.s.slices.court.vows['v:test'] = { id: 'v:test', kind: 'promise', by: YOU, to: [grain.who as PersonId], words: act('promise', { give: [grain] }), heard: [], due: r.now + 20 * DAY, state: 'open', asked: 'f:0' };
    const costs = (give: NonNullable<typeof f.goals>['give']): number => { const x = new Reign(k, 1, copy(r.s)); x.play(act('share', { to: [grain.who as PersonId], venue: f.venue, at: f.at, give: give! })); return x.s.slices.time.evening - x.now; };
    expect(costs([{ ...grain, n: 1 }])).toBeLessThanOrEqual(0);
    expect(costs([{ ...other, n: 1 }])).toBeGreaterThanOrEqual(0);
    expect(kinds(r.play(act('share', { to: [grain.who as PersonId], venue: f.venue, at: f.at, give: [grain, grain] })))).toEqual(['cannot']);
  });
});

describe('orders', () => {
  const did = (r: Reign): (string | undefined)[] => r.made('order.done').filter((f) => f.by === STEWARD).map((f) => f.act?.at);
  it('replace each other by night as by day, and a recall leaves nothing to do', () => {
    const r = from(at(8, 23));
    order(r, 'find-out', THIN);
    order(r, 'find-out', COLD);
    r.until(at(12, 6));
    expect(did(r)).toEqual([COLD]);
    const back = from(at(8, 23));
    order(back, 'find-out', THIN);
    order(back, 'come-back', HOME);
    back.until(at(12, 6));
    expect(back.made('came').filter((f) => f.by === STEWARD)).toEqual([]);
  });
  it('send everybody off together, also in the night', () => {
    const r = from(at(8, 23));
    order(r, 'guard', THIN, { means: { stock: {}, bands: [], people: ['p:boatmaster'] } });
    expect(r.made('set-out').filter((f) => f.act?.at === THIN && f.at >= at(8, 23)).map((f) => [f.by, f.at])).toEqual([[STEWARD, at(8, 23)], ['p:boatmaster', at(8, 23)]]);
  });
  it('may be answered with a deed and a promise, and both are done', () => {
    const both = stubbed({ instead: { mind: (kit) => {
      const { api, system } = stubs.mind(kit);
      return { system, api: { ...api, fill: (who, told, s, answer) => {
        const one = api.fill(who, told, s, answer), [deed] = one.does;
        return deed ? { ...one, does: [deed, { ...deed, verb: 'promise', venue: 'hall', to: ['p:holder-thin-acre'], about: 's:grain', say: null, give: [{ that: 'gets', who: 'p:holder-thin-acre', what: 's:grain', n: 10 }], want: [] }] } : one;
      } } };
    } } });
    const r = from(at(8, 8), 1, both);
    order(r, 'build', THIN);
    r.until(at(14, 6));
    expect(r.s.slices.land.places[THIN]!.works).toHaveLength(1);
    expect(r.made('vow.made').some((f) => f.by === STEWARD)).toBe(true);
  });
  it('are done one after the other, also if one of them takes no time', () => {
    const goes = (x: Partial<Act>): Act => act('go', { by: STEWARD, venue: 'road', at: THIN, cause: [], ...x });
    const three = stubbed({ instead: planned([plan(at(8, 8))], () => ({ acts: [goes({ say: say({ aim: 'find-out', about: THIN }) }), goes({ say: say({ aim: 'send-word', about: THIN }) }), goes({ at: HOME })] })) });
    const r = from(at(10, 8), 1, three);
    expect(r.made('came').filter((f) => f.by === STEWARD).at(-1)!.where).toBe(HOME);
  });
});

describe('sleep that is owed', () => {
  /** Rides home from Thin Acre through the night and is there at 06:00. */
  const ridden = (day: number): Reign => {
    const r = from(at(day - 1, 6));
    const go = (to: PlaceId): void => { r.do('go', { at: to }, (f) => f.aims.length === 0); while (r.view.at !== to) r.play(r.view.can[0]!.again!); };
    go(THIN);
    while (r.now < at(day, 0) - 120) r.wait(at(day, 0) - 120);
    go(HOME);
    return r;
  };
  it('does not swallow midwinter', () => {
    const r = ridden(315);
    expect([r.now, r.view.pause, r.s.slices.time.night!.owes]).toEqual([at(315, 6), 'midwinter', WATCH]);
    // A letter costs nothing, not even the morning. After that the leader sleeps.
    r.do('ask', { to: [KITCHEN], venue: 'letter', about: COLD });
    expect(r.now).toBe(at(315, 6));
    r.wait(at(315, 10));
    expect([r.now, r.s.slices.time.night!.owes]).toEqual([at(315, 10), 0]);
  });
  it('is not slept while somebody talks', () => {
    const r = ridden(315);
    talk(r);
    r.do('ask', { to: [PRIEST], about: THIN });
    expect(r.s.slices.time.night!.busy).toBeGreaterThan(at(315, 6));
  });
});

describe('the stand-in for Land', () => {
  it('gives away what is in the store once, whoever gets it', () => {
    const r = from(at(8, 9)), f = r.form('share', (x) => x.venue === 'hall'), give = (f.goals?.give ?? []).filter((g) => g.what === 's:grain').slice(0, 2), store = r.s.slices.land.places[HOME]!.stock.grain;
    expect(give).toHaveLength(2);
    r.do('share', { to: f.to.slice(0, 1), venue: 'hall', give });
    expect((r.made('stock.drawn') as FactOf<'stock.drawn'>[]).filter((x) => x.data.stock === 'grain').reduce((n, x) => n + x.data.n, 0)).toBeLessThanOrEqual(store);
  });
});

describe('a question', () => {
  const wish = { that: 'gets' as const, who: PRIEST, what: 's:grain' as const, n: 5 };
  const asked = (): Reign => from(at(8, 9), 1, stubbed({ instead: planned([plan(at(8, 8))], () => ({ acts: [act('ask', { by: PRIEST, to: [YOU], venue: 'table', want: [wish], cause: [] })] })) }));
  it('has a free yes and a free no', () => {
    for (const how of ['yes', 'no'] as const) {
      const r = asked(), q = r.view.asked![0]!, f = q[how], began = r.now;
      expect(q).toMatchObject({ by: PRIEST, want: [wish] });
      const again = r.view.can.find((x) => x.verb === f.verb && x.about.includes(q.fact))!;
      expect([again.costs, again.full]).toEqual([0, null]);
      r.do(f.verb, { to: [PRIEST], venue: f.venue, about: q.fact, give: how === 'yes' ? q.want : [] }, (x) => x.about.includes(q.fact));
      expect(r.now).toBe(began);
      expect(r.view.asked).toEqual([]);
      if (how === 'yes') expect(Object.values(r.s.slices.court.vows).some((v) => v.by === YOU && v.to.includes(PRIEST) && v.words.give.some((g) => g.what === 's:grain'))).toBe(true);
    }
  });
  it('waits for three days and no longer', () => {
    const r = asked();
    r.until(at(12, 9));
    expect(r.view.asked).toEqual([]);
  });
});

describe('the kernel', () => {
  const rivals = (change: (system: System<'rivals'>) => Partial<System<'rivals'>>): Reign => new Reign(stubbed({ instead: { rivals: (kit) => { const { system } = stubs.rivals(kit); return { system: { ...system, ...change(system) } }; } } }));
  it('stops a system that changes a fact, somebody\'s View, or its own slice while it is only asked', () => {
    const any = <T>(x: T): Record<string, never> => x as Record<string, never>;
    expect(() => rivals((x) => ({ hear: (f, c) => { any(f)['at'] = 0 as never; return x.hear(f, c); } }))).toThrow('rivals tried to change "at"');
    expect(() => rivals((x) => ({ see: (who, c) => { any(c.mine)['powers'] = {} as never; return x.see!(who, c); } })).view).toThrow('rivals tried to change "powers"');
    expect(() => rivals((x) => ({ hear: (f, c) => { any(c.view(YOU).date)['year'] = 9 as never; return x.hear(f, c); } })).until(at(2, 6))).toThrow('rivals tried to change "year"');
  });
  it('stops a cause that is nowhere, and a minute that never ends', () => {
    const sign: NewFact<'sign'> = { kind: 'sign', at: at(2, 10), where: HOME, by: null, who: [], act: null, data: { id: 'x' } as never, charges: [], cause: [3], seenBy: [] };
    expect(() => from(at(3, 6), 1, stubbed({ instead: planned([plan(at(2, 10))], () => ({ facts: [sign] })) }))).toThrow('"sign" names a cause that is not in its answer');
    expect(() => from(at(3, 6), 1, stubbed({ instead: planned([plan(at(2, 10), 'odd')], (d) => ({ dues: [d] })) }))).toThrow(`Minute ${at(2, 10)} never ends. The last thing on the calendar was "odd" for war.`);
  });
  it('lets the head of another power ride wherever the form says, whatever they are going to say there', () => {
    const head: PersonId = 'p:head-grey-stairs', goes = act('go', { by: head, venue: 'road', at: THIN, about: 's:grain', want: [{ that: 'gets', who: head, what: 's:grain', n: 5 }], cause: [], say: say({ aim: 'win-over', about: 'p:holder-thin-acre', by: at(40, 6), tellMe: 'when-done' }) });
    const r = from(at(12, 6), 1, stubbed({ instead: planned([plan(at(8, 8))], () => ({ acts: [goes] })) }));
    expect(r.made('cannot').filter((f) => f.by === head)).toEqual([]);
    expect(r.made('came').some((f) => f.by === head && f.where === THIN)).toBe(true);
  });
  it('holds a ruler to their forms in what they plan, and not in what an affair makes of them', () => {
    const head: PersonId = 'p:head-grey-stairs', writes = act('ask', { by: head, to: [YOU], venue: 'letter', at: STAIRS, about: 'p:nobody-lists', want: [{ that: 'gets', who: head, what: 's:grain', n: 77 }], cause: [] });
    const affair = from(at(12, 6), 1, stubbed({ instead: planned([plan(at(8, 8))], () => ({ acts: [writes] })) }));
    expect(affair.made('cannot').filter((f) => f.by === head)).toEqual([]);
    expect(affair.view.asked?.[0]).toMatchObject({ by: head, want: writes.want });
    const w = rivals((x) => ({ begin: (setup, c, cast) => { const o = x.begin(setup, c, cast); return { ...o, dues: [...o.dues, { ...plan(at(8, 8)), to: 'rivals' }] }; }, due: (d, c) => (d.what === 'test' ? { mine: c.mine, facts: [], dues: [], acts: [writes] } : x.due(d, c)) }));
    w.until(at(12, 6));
    expect(w.made('cannot').filter((f) => f.by === head)).toHaveLength(1);
  });
  it('plays the same reign for somebody who reads nothing', () => {
    const quiet = new Reign(stubbed({ silent: true }), 2).random(60), loud = new Reign(k, 2).random(60);
    expect(k.hash(quiet.s)).toBe(k.hash(loud.s));
    expect(quiet.view.names[STEWARD]).toBe(loud.view.names[STEWARD]);
  });
  it('shows a system that asks the same View, one field at a time', () => {
    let seen = 0;
    const watch = (x: System<'rivals'>): Partial<System<'rivals'>> => ({ due: (d, c) => {
      for (const who of [YOU, STEWARD]) { const { state, ...whole } = { ...c.view(who), state: 0 }; expect(k.view(copy(c.s) as State, who)).toEqual(whole); seen += 1 + state; }
      return x.due(d, c);
    } });
    rivals(watch).until(at(40, 6));
    expect(seen).toBeGreaterThan(0);
  });
  it('lets a system ask for somebody in the middle of a reign, and they are there at once', () => {
    const NEW: PersonId = 'p:new-voice', ask = { id: NEW, as: 'voice' as const, at: THIN, people: 'n:river' as const };
    const asks = (x: System<'rivals'>): Partial<System<'rivals'>> => ({ hear: (f, c) => ({ ...x.hear(f, c), ...(f.kind === 'came' && !c.s.slices.court.people[NEW] ? { cast: [ask] } : {}) }) });
    const r = rivals(asks);
    r.until(at(40, 6));
    expect(r.s.slices.court.people[NEW]).toMatchObject({ home: THIN, dead: null });
    expect(body(r, NEW).at).toBe(THIN);
  });
  it('names after the reign only what is still remembered', () => {
    const r = new Reign(k, 3);
    while (!r.s.slices.chronicle.end) r.wait(r.now + 200 * DAY);
    const f = r.form('wait'), now = r.now, { state, happened } = k.play(r.s, act('wait', { venue: f.venue, at: f.at, until: f.untils![0]! }));
    expect(state.slices.time.now - now).toBeGreaterThan(29 * 360 * DAY);
    expect(happened.every((id) => state.facts[id])).toBe(true);
    expect(state.slices.chronicle.end!.stage).toBe('the-back');
    expect(k.view(state, YOU).can).toEqual([]);
  });
});
