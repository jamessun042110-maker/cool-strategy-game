/** Being held, and holding: what is asked for somebody, how they come home, and a place that is given up without a fight. */
import type { Act, Fact, Goal, Make, PersonId, PlaceId, PowerId } from '@holds/contracts';
import { stubs } from '@holds/stubs';
import { describe, expect, it } from 'vitest';
import { peace } from '../src/held.ts';
import { DAY, Reign, say, world, YOU } from '../lab/reign.ts';

const HOME: PlaceId = 'l:two-ovens', ACRE: PlaceId = 'l:thin-acre', STAIRS: PlaceId = 'l:grey-stairs', OURS: PowerId = 'w:you', THEIRS: PowerId = 'w:grey-stairs';
const HEAD: PersonId = 'p:head-grey-stairs', GUARD: PersonId = 'p:captain-you', THEM: PersonId = 'p:captain-grey-stairs';
/** Everybody who is offered somebody back says yes, or no. */
const minded = (yes: boolean): Make<'mind'> => (kit) => {
  const real = stubs.mind(kit);
  return { ...real, api: { ...real.api, decide: (who, asked, s) => ({ ...real.api.decide(who, asked, s), does: yes && [...asked.give, ...asked.want].some((g) => g.that === 'returns') ? 'as-you-would' : 'refuses', asksFor: null }) } };
};
/** Somebody has been taken, and sits where their captor lives. */
const sits = (r: Reign, who: PersonId, by: PowerId): void => { r.s.slices.war.taken[who] = { by, since: r.now }; r.s.slices.time.bodies[who]!.at = r.s.slices.rivals.powers[by]!.seat; };
const taken = (who: PersonId, by: PowerId, yes = false): Reign => { const r = new Reign(world({ instead: { mind: minded(yes) } })); r.until(2 * DAY); sits(r, who, by); return r; };
const silver = (r: Reign, at: PlaceId): number => r.s.slices.land.places[at]!.stock.silver;
const offers = (r: Reign, by: PersonId): Fact[] => r.made('asked').filter((f) => f.by === by && f.act!.verb === 'offer' && [...f.act!.give, ...f.act!.want].some((g) => g.that === 'returns'));
const send = (r: Reign, verb: Act['verb'], to: PersonId, about: Act['about'], give: Goal[], want: Goal[]): Fact[] => { const f = r.form(verb, (x) => x.to.includes(to) && about !== null && x.about.includes(about)); return r.play({ by: YOU, verb, to: [to], venue: f.venue, at: f.at, before: [], about, say: verb === 'promise' ? say({ aim: 'promise' }) : null, give, want, until: null }); };

describe('You in their tent', () => {
  it('has a captor who says after a month what he wants, and you can say yes to it', () => {
    const r = taken(YOU, THEIRS), before = silver(r, HOME);
    r.until(35 * DAY);
    const [said] = offers(r, HEAD), want = said!.act!.want[0]!;
    expect(want).toMatchObject({ that: 'gets', who: HEAD });
    r.s.slices.land.places[HOME]!.stock.silver += 200;
    send(r, 'promise', HEAD, YOU, [want], []);
    r.until(r.now + 3 * DAY);
    expect(r.view.captive).toBeNull();
    expect(r.made('after.free' as never).map((f: Fact) => f.who)).toEqual([[YOU]]);
    if (want.what === 's:silver') expect(r.made('stock.drawn').some((f) => f.data.from === HOME && f.data.to === STAIRS && f.data.n === want.n)).toBe(true);
    expect(silver(r, HOME)).toBeLessThan(before + 200);
  });
  it('ends when you give up everything, and he is the one who has it', () => {
    const r = taken(YOU, THEIRS);
    send(r, 'yield', HEAD, OURS, [], []);
    expect(r.made('yielded').map((f) => f.data)).toEqual([{ to: THEIRS, place: null }]);
    expect(r.view.captive).toBeNull();
  });
  it('ends after 360 days in any case', () => {
    const r = taken(YOU, THEIRS);
    r.s.slices.war.taken[YOU]!.since = r.now - 359 * DAY;
    r.until(r.now + 3 * DAY);
    expect(r.view.captive).toBeNull();
  });
});

describe('Somebody you hold', () => {
  it('goes home when you let them go for nothing, whatever anybody says to it', () => {
    const r = taken(THEM, OURS);
    send(r, 'offer', HEAD, THEM, [{ that: 'returns', who: THEM, what: STAIRS }], []);
    r.until(r.now + 5 * DAY);
    expect(r.s.slices.war.taken[THEM]).toBeUndefined();
  });
});

describe('What is no answer, and who is not held any more', () => {
  const asks = (r: Reign): Fact => { r.until(r.now + 34 * DAY); return offers(r, HEAD).find((f) => f.act!.about === GUARD)!; };
  it('takes a smaller sum for what it is, a promise of its own', () => {
    for (const give of [[{ that: 'gets', who: HEAD, what: 's:silver', n: 1 }], [{ that: 'gets', who: HEAD, what: ACRE }], []] as Goal[][]) {
      const r = taken(GUARD, THEIRS);
      expect(asks(r).act!.want[0]).toMatchObject({ what: 's:silver', n: 40 });
      const before = silver(r, HOME);
      send(r, 'promise', HEAD, GUARD, give, []);
      r.until(r.now + 3 * DAY);
      expect([r.s.slices.war.taken[GUARD] !== undefined, silver(r, HOME)]).toEqual([true, before]);
    }
  });
  it('takes a nod to what he asked for', () => {
    const r = taken(GUARD, THEIRS), asked = asks(r).id;
    send(r, 'promise', HEAD, asked, [], []);
    r.until(r.now + 3 * DAY);
    expect(r.s.slices.war.taken).toEqual({});
  });
  it('lets somebody go who sits in a place of their own, and the dead need no ransom', () => {
    const r = taken(GUARD, THEIRS);
    r.s.slices.time.bodies[GUARD]!.at = ACRE;
    r.until(r.now + 2 * DAY);
    expect(r.s.slices.war.taken).toEqual({});
  });
  it('lets a ruler go home who is free again', () => {
    const r = taken(HEAD, OURS);
    r.s.slices.war.taken[HEAD]!.since = r.now - 359 * DAY;
    r.until(r.now + 8 * DAY);
    expect([r.s.slices.war.taken, r.s.slices.time.bodies[HEAD]!.at]).toEqual([{}, STAIRS]);
  });
  it('lets everybody go with a treaty', () => {
    const r = taken(GUARD, THEIRS);
    r.s.slices.war.captives.push({ from: STAIRS, men: 9, at: HOME, heldBy: OURS, since: r.now });
    const words: Act = { by: YOU, verb: 'swear', to: [HEAD], venue: 'hall', at: HOME, before: [], about: null, say: null, give: [], want: [], until: null };
    r.s.slices.court.vows['v:peace'] = { id: 'v:peace', kind: 'treaty', by: YOU, to: [HEAD], words, heard: [], due: null, state: 'open' };
    const out = peace({ id: 'f:word', at: r.now, where: HOME, by: YOU, who: [HEAD], act: words, charges: [], cause: [], seenBy: [], kind: 'vow.made', data: { vow: 'v:peace' } }, { s: r.s, mine: r.s.slices.war } as Parameters<typeof peace>[1]);
    expect([r.s.slices.war.taken, r.s.slices.war.captives, out.facts.map((f) => f.kind).sort()]).toEqual([{}, [], ['after.free', 'after.men-home']]);
  });
  it('says nothing of men who were taken far away before word of it has come', () => {
    const r = new Reign();
    r.until(2 * DAY);
    r.s.slices.war.captives.push({ from: HOME, men: 6, at: STAIRS, heldBy: THEIRS, since: r.now });
    const named = (): boolean => r.view.can.some((f) => f.verb === 'offer' && f.about.includes(HOME));
    expect(named()).toBe(false);
    r.until(r.now + 11 * DAY);
    expect(named()).toBe(true);
  });
});

describe('Somebody of theirs in yours', () => {
  it('can be let go for nothing, and that is remembered', () => {
    const r = taken(THEM, OURS, true);
    send(r, 'offer', HEAD, THEM, [{ that: 'returns', who: THEM, what: STAIRS }], []);
    r.until(r.now + 6 * DAY);
    const [f] = r.made('after.free' as never) as Fact[];
    expect(f).toMatchObject({ by: YOU, who: [THEM] });
    expect(f!.charges).toMatchObject([{ fn: 'R', sign: 1, mode: 'gave' }]);
  });
  it('can be exchanged for somebody of yours', () => {
    const r = taken(THEM, OURS, true);
    sits(r, GUARD, THEIRS);
    r.until(r.now + 11 * DAY);
    send(r, 'offer', HEAD, GUARD, [{ that: 'returns', who: THEM, what: STAIRS }], [{ that: 'returns', who: GUARD, what: HOME }]);
    r.until(r.now + 6 * DAY);
    expect(r.s.slices.war.taken).toEqual({});
  });
});

describe('Men without a name', () => {
  const men = (n: number, yes = false): Reign => { const r = new Reign(world({ instead: { mind: minded(yes) } })); r.until(2 * DAY); r.s.slices.war.captives.push({ from: STAIRS, men: n, at: HOME, heldBy: OURS, since: r.now }); return r; };
  it('are asked for by their holder after a month, eat a sack each, and need one guard for ten', () => {
    const r = men(40);
    r.until(35 * DAY);
    expect(offers(r, HEAD).map((f) => f.act!.about)).toContain(STAIRS);
    expect(r.made('stock.drawn').some((f) => f.data.stock === 'grain' && f.data.n === 40 && f.data.from === HOME)).toBe(true);
    const many = men(900);
    many.until(35 * DAY);
    expect(many.s.slices.war.captives[0]!.men).toBeLessThanOrEqual(600);
  });
  it('are a wrong done to the place they come from after half a year', () => {
    const r = men(20);
    r.s.slices.war.captives[0]!.since = r.now - 179 * DAY;
    r.until(r.now + 3 * DAY);
    expect((r.made('after.still-held' as never) as Fact[]).map((f) => [f.where, f.by])).toEqual([[STAIRS, YOU]]);
  });
  it('are sold back for three silver a man', () => {
    const r = men(20, true), before = silver(r, HOME);
    send(r, 'offer', HEAD, STAIRS, [{ that: 'returns', who: STAIRS, what: 's:hands', n: 20 }], [{ that: 'gets', who: YOU, what: 's:silver', n: 60 }]);
    r.until(r.now + 6 * DAY);
    expect(r.s.slices.war.captives).toEqual([]);
    expect(silver(r, HOME)).toBeGreaterThanOrEqual(before + 60);
  });
});

describe('A place given up without a fight', () => {
  it('answers to somebody else from then on', () => {
    const r = new Reign();
    r.until(2 * DAY);
    send(r, 'yield', HEAD, ACRE, [], []);
    expect(r.made('yielded').map((f) => f.data)).toEqual([{ to: THEIRS, place: ACRE }]);
    expect(r.view.can.filter((f) => f.verb === 'yield').every((f) => !f.about.includes(HOME))).toBe(true);
  });
});
