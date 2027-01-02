/** A report with one part missing, and the one part they ask back for. */
import { describe, expect, it } from 'vitest';
import type { Act, Code, Fact, Gap, PersonId } from '@holds/contracts';
import { begins } from '../src/between/silence.ts';
import { leftOut } from '../src/between/untold.ts';
import { drawCode } from '../src/between/contact.ts';
import { asksBack } from '../src/person/asks.ts';
import { leaning } from '../src/person/fill.ts';
import { read as codeFrom } from '../src/who.ts';
import { Living } from './life.ts';
import { DAY, dice, goal, say, YOU } from './world.ts';

const ANN: PersonId = 'p:ann', BEN: PersonId = 'p:ben', FERRY = 'l:ferry' as const, MILL = 'l:mill' as const;
const codes = Array.from({ length: 200 }, (_, i) => drawCode(`p:${i}`, 'town', dice(3)));
function town(code: Code, life: object = {}): Living {
  const w = new Living();
  w.now = 400 * DAY;
  w.place(FERRY, { holder: YOU, answersTo: 'w:you' });
  w.place(MILL, { voice: BEN, answersTo: 'w:you' });
  w.s.slices.rivals.powers['w:you'] = { id: 'w:you', name: 'w:you', head: YOU, seat: FERRY, council: [], heir: null, under: null, custom: '' };
  w.body(YOU);
  w.person(ANN, code, {}, life);
  w.person(BEN, 'LSE-NDHC', { home: MILL });
  for (const x of [ANN, BEN]) w.body(x, MILL);
  return w;
}
const OPEN: Gap[] = ['by', 'means', 'doNot', 'ifThen'];
/** They were sent to feed the mill, and did it. `also`: what else they did for it. */
function report(w: Living, also: ((order: Fact) => Partial<Act> & Pick<Act, 'verb'>) | null, more: Parameters<typeof say>[2] = {}): Fact {
  const order = w.does('order', [ANN], { say: say('feed', MILL, { at: MILL, left: OPEN, ...more }) }, 'order.given');
  w.now += 2 * DAY;
  if (also) { const a = also(order), act = w.act(a.verb, a.to ?? [], { ...a, by: ANN, cause: [order.id] }), more = { by: ANN, who: act.to, seenBy: [ANN], act }; if (act.give.length > 0) w.fact('vow.made', { vow: 'v:one' }, more); else w.fact('said', { claims: null }, more); }
  const act = w.act('go', [], { by: ANN, at: MILL, cause: [order.id], say: say('feed', MILL, { at: MILL, by: w.now, means: { stock: { grain: 5 }, bands: [], people: [] } }) });
  return w.tell(w.fact('order.done', { aim: 'feed' }, { by: ANN, who: [], act, cause: [order.id], seenBy: [ANN] }));
}
const BORROWS = (): Partial<Act> & Pick<Act, 'verb'> => ({ verb: 'ask', to: [BEN], want: [goal('gets', ANN, 's:grain', 5)], give: [goal('gets', BEN, 's:grain', 5)] });

describe('a report', () => {
  it('is whole if nothing in it is hard to say', () => {
    for (const code of codes.slice(0, 60)) { const w = town(code), f = report(w, null); expect([code, leftOut(ANN, f, YOU, w.s)]).toEqual([code, null]); }
  });
  it('leaves out what was borrowed in your name, except with those who bring bad news', () => {
    let kept = 0;
    for (const code of codes) { const w = town(code); report(w, BORROWS); const x = w.s.slices.mind.silences[ANN]?.[0]; if (x) { kept++; expect(x).toMatchObject({ part: 'means', about: YOU, because: 'self' }); } }
    expect(kept).toBeGreaterThan(codes.length * 0.6);
    expect(kept).toBeLessThan(codes.length);
  });
  it('leaves out the ban that was crossed, and that lies deeper', () => {
    const w = town('LSI-NHDC'), f = report(w, () => ({ verb: 'go', say: say('spend', MILL) }), { doNot: { aim: 'spend', about: MILL }, left: ['by', 'means'] });
    expect(leftOut(ANN, f, YOU, w.s)).toMatchObject({ part: 'doNot', rung: 3 });
  });
  it('has nothing to leave out if nobody lent them anything', () => {
    const w = town('LSI-NHDC'), f = report(w, () => ({ verb: 'ask', to: [BEN], want: [goal('gets', ANN, 's:grain', 5)] }));
    expect(leftOut(ANN, f, YOU, w.s)).toBeNull();
  });
  it('leaves out that a word was given where none was allowed', () => {
    const w = town('LSI-NHDC'), f = report(w, BORROWS, { doNot: { aim: 'promise', about: null }, left: ['by', 'means'] });
    expect(leftOut(ANN, f, YOU, w.s)).toMatchObject({ part: 'doNot', rung: 3 });
  });
  it('says nothing of their own day if the work was done long before it', () => {
    const w = town('LSI-NHDC'), f = report(w, null), by = f.act!.say!.by!;
    const part = (days: number): unknown => { w.s.slices.mind.cards[ANN]!.ownDate = { at: by + days * DAY, what: MILL }; f.act!.say!.by = by + days * DAY; return leftOut(ANN, f, YOU, w.s)?.because; };
    expect([part(2), part(200)]).toEqual(['purpose', undefined]);
  });
  it('is bad news as a whole if it was done otherwise, also where nothing was left open', () => {
    let kept = 0;
    for (const code of codes.slice(0, 60)) { const w = town(code), f = report(w, null, { left: [] }); w.post('steward', ANN); w.s.slices.court.people[ANN]!.honesty = 1; if (begins(ANN, { ...f, id: 'f:bent', kind: 'order.bent' } as Fact, YOU, w.s)) kept++; }
    expect(kept).toBe(60);
  });
  it('leaves out what served them', () => {
    const w = town('LSI-NHDC', { want: goal('gets', ANN, 's:grain') }), f = report(w, null);
    expect(leftOut(ANN, f, YOU, w.s)).toMatchObject({ part: 'means', because: 'purpose' });
  });
  it('leaves out that it took longer than they had said', () => {
    const w = town('LSI-NHDC'), f = report(w, null);
    expect([0, 3].map((days) => leftOut(ANN, { ...f, at: f.at + days * DAY }, YOU, w.s)?.part)).toEqual([undefined, 'by']);
  });
  it('is not complete until you have heard the rest', () => {
    const w = town('LSI-NHDC'), f = report(w, BORROWS), kept = (): number => w.s.slices.mind.silences[ANN]?.length ?? 0;
    expect(kept()).toBe(1);
    const told = { fact: f.id, as: { aim: 'feed' as const, untold: ['means' as const] }, from: ANN, at: w.now, how: 'told' as const };
    w.s.slices.court.heard[YOU] = [told];
    w.sys.news!(YOU, told, w.looks());
    expect(kept()).toBe(1);
    const rest = { ...told, as: f.data };
    w.s.slices.court.heard[YOU].push(rest);
    w.sys.news!(YOU, rest, w.looks());
    expect(kept()).toBe(0);
  });
});

describe('asking back', () => {
  const ALL: Gap[] = ['by', 'means', 'doNot', 'ifThen', 'tellMe'];
  const asks = (code: Code, left: Gap[]): Gap | null => { const w = town(code); return asksBack(ANN, left, 'hall', w.s); };
  it('is only ever about what nothing in them decides', () => {
    for (const code of codes) { const gap = asks(code, ALL); if (gap) expect([code, leaning(codeFrom(code), gap)]).toEqual([code, 0]); }
  });
  it('comes most from H and never from D', () => {
    const share = (letter: string, left: Gap[]): number => { const some = codes.filter((c) => c[4] === letter); return some.filter((c) => asks(c, left)).length / some.length; };
    expect(share('D', ALL)).toBe(0);
    expect(share('H', ALL)).toBeGreaterThan(0.9);
    expect(share('H', ['by'])).toBeGreaterThan(share('C', ['by']));
    expect(share('C', ALL)).toBeGreaterThan(share('N', ALL));
  });
  it('needs somebody who stands there, and something left open', () => {
    const w = town('ESE-HCND');
    expect(asksBack(ANN, ALL, 'letter', w.s)).toBeNull();
    expect(asks('ESE-HCND', [])).toBeNull();
  });
});
