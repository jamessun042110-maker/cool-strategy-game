/** What people ask the leader: whether a word in their name was right, and that something stays between the two. */
import { describe, expect, it } from 'vitest';
import type { Act, Code, Fact, Goal, PersonId, PlaceId } from '@holds/contracts';
import { drawCode } from '../src/between/contact.ts';
import { charge } from '../src/person/charge.ts';
import { decide } from '../src/person/decide.ts';
import { fill } from '../src/person/fill.ts';
import { Living } from './life.ts';
import { DAY, dice, goal, say, YOU } from './world.ts';

const ANN: PersonId = 'p:ann', BEN: PersonId = 'p:ben', CAY: PersonId = 'p:cay', FERRY = 'l:ferry' as const, MILL = 'l:mill' as const;
const codes = Array.from({ length: 200 }, (_, i) => drawCode(`p:${i}`, 'town', dice(3)));
function town(code: Code, life: object = {}): Living {
  const w = new Living();
  w.now = 400 * DAY;
  w.place(FERRY, { holder: YOU, answersTo: 'w:you' });
  w.s.slices.rivals.powers['w:you'] = { id: 'w:you', name: 'w:you', head: YOU, seat: FERRY, council: [], heir: null, under: null, custom: '' };
  w.person(ANN, code, {}, { talksTo: [BEN], ...life });
  for (const x of [BEN, CAY]) w.person(x, 'LSE-NDHC');
  for (const x of [YOU, ANN, BEN, CAY]) w.body(x);
  return w;
}
const FEED = say('feed', FERRY, { left: ['at', 'by', 'means', 'doNot', 'ifThen', 'tellMe', 'why'] });
const loanOf = (w: Living, told = FEED): Act | undefined => fill(w.kit, ANN, told, w.s).does.find((a) => a.verb === 'ask');

describe('whatever is borrowed', () => {
  const borrowers = codes.filter((code) => loanOf(town(code)));
  it('is asked for before they go, with a day on which it comes back', () => {
    expect(borrowers.length).toBeGreaterThan(5);
    for (const code of borrowers) {
      const w = town(code), acts = fill(w.kit, ANN, FEED, w.s).does, n = acts[0]!.want[0]!.n;
      expect(acts.map((a) => a.verb)).toEqual(['ask', 'go']);
      expect(acts[0]).toMatchObject({ to: [BEN], want: [goal('gets', ANN, 's:grain', n)], give: [goal('gets', BEN, 's:grain', n)], until: w.now + 30 * DAY });
    }
  });
  it('comes from somebody who is there', () => {
    for (const code of borrowers) { const w = town(code); w.body(BEN, MILL); expect(loanOf(w)).toBeUndefined(); }
  });
  it('is never hands, and nothing at all where no promise was allowed', () => {
    for (const code of borrowers) { const w = town(code); expect([loanOf(w, { ...FEED, aim: 'build' }), loanOf(w, { ...FEED, doNot: { aim: 'promise', about: null }, left: FEED.left.filter((x) => x !== 'doNot') })]).toEqual([undefined, undefined]); }
  });
  it('is no gain for whoever lends it', () => {
    const w = town('LSI-NHDC');
    Object.assign(w.kit.ask.mind, { charge: (a: Act) => charge(a, w.s), hold: () => ({ margin: 0 }), contact: () => 0 });
    const lend = (want: Goal): string[] => { w.s.slices.mind.cards[BEN]!.want = want; return decide(w.kit, BEN, w.act('ask', [BEN], { by: ANN, about: 's:silver', want: [goal('gets', ANN, 's:silver', 20)], give: [goal('gets', BEN, 's:silver', 20)] }), w.s).because.map((r) => r.kind); };
    expect(lend(goal('gets', BEN, 's:silver', 20))).not.toContain('want');
  });
});

describe('a word in your name', () => {
  /** Ben has lent five sacks for your order, and Ann has given her word for them. The work is done on the same day. */
  function lent(at: PlaceId = FERRY): { w: Living; order: Fact; vow: Fact; done: Fact } {
    const w = town('LSI-NHDC');
    w.place(MILL, { holder: YOU, answersTo: 'w:you' });
    w.post('steward', ANN, FERRY);
    const order = w.does('order', [ANN], { say: FEED }, 'order.given'), ask = w.act('ask', [BEN], { by: ANN, about: 's:grain', want: [goal('gets', ANN, 's:grain', 5)], give: [goal('gets', BEN, 's:grain', 5)], until: w.now + 30 * DAY, cause: [order.id] });
    w.s.slices.court.vows['v:back'] = { id: 'v:back', kind: 'promise', by: ANN, to: [BEN], words: ask, heard: [], due: w.now + 30 * DAY, state: 'open' };
    const vow = w.fact('vow.made', { vow: 'v:back' }, { by: ANN, who: [BEN], act: ask, cause: [order.id], seenBy: [ANN, BEN] });
    w.body(ANN, at);
    return { w, order, vow, done: w.fact('order.done', { aim: 'feed' }, { by: ANN, who: [], where: at, act: w.act('go', [], { by: ANN, at, say: FEED }), cause: [order.id], seenBy: [ANN] }) };
  }
  const hears = (w: Living, f: Fact, more: object = {}): Act[] => {
    const h = { fact: f.id, as: { aim: 'feed' as const, ...more }, from: ANN, at: w.now, how: 'told' as const };
    (w.s.slices.court.heard[YOU] ??= []).push(h);
    return w.sys.news!(YOU, h, w.looks()).acts.filter((a) => a.verb === 'ask' && a.to.includes(YOU));
  };
  const back = (w: Living): Act[] => { w.body(ANN, FERRY); return w.sys.hear!(w.fact('came', { from: MILL }, { by: ANN, where: FERRY }), w.looks()).acts.filter((a) => a.verb === 'ask' && a.to.includes(YOU)); };
  it('is asked about with the report, and a yes has something to say yes to', () => {
    const { w, vow, done } = lent(), [asks] = hears(w, done);
    expect(asks).toMatchObject({ by: ANN, venue: 'hall', about: vow.id, give: [], want: [goal('gets', BEN, 's:grain', 5)] });
    w.fact('asked', null, { by: ANN, who: [YOU], act: asks!, seenBy: [YOU, ANN] });
    expect(back(w)).toEqual([]);
  });
  it('is asked about when they are home again, if the work was elsewhere', () => {
    const { w, vow, done } = lent(MILL);
    expect(hears(w, done)).toEqual([]);
    expect(back(w)).toMatchObject([{ about: vow.id, venue: 'hall' }]);
  });
  it('is not asked about while that part is kept back', () => {
    const { w, done } = lent();
    expect(hears(w, done, { untold: ['means'] })).toEqual([]);
    expect(back(w)).toEqual([]);
  });
  it('is kept in time out of the store they look after, if nobody has taken it from them', () => {
    const { w, vow } = lent(), due = w.sys.hear!(vow, w.looks()).dues.find((d) => d.what === 'repay')!;
    expect(due.at).toBe(w.now + 28 * DAY);
    w.now = due.at;
    expect(w.sys.due!(due, w.looks()).acts).toMatchObject([{ verb: 'share', by: ANN, to: [BEN], give: [goal('gets', BEN, 's:grain', 5)] }]);
    w.s.slices.land.places[FERRY]!.stock.grain = 4;
    expect(w.sys.due!(due, w.looks()).acts).toEqual([]);
    w.s.slices.land.places[FERRY]!.stock.grain = 400;
    w.s.slices.court.vows['v:back']!.state = 'released';
    expect(w.sys.due!(due, w.looks()).acts).toEqual([]);
  });
});

describe('something that was hard to say', () => {
  function out(life: object, set: (w: Living) => void = () => {}): Act | undefined {
    const w = town('LSI-NHDC', life), f = w.fact('order.bent', { aim: 'build' }, { by: ANN, who: [], seenBy: [ANN] });
    w.s.slices.mind.silences[ANN] = [{ fact: f.id, about: YOU, rung: 2, because: 'self' }];
    set(w);
    const h = { fact: f.id, as: f.data, from: ANN, at: w.now, how: 'told' as const };
    w.s.slices.court.heard[YOU] = [h];
    return w.sys.news!(YOU, h, w.looks()).acts[0];
  }
  it('shall not reach the one whose good opinion they need', () => {
    expect(out({ caresFor: [CAY] })).toMatchObject({ verb: 'ask', by: ANN, to: [YOU], want: [{ that: 'learns', who: CAY, not: true }] });
  });
  it('is brought up once, however much comes out in one sitting, and never for something good', () => {
    const w = town('LSI-NHDC', { caresFor: [CAY] }), bad = [1, 2, 3].map(() => w.fact('order.bent', { aim: 'build' }, { by: ANN, who: [], seenBy: [ANN] })), good = w.fact('order.done', { aim: 'guard' }, { by: ANN, who: [], seenBy: [ANN] });
    w.s.slices.mind.silences[ANN] = [good, ...bad].map((f) => ({ fact: f.id, about: YOU, rung: 1, because: 'self' }));
    const news = [good, ...bad].map((f) => ({ fact: f.id, as: f.data, from: ANN, at: w.now, how: 'told' as const }));
    w.s.slices.court.heard[YOU] = news;
    expect(news.map((h) => w.sys.news!(YOU, h, w.looks()).acts.length)).toEqual([0, 1, 0, 0]);
  });
  it('is no wish if that person knows, is away, or there is nobody', () => {
    expect(out({})).toBeUndefined();
    expect(out({ caresFor: [CAY] }, (w) => w.body(CAY, MILL))).toBeUndefined();
    expect(out({ caresFor: [CAY] }, (w) => { for (const f of Object.values(w.s.facts)) f.seenBy.push(CAY); })).toBeUndefined();
  });
});
