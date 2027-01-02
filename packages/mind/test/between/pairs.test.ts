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
  const [a, b] = pairs('dual')[0]!;
  /** Ann was told to guard the ford, and breaks down over it. */
  const over = (w: World, hard = true): Act | null => {
    if (hard) w.s.slices.mind.pairs[`${ANN}|${BO}`]!.hardship = 'f:0';
    w.fact('order.given', null as never, { by: YOU, who: [ANN], act: w.act('order', [ANN], { say: say('guard', 'l:hill', { at: 'l:hill' }) }), seenBy: [YOU, ANN] });
    return finishes(BO, w.fact('broke-down', null, { by: ANN, seenBy: [ANN, BO] }), w.s);
  };
  it('finish what the other had to drop, once they have been through something together', () => {
    const w = two(`${a}-${ORDER.D}`, `${b}-${ORDER.H}`, 6);
    expect(over(w)).toMatchObject({ by: BO, verb: 'go', at: 'l:hill', say: { aim: 'guard' }, cause: ['f:1'] });
    expect(over(two(`${a}-${ORDER.D}`, `${b}-${ORDER.H}`, 6), false)).toBeNull();
    expect(over(two(`${a}-${ORDER.D}`, `${a}-${ORDER.H}`, 6))).toBeNull();
  });
  it('and not if it was done already', () => {
    const w = two(`${a}-${ORDER.D}`, `${b}-${ORDER.H}`, 6);
    expect(over(w)).not.toBeNull();
    w.fact('order.done', { aim: 'guard' }, { by: ANN });
    expect(finishes(BO, w.fact('broke-down', null, { by: ANN, seenBy: [ANN, BO] }), w.s)).toBeNull();
  });
});
