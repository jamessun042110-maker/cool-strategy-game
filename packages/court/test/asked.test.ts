/** Yes and no to what somebody wants from the leader, and people who are needed in the middle of a reign. */
import { describe, expect, it } from 'vitest';
import type { Act, Casting, Goal, Make, PersonId, PlaceId } from '@holds/contracts';
import { stubs } from '@holds/stubs';
import { DAY, Reign, SEAT, stubbed, YOU } from './play.ts';

const PRIEST: PersonId = 'p:priest', wish: Goal = { that: 'gets', who: PRIEST, what: 's:grain', n: 5 }, ask: Pick<Act, 'by' | 'verb'> & Partial<Act> = { by: PRIEST, verb: 'ask', to: [YOU], venue: 'table', want: [wish] };
/** The priest sits with the leader and asks for something. */
const asked = (): Reign => {
  const r = new Reign(stubbed(), 2);
  r.until(DAY + 9 * 60);
  r.do('see', { to: [PRIEST], venue: 'table' });
  r.due('war', 'test.does', null, r.now + 1, { at: SEAT, before: [], about: null, say: null, give: [], until: null, ...ask } as Act);
  for (let i = 0; i < 5 && r.view.asked!.length === 0; i++) r.do('ask', { to: [PRIEST], about: SEAT });
  return r;
};

describe('what somebody asks of the leader', () => {
  it.each(['yes', 'no'] as const)('can be answered with %s, for nothing, once', (how) => {
    const r = asked(), q = r.view.asked!.find((x) => x.by === PRIEST)!, f = q[how], began = r.now;
    expect(q.want).toEqual([wish]);
    expect(r.view.can).toContainEqual(f);
    const facts = r.play({ by: YOU, verb: f.verb, to: [...f.to], venue: f.venue, at: f.at, before: [], about: q.fact, say: null, give: how === 'yes' ? q.want : [], want: [], until: null });
    expect(r.now).toBe(began);
    expect(r.view.asked!.some((x) => x.fact === q.fact)).toBe(false);
    expect(facts.some((x) => x.kind === 'vow.made' && x.by === YOU && x.cause.includes(q.fact))).toBe(how === 'yes');
  });
  it('has a name for a thing of which the leader hears only now, because it shall stay between the two of them', () => {
    const r = new Reign(stubbed(), 2);
    r.until(12 * DAY + 9 * 60);
    const thing = r.facts.find((f) => f.at >= 0 && f.seenBy.length > 0 && !r.knows(YOU, f.id) && r.view.names[f.id] === undefined)!, secret: Goal = { that: 'learns', who: 'p:doorkeeper', what: thing.id, not: true };
    r.do('see', { to: [PRIEST], venue: 'table' });
    r.due('war', 'test.does', null, r.now + 1, { at: SEAT, before: [], about: null, say: null, give: [], until: null, ...ask, want: [secret] } as Act);
    for (let i = 0; i < 5 && r.view.asked!.length === 0; i++) r.do('ask', { to: [PRIEST], about: SEAT });
    expect(r.view.asked!.find((x) => x.by === PRIEST)!.want).toEqual([secret]);
    expect(r.view.names[thing.id]!.length).toBeGreaterThan(3);
  });
  it('is open for three days', () => {
    const r = asked(), { fact } = r.view.asked!.find((x) => x.by === PRIEST)!;
    r.until(r.now + 2 * DAY);
    expect(r.view.asked!.some((x) => x.fact === fact)).toBe(true);
    r.until(r.now + 1.5 * DAY);
    expect(r.view.asked!.some((x) => x.fact === fact)).toBe(false);
  });
});

it('has a name for the last thing of every kind that the leader heard of, and for the corners people live in', () => {
  const r = new Reign(stubbed(), 2);
  r.until(200 * DAY);
  const { heard, people } = r.s.slices.court, last = new Map(heard[YOU]!.map((h) => [r.s.facts[h.fact]?.kind, h.fact])), { names } = r.view;
  expect(heard[YOU]!.length).toBeGreaterThan(60);
  for (const [kind, id] of last) if (kind) expect([kind, names[id] ?? '']).toEqual([kind, expect.stringMatching(/.../)]);
  const corners = Object.values(people).map((p) => p.home).filter((x) => x.includes('/'));
  expect(corners.length).toBeGreaterThan(0);
  for (const x of corners) expect(names[x]).toMatch(/^[^(]/);
});

it('makes somebody whom another system needs in the middle of a reign, with their family on both sides', () => {
  const at: PlaceId = 'l:thin-acre', list: Casting[] = [{ id: 'p:new-voice', as: 'voice', of: 'w:you', at, people: 'n:river', kinOf: { who: PRIEST, as: 'child' } }];
  const war: Make<'war'> = (kit) => { const { api, system } = stubs.war(kit); return { api, system: { ...system, due: (d, c) => (d.what === 'test.cast' ? { mine: c.mine, facts: [], dues: [], acts: [], cast: list } : system.due!(d, c)) } }; };
  const r = new Reign(stubbed({ war }), 2);
  r.due('war', 'test.cast', null, 400 * DAY);
  r.until(400 * DAY + 1);
  const { people } = r.s.slices.court, p = people['p:new-voice']!, old = (r.now - people[PRIEST]!.born) / (360 * DAY), years = (r.now - p.born) / (360 * DAY);
  expect(p).toMatchObject({ home: at, dead: null, kin: [{ who: PRIEST, as: 'parent' }] });
  expect(people[PRIEST]!.kin).toContainEqual({ who: 'p:new-voice', as: 'child' });
  expect(old - years).toBeGreaterThan(17);
  expect(r.s.slices.time.bodies['p:new-voice']!.at).toBe(at);
});
