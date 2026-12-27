import { describe, expect, it } from 'vitest';
import type { Act, Fact, Heard, PersonId, Played } from '@holds/contracts';
import { copy } from '@holds/whole';
import { begun, DAY, HOME, kinds, Reign, say, stubbed, YOU } from './play.ts';

const k = stubbed(), day = (n: number): number => n * DAY;
const anyWait: Act = { by: YOU, verb: 'wait', to: [], venue: 'hall', at: HOME, before: [], about: null, say: null, give: [], want: [], until: null };

describe('the deal', () => {
  it('shows six places, five people at the table, one neighbour and somebody who waits', () => {
    const v = new Reign(k).view;
    expect(v.places).toHaveLength(6);
    expect(v.table.filter((x) => x !== null)).toHaveLength(5);
    expect(v.powers.filter((p) => p.head !== YOU)).toHaveLength(1);
    expect(v.matters).toHaveLength(1);
    expect(v.door).toHaveLength(1);
    expect([v.now, v.gear]).toEqual([1320, 'watch']);
  });
  it('is the same for the same seed and another for the next', () => {
    expect(k.hash(begun(k, 5))).toBe(k.hash(begun(k, 5)));
    expect(k.hash(begun(k, 5))).not.toBe(k.hash(begun(k, 6)));
  });
});

describe('waiting', () => {
  it('gives the same world in one piece and in three', () => {
    const one = new Reign(k, 3), three = new Reign(k, 3);
    one.until(day(31));
    for (const n of [4, 11, 31]) three.until(day(n));
    expect(k.hash(three.s)).toBe(k.hash(one.s));
  });
  it('can be stopped on any morning, and the act that is saved says on which', () => {
    const r = new Reign(k), saved = new Reign(k);
    r.until(day(8));
    saved.until(day(8));
    const days = k.run(r.s, { ...anyWait, until: day(20) });
    let step = days.next(false);
    if (!step.done) step = days.next(false);
    if (!step.done) step = days.next(true);
    expect(step.done && step.value.act.until).toBe(r.now);
    expect(r.now).toBe(day(9) + 360);
    saved.play(copy((step as { value: Played }).value.act));
    expect(k.hash(saved.s)).toBe(k.hash(r.s));
  });
  it('ends when the news of it arrives, and not when it happens', () => {
    const r = new Reign(k);
    r.until(day(8));
    r.do('order', { to: ['p:steward'], say: say({ aim: 'find-out', about: 'l:thin-acre' }), about: 'l:thin-acre' });
    const came = r.do('wait', { until: null });
    const there = r.made('came').find((f) => f.by === 'p:steward' && f.where === 'l:thin-acre');
    expect(there).toBeDefined();
    expect(kinds(came)).toContain('order.done');
    expect(r.now).toBeGreaterThan(there!.at);
  });
});

describe('an act', () => {
  it('that no form covers takes no time, and the leader hears why', () => {
    const r = new Reign(k), at = r.now;
    const f = r.play({ by: YOU, verb: 'seat', to: ['p:nobody'], venue: 'table', at: HOME, before: [], about: 'j:seat-1', say: null, give: [], want: [], until: null });
    expect(kinds(f)).toEqual(['cannot']);
    expect(f[0]!.because![0]!.line).toBe('cannot.not-now');
    expect(r.now).toBe(at);
  });
  it('is heard by those the form names, whatever the act itself says', () => {
    const r = new Reign(k);
    r.do('tell', { to: ['p:steward'], venue: 'table', before: ['p:head-grey-stairs'], about: r.view.matters[0]!.about });
    const f = r.made('said').at(-1)!;
    expect(f.act!.before).toEqual(r.form('tell', (x) => x.venue === 'table').seenBy);
  });
  it('that was interrupted goes on if the same words are said again', () => {
    const r = new Reign(k), share = { ...anyWait, verb: 'share' as const, to: ['p:steward' as const] };
    r.s.slices.time.bodies[YOU]!.paused = { act: { ...share, before: ['p:priest'] }, left: 70 };
    const at = r.now;
    r.play(share);
    expect(r.now).toBe(at + 70);
    expect(r.acts.at(-1)!.before).toEqual(['p:priest']);
  });
  it('costs what its form says', () => {
    for (const [verb, venue] of [['ask', 'table'], ['tell', 'table'], ['share', 'hall'], ['swear', 'hall']] as const) {
      const r = new Reign(k);
      const f = r.form(verb, (x) => x.venue === venue && !x.blocked), at = r.now;
      r.play({
        by: YOU, verb, to: f.to.slice(0, 1), venue, at: f.at, before: [], about: verb === 'ask' ? f.about[0]! : null, say: f.aims[0] ? say({ aim: f.aims[0], about: f.about[0] ?? null }) : null,
        give: f.goals?.give?.slice(0, 1) ?? [], want: [], until: null,
      });
      // The way may be broken off by somebody who comes. Nobody does on the first evening.
      expect([verb, r.now - at]).toEqual([verb, f.costs]);
    }
  });
});

describe('an order', () => {
  const sent = (at: 'l:two-ovens/gate' | 'l:grey-stairs', aim: 'guard' | 'find-out'): [Reign, Fact[]] => {
    const r = new Reign(k);
    r.until(day(8));
    r.do('order', { to: ['p:steward'], about: at, say: say({ aim, about: at }) });
    const heard: Fact[] = [];
    for (let i = 0; i < 20 && !kinds(heard).includes('order.done'); i++) heard.push(...r.wait());
    return [r, heard];
  };
  it('is heard, answered, carried out and reported', () => {
    const [r, heard] = sent('l:two-ovens/gate', 'guard');
    expect(r.s.slices.affairs.spots['l:two-ovens/gate']!.is).toBe('watched');
    const given = r.made('order.given')[0]!, answered = r.made('answered')[0]!, done = r.made('order.done')[0]!;
    expect(answered.at).toBe(given.at);
    expect(answered.cause).toContain(given.id);
    expect(done.cause).toContain(given.id);
    expect(kinds(heard)).toContain('order.done');
  });
  it('takes its carrier through every place on the way', () => {
    const [r] = sent('l:grey-stairs', 'find-out');
    const came = r.made('came').filter((f) => f.by === 'p:steward').map((f) => f.where);
    expect(came.slice(0, 2)).toEqual(['l:red-ford', 'l:grey-stairs']);
  });
});

describe('a visit', () => {
  it('opens at once, costs a watch, and has breaths of five minutes', () => {
    const r = new Reign(k), at = r.now;
    r.do('see', { to: ['p:steward'], venue: 'hall' });
    expect([r.now, r.view.gear, r.view.scene.kind]).toEqual([at, 'breath', 'meeting']);
    r.do('ask', { to: ['p:steward'], about: 'l:thin-acre' });
    expect(r.now).toBe(at + 5);
    r.wait();
    expect(r.view.scene.kind).toBe('map');
    // From 22:00 to 02:00, whoever goes when.
    expect(r.now).toBe(at + 240);
  });
  it('ends when their patience does', () => {
    const r = new Reign(k);
    r.do('see', { to: ['p:steward'], venue: 'hall' });
    for (let i = 0; i < 4; i++) r.do('ask', { to: ['p:steward'], about: 'l:thin-acre' });
    expect(r.view.scene.kind).toBe('map');
  });
});

describe('a night', () => {
  it('on the road costs the next morning, and two of them the day', () => {
    const r = new Reign(k);
    r.do('go', { at: 'l:thin-acre' }, (f) => f.aims.length === 0);
    expect(r.view.at).toBe('l:thin-acre');
    expect([r.now, r.s.slices.time.nightsAwake]).toEqual([day(1) + 360 + 240, 1]);
    r.until(day(1) + 1320);
    r.do('go', { at: HOME }, (f) => f.aims.length === 0);
    expect([r.now, r.s.slices.time.nightsAwake]).toEqual([day(2) + 1080, 0]);
  });
});

describe('the leader at home', () => {
  it('hears of an arrival at the door, from whoever keeps it', () => {
    const r = new Reign(k);
    let f: Fact[] = [];
    while (!kinds(f).includes('came')) f = r.wait();
    const came = f.find((x) => x.kind === 'came')!, heard = (who: PersonId): Heard[] => r.s.slices.court.heard[who] ?? [];
    expect(came.seenBy).not.toContain(YOU);
    expect(heard('p:doorkeeper').some((h) => h.fact === came.id)).toBe(true);
    expect(heard(YOU).find((h) => h.fact === came.id)!.from).toBe('p:doorkeeper');
    expect(kinds(f)).toContain('wake');
  });
});

describe('a system', () => {
  it('may not write into what belongs to somebody else', () => {
    const thief = stubbed({ instead: { rivals: () => ({ system: { owns: 'rivals', begin: (_x, c) => { (c.s.slices.land as { roads: unknown[] }).roads.push(1); return { mine: c.mine, facts: [], dues: [], acts: [] }; }, due: (_d, c) => ({ mine: c.mine, facts: [], dues: [], acts: [] }), hear: (_f, c) => ({ mine: c.mine, facts: [], dues: [], acts: [] }) } }) } });
    expect(() => begun(thief)).toThrow('rivals tried to change');
  });
  it('may not keep a broken number, or anything a save would lose', () => {
    for (const odd of [0.5, Number.NaN, new Map()]) {
      const k = stubbed({ instead: { rivals: () => ({ system: { owns: 'rivals', begin: (_x, c) => { Object.assign(c.mine, { odd }); return { mine: c.mine, facts: [], dues: [], acts: [] }; }, due: (_d, c) => ({ mine: c.mine, facts: [], dues: [], acts: [] }), hear: (_f, c) => ({ mine: c.mine, facts: [], dues: [], acts: [] }) } }) } });
      expect(() => begun(k)).toThrow('s.slices.rivals.odd');
    }
  });
});
