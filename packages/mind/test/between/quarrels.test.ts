/** How two people fall out: people.md, section 10. */
import { describe, expect, it } from 'vitest';
import type { FactOf, Letter, PersonId } from '@holds/contracts';
import { wayOf, type Way } from '../../src/between/quarrels.ts';
import { quarrels, starts } from '../../src/between/seasons.ts';
import { contact, relation } from '../../src/between/contact.ts';
import { T } from '../../src/shs/table.ts';
import { MONTH, stanceOf } from '../../src/who.ts';
import { Living } from '../life.ts';
import { DAY, YOU } from '../world.ts';

const ANN: PersonId = 'p:ann', BO: PersonId = 'p:bo', CY: PersonId = 'p:cy', FERRY = 'l:ferry' as const;
const KIND: Record<Way, (typeof T.types)[number][]> = { loud: ['ESE', 'EIE', 'LIE', 'LSE'], terms: ['ILE', 'SLE', 'SEE', 'IEE'], silent: ['LII', 'LSI', 'ESI', 'EII'], yields: ['SEI', 'IEI', 'ILI', 'SLI'] };
/** Two neighbours at your table with the same work, who have known each other for a year. Cy sits farther down. */
function table(a: string, b: string): Living {
  const w = new Living();
  w.now = 400 * DAY;
  w.place(FERRY, { holder: YOU });
  w.body(YOU);
  for (const [who, code, seat] of [[ANN, a, 2], [BO, b, 3], [CY, 'SEI-HNCD', 6]] as const) { w.person(who, code); w.body(who); w.s.slices.court.seats[seat] = who; }
  w.post('steward', ANN);
  w.post('tollmaster', BO);
  w.s.slices.mind.pairs[`${ANN}|${BO}`] = { since: w.now - 12 * MONTH, hardship: null, flipsAt: 54, parts: 9 };
  w.s.slices.mind.cards[ANN]!.ownDate = w.s.slices.mind.cards[BO]!.ownDate = null;
  w.dues = [{ at: w.now + 7 * 60, to: 'mind', what: 'week', data: null }];
  return w;
}
const signs = (w: Living, what: string): FactOf<'sign'>[] => w.made.filter((f): f is FactOf<'sign'> => f.kind === 'sign' && f.data.line.startsWith(what));
const falls = (w: Living): FactOf<'quarrel'>[] => w.made.filter((f): f is FactOf<'quarrel'> => f.kind === 'quarrel');
/** Two who both have D first, and one of them begins it who is of that kind. */
function two(way: Way): Living {
  for (const a of KIND[way]) for (const b of T.types) for (const x of ['DCNH', 'DNCH', 'DHNC'] as const) {
    const w = table(`${a}-${x}`, `${b}-DCNH`);
    if (quarrels(w.kit, ANN, BO, w.s) && starts(ANN, BO, w.s)[0] === ANN) return w;
  }
  throw new Error(way);
}

describe('two people fall out', () => {
  it('in four ways, by the kind of whoever begins it', () => {
    for (const way of ['loud', 'terms', 'silent', 'yields'] as const) for (const t of KIND[way]) expect(wayOf(ANN, table(`${t}-DCNH`, 'ILE-DCNH').s), t).toBe(way);
  });
  it('after a sign that comes a month before, and not if you do something about it', () => {
    for (const way of ['loud', 'terms', 'silent', 'yields'] as const) {
      const w = two(way);
      w.pass(29);
      const [first] = signs(w, 'sign.rub.');
      expect(first, way).toMatchObject({ data: { line: `sign.rub.${way}` }, who: [ANN, BO], by: null });
      expect(first!.seenBy).toEqual([YOU]);
      expect(falls(w)).toEqual([]);
      w.pass(28);
      expect(falls(w), way).toHaveLength(1);
      expect(falls(w)[0]!.at - first!.at).toBeGreaterThanOrEqual(27 * DAY);
      const other = two(way);
      other.pass(29);
      Object.assign(other.s.slices.court.seats, { 3: null, 5: BO });
      other.pass(200);
      expect(falls(other), way).toEqual([]);
    }
  });
  it('again every month if it is loud, twice a year or less if not', () => {
    const n = Object.fromEntries((['loud', 'terms', 'silent', 'yields'] as const).map((way) => { const w = two(way); w.pass(360); return [way, falls(w).length]; }));
    expect(n['loud']).toBeGreaterThanOrEqual(8);
    expect([n['terms'], n['silent'], n['yields']]).toEqual([2, 2, 1]);
  });
  it('and it is over within a month once they no longer sit together', () => {
    const w = two('loud');
    w.pass(57);
    const open = (): number => stanceOf(BO, ANN, w.s).injuries.filter((i) => !i.repairedBy && w.s.facts[i.fact]?.kind === 'quarrel').length;
    expect(open()).toBeGreaterThan(0);
    Object.assign(w.s.slices.court.seats, { 3: null, 5: BO });
    w.pass(28);
    expect(open()).toBe(0);
  });
  it('without a word: nobody hears of it, and everybody sees it', () => {
    const w = two('silent');
    w.pass(120);
    expect(falls(w)[0]!.seenBy).toEqual([ANN, BO]);
    expect(signs(w, 'sign.silence').length).toBeGreaterThanOrEqual(2);
    expect(signs(w, 'sign.silence')[0]!.seenBy).toEqual([YOU]);
  });
  it('with a trick, and then terms', () => {
    const w = two('terms'), f = w.fact('order.bent', { aim: 'guard' } as never, { by: BO, who: [], seenBy: [ANN, BO] });
    w.pass(57);
    expect(w.acts).toContainEqual(expect.objectContaining({ by: ANN, verb: 'tell', to: [YOU], about: f.id }));
    w.pass(28);
    expect(w.acts).toContainEqual(expect.objectContaining({ by: ANN, verb: 'see', to: [BO], venue: 'table' }));
  });
});

describe('a council', () => {
  const MORE: PersonId[] = ['p:dee', 'p:eve'];
  /** Five at the table: Ann and Bo, and three who make it hot or cool. */
  const meets = (letters: string, apart = false): Living => {
    const w = two('terms');
    for (const [i, id] of MORE.entries()) { w.person(id, `SEI-${letters}`); w.body(id); w.s.slices.court.seats[i] = id; }
    w.s.slices.court.people[CY]!.code = `SEI-${letters}`;
    if (apart) Object.assign(w.s.slices.court.seats, { 3: null, 5: BO });
    for (let i = 0; i < 6; i++) { w.now += DAY; w.tell(w.fact('met', null, { who: [ANN, BO, CY, ...MORE], act: w.act('see', [ANN, BO, CY, ...MORE]), seenBy: [YOU, ANN, BO, CY, ...MORE] })); }
    return w;
  };
  it('brings it out at once if most of them take charge, before everybody', () => {
    const w = meets('DCNH');
    expect(falls(w)).toHaveLength(1);
    expect(falls(w)[0]!.seenBy).toEqual(expect.arrayContaining([YOU, CY]));
    expect(falls(meets('HNCD'))).toEqual([]);
    expect(falls(meets('DCNH', true))).toEqual([]);
  });
});

describe('two in revision', () => {
  const ORDER: Record<Letter, string> = { D: 'DCNH', C: 'CDHN', N: 'NHDC', H: 'HNCD' };
  const at = (parts: number): Living[] => T.types.flatMap((a) => T.types.filter((b) => T.relation[a][b] === 'reviser').map((b) => {
    const w = table(`${a}-${ORDER.H}`, `${b}-${ORDER.N}`);
    Object.assign(w.s.slices.mind.pairs[`${ANN}|${BO}`]!, { since: w.now - 39 * MONTH - 25 * DAY, flipsAt: 40, parts });
    return w;
  }));
  const goes = (w: Living): PersonId[] => w.acts.filter((a) => a.verb === 'ask' && a.to[0] === YOU && (a.about === ANN || a.about === BO)).map((a) => a.by);
  it('part at their turn, nine times in ten, and only one of them asks for it, once', () => {
    for (const w of at(8)) {
      expect(['reviser', 'revised']).toContain(relation(ANN, BO, w.s));
      w.pass(40);
      const all = goes(w);
      expect(all).toHaveLength(1);
      const [who] = all, other = who === ANN ? BO : ANN;
      expect(contact(w.kit, who!, other, w.s)).toBeLessThanOrEqual(contact(w.kit, other, who!, w.s));
      const a = w.acts.find((x) => x.by === who && x.about === other)!;
      expect(a.want).toEqual([{ that: 'loses', who, what: who === ANN ? 'j:steward@l:ferry' : 'j:tollmaster@l:ferry' }]);
      w.does('ask', [YOU], a, 'asked');
      w.pass(300);
      expect(goes(w)).toHaveLength(1);
    }
  });
  it('and one time in ten they stay', () => { for (const w of at(9)) { w.pass(60); expect(goes(w)).toEqual([]); } });
});
