import { describe, expect, it } from 'vitest';
import type { Act, Demand, FactOf, PersonId, Vow } from '@holds/contracts';
import { stubs } from '@holds/stubs';
import { content } from '@holds/contracts/content';
import { PARTS, whole } from '@holds/whole';
import { DAY, HOME, Reign, stubbed, YOU } from './play.ts';

const k = stubbed(), WEEK = 7 * DAY, WATCH = 240;
/** Nothing waits, and the first day is over. */
const quiet = (seed = 1): Reign => { const r = new Reign(k, seed); r.until(8 * DAY + 360); expect(r.view.gear).toBe('run'); return r; };
const met = (r: Reign): FactOf<'met'> => r.made('met').at(-1) as FactOf<'met'>;
const act = (x: Partial<Act>): Act => ({ by: YOU, verb: 'promise', to: [], venue: 'table', at: HOME, before: [], about: null, say: null, give: [], want: [], until: null, ...x });
const vow = (due: number, more: Partial<Vow> = {}): Vow => ({ id: 'v:test', kind: 'promise', by: YOU, to: ['p:steward'], words: act({}), heard: [], due, state: 'open', ...more });
const demand = (closes: number, more: Partial<Demand> = {}): Demand =>
  ({ id: 'f:0', from: null, who: 'p:priest', at: HOME, about: 'p:priest', hurts: 'person', opens: 0, closes, nearest: null, state: 'open', ...more });
const someone = (r: Reign, but: PersonId[] = []): PersonId => r.form('see', (f) => f.venue === 'table').to.find((p) => !but.includes(p))!;

describe('the evening', () => {
  it('is one in seven days, also while a watch is a watch, and belongs to the first who is asked', () => {
    const r = new Reign(k), from = r.now;
    expect(r.view.evening).toBeLessThanOrEqual(r.now);
    expect(r.form('see', (f) => f.venue === 'table').evening).toBe(true);
    const one = someone(r), two = someone(r, [one]);
    r.do('see', { to: [one, two], venue: 'table' });
    expect([met(r).data!.evening, met(r).who[0]]).toEqual([true, one]);
    expect(r.view.evening).toBe(from + WEEK);
    r.wait();
    // Another visit is allowed, but it is business.
    const again = r.form('see', (f) => f.venue === 'table');
    expect([again.evening, again.blocked]).toEqual([undefined, undefined]);
    r.do('see', { to: [two], venue: 'table' });
    expect(met(r).data!.evening).toBe(false);
    expect(r.view.evening).toBe(from + WEEK);
  });
  it('is felt once in each week by whoever it belongs to, and no other visit is', () => {
    // The real Mind on a calendar of stand-ins, because the kernel says which visit it was and Mind says what that means to somebody.
    const r = new Reign(whole(content, PARTS.filter((x) => x !== 'mind'), { watched: true })), who: PersonId = 'p:steward';
    while (r.now < 60 * DAY) { if (r.view.can.some((f) => f.verb === 'see' && f.venue === 'table' && f.to.includes(who))) r.do('see', { to: [who], venue: 'table' }); r.wait(r.now + DAY); }
    const visits = (r.made('met') as FactOf<'met'>[]).filter((f) => f.who[0] === who).sort((a, b) => a.at - b.at), evenings = visits.filter((f) => f.data!.evening);
    for (const f of visits) expect(f.charges.filter((c) => c.fn === 'R' && c.sign > 0).map((c) => [c.size, c.on])).toEqual(f.data!.evening ? [[1, [who]]] : []);
    for (const [i, f] of evenings.entries()) if (i > 0) expect(f.at - evenings[i - 1]!.at).toBeGreaterThanOrEqual(WEEK);
    expect(evenings.length).toBeGreaterThanOrEqual(5);
    expect(visits.length).toBeGreaterThan(evenings.length);
  });
  it('is not spent on somebody who waits', () => {
    const r = new Reign(k), who = r.view.door[0]!.who.id;
    expect(r.form('see', (f) => f.to.includes(who)).evening).toBeUndefined();
    r.do('see', { to: [who] });
    expect(met(r).data!.evening).toBe(false);
    expect(r.view.evening).toBeLessThanOrEqual(r.now);
  });
});

describe('the week', () => {
  it('goes by after one act of a watch at the leader\'s own seat, and there is no second in it', () => {
    const r = quiet(), from = r.now;
    expect(r.form('share').costs).toBe(WEEK);
    r.do('see', { to: [someone(r)], venue: 'table' });
    expect(met(r).data!.evening).toBe(true);
    r.wait(r.now + DAY);
    if (r.view.gear === 'run' && r.now < from + WEEK) expect(r.form('share').blocked?.key).toBe('blocked.evening');
    r.until(from + WEEK);
    expect(r.form('share').blocked).toBeUndefined();
  });
  it('does not go by anywhere else', () => {
    const r = quiet();
    r.do('go', { at: 'l:thin-acre' });
    while (r.view.at !== 'l:thin-acre') r.do('go', { at: 'l:thin-acre' });
    r.until(Math.ceil(r.now / DAY) * DAY + 360);
    expect(r.view.gear).toBe('run');
    expect(r.view.can.filter((f) => f.at === 'l:thin-acre').every((f) => f.costs <= WATCH && !f.blocked)).toBe(true);
  });
  it('is not the price of an answer, or of a dated word that somebody asked for, and neither is ever blocked', () => {
    const r = quiet(), { time, court, affairs } = r.s.slices;
    time.evening = r.now + 3 * DAY;
    const steward = (): (number | string | undefined)[] => { const f = r.form('see', (x) => x.to.includes('p:steward')); return [f.costs, f.blocked?.key, f.evening && 'evening']; };
    expect(steward()).toEqual([WEEK, 'blocked.evening', undefined]);
    court.vows['v:test'] = vow(r.now + 20 * DAY);
    expect(steward()).toEqual([WEEK, 'blocked.evening', undefined]);
    court.vows['v:test'] = vow(r.now + 20 * DAY, { asked: 'f:0' });
    expect(steward()).toEqual([WATCH, undefined, undefined]);
    // A visit that was all you promised is a visit.
    court.vows['v:test'] = vow(r.now + 20 * DAY, { asked: 'f:0', words: act({ give: [{ that: 'comes', who: YOU, what: 'p:steward' }] }) });
    expect(steward()).toEqual([WEEK, 'blocked.evening', undefined]);
    delete court.vows['v:test'];
    affairs.demands = [demand(r.now + 5 * DAY, { who: 'p:steward', about: 'p:steward' })];
    expect(steward()).toEqual([WATCH, undefined, undefined]);
    // Once you have heard them out, seeing them again is a visit, but what you do for them is still the answer.
    affairs.demands[0]!.state = 'went';
    expect(steward()).toEqual([WEEK, 'blocked.evening', undefined]);
    expect(r.form('judge', (x) => x.to.includes('p:steward')).costs).toBe(WATCH);
  });
});

describe('time slows down', () => {
  it('when two dates of others fall within three days, and not for one, nor for a word of one\'s own', () => {
    const r = quiet(), { court, affairs } = r.s.slices, gear = (): string => { r.play(act({ verb: 'seat', about: 'j:seat-1', to: ['p:steward'] })); return r.view.gear; };
    affairs.demands = [demand(r.now + 2 * DAY)];
    expect(gear()).toBe('run');
    court.vows['v:test'] = vow(r.now + 2 * DAY);
    expect(gear()).toBe('run');
    affairs.demands.push(demand(r.now + 3 * DAY, { id: 'f:1' }));
    expect(gear()).toBe('watch');
    affairs.demands[1]!.told = null;
    expect(gear()).toBe('run');
    affairs.demands[1]!.told = r.now + 20 * DAY;
    expect(gear()).toBe('run');
  });
});

describe('waiting for somebody else\'s date', () => {
  it('ends on the last morning from which one can still be there a watch before it', () => {
    const r = quiet(), on = Math.floor(r.now / DAY) + 6;
    r.s.slices.affairs.demands = [demand(on * DAY + 720, { at: 'l:thin-acre' })];
    const way = r.k.view(r.s, YOU).can.find((f) => f.verb === 'go' && f.at === 'l:thin-acre')!.costs;
    r.wait(r.now + 20 * DAY);
    const last = [on - 2, on - 1, on].map((d) => d * DAY + 360).filter((m) => m + way + WATCH <= on * DAY + 720).at(-1)!;
    expect(r.now).toBe(last);
  });
  it('goes by the day the leader was told', () => {
    const r = quiet(), on = Math.floor(r.now / DAY) + 6;
    r.s.slices.affairs.demands = [demand(on * DAY + 720, { told: (on - 2) * DAY + 720 })];
    r.wait(r.now + 20 * DAY);
    expect(r.now).toBe((on - 2) * DAY + 360);
  });
});

describe('the stand-ins', () => {
  it('give a post only to somebody who has said yes', () => {
    const r = new Reign(k);
    const old = r.form('dismiss');
    r.do('dismiss', { to: [old.to[0]!], about: old.about[0]! });
    const f = r.form('appoint'), post = f.about[0]!;
    r.do('appoint', { to: [f.to[0]!], about: post });
    const [asked, answered, given] = [r.made('asked').at(-1)!, r.made('answered').at(-1)!, r.made('post.given').at(-1)!];
    expect(answered.cause).toEqual([asked.id]);
    expect(given.cause).toEqual([answered.id]);
  });
});

it('a letter is Court\'s until it is there, whoever answers its verb', () => {
  const arrived: number[] = [], sent = stubbed({
    instead: {
      court: (kit) => {
        const { api, system } = stubs.court(kit);
        return {
          api, system: {
            ...system,
            letter: (a, c) => ({ mine: c.mine, facts: [], acts: [], dues: [{ at: c.s.slices.time.now + DAY, to: 'court', what: 'arrive.letter', data: null, act: a }] }),
            due: (d, c) => (d.what === 'arrive.letter' ? { mine: c.mine, facts: [], acts: [], dues: [], carried: [d.act!] } : system.due(d, c)),
          },
        };
      },
      war: (kit) => {
        const { api, system } = stubs.war(kit);
        return { api, system: { ...system, act: { ...system.act, yield: (a, c) => { arrived.push(c.s.slices.time.now); return { ...system.act!.yield!(a, c) }; } } } };
      },
      affairs: (kit) => {
        const { system } = stubs.affairs(kit);
        return { system: { ...system, can: (who, c) => [...system.can!(who, c), { verb: 'yield', at: HOME, venue: 'letter', to: ['p:head-grey-stairs'], about: [], aims: [], parts: [], costs: 0, full: null, seenBy: [] }] } };
      },
    },
  });
  const r = new Reign(sent), from = r.now;
  r.do('yield', { to: ['p:head-grey-stairs'] }, (f) => f.venue === 'letter');
  expect(arrived).toEqual([]);
  r.until(from + 2 * DAY);
  expect(arrived).toEqual([from + DAY]);
});
