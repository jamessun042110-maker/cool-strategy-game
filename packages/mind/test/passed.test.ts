/** Passed over: a wish that is refused, or that somebody else gets. And what Direction found in the reading of rule against rule. */
import { describe, expect, it } from 'vitest';
import type { Aim, Code, Fact, PersonId, Reading } from '@holds/contracts';
import { T } from '../src/shs/table.ts';
import { opens } from '../src/between/silence.ts';
import { charge } from '../src/person/charge.ts';
import { decide } from '../src/person/decide.ts';
import { complete, leaning, ownWay } from '../src/person/fill.ts';
import { hold } from '../src/person/hold.ts';
import { read as codeFrom } from '../src/who.ts';
import { DAY, goal, say, World, YOU } from './world.ts';

const ANN: PersonId = 'p:ann', BEN: PersonId = 'p:ben', CAT: PersonId = 'p:cat', POST = 'j:captain@l:ferry' as const;
const codes = Object.keys(T.temper).flatMap((type) => (['DCNH', 'CHDN', 'NHDC', 'HNCD'] as const).map((l) => `${type}-${l}` as Code));
function town(code: Code): World {
  const w = new World();
  w.now = 400 * DAY;
  w.place('l:ferry', { holder: YOU, answersTo: 'w:you' });
  w.person(ANN, code, {}, { want: goal('gets', ANN, POST), settlesFor: goal('gets', ANN, 's:silver', 20) });
  w.person(BEN, 'SEI-HNCD');
  w.person(CAT, 'ESE-NHCD');
  w.s.slices.rivals.powers['w:you'] = { id: 'w:you', head: YOU, council: [], heir: null } as never;
  Object.assign(w.kit.ask.mind, { charge: (a: Parameters<typeof charge>[0]) => charge(a, w.s), hold: () => ({ margin: 0 }) });
  return w;
}
const why = say('hold', 'l:ferry', { why: goal('comes', 'w:hills', 'l:ferry') });
const given = (w: World): Reading => w.reads(ANN, w.does('appoint', [BEN], { about: POST, before: [ANN, CAT] }));
const no = (w: World, more: object = {}): Reading => w.reads(ANN, w.does('refuse', [ANN], { venue: 'table', about: POST, say: why, ...more }));
const wounds = (r: Reading): number => r.stance.injuries.length;

describe('passed over', () => {
  it('hurts whoever hears it with everybody else', () => {
    const hurt = codes.filter((c) => wounds(given(town(c))) === 1).length;
    expect(hurt).toBeGreaterThan(codes.length * 0.9);
  });
  it('is taken as a sign of you, and no more, by whoever was told before', () => {
    for (const c of codes) {
      const w = town(c), first = no(w);
      w.now += 3 * DAY;
      const then = given(w);
      expect([wounds(first), wounds(then), then.because.some((r) => r.kind === 'want')], c).toEqual([0, 0, false]);
    }
  });
  it('is not softened by a no before others, in a letter, without a reason or long ago', () => {
    const after = (more: object, days = 3): boolean => codes.some((c) => { const w = town(c); no(w, more); w.now += days * DAY; return given(w).because.some((r) => r.kind === 'want' && r.weight < 0); });
    expect([after({}), after({ before: [CAT] }), after({ venue: 'letter' }), after({ say: null }), after({}, 40)]).toEqual([false, true, true, true, true]);
  });
  it('a no without a reason is harm, and one with a reason is none', () => {
    const w = town('LSI-NHDC'), harm = (f: Fact): boolean => f.charges.some((c) => c.harm);
    expect([harm(w.does('refuse', [ANN], { about: POST })), harm(w.does('refuse', [ANN], { about: POST, say: why }))]).toEqual([true, false]);
    expect(w.does('refuse', [ANN], { about: POST, say: why }).charges[0]!.size).toBe(2);
    const asked = w.does('ask', [YOU], { by: ANN, want: [goal('gets', ANN, POST)] });
    expect(w.does('refuse', [ANN], { about: asked.id, say: why }).charges[0]!.size).toBe(2);
  });
  it('speaks against whoever asks them to give it up', () => {
    const w = town('LSI-NHDC'), asked = w.act('offer', [ANN], { want: [goal('gets', BEN, POST)], venue: 'table' });
    expect(decide(w.kit, ANN, asked, w.s).because.find((r) => r.kind === 'want')).toMatchObject({ weight: -1, line: expect.stringContaining('because.out-of-reach.') });
  });
});

describe('small rules', () => {
  it('up close the second letter fills what nobody leans to', () => {
    let differs = 0;
    for (const code of codes) {
      const c = codeFrom(code), w = town(code), told = say('govern', 'l:ferry', { left: ['doNot', 'by', 'means', 'ifThen', 'tellMe'] });
      const [far, close] = c.order.map((letter) => complete(w.kit, ANN, told, YOU, 'usual', w.s, letter).say);
      if (leaning(c, 'by') === 0) expect(far!.by !== close!.by).toBe(ownWay(c, 'by') !== ownWay(c, 'by', c.order[1]));
      if (JSON.stringify(far) !== JSON.stringify(close)) differs++;
    }
    expect(differs).toBeGreaterThan(8);
  });
  it('where nobody is tied, only men in sight can hold them', () => {
    const w = town('LSI-NHDC'), lean = (kind: 'others-gone' | 'presence', weight: number) => ({ kind, weight, fact: null, fn: null, line: `because.${kind}` }) as const;
    const margin = (...leans: ReturnType<typeof lean>[]): number => hold(w.kit, ANN, 'w:you', [], [], [], leans, w.s).margin;
    expect([margin(), margin(lean('others-gone', -1)), margin(lean('others-gone', -2), lean('presence', 1)), margin(lean('presence', 1))]).toEqual([-1, -1, -1, 0]);
  });
  it('the right word from far away lifts one rung, and from nearby all of them', () => {
    const w = town('LSI-NHDC'), bad = w.fact('order.bent', null as never, { by: BEN, who: [ANN], seenBy: [ANN] });
    const spare = w.does('promise', [BEN], { before: [ANN, CAT] }), rung = (from: 2 | 3 | 4) => opens(ANN, { fact: bad.id, about: YOU, rung: from, because: 'protecting' }, spare, w.s);
    expect([rung(4), rung(3), rung(2)]).toEqual([3, 2, 2]);
    w.s.slices.court.people[ANN]!.kin = [{ who: YOU, as: 'sibling' }];
    expect(rung(4)).toBe(1);
  });
  it('fetching thirty people is no errand', () => {
    const w = town('LSI-NHDC'), house = 'l:ferry/hall' as const;
    for (const who of [YOU, ANN]) w.s.slices.court.people[who]!.home = house;
    const asks = (aim: Aim, more: object = {}): string => decide(w.kit, ANN, w.act('order', [ANN], { venue: 'table', say: say(aim, 'l:ferry/store', { ...more, why: why.why }) }), w.s).does;
    expect([asks('count'), asks('count', { means: { stock: { hands: 30 }, bands: [], people: [] } })].map((x) => x === 'asks-for' || x === 'stalls')).toEqual([false, true]);
  });
});
