/** What six outsiders found when they read the rules against the plan, one test for each fault that could come back. */
import { describe, expect, it } from 'vitest';
import type { Code, Fact, PersonId } from '@holds/contracts';
import { beside, spent } from '../src/between/seasons.ts';
import { begins } from '../src/between/silence.ts';
import { makeCard } from '../src/person/card.ts';
import { charge } from '../src/person/charge.ts';
import { decide } from '../src/person/decide.ts';
import { AIM } from '../src/person/charge.ts';
import { fill } from '../src/person/fill.ts';
import { own } from '../src/person/own.ts';
import { fnAt } from '../src/shs/rules.ts';
import { T } from '../src/shs/table.ts';
import { bearing } from '../src/person/show.ts';
import { skillOf } from '../src/person/skill.ts';
import { take } from '../src/person/take.ts';
import { ageOf, eveningOf, read as codeFrom, voiceOf } from '../src/who.ts';
import { DAY, dice, goal, on, say, World, YOU } from './world.ts';

const ANN: PersonId = 'p:ann', BEN: PersonId = 'p:ben', CAT: PersonId = 'p:cat', YEAR = 360 * DAY;
function town(code: Code = 'LSI-NHDC', life: Parameters<World['person']>[3] = {}): World {
  const w = new World();
  w.now = 400 * DAY;
  w.place('l:ferry', { holder: YOU, answersTo: 'w:you' });
  w.place('l:mill', { households: 80 });
  w.person(ANN, code, {}, life);
  w.person(BEN, 'SEI-HNCD', { home: 'l:mill' });
  w.person(CAT, 'ESE-NHCD', { home: 'l:mill' });
  w.s.slices.rivals.powers['w:you'] = { id: 'w:you', head: YOU, council: [], heir: null } as never;
  Object.assign(w.kit.ask.mind, { charge: (a: Parameters<typeof charge>[0]) => charge(a, w.s), contact: () => 0, hold: () => ({ margin: 0 }) });
  return w;
}

describe('sharing', () => {
  it('counts all goods together, and how much each of them got', () => {
    const w = town(), share = (...give: ReturnType<typeof goal>[]): string[] => on(charge(w.act('share', [ANN, BEN], { give }), w.s), BEN);
    expect(share(goal('gets', ANN, 's:grain', 40), goal('gets', BEN, 's:silver', 10))).not.toContain('P-2 pressed!');
    expect(share(goal('gets', ANN, 's:silver', 40), goal('gets', BEN, 's:silver', 1))).toContain('P-2 pressed!');
  });
  it('one piece of silver is less than twenty', () => {
    const w = town(), size = (n: number): number => charge(w.act('share', [ANN], { give: [goal('gets', ANN, 's:silver', n)] }), w.s).find((c) => c.fn === 'P' && c.on.includes(ANN))!.size;
    expect([size(1), size(20)]).toEqual([1, 3]);
  });
});

describe('judging', () => {
  const riders = (...before: PersonId[]): string[] => {
    const w = town();
    w.band('b:riders', ANN, 30);
    return on(charge(w.act('judge', [ANN], { before, want: [goal('loses', ANN, 'b:riders')] }), w.s), ANN);
  };
  it('weighs more before people of their own town', () => {
    const w = town();
    w.person('p:dan', 'ILE-CDHN', { home: 'l:ferry/dan' });
    w.band('b:riders', ANN, 30);
    expect(on(charge(w.act('judge', [ANN], { before: ['p:dan'], want: [goal('loses', ANN, 'b:riders')] }), w.s), ANN)).toContain('F-3 pressed!');
    expect(riders(BEN)).toContain('F-2 pressed!');
  });
});

describe('an evening', () => {
  const met = (w: World, who: PersonId, evening: boolean | null): Fact => w.fact('met' as 'said', (evening === null ? null : { evening }) as never, { act: w.act('see', [who], { venue: 'table' }), who: [who], seenBy: [YOU, who] });
  it('is one in seven days, also where nothing says which it was', () => {
    const w = town();
    met(w, BEN, null);
    w.now += 3 * DAY;
    const second = met(w, ANN, null);
    w.now += 7 * DAY;
    expect([second, met(w, ANN, null), met(w, CAT, true)].map((f) => eveningOf(f.who[0]!, YOU, f, w.s))).toEqual([false, true, true]);
  });
});

describe('a child', () => {
  it('speaks with one letter until sixteen', () => {
    const w = town('SEE-CNHD'), at = (years: number): string => { w.s.slices.court.people[ANN]!.born = w.now - years * YEAR; return `${ageOf(ANN, w.s)} ${voiceOf(ANN, w.s)!.order.join('')}`; };
    expect([at(15), at(16)]).toEqual(['15 CCCC', '16 CNHD']);
  });
});

describe('the first letter', () => {
  it('hears everything in an act that brings it out up close', () => {
    const w = town(), who = codeFrom('ILE-DCNH'), hit = (act?: 'threatened'): string[] => take(ANN, who, [
      { fn: 'R', size: 1, sign: 0, mode: 'pressed', on: [ANN], ...(act ? { act } : {}) }, { fn: 'P', size: 2, sign: 1, mode: 'gave', on: [] },
    ], 'table', { load: 0, started: 0, fuel: 1, sore: 0, mood: null, eased: 0 }, { now: w.now }).noticed.map((n) => n.charge.fn);
    expect([hit(), hit('threatened')]).toEqual([['R'], expect.arrayContaining(['R', 'P'])]);
  });
});

describe('a card', () => {
  it('sees only what the deal had fixed, whenever it is made', () => {
    const w = town(), make = (): string => JSON.stringify(makeCard(w.s.slices.court.people[ANN]!, w.s, dice(7)));
    w.now = 0;
    w.person('p:dan', 'ILE-CDHN', { kin: [{ who: ANN, as: 'sibling' }] });
    w.s.slices.court.people[ANN]!.kin = [{ who: 'p:dan', as: 'sibling' }];
    const early = make();
    w.now = 3 * YEAR;
    w.s.slices.court.people['p:dan']!.dead = 2 * YEAR;
    Object.assign(w.s.slices.court.posts[w.post('judge', ANN)]!, { since: YEAR });
    w.s.slices.land.places['l:ferry']!.stock = { grain: 0, silver: 0, hands: 0 };
    expect(make()).toBe(early);
  });
});

describe('an order', () => {
  it('to go somewhere brings them there, and a ban of their own is said first', () => {
    const w = town('EIE-HNDC-E'), told = say('feed', 'l:mill', { left: ['doNot'] }), about = w.does('order', [ANN], { say: told }, 'order.given').act!;
    const does = fill(w.kit, ANN, told, w.s, { by: ANN, about, does: 'own-way', asksFor: null, hides: null, because: [{ kind: 'habit', weight: 0, fn: null, line: 'because.habit', fact: null }] }).does;
    expect(does.map((a) => a.verb)).toEqual(['tell', 'go']);
    expect([does[0]!.say!.doNot, does[1]!.at]).toEqual([does[1]!.say!.doNot, 'l:mill']);
  });
  it('a steward beside you is no show of strength', () => {
    const w = town(), why = (men: number): boolean => {
      w.band('b:guard', CAT, men, { at: 'l:ferry' });
      w.s.slices.court.people[ANN]!.home = 'l:mill';
      return decide(w.kit, ANN, w.act('ask', [ANN], { before: [CAT], say: say('open', 'l:mill') }), w.s).because.some((r) => r.kind === 'presence');
    };
    expect([why(3), why(60)]).toEqual([false, true]);
  });
});

describe('what they guard', () => {
  it('has been honoured, and they open a way in return', () => {
    const w = town('EIE-CNHD', { protects: 'l:shrine' });
    w.place('l:shrine', { kind: 'shrine' });
    w.fact('judged', null, { act: w.act('judge', [BEN], { say: say('settle', null, { why: goal('stays', 'l:shrine') }) }), who: [BEN], seenBy: [ANN, YOU, BEN] });
    w.now += 14 * DAY;
    const did = own(w.kit, ANN, w.s);
    expect([did?.does.verb, did?.does.say?.aim, did?.because[0].kind]).toEqual(['offer', 'open', 'kept-word']);
  });
});

describe('silence', () => {
  it('nobody who has waited sixty days for an evening comes by themselves', () => {
    const rung = (codes: readonly Code[], days: number): number[] => codes.map((code) => {
      const w = town(code);
      w.s.slices.court.seats[2] = ANN;
      w.s.slices.mind.pairs['p:ann|p:you'] = { since: w.now - days * DAY, hardship: null, flipsAt: 40, parts: 0 };
      return begins(ANN, w.fact('store.short', null as never, { by: null, who: [ANN], seenBy: [ANN] }), YOU, w.s)!.rung;
    });
    const all = ['SLE-DCNH', 'LSE-NHDC', 'ESI-HNCD', 'ILE-CDHN', 'SEE-DCNH', 'EIE-CNHD', 'LII-NHDC', 'ESE-DHCN'] as Code[];
    expect(rung(all, 30)).toContain(1);
    expect(rung(all, 90)).not.toContain(1);
  });
});

describe('work that nobody had asked for', () => {
  const codes = Object.keys(T.temper).map((type) => `${type}-NHDC` as Code);
  const kept = (code: Code, at: 'l:ferry' | 'l:mill', cause: boolean, honesty = 3): number | null => {
    const w = town(code), means = { stock: { grain: 8 }, bands: [], people: [] };
    w.post('steward', ANN);
    w.s.slices.court.people[ANN]!.honesty = honesty;
    const f = w.fact('order.done', { aim: 'feed' } as never, { by: ANN, where: at, seenBy: [ANN], act: w.act('go', [], { by: ANN, say: say('feed', at, at === 'l:ferry' ? { means } : {}), ...(cause ? { cause: [w.does('order', [ANN], {}, 'order.given').id] } : {}) }) });
    return begins(ANN, f, YOU, w.s)?.rung ?? null;
  };
  it('some come and tell you of, and others leave you to find out', () => {
    const all = codes.map((code) => kept(code, 'l:ferry', false));
    expect(new Set(all)).toEqual(new Set([1, 2]));
    expect(codes.map((code) => kept(code, 'l:ferry', false, 1))).toContain(3);
  });
  it('is nothing to tell if it was an order, or done where you have no say', () => {
    expect([kept('LSI-NHDC', 'l:ferry', true), kept('LSI-NHDC', 'l:mill', false)]).toEqual([null, null]);
  });
});

describe('whoever could not go on', () => {
  it('is out of reach for a season', () => {
    const w = town();
    w.fact('broke-down', null, { by: ANN, who: [] });
    expect([1, 80, 95].map((d) => { w.now = (400 + d) * DAY; return spent(ANN, w.s); })).toEqual([true, true, false]);
    expect(beside(ANN, w.s)).toEqual([]);
  });
});

describe('a glad yes', () => {
  const TYPES = Object.keys(T.temper) as (keyof typeof T.temper)[], aims = ['guard', 'feed', 'win-over', 'govern', 'escort', 'collect'] as const;
  const asks = (type: string, aim: (typeof aims)[number], change: (w: World) => void = () => undefined): { does: string; why: string; pose: string } => {
    const w = town(`${type}-NHDC` as Code);
    w.person('p:dan', 'LSI-NHDC', { home: 'l:mill' });
    w.s.slices.court.people[ANN]!.home = 'l:mill';
    w.place('l:far', {});
    change(w);
    const order = w.act('order', [ANN], { say: say(aim, 'l:far', { by: w.now + 20 * DAY }) }), f = w.does('order', [ANN], { say: order.say }, 'order.given');
    w.reads(ANN, f);
    w.s.slices.mind.landed[ANN] = { fact: f.id, step: 0, load: 0 };
    const d = decide(w.kit, ANN, f.act!, w.s);
    return { does: d.does, why: `${d.because[0].kind} ${d.because[0].fn}`, pose: bearing(w.kit, ANN, 'hall', w.s).pose };
  };
  it('comes of what they do not see in themselves, and shows', () => {
    let glad = 0;
    for (const type of TYPES) for (const aim of aims) {
      const eye = fnAt(type, 8), a = asks(type, aim);
      if (AIM[aim][0][0] === eye) { glad++; expect([type, aim, a]).toEqual([type, aim, { does: 'says-yes-does-little', why: `habit ${eye}`, pose: 'eyes-shut' }]); }
      else expect([type, aim, a.does]).not.toEqual([type, aim, 'says-yes-does-little']);
    }
    expect(glad).toBe(2 * aims.length);
  });
  it('comes of nothing that is their work, or that they have something against', () => {
    expect(asks('SEI', 'guard').does).toBe('says-yes-does-little');
    expect(asks('SEI', 'guard', (w) => { w.post('watch_captain', ANN, 'l:far'); }).does).not.toBe('says-yes-does-little');
    const hurt = (w: World): void => { w.s.slices.mind.stances[ANN] = [{ ...w.s.slices.mind.stances[ANN]?.[0], about: YOU, sentence: { line: 'sentence.none', from: [] }, owes: [], injuries: [{ fact: w.fact('said', { claims: null }, {}).id, repairedBy: null }], seenDoneToOthers: [], picture: { far: none(), near: none() }, pleased: {} }]; w.s.slices.court.people[ANN]!.courage = 4; };
    expect(asks('SEI', 'guard', hurt).does).toBe('refuses');
  });
});
const none = () => ({ F: 0, S: 0, E: 0, R: 0, I: 0, T: 0, P: 0, L: 0 });

describe('a cause', () => {
  it('is named only if it has moved them', () => {
    const w = town('LSE-CDNH', { ownDate: { what: 'l:mill', at: 410 * DAY } });
    w.fact('body.well', null as never, { by: null, who: [ANN], seenBy: [ANN] });
    const did = own(w.kit, ANN, w.s);
    expect(did).not.toBeNull();
    expect(did!.does.cause ?? []).toEqual([]);
  });
});

describe('skill', () => {
  it('counts one higher for a month after something weighed on them', () => {
    const w = town(), f = w.fact('said', { claims: null }, { who: [ANN] }), now = (load: number, days: number, n = 2): number => {
      w.s.slices.court.people[ANN]!.skill = { build: n };
      w.s.slices.mind.inner[ANN] = { load, started: 0, fuel: 0, sore: 0, eased: 0, mood: null };
      w.s.slices.mind.landed[ANN] = { fact: f.id, step: -1, load: 2 };
      w.now = f.at + days * DAY;
      return skillOf(ANN, 'build', w.s);
    };
    expect([now(3, 1), now(4, 1), now(6, 30), now(6, 31), now(7, 1), now(5, 1, 0), now(5, 1, 5)]).toEqual([2, 3, 3, 2, 2, 0, 5]);
  });
});
