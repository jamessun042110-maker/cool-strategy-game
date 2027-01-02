/** Whom a custom holds for, and that every custom of the country which changes an answer has its rule here. */
import { describe, expect, it } from 'vitest';
import type { Act, Ctx, Fact, Outcome, PersonId, Silence } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { stanceOf } from '../../src/who.ts';
import { answers, brings, CUSTOMS, day, heeds, instead, owes, week } from '../../src/usages/index.ts';
import { DAY, dice, goal, say, World, YOU } from '../world.ts';

const ANN: PersonId = 'p:ann', FAR: PersonId = 'p:far';
const world = (...ids: string[]): World => {
  const w = new World();
  w.s.slices.land.usages = ids.map((id) => ({ people: 'n:river', id }));
  w.person(ANN, 'LSI-CNDH');
  w.person(FAR, 'LSI-CNDH', { people: 'n:salt' });
  w.now = 20 * DAY;
  return w;
};
/** Court hands on what was asked together with the asking. */
const asks = (w: World, more: Partial<Act>): Act => { const act = w.act('ask', [ANN], more), f = w.fact('asked', null, { by: YOU, who: [ANN], act, seenBy: [YOU, ANN] }); return { ...act, cause: [f.id] }; };
const ask = (w: World): Act => asks(w, { say: say('guard', 'l:ferry') });

describe('the customs of a people', () => {
  it('each has a rule', () => {
    const rows = content.usages.filter((u) => u.hook === 'decide' || u.hook === 'silence').map((u) => u.rule).sort();
    expect(rows.length).toBeGreaterThan(0);
    expect(Object.keys(CUSTOMS).sort()).toEqual(expect.arrayContaining(rows));
  });
  it('hold for whoever is of that people, for everybody if they belong to the country, and for nobody if they were not dealt', () => {
    const w = world('third-no');
    expect(instead(w.kit, ANN, ask(w), w.s)?.because[0].line).toBe('custom.third-no.told');
    expect(instead(w.kit, FAR, ask(w), w.s)).toBeNull();
    w.s.slices.land.usages = [{ people: null, id: 'third-no' }];
    expect(instead(w.kit, FAR, ask(w), w.s)?.does).toBe('refuses');
    w.s.slices.land.usages = [];
    expect(instead(w.kit, ANN, ask(w), w.s)).toBeNull();
  });
  it('put off until the morning only what weighs something', () => {
    const w = world('night-between'), put = (more: Partial<Act>): string | undefined => instead(w.kit, ANN, asks(w, more), w.s)?.does;
    expect(put({ say: say('guard', 'l:ferry') })).toBe('stalls');
    expect(put({ want: [goal('gets', YOU, 's:grain', 200)] })).toBe('stalls');
    expect(put({ want: [goal('gets', YOU, 's:grain', 1)] })).toBeUndefined();
    expect(put({ about: 'l:ferry' })).toBeUndefined();
  });
  it('forget a debt when its time is over', () => {
    const w = world('even-hands'), gift = w.fact('shared', null);
    for (const who of [ANN, FAR]) w.s.slices.mind.stances[who] = [{ ...stanceOf(who, YOU, w.s), owes: [{ fact: gift.id, size: 2 }] }];
    const left = (who: PersonId): number => owes(who, stanceOf(who, YOU, w.s), w.s).length;
    expect([left(ANN), left(FAR)]).toEqual([1, 1]);
    w.now += 91 * DAY;
    expect([left(ANN), left(FAR)]).toEqual([0, 1]);
  });
});

describe('the customs that open a mouth', () => {
  const settle = (w: World, id: string): Ctx<'mind'> => {
    w.s.slices.land.usages = [{ people: 'n:river', id }];
    w.place('l:ferry', { holder: YOU });
    for (const who of [ANN, YOU]) w.s.slices.time.bodies[who] = { at: 'l:ferry', doing: null, paused: null, then: [] };
    return { s: w.s, mine: w.s.slices.mind, ask: w.kit.ask, dice: dice(1), content: w.kit.content, tune: w.kit.tune, view: () => { throw new Error('Nobody looks'); } };
  };
  const none = (): Outcome<'mind'> => ({ mine: {} as never, facts: [], dues: [], acts: [] });
  const secret = (w: World, rung: Silence['rung'], because: Silence['because'] = 'fear'): Fact => {
    const f = w.fact('store.short', { sacks: 30 }, { by: null, seenBy: [ANN], charges: [{ fn: 'S', size: 1, sign: -1, mode: 'pressed', on: [], harm: true }] });
    (w.s.slices.mind.silences[ANN] ??= []).push({ fact: f.id, about: YOU, rung, because });
    return f;
  };
  const rungs = (w: World): number[] => w.s.slices.mind.silences[ANN]!.map((x) => x.rung);
  const asked = (w: World, more: Partial<Act>): Fact => w.fact('asked', null, { by: YOU, who: [ANN], act: w.act('ask', [ANN], more), seenBy: [YOU, ANN] });

  it('the washing stones: nearer by one for the length of an answer', () => {
    const w = world(), c = settle(w, 'wash-stones');
    w.now += 8 * 60;
    secret(w, 3);
    const f = asked(w, { at: 'l:ferry/stones', venue: 'road', about: 'l:ferry' });
    f.act!.about = w.s.slices.mind.silences[ANN]![0]!.fact;
    heeds(w.kit, ANN, f, c, none());
    expect(rungs(w)).toEqual([2]);
    answers(w.kit, w.fact('answered', { does: 'stalls', asksFor: null }, { by: ANN, who: [YOU], act: f.act }), c, none());
    expect(rungs(w)).toEqual([3]);
  });
  it('eaten here: whatever they plan, once you have had an evening with them', () => {
    const w = world(), c = settle(w, 'eaten-here');
    const alone: Partial<Act> = { venue: 'table', about: secret(w, 4, 'purpose').id };
    heeds(w.kit, ANN, asked(w, alone), c, none());
    expect(rungs(w)).toEqual([4]);
    w.fact('met', { evening: true } as never, { by: YOU, who: [ANN], act: w.act('see', [ANN], { venue: 'table' }), seenBy: [YOU, ANN] });
    heeds(w.kit, ANN, asked(w, alone), c, none());
    expect(rungs(w)).toEqual([2]);
  });
  it("the bearer's bowl: they stand there, and say it hours later", () => {
    const w = world(), c = settle(w, 'bearers-bowl'), f = secret(w, 1), out = none(), tell: Act = w.act('tell', [YOU], { by: ANN, venue: 'table', about: f.id });
    brings(tell, c, out);
    expect(out.acts).toEqual([]);
    expect(out.dues).toHaveLength(1);
    w.now = out.dues[0]!.at;
    day(w.kit, out.dues[0]!, c, out);
    expect(out.acts).toMatchObject([{ by: ANN, verb: 'tell', to: [YOU], about: f.id }]);
    w.s.slices.land.usages = [];
    brings(tell, c, out);
    expect(out.acts).toHaveLength(2);
  });
  it('the guest stool: they sit down on that night and say all of it', () => {
    const w = world(), c = settle(w, 'guest-stool'), out = none(), all = [secret(w, 4), secret(w, 3)];
    w.now = 295 * DAY + 7 * 60;
    week(c, out, w.now + 7 * DAY);
    for (let i = 0; i < out.dues.length; i++) { w.now = out.dues[i]!.at; day(w.kit, out.dues[i]!, c, out); }
    expect(w.now).toBe(300 * DAY + 18 * 60);
    expect(out.acts.map((a) => [a.by, a.about])).toEqual(all.map((f) => [ANN, f.id]));
    expect(rungs(w)).toEqual([1, 1]);
  });
});
