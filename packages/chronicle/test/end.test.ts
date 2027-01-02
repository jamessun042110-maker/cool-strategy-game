import { beforeAll, describe, expect, it } from 'vitest';
import type { Act, EndScene, Kernel, Kit, Make, Minute, PersonId, PlaceId, Stance, State } from '@holds/contracts';
import { stubs } from '@holds/stubs';
import { copy } from '@holds/whole';
import { make } from '../src/index.ts';
import { gesture, sewable, visitors } from '../src/end.ts';
import { act, AWAY, bench, content, DAY, grain, tune, YOU, type Bench } from './bench.ts';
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
  it('is never fewer than six, if need be people who have nothing for or against the leader, and no children', () => {
    for (const seed of [1, 2, 3]) {
      const b = bench(seed);
      b.s.slices.mind.stances = {};
      b.s.slices.court.seats = [];
      for (const p of b.strangers(4)) b.s.slices.court.people[p]!.born = b.s.slices.time.now - 9 * YEAR;
      const come = visitors(b.c);
      expect(come.length).toBeGreaterThanOrEqual(6);
      expect(come.filter((p) => b.strangers(4).includes(p))).toEqual([]);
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
    const begun = new Reign(k, 5), form = begun.view.can.find((f) => f.verb === 'promise')!, [first] = form.to;
    begun.play(form, { to: [first!], give: [{ that: 'gets', who: first!, what: 's:grain', n: 60 }], ...(form.aims[0] && { say: { aim: form.aims[0], about: null, at: null, by: null, means: { stock: {}, bands: [], people: [] }, doNot: null, ifThen: null, tellMe: null, why: null, left: [] } }) });
    // Nobody asks the first question yet, so the promise is made into the answer.
    Object.values(begun.s.slices.court.vows)[0]!.words.about = 'f:what-for';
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
    const words: string[] = [];
    while (scene(r).stage === 'they-come') {
      const e = scene(r);
      expect(e.who).toHaveLength(1);
      expect(e.did.at(-1)!.who).toBe(e.who[0]!.id);
      expect(e.codes).toEqual({});
      expect(e.said, 'each says one thing over what they do').toMatchObject([{ who: e.who[0]!.id, key: `end.visit.${e.did.at(-1)!.how}`, text: expect.not.stringMatching(/[(){}]|visit/) }]);
      words.push(...e.said.map((l) => l.text));
      came.push(e.who[0]!.id);
      next(r);
    }
    expect(new Set(came).size).toBe(came.length);
    expect(new Set(words).size).toBe(words.length);
    expect(scene(r).stage).toBe('years-after');
    expect(r.now - death).toBeLessThan(4 * DAY);
    const many = r.view.hem.length;
    next(r);
    expect(r.view.hem.length - many, 'pictures by the apprentice').toBeGreaterThan(0);
    expect(r.view.hem.length - many).toBeLessThanOrEqual(8);
    expect(scene(r).stage).toBe('the-back');
    expect(r.view.can.map((f) => f.verb), 'a page on which nothing can be done takes itself for broken').toEqual(['wait']);
    expect(Math.floor((r.now - death) / YEAR)).toBe(30);
    expect(scene(r).did.map((d) => d.who)).toEqual(came);
    expect(Object.keys(scene(r).codes)).toEqual(expect.arrayContaining(came));
    expect(r.view.hem.every((p) => p.finished)).toBe(true);
    const [spoken, became, ...others] = scene(r).said;
    expect(r.view.hem[0]).toMatchObject({ shows: 'what-for' });
    expect(spoken).toMatchObject({ who: YOU, key: 'end.came-for', text: expect.stringMatching(/sixty sacks/) });
    expect(became!.key).toMatch(/^end\.became\.(?:open|kept|broken)$/);
    expect(Object.fromEntries(others.map((l) => [l.who, l.key]))).toEqual({ 'p:steward': 'end.again.yes', 'p:boatmaster': 'end.again.no' });
    expect(r.s.slices.chronicle.sewer === sewer || r.s.slices.chronicle.sewer === r.s.slices.chronicle.child).toBe(true);
  }, 60_000);
  it('lets nobody say what another visitor has just said', () => {
    // A voice that knows ten sentences and picks by the minute. Visitors come every four hours, so all of them would pick the same one.
    const poor: Make<'voice'> = (kit) => { const v = stubs.voice(kit); return { ...v, api: { ...v.api, text: (x, s) => (x.key.startsWith('end.visit.') ? `Sentence ${x.at % 10}.` : v.api.text(x, s)) } }; };
    const r = new Reign(withVoice({ instead: { chronicle: make, voice: poor } }), 5, copy(dying)), said: string[] = [];
    while (scene(r).stage !== 'years-after') {
      const e = scene(r);
      if (e.stage === 'they-come') said.push(e.said[0]!.text);
      expect(scene(r).said).toEqual(e.said);
      next(r);
    }
    expect(said.length, 'six come, however few of them feel anything').toBeGreaterThanOrEqual(6);
    expect(new Set(said).size).toBe(said.length);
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
  it('sews what the leader came for even if the end comes on the same day', () => {
    const b = bench(), v = b.vow(act('promise', YOU, [KIT], { about: 'f:what-for' as Act['about'], give: [grain(60, KIT)] })), said = b.fact('vow.made', { vow: v.id }, { by: YOU, who: [KIT], act: v.words }), kept = b.fact('vow.kept', { vow: v.id }, { by: YOU, who: [KIT] });
    make({ content, tune } as unknown as Kit).system.hear!(b.fact('person.died', { of: 'illness', old: false } as never, { who: [YOU] }), b.c);
    expect(b.mine.pictures).toMatchObject([{ shows: 'what-for', behind: [said.id, kept.id] }]);
  });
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
