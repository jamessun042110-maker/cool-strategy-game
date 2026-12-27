import { beforeAll, describe, expect, it } from 'vitest';
import type { EndScene, Kernel, Minute, PersonId, PlaceId, Stance, State } from '@holds/contracts';
import { copy } from '@holds/whole';
import { make } from '../src/index.ts';
import { gesture, sewable, visitors } from '../src/end.ts';
import { AWAY, bench, DAY, YOU, type Bench } from './bench.ts';
import { Reign, withVoice } from './reign.ts';

const YEAR = 360 * DAY, [KIT, MARSH, FORD] = AWAY as [PersonId, PersonId, PersonId];
/** What somebody holds for or against the leader. */
function holds(b: Bench, who: PersonId, more: { owes?: 1 | 2 | 3; hurt?: boolean; good?: boolean; ago?: number }): void {
  const f = b.fact('shared', null, { by: YOU, who: [who], at: b.s.slices.time.now - (more.ago ?? 1) * YEAR });
  const x = { about: YOU, sentence: { line: more.good ? 'sentence.fair.good' : 'sentence.none', from: [] }, owes: more.owes ? [{ fact: f.id, size: more.owes }] : [], injuries: more.hurt ? [{ fact: f.id, repairedBy: null }] : [], seenDoneToOthers: [], picture: { far: {}, near: {} }, pleased: {} } as unknown as Stance;
  b.s.slices.mind.stances[who] = [x];
}

describe('who comes, and what they do to the cloth', () => {
  it('cuts, unpicks, mends, sews or stands there, out of what they really hold', () => {
    const b = bench(), hers = 'l:thin-acre' as PlaceId;
    for (const p of Object.values(b.s.slices.land.places)) if (p.holder === KIT || p.holder === MARSH || p.holder === FORD) p.holder = null;
    b.s.slices.land.places[hers]!.holder = KIT;
    holds(b, KIT, { hurt: true });
    holds(b, MARSH, { hurt: true });
    holds(b, FORD, { owes: 2 });
    const cut = gesture(KIT, [], b.s);
    expect(cut).toEqual({ who: KIT, how: 'cut', at: hers });
    expect(gesture(MARSH, [], b.s)).toEqual({ who: MARSH, how: 'unpicked', at: null });
    expect(gesture(FORD, [cut], b.s)).toEqual({ who: FORD, how: 'mended', at: hers });
    expect(gesture(FORD, [cut, { who: MARSH, how: 'mended', at: hers }], b.s).how, 'it is mended already').toBe('sewed');
    holds(b, FORD, { owes: 1, hurt: true });
    expect(gesture(FORD, [cut], b.s).how).toBe('stood');
    expect(gesture('p:steward', [cut], b.s).how).toBe('stood');
  });
  it('is six to nine of those to whom it means something, the forgotten ones among them, and the lightest first', () => {
    for (const seed of [1, 2, 3, 4]) {
      const b = bench(seed), all = b.strangers(20);
      all.slice(0, 16).forEach((p, i) => holds(b, p, { owes: ((i % 3) + 1) as 1 | 2 | 3, hurt: i % 5 === 0, ago: i === 7 ? 12 : 1 }));
      const come = visitors(b.c);
      expect(come.length).toBeGreaterThanOrEqual(6);
      expect(come.length).toBeLessThanOrEqual(9);
      expect(new Set(come).size).toBe(come.length);
      expect(come).toContain(all[7]);
      expect(come).not.toContain(YOU);
      b.s.slices.court.people[come[0]!]!.dead = b.s.slices.time.now;
      expect(visitors(b.c)).not.toContain(come[0]);
    }
  });
  it('sews the last words in capitals, as far as there is room', () => {
    expect(sewable('It held, while somebody was there!')).toBe('IT HELD, WHILE SOMEBODY WAS THERE');
    expect(sewable('  “Büro” ')).toBe('B RO');
    expect(sewable('one two three four five six seven eight nine ten eleven twelve')).toBe('ONE TWO THREE FOUR FIVE SIX SEVEN EIGHT NINE TEN');
    expect(sewable('!!!')).toBe('');
  });
});

describe('the end of a played reign', () => {
  let k: Kernel, dying: State;
  beforeAll(() => {
    k = withVoice({ instead: { chronicle: make } });
    const begun = new Reign(k, 5), form = begun.view.can.find((f) => f.verb === 'promise')!, [first, second] = form.to;
    begun.play(form, { to: [first!], give: [{ that: 'gets', who: first!, what: 's:grain', n: 60 }], ...(form.aims[0] && { say: { aim: form.aims[0], about: null, at: null, by: null, means: { stock: {}, bands: [], people: [] }, doNot: null, ifThen: null, tellMe: null, why: null, left: [] } }) });
    // The stub's Court lets nobody listen, so somebody is put beside them.
    Object.values(begun.s.slices.court.vows)[0]!.heard.push(second!);
    const r = begun.random(150), q = r.s.slices.time.queue, last = q.findIndex((x) => 'due' in x.what && x.what.due.what === 'body.leader');
    // The day on which the stub lets the leader die is brought forward to the next one.
    const [due] = q.splice(last, 1), at = r.now + DAY;
    q.splice(q.findIndex((x) => x.at > at), 0, { ...due!, at });
    dying = r.random(400).s;
  }, 60_000);
  const scene = (r: Reign): EndScene => { const { scene: e } = r.view; if (e.kind !== 'end') throw new Error('The reign goes on.'); return e; };
  /** The nearest thing there is to wait for. */
  const next = (r: Reign): Minute => {
    const f = r.view.can.filter((x) => x.verb === 'wait' && x.untils?.length).sort((a, b) => (a.untils![0] as number) - (b.untils![0] as number))[0]!;
    r.play(f, { until: f.untils![0]! });
    return r.now;
  };

  it('asks for the last words, lets each of them come once, waits thirty years and turns the cloth over', () => {
    const r = new Reign(k, 5, copy(dying)), death = r.now, f = r.s.slices.chronicle.pictures[0]!.behind[0]!;
    const holding = (more: Partial<Stance>): Stance[] => [{ about: YOU, sentence: { line: 'sentence.none', from: [] }, owes: [], injuries: [], seenDoneToOthers: [], picture: { far: {}, near: {} }, pleased: {}, ...more } as unknown as Stance];
    Object.assign(r.s.slices.mind.stances, { 'p:steward': holding({ owes: [{ fact: f, size: 2 }] }), 'p:boatmaster': holding({ injuries: [{ fact: f, repairedBy: null }] }) });
    expect(scene(r)).toMatchObject({ stage: 'last-words', who: [], did: [], codes: {} });
    expect(r.view.can.map((f) => f.verb)).toContain('name');
    r.do('name', { words: 'It held while somebody was there' });
    expect(r.view.hem.at(-1)!.caption).toMatchObject({ who: r.s.slices.chronicle.sewer, text: 'IT HELD WHILE SOMEBODY WAS THERE' });
    const came: PersonId[] = [], sewer = r.s.slices.chronicle.sewer;
    while (scene(r).stage === 'they-come') {
      const e = scene(r);
      expect(e.who).toHaveLength(1);
      expect(e.did.at(-1)!.who).toBe(e.who[0]!.id);
      expect(e.codes).toEqual({});
      came.push(e.who[0]!.id);
      next(r);
    }
    expect(new Set(came).size).toBe(came.length);
    expect(scene(r).stage).toBe('years-after');
    expect(r.now - death).toBeLessThan(4 * DAY);
    const many = r.view.hem.length;
    next(r);
    expect(r.view.hem.length - many, 'pictures by the apprentice').toBeGreaterThan(0);
    expect(r.view.hem.length - many).toBeLessThanOrEqual(8);
    expect(scene(r).stage).toBe('the-back');
    expect(Math.floor((r.now - death) / YEAR)).toBe(30);
    expect(scene(r).did.map((d) => d.who)).toEqual(came);
    expect(Object.keys(scene(r).codes)).toEqual(expect.arrayContaining(came));
    expect(r.view.hem.every((p) => p.finished)).toBe(true);
    const [spoken, became, ...others] = scene(r).said;
    expect(r.view.hem[0]).toMatchObject({ shows: 'what-for' });
    expect(spoken).toMatchObject({ who: YOU, key: 'end.came-for', text: expect.stringMatching(/sixty sacks/) });
    expect(became!.key).toMatch(/^end\.became\.(?:open|kept|broken)$/);
    expect(Object.fromEntries(others.map((l) => [l.who, l.key]))).toEqual({ 'p:steward': 'end.again.yes', 'p:boatmaster': 'end.again.no' });
    expect(others.every((l) => /^[A-Z][^(){}]+[.?]$/.test(l.text)), others.map((l) => l.text).join(' ')).toBe(true);
    expect(r.s.slices.chronicle.sewer === sewer || r.s.slices.chronicle.sewer === r.s.slices.chronicle.child).toBe(true);
  }, 60_000);
  it('takes the words from under a picture when somebody unpicks them, and they stay gone', () => {
    const r = new Reign(k, 5, copy(dying)), s = r.s, [first] = s.slices.chronicle.pictures, whom = first!.cast.find((p) => p !== YOU && s.slices.court.people[p]!.dead === null) ?? 'p:head-grey-stairs';
    for (const p of Object.values(s.slices.land.places)) if (p.holder === whom) p.holder = null;
    s.slices.mind.stances[whom] = [{ about: YOU, sentence: { line: 'sentence.none', from: [] }, owes: [], injuries: [{ fact: first!.behind[0]!, repairedBy: null }], seenDoneToOthers: [], picture: { far: {}, near: {} }, pleased: {} } as unknown as Stance];
    while (scene(r).stage !== 'years-after') next(r);
    expect(scene(r).did.find((d) => d.who === whom)).toEqual({ who: whom, how: 'unpicked', at: null });
    expect(r.view.hem[0]!.caption).toMatchObject({ text: '', key: 'caption.unpicked' });
    expect(r.view.hem.filter((p) => p.caption.text === '')).toHaveLength(1);
  }, 60_000);
  it('goes on by itself if the leader leaves no words, and the old woman finds some', () => {
    const r = new Reign(k, 5, copy(dying)), many = r.view.hem.length;
    next(r);
    expect(scene(r).stage).not.toBe('last-words');
    expect(r.view.hem).toHaveLength(many + 1);
    expect(r.view.hem.at(-1)).toMatchObject({ shows: 'burial', cast: [YOU] });
    expect(r.view.hem.at(-1)!.caption.text).toMatch(/^[A-Z]/);
  }, 60_000);
  it('goes on the same from a copy', () => {
    const r = new Reign(k, 5, copy(dying)), again = new Reign(k, 5, copy(dying));
    for (let i = 0; i < 4; i++) { next(r); again.s = copy(again.s); next(again); }
    expect(k.hash(again.s)).toBe(k.hash(r.s));
  }, 60_000);
});
