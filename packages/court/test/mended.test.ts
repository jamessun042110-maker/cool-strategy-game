/** What went wrong once in the first Court, and must not come back: late answers, people who are not where a letter looks for them, and screens that know too much. */
import { describe, expect, it } from 'vitest';
import type { Act, Fact, FactKind, FactOf, Goal, Make, PersonId, PlaceId, Ref } from '@holds/contracts';
import { stubs } from '@holds/stubs';
import { content } from '@holds/contracts/content';
import { whole } from '@holds/whole';
import { answering, DAY, placeOf, PLAINLY, Reign, SEAT, stubbed, YEAR, YOU } from './play.ts';

const of = <K extends FactKind>(facts: readonly Fact[], kind: K): FactOf<K>[] => facts.filter((f): f is FactOf<K> => f.kind === kind);
const STEWARD: PersonId = 'p:steward', FAR: PersonId = 'p:holder-thin-acre', HEAD: PersonId = 'p:head-grey-stairs', yes = answering(() => 'as-you-would');
const dies = (r: Reign, who: PersonId, at = r.now + 60): void => { for (const p of Object.values(r.s.slices.court.people)) p.skill.heal = 0; r.due('court', 'body.turn', { who }, at); };
/** No way leads there before this day. */
const snowed = (place: PlaceId, until: number): Make<'land'> => (kit) => {
  const { api, system } = stubs.land(kit), travel = api.travel;
  api.travel = (from, to, how, at, s) => (s.slices.time.now < until && (to === place || from === place) && from !== to ? null : travel(from, to, how, at, s));
  return { api, system };
};

describe('what the leader sees', () => {
  it('is nothing of a death before somebody has said so, and afterwards they have no place and no work', () => {
    const r = new Reign(stubbed(), 1), seen = () => r.view.people.find((p) => p.who.id === HEAD)!, was = seen();
    dies(r, HEAD);
    const died = of(r.until(r.now + 120), 'person.died')[0]!;
    expect(died.who).toEqual([HEAD]);
    expect(r.knows(YOU, died.id)).toBeUndefined();
    expect(seen()).toMatchObject({ at: { value: was.at!.value, how: 'guessed' }, post: was.post });
    expect(r.form('ask', (f) => f.venue === 'letter' && f.to.includes(HEAD))).toBeDefined();
    while (!r.knows(YOU, died.id) && r.now < 60 * DAY) r.until(r.now + DAY);
    expect(seen()).toMatchObject({ at: null, post: null });
    expect(r.view.can.some((f) => f.to.includes(HEAD))).toBe(false);
  });
  it('is no word that was given far away, until the rider is back with it', () => {
    const r = new Reign(stubbed({ mind: yes }), 1), from = r.now, vows = (): string[] => r.view.vows.map((x) => x.vow.kind);
    r.do('offer', { to: [HEAD], venue: 'letter', about: 'w:grey-stairs', give: [{ that: 'stays', who: YOU, what: 'w:grey-stairs' }], want: [{ that: 'stays', who: HEAD, what: 'w:you' }], say: { ...PLAINLY, by: from + 200 * DAY, aim: 'guard' } });
    while (!Object.values(r.s.slices.court.vows).some((v) => v.kind === 'treaty')) r.until(r.now + 30);
    expect(vows()).not.toContain('treaty');
    r.until(r.now + 3 * DAY);
    expect(vows()).toContain('treaty');
  });
  it('has a name for everything that can be said, on any day', () => {
    const r = new Reign(whole(content, [], { watched: true }), 7), missing = new Set<string>();
    for (let day = 0; day <= 120; day += 20) {
      r.anything(day, 7 + day);
      const v = r.view, name = (x: Ref | null | undefined): void => { if (x && !x.startsWith('n:') && v.names[x] === undefined) missing.add(`${x} on day ${day}`); }, goal = (g: Goal): void => { name(g.who); name(g.what); };
      for (const f of v.can) { f.to.forEach(name); f.about.forEach(name); for (const g of [...(f.goals?.give ?? []), ...(f.goals?.want ?? []), ...(f.goals?.claim ?? []), ...(f.goals?.sign ?? [])]) goal(g); for (const x of f.goals?.why ?? []) if (typeof x === 'string') name(x); else goal(x); }
      for (const x of v.vows) name(x.vow.id);
    }
    expect([...missing]).toEqual([]);
  }, 60_000);
});

describe('a letter', () => {
  it('finds somebody who has set out since', () => {
    const r = new Reign(stubbed(), 1);
    r.do('ask', { to: [FAR], venue: 'letter', about: 'l:thin-acre' });
    r.other({ by: FAR, verb: 'go', venue: 'road', at: 'l:grey-stairs' });
    const asked = of(r.until(r.now + 12 * DAY), 'asked').find((f) => f.who.includes(FAR));
    expect(asked?.where).toBe('l:grey-stairs');
  });
  it('to somebody who has died brings back that they are dead', () => {
    const r = new Reign(stubbed(), 1);
    dies(r, FAR, r.now + 1);
    r.do('ask', { to: [FAR], venue: 'letter', about: 'l:thin-acre' });
    // It is read by whoever is there. In this small world nobody else lives at that place, so one of the house does.
    r.s.slices.time.bodies['p:boatmaster']!.at = 'l:thin-acre';
    const died = of(r.until(r.now + 4 * DAY), 'person.died')[0]!, door = r.s.slices.court.doorkeeper!;
    expect(r.knows(door, died.id)).toMatchObject({ from: 'p:boatmaster', how: 'told' });
  });
  it('whose verb is somebody else\'s takes a rider and the time of the way', () => {
    const came: number[] = [], r = new Reign(stubbed({
      war: (kit) => { const { api, system } = stubs.war(kit); return { api, system: { ...system, act: { ...system.act, yield: (_a, c) => { came.push(c.s.slices.time.now); return { mine: c.mine, facts: [], dues: [], acts: [] }; } } } }; },
      affairs: (kit) => { const { system } = stubs.affairs(kit); return { system: { ...system, can: (who, c) => [...system.can!(who, c), { verb: 'yield' as const, at: SEAT, venue: 'letter' as const, to: [HEAD], about: [], aims: [], parts: [], costs: 0, full: null, seenBy: [] }] } }; },
    }), 1), from = r.now, free = r.view.riders.free;
    r.do('yield', { to: [HEAD] });
    expect(came).toEqual([]);
    expect(r.view.riders.free).toBe(free - 1);
    r.until(from + 6 * DAY);
    expect(came).toHaveLength(1);
    expect(came[0]).toBeGreaterThan(from + 60);
  });
});

describe('news', () => {
  it('reaches a place under snow after the thaw', () => {
    const thaw = 40 * DAY, r = new Reign(stubbed({ land: snowed('l:cold-kitchen', thaw) }), 1), holder: PersonId = 'p:holder-cold-kitchen';
    const burned = r.happens('place.burned', { where: 'l:red-ford', by: HEAD, data: { households: 40 } });
    r.until(thaw - 1);
    expect(r.knows(holder, burned)).toBeUndefined();
    r.until(thaw + 60 * DAY);
    expect(r.knows(holder, burned)?.at).toBeGreaterThan(thaw);
  });
  it('that somebody is called goes past the leader, who sends nobody on without being asked', () => {
    const r = new Reign(stubbed(), 1), to = [YOU, ...Object.values(r.s.slices.land.places).flatMap((p) => (p.holder && p.holder !== YOU && p.holder !== HEAD ? [p.holder] : []))];
    const called = r.happens('war.called', { where: 'l:grey-stairs', by: HEAD, seenBy: [HEAD], data: null, act: { by: HEAD, verb: 'call', to, venue: 'letter', at: 'l:grey-stairs', before: [], about: null, say: null, give: [], want: [], until: null } });
    r.until(r.now + 10 * DAY);
    expect(to.map((x) => r.knows(x, called)).filter((h) => h === undefined)).toEqual([]);
    expect(to.map((x) => r.knows(x, called)?.from)).not.toContain(YOU);
  });
});

describe('what is said', () => {
  it('in the leader\'s name becomes the leader\'s word with a yes, and is broken by whoever gave it with a no', () => {
    for (const verb of ['promise', 'refuse'] as const) {
      const r = new Reign(stubbed(), 1), made = of(r.other({ by: STEWARD, verb: 'promise', to: ['p:priest'], give: [{ that: 'gets', who: 'p:priest', what: 's:silver', n: 9 }], say: { ...PLAINLY, by: r.now + 90 * DAY } }), 'vow.made')[0]!;
      r.do('see', { to: [STEWARD] });
      const asked = of(r.other({ by: STEWARD, verb: 'ask', to: [YOU], about: made.id }), 'asked').find((f) => f.by === STEWARD)!, facts = r.do(verb, { to: [STEWARD], about: asked.id }), { vows } = r.s.slices.court;
      expect(vows[made.data.vow]!.state).toBe(verb === 'promise' ? 'released' : 'broken');
      if (verb === 'promise') expect(vows[of(facts, 'vow.made')[0]!.data.vow]).toMatchObject({ by: YOU, to: ['p:priest'], state: 'open', asked: asked.id });
      else expect(of(facts, 'vow.broken')[0]!.by).toBe(STEWARD);
    }
  });
  it('to somebody who has had enough ends their work, their stool and their stay', () => {
    const r = new Reign(stubbed({ mind: answering((who, a) => (who === 'p:boatmaster' && a.verb === 'ask' ? 'leaves' : null)) }), 1), who: PersonId = 'p:boatmaster', { court } = r.s.slices;
    expect(court.seats).toContain(who);
    const facts = [...r.do('ask', { to: [who], about: SEAT }), ...r.until(r.now + 10)];
    expect(of(facts, 'post.empty').map((f) => f.by ?? f.who[0])).toContain(who);
    expect(of(facts, 'left-service')).toHaveLength(1);
    expect(r.s.slices.court.seats).not.toContain(who);
    expect(Object.values(r.s.slices.court.posts).some((p) => p.who === who)).toBe(false);
  });
  it('at a judgement is carried out: a post, a fine, going away, and death', () => {
    const judged = (want: Goal[], who: PersonId): Fact[] => { const r = new Reign(stubbed(), 1); r.do('see', { to: [who] }); return [...r.do('judge', { to: [who], want }), ...r.until(r.now + 60)]; };
    expect(of(judged([{ that: 'dies', who: 'p:priest', what: null }], 'p:priest'), 'person.died')[0]).toMatchObject({ who: ['p:priest'], by: YOU, data: { of: 'violence' } });
    const taken = judged([{ that: 'loses', who: STEWARD, what: `j:steward@${SEAT}` }], STEWARD);
    expect(of(taken, 'post.taken')[0]!.data.judged).toBe(of(taken, 'judged')[0]!.id);
    const away = judged([{ that: 'is-away', who: STEWARD, what: SEAT }], STEWARD);
    expect(of(away, 'post.taken')).toHaveLength(1);
    expect(of(away, 'set-out')[0]).toMatchObject({ by: STEWARD });
  });
  it('about a post by letter counts for nobody else who has got it since', () => {
    const r = new Reign(stubbed({ mind: yes }), 1), id = Object.values(r.s.slices.court.posts).find((p) => p.of === 'w:you' && p.who === null)!.id;
    r.do('appoint', { to: [FAR], venue: 'letter', about: id });
    r.do('appoint', { to: ['p:heir-upper'], about: id }, (f) => f.venue !== 'letter');
    r.until(r.now + 6 * DAY);
    expect(r.s.slices.court.posts[id]!.who).toBe('p:heir-upper');
  });
});

describe('a wedding', () => {
  it('that a parent has promised takes place once both have said yes, and those who were not there are told', () => {
    const r = new Reign(stubbed({ mind: yes }), 1), child: PersonId = 'p:child-lower', heir: PersonId = 'p:heir-upper', { people } = r.s.slices.court;
    people[child]!.born = -19 * YEAR;
    people[child]!.sex = people[heir]!.sex === 'f' ? 'm' : 'f';
    const facts = [...r.other({ by: 'p:head-lower', verb: 'promise', to: [heir], give: [{ that: 'marries', who: child, what: heir }] } satisfies Partial<Act> & Pick<Act, 'by' | 'verb'>), ...r.until(r.now + 2 * DAY)];
    const wed = of(facts, 'person.married');
    expect(wed).toHaveLength(1);
    for (const x of [child, heir]) expect(r.knows(x, wed[0]!.id)).toBeDefined();
    expect(placeOf(child, r.s)).toBe(SEAT);
  });
});
