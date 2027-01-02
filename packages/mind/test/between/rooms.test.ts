/** What a full table does to whoever sits there: people.md, section 10. */
import { describe, expect, it } from 'vitest';
import type { Act, Fact, PersonId, Sentence } from '@holds/contracts';
import { holdsBack, moods } from '../../src/between/rooms.ts';
import { room } from '../../src/between/contact.ts';
import { charge } from '../../src/person/charge.ts';
import { decide } from '../../src/person/decide.ts';
import { effects } from '../../src/person/goals.ts';
import { T } from '../../src/shs/table.ts';
import { Living } from '../life.ts';
import { DAY, say, YOU } from '../world.ts';

const FIVE: PersonId[] = ['p:ann', 'p:bo', 'p:cy', 'p:dee', 'p:eve'], [ANN, BO, ...REST] = FIVE as [PersonId, PersonId, ...PersonId[]];
/** Five at your table whose ways of speaking begin with these letters. Two of each kind, so that nobody is the picture of somebody else. */
function table(letters: string, day = 400): Living {
  const w = new Living();
  w.now = day * DAY;
  Object.assign(w.kit.ask.mind, { charge: (a: Parameters<typeof charge>[0]) => charge(a, w.s), hold: () => ({ margin: 0 }) });
  w.place('l:ferry', { holder: YOU });
  w.body(YOU);
  FIVE.forEach((who, i) => {
    const first = letters[i]!;
    w.person(who, `${['ESE', 'LII', 'SEI', 'ESE', 'LII'][i]}-${first}${'DCNH'.replace(first, '')}`);
    w.body(who);
    w.s.slices.court.seats[i] = who;
  });
  // To guard and to build is Ann's work.
  w.post('governor', ANN);
  return w;
}
const before = FIVE.filter((x) => x !== ANN);
const order = (w: Living, more: Partial<Sentence> = {}, act: Partial<Act> = {}): Act => w.act('order', [ANN], { venue: 'hall', before, say: say('build', 'l:hill', { at: 'l:hill', ...more }), ...act });
/** What they say when it has just been asked. */
const answer = (w: Living, a: Act) => { const f = w.fact('order.given', null as never, { by: YOU, who: a.to, act: a, seenBy: [YOU, ...FIVE] }); return decide(w.kit, a.to[0]!, { ...a, cause: [f.id] }, w.s); };

describe('a full table', () => {
  it('can be felt from 3 on every second time, and from 5 on every time', () => {
    expect(room(FIVE, table('DDDDH').s)).toEqual({ heat: 3, closure: 3, hearing: 5 });
    expect(moods(FIVE, 2, table('DDDDH').s)).toEqual(['heated', 'shut', 'agreed']);
    expect(moods(FIVE, 3, table('DDDDH').s)).toEqual(['agreed']);
    expect(moods(FIVE, 3, table('CCCCC').s)).toEqual(['heated', 'loose', 'deaf']);
    expect(moods(FIVE, 2, table('DCNHD').s)).toEqual([]);
  });
  it('is one of five with a stool, and you do not count', () => {
    const w = table('DDDDD');
    expect(moods([YOU, ...FIVE.slice(1)], 2, w.s)).toEqual([]);
    w.s.slices.court.seats[4] = null;
    expect(moods(FIVE, 2, w.s)).toEqual([]);
  });
});

describe('at such a table', () => {
  it('what has been laid out is not changed again', () => {
    for (const [letters, does] of [['DDDNN', 'stalls'], ['CCCHH', null]] as const) {
      const other = table(letters, 402), w = table(letters), first = order(w, { aim: 'guard' });
      expect(['as-you-would', 'own-way', 'usual']).toContain(answer(other, order(other)).does);
      const f = w.fact('order.given', null as never, { by: YOU, who: [ANN], act: first, seenBy: [YOU, ...FIVE] });
      w.now += 2 * DAY;
      const now = answer(w, order(w));
      if (does) expect(now).toMatchObject({ does, because: [{ kind: 'habit', fact: f.id }] }); else expect(now.does).not.toBe('stalls');
    }
  });
  it('and it is changed if they want the change themselves', () => {
    let glad = 0;
    for (const t of T.types) {
      const does = [false, true].map((plan) => {
        const w = table('DDDNN'), now = order(w);
        w.s.slices.court.people[ANN]!.code = `${t}-DCNH`;
        w.fact('order.given', null as never, { by: YOU, who: [ANN], act: order(w, { aim: 'guard' }), seenBy: plan ? [YOU, ...FIVE] : [YOU, ANN] });
        w.now += 2 * DAY;
        w.s.slices.mind.cards[ANN]!.want = effects(now, w.s)[0]!;
        return answer(w, now).does;
      });
      if (does[0] !== 'as-you-would') continue;
      glad++;
      expect(does[1], t).toBe('as-you-would');
    }
    expect(glad).toBeGreaterThan(2);
  });
  it('nobody comes with a proposal of their own where nobody starts anything', () => {
    const offers = (w: Living) => w.act('offer', [YOU], { by: ANN, venue: 'hall' });
    expect(holdsBack(ANN, offers(table('NHNHD')), 2, table('NHNHD').s)).toBe(true);
    for (const [a, month, letters] of [[offers(table('NHNHD')), 3, 'NHNHD'], [offers(table('NHNHD')), 2, 'NHCDD'], [table('NHNHD').act('tell', [YOU], { by: ANN, venue: 'hall' }), 2, 'NHNHD'], [table('NHNHD').act('offer', [BO], { by: ANN, venue: 'hall' }), 2, 'NHNHD']] as const) {
      expect(holdsBack(ANN, a, month, table(letters).s)).toBe(false);
    }
  });
  it('what everybody is to do nobody does, and whoever is named does it', () => {
    const w = table('CCCHH'), both = order(w, { aim: 'guard' }, { to: [ANN, BO], before: REST });
    expect(answer(w, both).does).toBe('says-yes-does-little');
    expect(answer(w, order(w, { aim: 'guard' })).does).not.toBe('says-yes-does-little');
    expect(answer(table('DDDNN'), both).does).not.toBe('says-yes-does-little');
  });
  it('nobody says no before the others, and alone they say it', () => {
    const ask = (letters: string, alone = false) => {
      const w = table(letters);
      w.s.slices.mind.cards[ANN]!.fear = { that: 'loses', who: 'l:hill', what: null };
      w.s.slices.court.posts = {};
      return answer(w, order(w, { aim: 'burn' }, alone ? { venue: 'table', before: [] } : {}));
    };
    const no = ask('DCNHN');
    expect(['refuses', 'stalls', 'asks-for']).toContain(no.does);
    const yes = ask('DDHHD');
    expect(yes).toMatchObject({ does: 'says-yes-does-little', hides: { about: YOU, rung: 2, because: 'kindness' } });
    expect(ask('DDHHD', true).does).toBe(no.does);
  });
  it('a warning has to come twice', () => {
    const warns = (w: Living): Fact => { w.now += 2 * DAY; return w.tell(w.fact('said' as never, null as never, { by: BO, who: FIVE.filter((x) => x !== BO), act: w.act('tell', FIVE.filter((x) => x !== BO), { by: BO, venue: 'hall', about: 'l:hill' }), charges: [{ fn: 'F', size: 2, sign: -1, mode: 'pressed', on: [ANN] }], seenBy: FIVE })); };
    for (const [letters, twice] of [['CCNNC', true], ['DDHHD', false]] as const) {
      const w = table(letters), one = warns(w);
      expect(w.s.slices.mind.landed[ANN]?.fact === one.id).toBe(!twice);
      const two = warns(w);
      expect(w.s.slices.mind.landed[ANN]?.fact).toBe(two.id);
      // After a season it has to be said twice again.
      w.now += 100 * DAY;
      const later = warns(w);
      expect(w.s.slices.mind.landed[ANN]?.fact === later.id).toBe(!twice);
    }
  });
});
