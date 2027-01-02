/** A ruler who is asked to answer to somebody else. What weighs because it is theirs to rule comes from Rivals, and is given here by hand. */
import { describe, expect, it } from 'vitest';
import type { Act, Card, Code, Decision, Goal, Kit, PersonId, Reason, Stock } from '@holds/contracts';
import { charge, sizeOf } from '../src/person/charge.ts';
import { decide, gather, isTheirs } from '../src/person/decide.ts';
import { done, isSo, nearer, outcome } from '../src/person/goals.ts';
import { T } from '../src/shs/table.ts';
import { stranger } from '../src/who.ts';
import { DAY, goal, say, World, YOU } from './world.ts';

const CHIEF: PersonId = 'p:chief', GIRL: PersonId = 'p:girl', SON: PersonId = 'p:son', TYPES = Object.keys(T.temper), ORDERS = ['DCNH', 'HNCD', 'NHDC', 'CHDN'];
const CODES = TYPES.flatMap((t) => ORDERS.map((o) => `${t}-${o}` as Code));
const because = (weight: number, kind: Reason['kind'] = 'tie'): Reason => ({ kind, weight, fact: null, fn: null, line: 'because.theirs' });
/** A chief of a small people in the hills, and the leader who comes with an offer. */
function hills(code: Code, life: Partial<Card> = {}, rule: number[] | null = [-2], lacks: Goal | null = null): World {
  const w = new World();
  w.now = 400 * DAY;
  w.place('l:ferry', { holder: YOU, answersTo: 'w:you', stock: { grain: 2000, silver: 900, hands: 300 } });
  w.place('l:hill', { holder: CHIEF, answersTo: 'w:hills', kind: 'town' });
  w.person(CHIEF, code, { home: 'l:hill', kin: [{ who: SON, as: 'child' }] }, { want: goal('gets', CHIEF, 'l:salt'), settlesFor: goal('gets', CHIEF, 's:silver', 20), fear: goal('dies', SON), ...life });
  w.person(SON, 'SEI-HNCD', { home: 'l:hill' });
  w.person(GIRL, 'ESE-NHCD', { home: 'l:ferry', kin: [{ who: YOU, as: 'child' }] });
  w.s.slices.rivals.powers['w:you'] = { id: 'w:you', head: YOU, seat: 'l:ferry', council: [], heir: null, under: null } as never;
  w.s.slices.rivals.powers['w:hills'] = { id: 'w:hills', head: CHIEF, seat: 'l:hill', council: [], heir: null, under: null } as never;
  Object.assign(w.kit.ask.mind, { charge: (a: Act) => charge(a, w.s), hold: () => ({ margin: 0 }), contact: () => 0 });
  if (rule) Object.assign(w.kit.ask as { rivals?: Kit['ask']['rivals'] }, { rivals: { bows: () => rule.map((n) => because(n)), lacks: () => lacks, came: () => [] } });
  return w;
}
const SILVER = goal('gets', CHIEF, 's:silver', 20), HAND = goal('marries', SON, GIRL), COUNTRY = goal('gets', YOU, 'w:hills');
const bow = (w: World, give: Goal[] = [], verb: Act['verb'] = 'offer'): Act => w.act(verb, [CHIEF], { about: 'w:hills', venue: 'table', want: [COUNTRY], give });
/** Twenty silver ten days ago, among people who pay back every present. */
function present(w: World): void {
  const f = w.fact('shared', null, { by: YOU, who: [CHIEF], at: w.now - 10 * DAY, act: w.act('share', [CHIEF], { venue: 'table', give: [SILVER] }) });
  f.charges = [{ fn: 'P', size: 2, sign: 1, mode: 'gave', on: [CHIEF], good: true }];
  w.s.slices.mind.stances[CHIEF] = [{ ...stranger(YOU), owes: [{ fact: f.id, size: 2 }] }];
  w.s.slices.land.usages.push({ id: 'even-hands', people: null });
}
const count = (each: (code: Code) => string): Record<string, number> => { const n: Record<string, number> = {}; for (const c of CODES) { const x = each(c); n[x] = (n[x] ?? 0) + 1; } return n; };
const YES = new Set<Decision['does']>(['as-you-would', 'own-way', 'usual']);

describe('a ruler who is asked to answer to somebody else', () => {
  it('does not sell the country for twenty silver, also not for a hundred', () => {
    for (const code of CODES) for (const n of [20, 100]) {
      const w = hills(code), d = decide(w.kit, CHIEF, bow(w, [goal('gets', CHIEF, 's:silver', n)]), w.s);
      expect([code, n, YES.has(d.does) || d.does === 'says-yes-does-little']).toEqual([code, n, false]);
    }
  });
  it('agrees when enough speaks for it', () => {
    for (const code of CODES) { const w = hills(code, {}, [-2, 1, 1, 1, 1]), d = decide(w.kit, CHIEF, bow(w), w.s); expect([code, d.does]).not.toEqual([code, 'refuses']); }
    expect(CODES.filter((code) => { const w = hills(code, {}, [-2, 1, 1, 1, 1]); return YES.has(decide(w.kit, CHIEF, bow(w), w.s).does); }).length).toBeGreaterThan(CODES.length * 0.8);
  });
  it('names what is missing when a single thing is', () => {
    let named = 0;
    for (const code of CODES) {
      const w = hills(code, {}, [-2, 1, 1], HAND), d = decide(w.kit, CHIEF, bow(w), w.s);
      if (d.does !== 'asks-for') continue;
      named++;
      expect([code, d.asksFor]).toEqual([code, HAND]);
    }
    expect(named).toBeGreaterThan(CODES.length / 3);
  });
  it('puts it off when nothing can be named, and never asks for silver', () => {
    for (const code of CODES) for (const rule of [[-2, 1, 1], [-2, 1], [-2]]) {
      const w = hills(code, {}, rule), d = decide(w.kit, CHIEF, bow(w, [SILVER]), w.s);
      expect([code, d.asksFor?.what ?? null]).toEqual([code, null]);
      expect([code, d.does]).not.toEqual([code, 'asks-for']);
    }
  });
  it('says no or puts it off, and does not say yes without meaning it', () => {
    const does = count((code) => { const w = hills(code); w.s.slices.court.people[CHIEF]!.courage = 1; return decide(w.kit, CHIEF, bow(w), w.s).does; });
    expect(Object.keys(does).filter((x) => x !== 'refuses' && x !== 'stalls' && x !== 'leaves')).toEqual([]);
  });
  it('gives it away for no custom, no secret, no weariness and no order', () => {
    const no = new Set<Decision['does']>(['refuses', 'stalls', 'leaves', 'asks-for']), all = (change: (w: World) => void, act: (w: World) => Act): void => {
      for (const code of CODES) { const w = hills(code); change(w); expect([code, no.has(decide(w.kit, CHIEF, act(w), w.s).does)]).toEqual([code, true]); }
    };
    all(present, (w) => bow(w));
    all((w) => { const f = w.fact('said', { claims: null }, { by: CHIEF, where: 'l:hill', at: w.now - DAY }); w.s.slices.mind.silences[CHIEF] = [{ fact: f.id, about: YOU, rung: 1, because: 'self' }]; }, (w) => ({ ...bow(w, [], 'ask'), about: 'l:hill' }));
    all((w) => { w.s.slices.mind.inner[CHIEF] = { ...w.s.slices.mind.inner[CHIEF]!, load: 10 }; }, (w) => bow(w));
    all((w) => { w.s.slices.court.people[CHIEF]!.honesty = 1; }, (w) => ({ ...bow(w, [], 'ask'), say: say('leave', 'l:hill', { means: { stock: {}, bands: ['b:gone'], people: [] } }) }));
    all((w) => { w.s.slices.court.people[YOU]!.code = 'LSI-NHDC'; }, (w) => ({ ...bow(w, [], 'order'), say: say('leave', 'l:hill') }));
  });
  it('weighs his own greatest wish, if the offer brings it', () => {
    const w = hills('LSI-NHDC', { want: HAND }), kinds = (give: Goal[]): string[] => gather(w.kit, CHIEF, bow(w, give), w.s).on.map((r) => r.kind);
    expect(kinds([HAND])).toContain('want');
    expect(kinds([SILVER])).not.toContain('want');
  });
  it('is asked like anybody else for everything that is no country', () => {
    const w = hills('LSI-NHDC', {}, null), on = gather(w.kit, CHIEF, bow(w, [SILVER]), w.s).on.map((r) => r.kind);
    expect(on).toContain('want');
  });
});

describe('what cannot be done', () => {
  it('stays undone, also among people who pay back every present', () => {
    for (const code of CODES) {
      const w = hills(code, {}, null);
      present(w);
      const d = decide(w.kit, CHIEF, w.act('ask', [CHIEF], { venue: 'table', say: say('guard', 'l:hill', { means: { stock: {}, bands: ['b:gone'], people: [] } }) }), w.s);
      expect([code, d.does, d.because.some((r) => r.kind === 'cannot')]).toEqual([code, 'refuses', true]);
    }
  });
});

describe('whoever asks for something', () => {
  it('does themselves no harm by what they want to be rid of', () => {
    const w = hills('LSI-NHDC', { caresFor: [SON] }, null);
    w.post('steward', SON, 'l:hill');
    const kinds = (who: PersonId): string[] => gather(w.kit, CHIEF, w.act('ask', [CHIEF], { by: who, about: 'j:steward@l:hill', want: [goal('loses', SON, 'j:steward@l:hill')] }), w.s).on.map((r) => r.kind);
    expect(kinds(SON)).not.toContain('hurts-loved');
    expect(kinds(YOU)).toContain('hurts-loved');
  });
  it('is weighed by what they want to have, and not only if they pay for it', () => {
    const w = hills('LSI-NHDC', { fear: goal('loses', CHIEF, 'l:hill') }, null), want = [goal('gets', YOU, 'l:hill')];
    for (const verb of ['ask', 'offer'] as const) expect(gather(w.kit, CHIEF, w.act(verb, [CHIEF], { venue: 'table', want }), w.s).on.map((r) => r.kind)).toContain('fear');
  });
});

describe('the new aims', () => {
  it('to let somebody go free brings what they and their kin wish for', () => {
    const w = hills('LSI-NHDC', {}, null), made = done(say('free', SON), YOU, null, w.s);
    for (const wish of [goal('returns', SON, 'l:hill'), goal('gets', SON, 't:freedom')]) expect(nearer(wish, made)).toBe(true);
    expect(nearer(goal('dies', SON), made)).toBe(false);
  });
  it('to share out a band is a loss for whoever leads it, and work like any other for your own captain', () => {
    const w = hills('LSI-NHDC', {}, null), DAN: PersonId = 'p:dan';
    w.person(DAN, 'SLE-DCNH', { home: 'l:ferry' });
    w.band('b:hill', CHIEF, 200, { of: 'w:hills', from: 'l:hill', at: 'l:hill' });
    w.band('b:mine', DAN, 200);
    expect(nearer(goal('loses', CHIEF, 'b:hill'), done(say('divide', 'b:hill'), YOU, DAN, w.s))).toBe(true);
    for (const aim of ['train', 'divide', 'shoot', 'draw', 'wait'] as const) expect([aim, isTheirs(w.kit, DAN, YOU, aim, w.s), isTheirs(w.kit, CHIEF, YOU, aim, w.s)]).toEqual([aim, true, false]);
  });
});

describe('a ruler who comes under another one', () => {
  it('fulfils the wish of the other one, and is a loss for whoever had him before', () => {
    const w = hills('LSI-NHDC', {}, null), { powers } = w.s.slices.rivals, DAN: PersonId = 'p:dan', wish = goal('holds', 'w:hills', YOU);
    w.person(DAN, 'SLE-DCNH');
    powers['w:old'] = { id: 'w:old', head: DAN, seat: 'l:salt', council: [], heir: null, under: null } as never;
    expect(isSo(wish, w.s)).toBe(false);
    const f = w.fact('ruler.under', { of: 'w:hills', from: 'w:old', to: 'w:you' }, { by: CHIEF, who: [CHIEF, YOU] });
    expect(nearer(wish, outcome(f, w.s))).toBe(true);
    expect(nearer(goal('loses', DAN, 'w:hills'), outcome(f, w.s))).toBe(true);
    powers['w:hills']!.under = 'w:you';
    expect([isSo(wish, w.s), isSo(goal('holds', 'w:hills', DAN), w.s)]).toEqual([true, false]);
  });
});

describe('what a present is worth', () => {
  it('counts herds and arms by what people give for them', () => {
    const w = hills('LSI-NHDC', {}, null), { s } = w, size = (what: string, n: number): number => sizeOf(goal('gets', GIRL, what as `s:${Stock}`, n), s);
    expect([size('s:sheep', 2), size('s:silver', 1)]).toEqual([1, 1]);
    expect([size('s:arrows', 30), size('s:horses', 1), size('s:armour', 1)]).toEqual([1, 3, 3]);
    for (const [what, n, fn] of [['s:sheep', 200, 'S'], ['s:horses', 30, 'F'], ['s:iron', 30, 'P']] as const) {
      const all = charge(w.act('share', [CHIEF], { venue: 'table', give: [goal('gets', CHIEF, what, n)] }), s);
      expect(all.filter((c) => c.good).map((c) => [what, c.fn, c.size])).toEqual([[what, fn, 3]]);
    }
  });
  it('gives nobody too little who got the same worth in other goods', () => {
    const w = hills('LSI-NHDC', {}, null), give = [goal('gets', GIRL, 's:horses', 2), goal('gets', SON, 's:sheep', 18)];
    expect(charge(w.act('share', [GIRL, SON], { venue: 'hall', give }), w.s).some((c) => c.harm)).toBe(false);
    expect(charge(w.act('share', [GIRL, SON], { venue: 'hall', give: [give[0]!, goal('gets', SON, 's:arrows', 18)] }), w.s).some((c) => c.harm)).toBe(true);
  });
});
