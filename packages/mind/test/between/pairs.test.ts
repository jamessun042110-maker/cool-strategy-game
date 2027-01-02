/** What one of two on a job says aloud about the other: people.md, section 10. */
import { describe, expect, it } from 'vitest';
import type { Act, Fact, Letter, PersonId } from '@holds/contracts';
import { aloud, catches, finishes } from '../../src/between/pairs.ts';
import { relation } from '../../src/between/contact.ts';
import { watched } from '../../src/person/fill.ts';
import { fnAt } from '../../src/shs/rules.ts';
import { T } from '../../src/shs/table.ts';
import { codeOf, MONTH } from '../../src/who.ts';
import { Living } from '../life.ts';
import { DAY, say, World, YOU } from '../world.ts';

const ANN: PersonId = 'p:ann', BO: PersonId = 'p:bo', ORDER: Record<Letter, string> = { D: 'DCNH', C: 'CDHN', N: 'NHDC', H: 'HNCD' };
/** Ann and Bo have known each other for some months and are both with you. */
function two(a: string, b: string, months: number): World {
  const w = new World();
  w.now = 400 * DAY;
  w.place('l:ferry', { holder: YOU });
  for (const [who, code] of [[ANN, a], [BO, b]] as const) w.person(who, code);
  for (const who of [YOU, ANN, BO]) w.s.slices.time.bodies[who] = { at: 'l:ferry', doing: null, paused: null, then: [] };
  w.s.slices.mind.pairs[`${ANN}|${BO}`] = { since: w.now - months * MONTH, hardship: null, flipsAt: 40, parts: 9 };
  return w;
}
/** Ann has done something with Bo beside her, and was told not to go over the river. */
const done = (w: World, people: PersonId[] = [BO], ban = true): Fact => {
  const words = say('guard', 'l:ferry', { means: { stock: {}, bands: [], people }, doNot: ban ? { aim: 'cross', about: 'l:hill' } : null });
  return w.fact('order.done', { aim: 'guard' }, { by: ANN, act: w.act('go', [], { by: ANN, say: words }), seenBy: [ANN, ...people] });
};
const pairs = (r: string): [string, string][] => T.types.flatMap((a) => T.types.filter((b) => T.relation[a][b] === r).map((b): [string, string] => [a, b]));

describe('two on one job', () => {
  it('the reviser catches a slip, and after three months it is the revised who does', () => {
    for (const [a, b] of pairs('reviser').slice(0, 4)) {
      const code = [`${a}-${ORDER.D}`, `${b}-${ORDER.D}`] as const;
      expect(catches(ANN, BO, two(...code, 1).s), `${a} ${b}`).toBe(BO);
      expect(catches(ANN, BO, two(...code, 6).s), `${a} ${b}`).toBe(ANN);
      expect(catches(BO, ANN, two(...code, 1).s), `${a} ${b}`).toBe(BO);
    }
    expect(catches(ANN, BO, two(`ILE-${ORDER.C}`, `ILE-${ORDER.N}`, 6).s)).toBe(BO);
    expect(catches(ANN, BO, two(`ILE-${ORDER.D}`, `ILE-${ORDER.C}`, 6).s)).toBeNull();
  });
  it('they say so when you hear of it, if there was something to catch, and once in a season', () => {
    let heard = 0, nothing = 0;
    for (const [a, b] of pairs('reviser')) for (const x of 'DCNH') {
      const w = two(`${a}-${ORDER[x as Letter]}`, `${b}-${ORDER.D}`, 1), f = done(w), sign = aloud(f, w.s);
      if (!sign) { nothing++; continue; }
      heard++;
      expect(sign).toMatchObject({ kind: 'sign', by: BO, who: [ANN], cause: [f.id], data: { line: `sign.caught.${fnAt(codeOf(BO, w.s)!.type, 1)}` } });
      expect(sign.seenBy).toContain(YOU);
      w.fact('sign', sign.data, sign as Partial<Fact>);
      expect(aloud(done(w), w.s)).toBeNull();
      w.now += 91 * DAY;
      w.s.slices.mind.pairs[`${ANN}|${BO}`]!.since = w.now;
      expect(aloud(done(w), w.s)).not.toBeNull();
    }
    expect(Math.min(heard, nothing)).toBeGreaterThan(5);
  });
  it('they say nothing if they were not there, if nothing was forbidden or open, or if they are not with you', () => {
    const [a, b] = pairs('reviser').find(([x, y]) => { const w = two(`${x}-${ORDER.D}`, `${y}-${ORDER.D}`, 1); return aloud(done(w), w.s) !== null; })!;
    const w = two(`${a}-${ORDER.D}`, `${b}-${ORDER.D}`, 1);
    expect(aloud(done(w, []), w.s)).toBeNull();
    expect(aloud(done(w, [BO], false), w.s)).toBeNull();
    w.s.slices.time.bodies[BO]!.at = 'l:hill';
    expect(aloud(done(w), w.s)).toBeNull();
  });
  it('whoever takes a share in what their customer begins also says what is wrong with it, once a month', () => {
    const [a, b] = pairs('customer')[0]!, w = two(`${a}-${ORDER.D}`, `${b}-${ORDER.D}`, 6);
    expect(relation(ANN, BO, w.s)).toBe('customer');
    const begins = (): Fact => w.fact('order.given', null, { by: BO, who: ['p:cy'], act: w.act('order', ['p:cy'], { by: BO, say: say('build', 'l:ferry') }), seenBy: [ANN, BO] });
    const sign = aloud(begins(), w.s)!;
    expect(sign).toMatchObject({ by: ANN, who: [BO], data: { line: `sign.fault.${fnAt(codeOf(ANN, w.s)!.type, 1)}` } });
    w.fact('sign', sign.data, sign as Partial<Fact>);
    expect(aloud(begins(), w.s)).toBeNull();
    w.now += 31 * DAY;
    expect(aloud(begins(), w.s)).not.toBeNull();
  });
});

describe('what readers found', () => {
  it('the one who was there says it of the one who was tempted, and only if they see each other\'s slips', () => {
    let n = 0;
    for (const months of [1, 6]) for (const a of T.types) for (const b of T.types) for (const [x, y] of [['DCNH', 'DNCH'], ['DNCH', 'HNCD'], ['CNDH', 'NHDC']] as const) {
      const w = two(`${a}-${x}`, `${b}-${y}`, months), sign = aloud(done(w), w.s);
      if (!sign) continue;
      n++;
      expect([sign.by, sign.who, watched(ANN, [BO], w.s)], `${a}-${x} ${b}-${y} ${months}`).toEqual([BO, [ANN], true]);
    }
    expect(n).toBeGreaterThan(20);
  });
  it('whoever was away on the job says it when they are back, and once', () => {
    let n = 0;
    for (const [a, b] of pairs('reviser')) {
      const w = new Living();
      w.now = 400 * DAY;
      w.place('l:ferry', { holder: YOU });
      w.place('l:hill', {});
      w.body(YOU);
      for (const [who, type] of [[ANN, a], [BO, b]] as const) { w.person(who, `${type}-DCNH`); w.body(who, 'l:hill'); }
      w.s.slices.mind.pairs[`${ANN}|${BO}`] = { since: w.now - MONTH, hardship: null, flipsAt: 40, parts: 9 };
      const caught = () => w.made.filter((x) => x.kind === 'sign' && x.data.line.startsWith('sign.caught.')), back = () => { w.s.slices.time.bodies[BO]!.at = 'l:ferry'; w.tell(w.fact('came', { from: 'l:hill' }, { by: BO, where: 'l:ferry', seenBy: [BO] })); };
      back();
      w.s.slices.time.bodies[BO]!.at = 'l:hill';
      w.news(YOU, done(w), ANN, 'told');
      expect(caught()).toEqual([]);
      w.now += 3 * DAY;
      back();
      if (caught().length === 0) continue;
      n++;
      expect(caught()[0]).toMatchObject({ by: BO, who: [ANN], where: 'l:ferry' });
      back();
      expect(caught()).toHaveLength(1);
    }
    expect(n).toBeGreaterThan(1);
  });
  it('nobody finds the same fault twice when you hear of a thing again', () => {
    const [a, b] = pairs('customer')[0]!, w = new Living(), CY: PersonId = 'p:cy';
    w.now = 400 * DAY;
    w.place('l:ferry', { holder: YOU });
    for (const [who, code] of [[ANN, b], [BO, a], [CY, 'SEI']] as const) { w.person(who, `${code}-DCNH`); w.body(who); }
    w.body(YOU);
    expect(relation(BO, ANN, w.s)).toBe('customer');
    const f = w.fact('order.given', null as never, { by: ANN, who: [CY], act: w.act('order', [CY], { by: ANN, say: say('build', 'l:ferry') }), seenBy: [ANN, CY, BO] }), faults = () => w.made.filter((x) => x.kind === 'sign' && x.data.line.startsWith('sign.fault.')).length;
    w.news(YOU, f, ANN, 'told');
    expect(faults()).toBe(1);
    w.now += 31 * DAY;
    w.news(YOU, f, CY, 'told');
    expect(faults()).toBe(1);
  });
  it('nobody finds fault with the dead', () => {
    const [a, b] = pairs('reviser').find(([x, y]) => { const w = two(`${x}-${ORDER.D}`, `${y}-${ORDER.D}`, 1); return aloud(done(w), w.s) !== null; })!, w = two(`${a}-${ORDER.D}`, `${b}-${ORDER.D}`, 1), f = done(w);
    expect(aloud(f, w.s)).not.toBeNull();
    w.s.slices.court.people[ANN]!.dead = w.now;
    expect(aloud(f, w.s)).toBeNull();
  });
});

describe('two who complete each other', () => {
  const [a, b] = pairs('dual')[0]!, CY: PersonId = 'p:cy', HILL = 'l:hill' as const;
  const both = (): World => { const w = two(`${a}-${ORDER.D}`, `${b}-${ORDER.H}`, 6); w.place(HILL, {}); for (const [i, x] of [ANN, BO].entries()) { w.s.slices.court.seats[i] = x; w.post(i === 0 ? 'steward' : 'judge', x); } w.s.slices.mind.pairs[`${ANN}|${BO}`]!.hardship = 'f:0'; return w; };
  /** Ann was told to guard the ford. */
  const told = (w: World, more: Partial<Act> = {}, by: PersonId = YOU): Fact => w.fact('order.given', null as never, { by, who: [ANN], act: w.act('order', [ANN], { by, say: say('guard', HILL), ...more }), seenBy: [by, ANN] });
  const answers = (w: World, f: Fact, does: 'stalls' | 'refuses' | 'as-you-would'): Fact => w.fact('answered', { does, asksFor: null }, { by: ANN, who: [YOU], act: f.act, cause: [f.id] });
  const falls = (w: World, more: Partial<Fact> = {}): Fact => { const f = w.fact('broke-down', null, { by: ANN, seenBy: [ANN, BO], ...more }); w.s.slices.mind.inner[ANN] = { ...w.s.slices.mind.inner[ANN]!, load: 10 }; return f; };
  /** She is told, breaks down over it, and says that it has to wait. */
  const over = (w: World, more: Partial<Act> = {}, by: PersonId = YOU): Act | null => { const f = told(w, more, by), fell = falls(w); answers(w, f, 'stalls'); return finishes(fell, w.s); };
  it('finish what the other had to drop, once they have been through something together, and go there for it', () => {
    expect(over(both())).toMatchObject({ by: BO, verb: 'go', at: HILL, say: { aim: 'guard' }, cause: ['f:1'] });
    const fresh = both();
    fresh.s.slices.mind.pairs[`${ANN}|${BO}`]!.hardship = null;
    expect(over(fresh)).toBeNull();
    const same = both();
    same.s.slices.court.people[BO]!.code = `${a}-${ORDER.H}`;
    expect(over(same)).toBeNull();
    expect(over(both(), { say: say('come-back', null) })).toBeNull();
  });
  it('and leave what was not dropped: said yes to and under way, refused, put off before, or done by somebody', () => {
    const play = (f: (w: World, order: Fact) => void): Act | null => { const w = both(); f(w, told(w)); return finishes(Object.values(w.s.facts).findLast((x) => x.kind === 'broke-down')!, w.s); };
    expect(play((w, o) => { answers(w, o, 'as-you-would'); falls(w); })).toBeNull();
    expect(play((w, o) => { answers(w, o, 'refuses'); w.now += DAY; falls(w); })).toBeNull();
    expect(play((w, o) => { answers(w, o, 'stalls'); w.now += DAY; falls(w); })).toBeNull();
    expect(play((w, o) => { falls(w); answers(w, o, 'stalls'); })).not.toBeNull();
    expect(play((w, o) => { falls(w); answers(w, o, 'stalls'); w.s.slices.time.bodies[CY] = { at: 'l:ferry', doing: null, paused: null, then: [w.act('go', [], { by: CY, cause: [o.id] })] }; })).toBeNull();
    expect(play((w, o) => { falls(w); answers(w, o, 'stalls'); w.fact('order.done', { aim: 'guard' }, { by: CY, where: HILL, act: w.act('go', [], { by: CY, about: HILL, say: say('guard', HILL) }) }); })).toBeNull();
  });
  it('a prisoner\'s or a dead one\'s work too, if they had said yes', () => {
    for (const kind of ['person.taken', 'person.died'] as const) {
      const w = both(), f = told(w);
      answers(w, f, 'as-you-would');
      if (kind === 'person.died') w.s.slices.court.people[ANN]!.dead = w.now; else w.s.slices.war.taken[ANN] = { by: CY, since: w.now } as never;
      expect(finishes(w.fact(kind, { of: 'battle', by: 'w:hill' } as never, { by: null, who: [ANN], seenBy: [BO] }), w.s), kind).toMatchObject({ by: BO });
    }
  });
  it('only if they know it, serve the same one, can carry it, and would do it', () => {
    const play = (f: (w: World) => void, by: PersonId = YOU): Act | null => { const w = both(); w.person(CY, 'SEI-HNCD'); f(w); return over(w, {}, by); };
    expect(play(() => undefined)).not.toBeNull();
    expect(play(() => undefined, CY)).toBeNull();
    expect(play((w) => { w.s.slices.mind.inner[BO] = { ...w.s.slices.mind.inner[BO]!, load: 10 }; })).toBeNull();
    expect(play((w) => { w.s.slices.war.taken[BO] = { by: CY, since: 0 } as never; })).toBeNull();
    expect(play((w) => { w.s.slices.mind.cards[BO]!.line = { that: 'is-safe', who: HILL, what: null, not: true } as never; w.s.slices.mind.cards[BO]!.line = { that: 'comes', who: BO, what: HILL } as never; })).toBeNull();
    const w = both(), f = told(w), fell = falls(w, { seenBy: [ANN] });
    answers(w, f, 'stalls');
    expect(finishes(fell, w.s)).toBeNull();
  });
  it('one order is finished by one person, also if the two have the same other half', () => {
    const w = new Living();
    w.now = 400 * DAY;
    w.place('l:ferry', { holder: YOU }); w.place(HILL, {});
    w.body(YOU);
    for (const [i, [who, type]] of ([[ANN, a], [BO, b], [CY, b]] as const).entries()) { w.person(who, `${type}-${ORDER.H}`); w.body(who); w.s.slices.court.seats[i] = who; }
    for (const x of [BO, CY]) w.s.slices.mind.pairs[`${ANN}|${x}`] = { since: 0, hardship: 'f:0', flipsAt: 40, parts: 9 };
    const queue = (): void => { w.s.slices.time.queue = w.dues.map((x, seq) => ({ at: x.at, lane: 0, began: 0, tie: 0, seq, what: { due: x } })); }, { news, due } = w.sys;
    w.sys.news = (who, h, c) => { queue(); return news!(who, h, c); };
    w.sys.due = (d, c) => { queue(); return due(d, c); };
    const f = told(w), fell = falls(w, { seenBy: [ANN, BO, CY] });
    w.tell(fell);
    expect(w.acts.filter((x) => x.cause?.includes(f.id))).toEqual([]);
    answers(w, f, 'stalls');
    w.pass(1);
    expect(w.acts.filter((x) => x.cause?.includes(f.id))).toHaveLength(1);
  });
});
