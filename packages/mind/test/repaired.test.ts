/** What a year played by hand changed in docs/plan/people.md: sections 3 to 7, 10 to 12 and 15. */
import { describe, expect, it } from 'vitest';
import type { Aim, Code, Fact, Goal, PersonId, Ref, Sentence, Tie } from '@holds/contracts';
import { T } from '../src/shs/table.ts';
import { company, fades } from '../src/between/seasons.ts';
import { opens, says, weekly } from '../src/between/silence.ts';
import { charge } from '../src/person/charge.ts';
import { asksOf, decide, isTheirs } from '../src/person/decide.ts';
import { temptation } from '../src/person/fill.ts';
import { own } from '../src/person/own.ts';
import { read } from '../src/person/read.ts';
import { distant, near, read as codeFrom } from '../src/who.ts';
import { DAY, goal, on, say as saying, World, YOU } from './world.ts';

const order = (aim: Aim, more: Partial<Sentence> = {}): Sentence => saying(aim, (more.about ?? null) as Ref | null, more);
const ANN: PersonId = 'p:ann', BEN: PersonId = 'p:ben', CAT: PersonId = 'p:cat';
function town(code: Code = 'LSI-NHDC', life: Parameters<World['person']>[3] = {}): World {
  const w = new World();
  w.now = 400 * DAY;
  w.place('l:ferry', { holder: YOU, answersTo: 'w:you' });
  w.person(ANN, code, {}, life);
  w.person(BEN, 'SEI-HNCD');
  w.person(CAT, 'ESE-NHCD');
  w.s.slices.rivals.powers['w:you'] = { id: 'w:you', head: YOU, council: [], heir: null } as never;
  return w;
}
/** An evening with the first of them. The others sit at the same table. */
const evening = (w: World, ...to: PersonId[]): Fact => { const a = w.act('see', to, { venue: 'table' }); w.now += 8 * DAY; return w.fact('met' as 'said', { evening: true } as never, { act: a, who: to, seenBy: [YOU, ...to] }); };

describe('an evening', () => {
  it('belongs to one person, and two of them make two people near', () => {
    const w = town();
    evening(w, ANN, BEN);
    evening(w, ANN, BEN);
    w.now += DAY;
    expect([near(ANN, YOU, w.s), near(BEN, YOU, w.s)]).toEqual([true, false]);
    w.now += 4000 * DAY;
    expect(near(ANN, YOU, w.s)).toBe(true);
  });
  it('is missed after sixty days by whoever sits at your table', () => {
    const w = town();
    w.s.slices.court.seats[2] = ANN;
    w.s.slices.mind.pairs['p:ann|p:you'] = { since: 0, hardship: null, flipsAt: 40, parts: 0 };
    expect([distant(ANN, w.s), distant(BEN, w.s)]).toEqual([true, false]);
    evening(w, ANN);
    expect(distant(ANN, w.s)).toBe(false);
    w.now += 61 * DAY;
    expect(distant(ANN, w.s)).toBe(true);
  });
});

describe('injuries', () => {
  const codes = Object.keys(T.temper).flatMap((type) => (['DCNH', 'CDHN', 'NHDC', 'HNCD'] as const).map((l) => `${type}-${l}` as Code));
  const of = (kind: string): Code => codes.find((c) => T.temper[codeFrom(c).type][codeFrom(c).order[0]].injury === kind)!;
  const hurt = (code: Code, days: readonly number[], why: Goal | null): number => {
    const w = town(code), all = days.map((d) => { w.now = 400 * DAY - d * DAY; return w.fact('said', { claims: null }, { act: w.act('refuse', [ANN], why ? { say: order('hold', { why }) } : {}) }); });
    w.now = 400 * DAY;
    w.s.slices.mind.stances[ANN] = [{ ...w.reads(ANN, all[0]!).stance, injuries: all.map((f) => ({ fact: f.id, repairedBy: null })) }];
    return fades(ANN, w.s).length;
  };
  it('fade in some, unless the same person adds another', () => {
    expect([hurt(of('fades'), [300], null), hurt(of('fades'), [300, 2], null), hurt(of('fades'), [300, 290], null)]).toEqual([1, 0, 2]);
  });
  it('fade in others only if a reason came with them', () => {
    const why = goal('comes', 'w:hills', 'l:ferry');
    expect([hurt(of('fades_if_reason_true'), [300], null), hurt(of('fades_if_reason_true'), [300], why)]).toEqual([0, 1]);
  });
});

describe('deciding', () => {
  it('asks for more if the act gives what they would settle for', () => {
    const small = goal('gets', ANN, 's:silver', 20), big = goal('gets', ANN, 'j:steward@l:ferry'), w = town('SLI-NHDC', { want: big, settlesFor: small });
    expect(asksOf(ANN, w.act('offer', [ANN], { give: [small] }), w.s)).toEqual([big]);
    expect(asksOf(ANN, w.act('offer', [ANN], { give: [small, big] }), w.s)).toEqual([]);
    expect(asksOf(ANN, w.act('offer', [ANN]), w.s)).toEqual([small]);
  });
  it('comes when called by a ruler to whom something holds them', () => {
    const answer = (firm: 1 | 2 | null): string => {
      const w = town('SLI-NHDC', { settlesFor: goal('gets', ANN, 's:silver', 1) });
      const ties: Tie[] = firm ? [{ kind: 'word', to: 'w:you', carrier: ANN, firm, rests: [], ending: null }] : [];
      Object.assign(w.kit.ask.land, { ties: () => ties });
      Object.assign(w.kit.ask.mind, { charge: (a: Parameters<typeof charge>[0]) => charge(a, w.s), hold: () => ({ margin: firm ?? -1 }) });
      return decide(w.kit, ANN, w.act('call', [ANN], { say: order('take', { about: 'l:mill', why: goal('comes', 'w:hills', 'l:ferry') }) }), w.s).does;
    };
    expect(answer(2)).toBe('usual');
    expect(answer(null)).not.toBe('usual');
  });
  it('at an open store honesty weighs more than the code', () => {
    const sum = (honesty: number, code: Code): number => {
      const w = town(code);
      w.s.slices.court.people[ANN]!.honesty = honesty;
      return temptation(ANN, w.act('go', [], { by: ANN, about: 'l:ferry/store', say: order('spend', { about: 's:grain' }) }), { say: order('guard', {}), by: YOU, does: 'usual' }, w.s).sum;
    };
    for (const code of ['SLE-DCNH', 'EII-HNCD', 'LSI-NHDC'] as Code[]) { expect(sum(5, code)).toBeLessThan(1); expect(sum(0, code)).toBeGreaterThanOrEqual(1); }
  });
  it('whoever keeps a store helps themselves on any day, if they are not honest', () => {
    const takes = (honesty: number, code: Code, told: boolean): boolean => {
      const w = town(code);
      w.s.slices.court.people[ANN]!.honesty = honesty;
      if (told) w.fact('order.given', null as never, { by: YOU, who: [ANN], act: w.act('order', [ANN], { say: order('guard', {}) }) });
      return own(w.kit, ANN, w.s, [w.act('go', [], { by: ANN, about: 'l:ferry/store', say: order('spend', { about: 'l:ferry/store' }), want: [goal('gets', ANN, 's:grain', 12)] })]) !== null;
    };
    for (const code of ['SLE-DCNH', 'EII-HNCD', 'LSI-NHDC', 'ESE-CDHN'] as Code[]) for (const told of [true, false]) expect([takes(0, code, told), takes(5, code, told)]).toEqual([true, false]);
  });
});

describe('what an act is made of', () => {
  it('who is told that they broke something has been rebuked', () => {
    const w = town(), claims = goal('breaks', ANN, 'l:ferry');
    expect(on(charge(w.act('tell', [ANN], { before: [BEN], claims }), w.s), ANN)).toContain('F-2 pressed!');
    expect(on(charge(w.act('tell', [ANN], { venue: 'table', claims }), w.s), ANN)).toContain('R-2 gave');
    expect(on(charge(w.act('tell', [ANN], { before: [BEN], claims: { ...claims, who: CAT } }), w.s), ANN)).not.toContain('F-2 pressed!');
  });
  it('the thing they are silent on, said alone, is no rebuke', () => {
    const w = town(), f = w.fact('order.bent', null as never, { by: ANN, who: [YOU] }), tell = w.act('tell', [ANN], { venue: 'table', about: f.id });
    expect(on(charge(tell, w.s), ANN)).toContain('R-2 gave');
    w.s.slices.mind.silences[ANN] = [{ fact: f.id, about: YOU, rung: 3, because: 'self' }];
    expect(on(charge(tell, w.s), ANN)).not.toContain('R-2 gave');
  });
  it('a post hurts only whoever wanted it for themselves', () => {
    const w = town(), post = 'j:steward@l:ferry' as const;
    w.person('p:dan', 'LSE-NHDC', {}, { want: goal('gets', 'p:dan', post) });
    w.person('p:eve', 'LSE-NHDC', {}, { want: goal('gets', 'p:dan', post), caresFor: ['p:dan'] });
    const all = charge(w.act('appoint', [ANN], { about: post }), w.s);
    expect([on(all, 'p:dan'), on(all, 'p:eve')]).toEqual([['F-1 pressed!'], []]);
  });
  it('a call to keep a place presses only whoever comes for it', () => {
    const w = town(), say = order('hold', { about: 'l:ferry' });
    w.person('p:king', 'SLE-DCNH');
    w.s.slices.rivals.powers['w:hills'] = { id: 'w:hills', head: 'p:king', council: [], heir: null } as never;
    const pressed = (): string[] => charge(w.act('call', [ANN], { say }), w.s).filter((c) => c.mode === 'pressed').flatMap((c) => c.on);
    expect(pressed()).toEqual([]);
    w.band('b:host', 'p:king', 200, { of: 'w:hills', at: { road: ['l:mill', 'l:ferry'], left: 0, due: 0 } });
    expect(pressed()).toEqual(['p:king']);
  });
  it('a stool as near to the middle is neither a gift nor a blow', () => {
    const w = town(), to = (n: number): string[] => on(charge(w.act('seat', [ANN], { about: `j:seat-${n}` }), w.s), ANN).filter((x) => x.startsWith('L'));
    w.s.slices.court.seats[2] = ANN;
    expect([to(4), to(5), to(1)]).toEqual([['L+1 gave'], [], ['L-1 pressed!']]);
  });
  it('sooner than agreed is haste, also if nobody is at it yet', () => {
    const w = town(), job = (by: number): ReturnType<typeof order> => order('build', { about: 'l:mill', by });
    w.does('order', [ANN], { say: job(w.now + 20 * DAY) }, 'order.given');
    w.now += DAY;
    expect([5, 40].map((d) => charge(w.act('order', [ANN], { say: job(w.now + d * DAY) }), w.s).some((c) => c.act === 'rushed'))).toEqual([true, false]);
  });
});

describe('asking', () => {
  it('is no injury, but it can leave a bad word about you', () => {
    const w = town('EII-HNCD', { fear: goal('is-asked', ANN) }), act = w.act('order', [ANN], { say: order('leave', { about: 'l:ferry' }) });
    const f = w.fact('order.given', null as never, { act, who: [ANN], charges: [{ fn: 'F', size: 3, sign: -1, mode: 'asked', on: [ANN] }], seenBy: [ANN] }), r = w.reads(ANN, f);
    expect([r.as, r.stance.injuries.length]).toEqual(['sign-of-you', 0]);
    expect(r.stance.sentence.line).toMatch(/^sentence\.F\d\.bad$/);
    expect(w.reads(ANN, w.fact('judged', null, { act: { ...act, verb: 'judge' }, who: [ANN], charges: [{ fn: 'F', size: 3, sign: -1, mode: 'pressed', on: [ANN], harm: true }], seenBy: [ANN] })).stance.injuries.length).toBe(1);
  });
  it('a captain is at home in an attack for whoever they ride for', () => {
    const w = town();
    w.s.slices.rivals.powers['w:hills'] = { id: 'w:hills', name: 'w:hills', head: CAT, seat: 'l:mill', council: [], heir: null, under: null, custom: '' };
    w.band('b:hills', BEN, 60, { of: 'w:hills', at: 'l:mill' });
    expect([isTheirs(w.kit, BEN, CAT, 'take', w.s), isTheirs(w.kit, BEN, YOU, 'take', w.s)]).toEqual([true, false]);
    expect([isTheirs(w.kit, BEN, CAT, 'come-back', w.s), isTheirs(w.kit, BEN, YOU, 'come-back', w.s)]).toEqual([true, false]);
  });
});

describe('a plain question', () => {
  it('costs nobody anything, so nobody names a price for it', () => {
    let priced = 0, plain = 0;
    for (const type of Object.keys(T.temper)) {
      const w = town(`${type}-NHDC` as Code);
      Object.assign(w.kit.ask.mind, { charge: (x: Parameters<typeof charge>[0]) => charge(x, w.s) });
      const d = decide(w.kit, ANN, w.act('ask', [ANN], { about: 'l:ferry/store', venue: 'table' }), w.s).does;
      if (d === 'asks-for' || d === 'refuses') priced++;
      if (d === 'usual' || d === 'as-you-would' || d === 'own-way') plain++;
    }
    expect([priced, plain]).toEqual([0, 16]);
  });
});

describe('threats', () => {
  const run = (days: number, every: number): { load: number; sizes: number[]; w: World } => {
    const w = town('LSI-NHDC'), sizes: number[] = [];
    w.place('l:mill', { holder: ANN });
    let load = 0;
    for (let d = 0; d < days; d += every) {
      const f = w.does('threaten', [ANN], { venue: 'letter', give: [goal('loses', ANN, 'l:mill')] }), was = w.s.slices.mind.inner[ANN]?.load ?? 0;
      sizes.push(f.charges.find((c) => c.fn === 'F')!.size);
      load += w.reads(ANN, f).inner.load - was;
      w.now += every * DAY;
    }
    return { load, sizes, w };
  };
  it('weigh once a month, and little once one was empty', () => {
    const [first] = [run(1, 1)], month = run(28, 4), long = run(120, 10);
    expect(first!.load).toBeGreaterThan(0);
    expect(month.load).toBe(first!.load);
    expect(month.sizes).toEqual([3, 3, 3, 3, 3, 3, 3]);
    expect(long.sizes.slice(0, 4)).toEqual([3, 3, 3, 3]);
    expect(long.sizes.slice(5)).toEqual(long.sizes.slice(5).map(() => 1));
  });
  it('are worth something again once one was carried out', () => {
    const { w } = run(90, 30);
    w.fact('place.left', { from: null, to: null } as never, { by: YOU, who: [ANN], act: w.act('judge', [ANN], { want: [goal('loses', ANN, 'l:mill')] }) });
    w.now += DAY;
    expect(w.does('threaten', [ANN]).charges.find((c) => c.fn === 'F')!.size).toBe(3);
  });
});

describe('waiting for you', () => {
  it('is excused twice a year if you say why', () => {
    const w = town();
    const reads = [0, 1, 2].map(() => {
      w.now += 20 * DAY;
      const data = { demand: 'f:0', toldWhy: 'f:1', sent: null, word: null, waited: 3 * DAY } as const, f = w.fact('unattended', data, { who: [ANN], charges: [] });
      return read(w.kit, ANN, f, w.s).because.find((r) => r.kind === 'injury')?.weight ?? 0;
    });
    expect(reads).toEqual([0, 0, -1]);
  });
});

describe('silence', () => {
  const kept = (rung: 2 | 3 | 4, because: 'self' | 'fear' | 'purpose' | 'kindness'): { w: World; f: Fact; x: Parameters<typeof weekly>[1] } => {
    const w = town(), f = w.fact('store.short', { sacks: 9 }, { by: null, seenBy: [ANN] });
    return { w, f, x: { fact: f.id, about: YOU, rung, because } };
  };
  it('is opened by the one thing that fits, said alone', () => {
    const { w, f, x } = kept(3, 'kindness'), ask = (more: object): Fact => w.does('ask', [ANN], { venue: 'table', about: f.id, ...more });
    expect([opens(ANN, x, ask({}), w.s), opens(ANN, x, ask({ before: [BEN] }), w.s), opens(ANN, { ...x, because: 'self' }, ask({}), w.s)]).toEqual([1, null, null]);
  });
  it('gives way one step for each messenger who is thanked, to the second rung', () => {
    const { w, x } = kept(4, 'fear'), thank = (who: PersonId): void => {
      const news = w.fact('fire', null as never, { by: null, seenBy: [who] });
      w.s.slices.court.heard[YOU] = [...(w.s.slices.court.heard[YOU] ?? []), { fact: news.id, as: null, from: who, at: w.now, how: 'told' }];
      w.does('name', [who], { about: news.id, before: [ANN] });
      w.now += DAY;
    };
    thank(BEN);
    expect([weekly(ANN, x, w.s).rung, weekly(ANN, { ...x, rung: 2 }, w.s).rung, weekly(ANN, { ...x, because: 'purpose' }, w.s).rung]).toEqual([3, 2, 4]);
    w.now += 10 * DAY;
    thank(BEN);
    expect(weekly(ANN, x, w.s).rung).toBe(4);
    thank(CAT);
    expect(weekly(ANN, x, w.s).rung).toBe(3);
  });
  it('nobody comes by themselves who has had no evening', () => {
    const { w, x } = kept(2, 'kindness'), open = { ...x, rung: 1 as const };
    for (const who of [ANN, YOU]) w.s.slices.time.bodies[who] = { at: 'l:ferry', doing: null, paused: null, then: [] };
    expect(says(ANN, open, w.s)?.verb).toBe('tell');
    w.s.slices.court.seats[2] = ANN;
    w.s.slices.mind.pairs['p:ann|p:you'] = { since: 0, hardship: null, flipsAt: 40, parts: 0 };
    expect(says(ANN, open, w.s)).toBe(null);
  });
});

describe('companions', () => {
  it('of the seven are the next stools and a spouse, not the roof', () => {
    const w = town(), roof = 'l:ferry/house' as const;
    for (const [i, who] of [ANN, BEN, null, CAT].entries()) w.s.slices.court.seats[i] = who;
    for (const who of [ANN, BEN, CAT]) w.s.slices.court.people[who]!.home = roof;
    expect(company(w.kit, ANN, w.s)).toEqual([BEN]);
    w.s.slices.court.people[ANN]!.kin = [{ who: CAT, as: 'spouse' }];
    expect(new Set(company(w.kit, ANN, w.s))).toEqual(new Set([BEN, CAT]));
    w.s.slices.court.seats = [null, null, null, null, null, null, null];
    expect(company(w.kit, ANN, w.s)).toEqual([]);
  });
});
