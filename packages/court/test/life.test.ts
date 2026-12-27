/** What a life is made of: pay, weddings, illness, death, and what other people make of it. */
import { describe, expect, it } from 'vitest';
import type { Fact, FactKind, FactOf, PersonId } from '@holds/contracts';
import { answering, DAY, placeOf, PLAINLY, Reign, SEAT, stubbed, YEAR, YOU } from './play.ts';

const of = <K extends FactKind>(facts: readonly Fact[], kind: K): FactOf<K>[] => facts.filter((f): f is FactOf<K> => f.kind === kind);
const STEWARD: PersonId = 'p:steward', FAR: PersonId = 'p:holder-thin-acre', yes = answering(() => 'as-you-would');
const say = (by: number) => ({ ...PLAINLY, by });

describe('a death', () => {
  it('leaves a post and a stool empty, weighs on the family, and frees whoever had given them their word, once they hear of it', () => {
    const r = new Reign(stubbed(), 1), made = of(r.do('promise', { to: [STEWARD], give: [{ that: 'gets', who: STEWARD, what: 's:silver', n: 5 }], say: say(r.now + 5 * YEAR) }), 'vow.made')[0]!;
    r.s.slices.court.people['p:healer']!.skill.heal = 0;
    r.due('court', 'body.turn', { who: STEWARD }, r.now + 60);
    const facts = r.until(r.now + DAY), died = of(facts, 'person.died')[0]!, { court } = r.s.slices;
    expect(died.who).toEqual([STEWARD]);
    expect(court.people[STEWARD]!.dead).toBe(died.at);
    expect(of(facts, 'post.empty')[0]).toMatchObject({ data: { post: `j:steward@${SEAT}` }, cause: [died.id] });
    expect(court.seats).not.toContain(STEWARD);
    const freed = of(facts, 'vow.released').find((f) => f.data.vow === made.data.vow)!, heard = r.knows(YOU, died.id)!;
    expect(freed.at).toBe(heard.at);
    expect(freed.cause).toContain(died.id);
    expect(court.vows[made.data.vow]!.state).toBe('released');
  });
  it('does not come to somebody who is looked after', () => {
    const r = new Reign(stubbed(), 1);
    expect(placeOf('p:healer', r.s)).toBe(SEAT);
    r.due('court', 'body.turn', { who: STEWARD }, r.now + 5 * DAY);
    const facts = r.until(r.now + 6 * DAY);
    expect(of(facts, 'person.died').flatMap((f) => f.who)).not.toContain(STEWARD);
    expect(of(facts, 'body.better')[0]!.who).toEqual([STEWARD]);
  });
});

describe('pay', () => {
  it('goes to those who hold a post elsewhere, once a month, and a chest without silver leaves them waiting', () => {
    const r = new Reign(stubbed({ mind: yes }), 1);
    r.s.slices.court.posts['j:governor@l:thin-acre'] = { id: 'j:governor@l:thin-acre', of: 'w:you', at: ['l:thin-acre'], job: 'governor', who: FAR, since: 0, givenBy: YOU, handedOver: 0, unpaid: 0 };
    const unpaid = (): number => r.s.slices.court.posts['j:governor@l:thin-acre']!.unpaid;
    r.s.slices.land.places[SEAT]!.stock.silver = 50;
    const paid = of(r.until(30 * DAY + 60), 'stock.drawn').filter((f) => f.who.includes(FAR));
    expect(paid).toHaveLength(1);
    expect(paid[0]).toMatchObject({ data: { from: SEAT, stock: 'silver', n: 2, to: null } });
    expect(unpaid()).toBe(0);
    for (const month of [2, 3]) { r.until(month * 30 * DAY - 60); r.s.slices.land.places[SEAT]!.stock.silver = 0; r.until(month * 30 * DAY); }
    expect(unpaid()).toBe(2);
  });
});

describe('a wedding', () => {
  const single = (r: Reign): [PersonId, PersonId] => ['p:heir-upper', r.s.slices.court.people['p:heir-upper']!.sex === 'f' ? 'p:heir-lower' : 'p:heir-lower'];
  it('takes place when both have said yes themselves, and one of them moves', () => {
    const r = new Reign(stubbed({ mind: yes }), 1), [a, b] = single(r);
    r.due('court', 'arrive.word', { what: 'word', by: a, to: [b], at: SEAT, hops: 0 }, r.now + 1);
    const q = r.s.slices.time.queue.find((x) => 'due' in x.what && x.what.due.what === 'arrive.word')!;
    if ('due' in q.what) q.what.due.act = { by: a, verb: 'offer', to: [b], venue: 'table', at: SEAT, before: [], about: null, say: null, give: [{ that: 'marries', who: a, what: b }], want: [{ that: 'marries', who: b, what: a }], until: null };
    const facts = r.until(r.now + DAY), wed = of(facts, 'person.married');
    expect(wed).toHaveLength(1);
    expect(wed[0]!.who.toSorted()).toEqual([a, b].toSorted());
    const { people } = r.s.slices.court;
    expect(people[a]!.kin).toContainEqual({ who: b, as: 'spouse' });
    expect(people[b]!.kin).toContainEqual({ who: a, as: 'spouse' });
    expect(people[a]!.home).toBe(people[b]!.home);
  });
  it('asks the one it is about, if a ruler gives away a hand that is not theirs', () => {
    const asked: string[] = [], no = answering((who, act) => { if (act.want.some((g) => g.that === 'marries')) asked.push(who); return who === 'p:child-lower' ? 'refuses' : null; }), r = new Reign(stubbed({ mind: no }), 1);
    r.due('court', 'arrive.word', { what: 'word', by: 'p:head-lower', to: ['p:heir-upper'], at: SEAT, hops: 0 }, r.now + 1);
    const q = r.s.slices.time.queue.find((x) => 'due' in x.what && x.what.due.what === 'arrive.word')!;
    if ('due' in q.what) q.what.due.act = { by: 'p:head-lower', verb: 'promise', to: ['p:heir-upper'], venue: 'table', at: SEAT, before: [], about: null, say: null, give: [{ that: 'marries', who: 'p:child-lower', what: 'p:heir-upper' }], want: [], until: null };
    r.s.slices.court.people['p:child-lower']!.born = -19 * YEAR;
    const facts = r.until(r.now + DAY);
    expect(asked).toContain('p:child-lower');
    expect(of(facts, 'person.married')).toEqual([]);
  });
});

describe('news', () => {
  const field = { where: 'l:red-ford' as const, by: 'p:head-grey-stairs' as const, data: { of: 'w:grey-stairs', over: 'w:you', men: [120, 90], lost: 14, how: 'charge' } };
  it('is a guess in the mouth of whoever gains by it, and sure once somebody else says so', () => {
    const r = new Reign(stubbed(), 1);
    // Somebody who serves nobody there has seen it too. They stay at the ford, one day away.
    r.s.slices.time.bodies['p:holder-thin-acre']!.at = 'l:red-ford';
    const won = r.happens('field.won', field), door = r.s.slices.court.doorkeeper!, lines = () => r.s.slices.court.heard[door]!.filter((h) => h.fact === won);
    r.until(r.now + 5 * DAY);
    expect(lines().map((h) => h.how)).toEqual(['guessed']);
    r.until(r.now + 25 * DAY);
    const [first, second] = lines(), side = (who: PersonId | null): unknown => r.s.slices.land.places[placeOf(who!, r.s)!]!.answersTo;
    expect(second!.how).toBe('told');
    expect(second!.from).not.toBe(first!.from);
    expect(side(first!.from)).toBe('w:grey-stairs');
    expect(side(second!.from)).not.toBe('w:grey-stairs');
  });
  it('stays a guess if every voice has it from the same mouth, however often it is said', () => {
    const r = new Reign(stubbed(), 1), won = r.happens('field.won', field), door = r.s.slices.court.doorkeeper!;
    r.until(r.now + 60 * DAY);
    expect(r.knows(door, won)?.how).toBe('guessed');
  });
  it('changes a number in the mouth of whoever would like it otherwise, and never in the leader\'s', () => {
    const r = new Reign(stubbed(), 1), holder: PersonId = 'p:holder-red-ford';
    r.s.slices.court.people[holder]!.honesty = 0;
    const won = r.happens('field.won', field), men = (who: PersonId): unknown => (r.knows(who, won)?.as as FactOf<'field.won'>['data'] | undefined)?.men;
    const facts = r.until(r.now + 5 * DAY), door = r.s.slices.court.doorkeeper!;
    expect(men(holder)).toEqual([120, 90]);
    // Theirs were only half as many, and those they beat half as many again.
    expect(men(door)).toEqual([60, 140]);
    expect(r.knows(YOU, won)).toMatchObject({ from: door, how: 'guessed' });
    expect(facts.length).toBeGreaterThan(0);
    r.do('tell', { to: ['p:child'], about: won });
    expect(men('p:child')).toEqual(men(YOU));
  });
  it('is carried by whoever has been called, each to the next, so that all have it sooner than four riders could bring it', () => {
    const r = new Reign(stubbed(), 1), { places } = r.s.slices.land;
    for (const p of Object.values(places)) p.answersTo = 'w:you';
    const holders = Object.values(places).flatMap((p) => (p.holder && p.holder !== YOU ? [p.holder] : [])), from = r.now;
    const called = r.happens('war.called', { where: SEAT, by: YOU, seenBy: [YOU], data: null, act: { by: YOU, verb: 'call', to: holders, venue: 'letter', at: SEAT, before: [], about: null, say: null, give: [], want: [], until: null } });
    r.until(r.now + 10 * DAY);
    const bearers = holders.map((x) => r.knows(x, called)?.from);
    expect(bearers).not.toContain(undefined);
    expect(new Set(bearers).size).toBeGreaterThan(1);
    // The farthest one is four days away on foot.
    expect(Math.max(...holders.map((x) => r.knows(x, called)!.at)) - from).toBeLessThan(2 * DAY);
  });
});
