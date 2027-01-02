/** The big moments of people.md, section 5: a present, a death, a true word before everybody, a wish that is lost or granted. */
import { describe, expect, it } from 'vitest';
import type { Code, Fact, PersonId, Reading } from '@holds/contracts';
import { placeOf } from '../src/shs/rules.ts';
import { T } from '../src/shs/table.ts';
import { decide } from '../src/person/decide.ts';
import { charge } from '../src/person/charge.ts';
import { after, instead, moment, turns } from '../src/person/moments.ts';
import { own } from '../src/person/own.ts';
import { bearing } from '../src/person/show.ts';
import { read as codeFrom } from '../src/who.ts';
import { DAY, goal, say, World, YOU } from './world.ts';

const ANN: PersonId = 'p:ann', BEN: PersonId = 'p:ben', CAT: PersonId = 'p:cat', DAN: PersonId = 'p:dan', POST = 'j:captain@l:ferry' as const;
const LETTERS = ['D', 'C', 'N', 'H'], ORDERS = LETTERS.flatMap((a) => LETTERS.flatMap((b) => LETTERS.flatMap((c) => LETTERS.map((d) => a + b + c + d)))).filter((x) => new Set(x).size === 4);
const all = Object.keys(T.temper).flatMap((type) => ORDERS.map((o) => `${type}-${o}` as Code)), some = all.filter((_, i) => i % 7 === 0);
function town(code: Code): World {
  const w = new World();
  w.now = 400 * DAY;
  w.place('l:ferry', { holder: YOU, answersTo: 'w:you' });
  w.place('l:hill', { holder: DAN, answersTo: 'w:hills' });
  w.person(ANN, code, { home: 'l:ferry/you', kin: [{ who: BEN, as: 'sibling' }] }, { want: goal('gets', ANN, POST), settlesFor: goal('gets', ANN, 's:silver', 20), fear: goal('dies', BEN), caresFor: [BEN, CAT], elsewhere: ['w:hills'] });
  w.person(BEN, 'SEI-HNCD');
  w.person(CAT, 'ESE-NHCD');
  w.person(DAN, 'LSI-NHDC');
  w.s.slices.court.people[YOU]!.home = 'l:ferry/you';
  w.s.slices.rivals.powers['w:you'] = { id: 'w:you', head: YOU, council: [], heir: null } as never;
  w.s.slices.rivals.powers['w:hills'] = { id: 'w:hills', head: DAN, council: [], heir: null } as never;
  for (const who of [YOU, ANN, BEN, CAT]) w.s.slices.time.bodies[who] = { at: 'l:ferry', doing: null } as never;
  Object.assign(w.kit.ask.mind, { charge: (a: Parameters<typeof charge>[0]) => charge(a, w.s), hold: () => ({ margin: 0 }) });
  return w;
}
const count = <X>(of: readonly X[], key: (x: X) => string): Record<string, number> => { const n: Record<string, number> = {}; for (const x of of) n[key(x)] = (n[key(x)] ?? 0) + 1; return n; };
const share = (n: Record<string, number>): number => Math.max(...Object.values(n)) / Object.values(n).reduce((a, b) => a + b, 0);
const dies = (w: World): Fact => { w.s.slices.court.people[CAT]!.dead = w.now; return w.fact('person.died', { of: 'illness' }, { by: null, who: [CAT], seenBy: [YOU, ANN], charges: [{ fn: 'R', size: 3, sign: -1, mode: 'pressed', on: [ANN] }] }); };

describe('a present at your own cost', () => {
  it('moves some, makes others ask what it is for, and shames a few', () => {
    const reads = count(all, (c) => { const w = town(c); w.s.slices.mind.cards[ANN]!.fear = goal('loses', ANN, POST); return w.reads(ANN, w.does('share', [ANN], { venue: 'table', give: [goal('gets', ANN, 's:silver', 18)] })).as; });
    expect(Object.keys(reads).sort()).toEqual(['debt', 'kindness', 'price']);
    expect(share(reads)).toBeLessThan(0.65);
  });
  it('is answered within three days, each in their own way', () => {
    const did = count(all, (c) => { const w = town(c); w.does('share', [ANN], { venue: 'table', give: [goal('gets', ANN, 's:silver', 18)] }, 'shared'); w.now += DAY; const x = own(w.kit, ANN, w.s)!.does; return `${x.verb} ${x.say?.aim ?? ''} ${x.to[0] ?? ''}`; });
    expect(share(did)).toBeLessThan(0.3);
    expect(Object.keys(did).length).toBeGreaterThan(6);
  });
  it('does not make anybody forget a death', () => {
    for (const c of some) {
      const w = town(c), died = dies(w);
      w.now += DAY;
      const gave = w.does('share', [ANN], { venue: 'table', give: [goal('gets', ANN, 's:silver', 18)] }, 'shared');
      expect([c, moment(ANN, w.s)?.fact.id]).toEqual([c, died.id]);
      w.fact('said', { claims: null }, { by: ANN, act: w.act('see', [BEN], { by: ANN }), cause: [died.id] });
      expect([c, moment(ANN, w.s)?.fact.id]).toEqual([c, gave.id]);
    }
  });
  it('asks for no answer if it is small', () => {
    const w = town('ESE-HCND');
    w.does('share', [ANN], { venue: 'table', give: [goal('gets', ANN, 's:silver', 1)] }, 'shared');
    expect(moment(ANN, w.s)).toBeNull();
  });
});

describe('after a death', () => {
  const visit = (w: World): Reading => w.reads(ANN, w.does('see', [ANN], { venue: 'table' }));
  it('company helps some, and only once', () => {
    const came = count(all, (c) => { const w = town(c); dies(w); w.now += DAY; const first = visit(w); w.now += DAY; return `${first.as} ${visit(w).as}`; });
    expect(share(came)).toBeLessThan(0.8);
    expect(Object.keys(came).some((k) => k.endsWith(' kindness'))).toBe(false);
  });
  it('the others need what sets them going', () => {
    const wrong = some.filter((c) => {
      const w = town(c), starter = codeFrom(c).type, fn = T.functions.find((f) => placeOf(starter, f) === 4)!;
      dies(w);
      w.now += DAY;
      return w.reads(ANN, w.fact('said', { claims: null }, { who: [ANN], act: w.act('tell', [ANN], { venue: 'table' }), charges: [{ fn, size: 1, sign: 1, mode: 'gave', on: [ANN] }] })).as !== 'kindness';
    });
    expect(wrong).toEqual([]);
  });
  it('people grieve in more than one way, and move closer to whoever helped', () => {
    const w = town('ESI-NHDC');
    dies(w);
    const alone = count(some, (c) => { const x = town(c); dies(x); return bearing(x.kit, ANN, 'table', x.s).pose; });
    expect(Object.keys(alone).length).toBeGreaterThan(1);
    w.now += DAY;
    visit(w);
    expect(bearing(w.kit, ANN, 'table', w.s).pose).toBe('moved-closer');
  });
  it('nobody does nothing, and what they do is their own', () => {
    const did = count(all, (c) => { const w = town(c); dies(w); w.now += DAY; const x = own(w.kit, ANN, w.s)!.does; return `${x.verb} ${x.say?.aim ?? ''} ${x.to[0] ?? ''}`; });
    expect(share(did)).toBeLessThan(0.34);
    expect(Object.keys(did).length).toBeGreaterThan(5);
  });
});

describe('a true word before everybody', () => {
  const rebuke = (c: Code, bad: boolean): Reading => {
    const w = town(c), slept = w.fact(bad ? 'order.bent' : 'order.done', { aim: 'guard' } as never, { by: ANN, seenBy: [ANN, BEN, YOU] });
    return w.reads(ANN, w.does('tell', [ANN], { before: [BEN, CAT, DAN], about: slept.id, claims: goal('breaks', ANN, POST) }));
  };
  it('can be borne by about half, and nobody bears a false one', () => {
    const truth = count(all, (c) => rebuke(c, true).as), lie = count(all, (c) => rebuke(c, false).as);
    expect(truth['insult']! / all.length).toBeGreaterThan(0.25);
    expect(truth['insult']! / all.length).toBeLessThan(0.67);
    expect(lie).toEqual({ insult: all.length });
  });
});

describe('a wish', () => {
  const refuse = (w: World): Fact => w.does('refuse', [ANN], { venue: 'table', about: POST, say: say('hold', 'l:ferry', { why: goal('comes', 'w:hills', 'l:ferry') }) });
  it('that is refused to their face makes them name something else on the spot', () => {
    const asks = count(all, (c) => { const w = town(c), f = refuse(w); return JSON.stringify(instead(ANN, codeFrom(c), f, w.s)?.want); });
    expect(Object.keys(asks)).toHaveLength(8);
    const w = town('LSI-NHDC');
    w.s.slices.mind.cards[ANN]!.settlesFor = goal('gets', ANN, 't:seat');
    expect(instead(ANN, codeFrom('LSI-NHDC'), refuse(w), w.s)?.want).toEqual([goal('gets', ANN, 't:seat')]);
  });
  it('is forgiven once they get what they asked for instead', () => {
    const w = town('SEE-DNCH'), no = refuse(w), r = w.reads(ANN, no), ask = instead(ANN, codeFrom('SEE-DNCH'), no, w.s)!;
    expect(r.stance.sentence.from).toEqual([no.id]);
    w.fact('asked' as 'said', { claims: null }, { by: ANN, who: [YOU], act: ask, cause: [no.id] });
    w.now += 5 * DAY;
    const then = w.reads(ANN, w.does('share', [ANN], { venue: 'table', give: [ask.want[0]!] }, 'shared'));
    expect([then.stance.sentence.from.includes(no.id), then.because.some((x) => x.kind === 'want' && x.weight === 2)]).toEqual([false, true]);
  });
  it('that goes to somebody else, or is granted, moves everybody once', () => {
    for (const [to, is] of [[BEN, 'lost'], [ANN, 'granted']] as const) {
      const did = count(all, (c) => {
        const w = town(c), f = w.fact('post.given', { post: POST } as never, { who: [to], act: w.act('appoint', [to], { about: POST }), seenBy: [ANN] });
        expect(turns(ANN, f, w.s)?.is).toBe(is);
        w.now += DAY;
        const x = own(w.kit, ANN, w.s)!;
        w.fact('said', { claims: null }, { by: ANN, who: x.does.to, act: x.does, cause: [f.id] });
        expect(moment(ANN, w.s)).toBeNull();
        return `${x.does.verb} ${x.does.say?.aim ?? ''} ${x.does.to[0] ?? ''} ${x.does.want[0]?.what}`;
      });
      expect(share(did), is).toBeLessThan(0.34);
    }
  });
  it('never through what they stop at', () => {
    for (const c of some) {
      const w = town(c), f = dies(w), x = after(w.kit, ANN, codeFrom(c), { is: 'death', fact: f }, w.s)!;
      expect(placeOf(codeFrom(c).type, x.fn), c).not.toBe(7);
    }
  });
});

describe('war', () => {
  it('brings the death of whoever rides along nearer', () => {
    const asks = (whom: PersonId): Record<string, number> => count(some, (c) => { const w = town(c); return String(decide(w.kit, ANN, w.act('offer', [ANN], { venue: 'letter', give: [goal('gets', ANN, POST)], want: [goal('comes', whom, 'w:hills')] }), w.s).because.some((r) => r.kind === 'fear')); });
    expect([asks(BEN), asks(ANN)]).toEqual([{ true: some.length }, { false: some.length }]);
  });
});
