/** How two people fall out: people.md, section 10. */
import { describe, expect, it } from 'vitest';
import type { FactOf, Letter, PersonId } from '@holds/contracts';
import { over, strife, wantsOut, wayOf, type Way } from '../../src/between/quarrels.ts';
import { daily, quarrels, rubs, starts } from '../../src/between/seasons.ts';
import { contact, relation } from '../../src/between/contact.ts';
import { T } from '../../src/shs/table.ts';
import { codeOf, MONTH, openInjury, stanceOf } from '../../src/who.ts';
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
      w.pass(700);
      expect(goes(w)).toHaveLength(1);
    }
  });
  it('and one time in ten they stay', () => { for (const w of at(9)) { w.pass(60); expect(goes(w)).toEqual([]); } });
  it('and not if it was years ago, or before your first day, or while they are prisoners or can no more', () => {
    for (const w of at(8)) { w.s.slices.mind.pairs[`${ANN}|${BO}`]!.flipsAt = 27; w.pass(60); expect(goes(w)).toEqual([]); }
    for (const w of at(8)) { w.now = 10 * DAY; w.s.slices.mind.pairs[`${ANN}|${BO}`]!.since = -41 * MONTH; w.dues = [{ at: w.now, to: 'mind', what: 'week', data: null }]; w.pass(60); expect(goes(w)).toEqual([]); }
    for (const w of at(8)) { w.pass(20); for (const x of [ANN, BO]) w.s.slices.war.taken[x] = { by: YOU, since: w.now } as never; expect([ANN, BO].flatMap((x) => strife(w.kit, x, w.s).acts)).toEqual([]); }
    for (const w of at(8)) { w.pass(20); for (const x of [ANN, BO]) w.s.slices.mind.inner[x] = { load: 10, state: 'broken', since: w.now } as never; expect([ANN, BO].flatMap((x) => strife(w.kit, x, w.s).acts.filter((a) => a.verb === 'ask'))).toEqual([]); }
  });
  it('and whoever is let go because they asked is not wronged by it', () => {
    for (const w of at(8)) {
      w.pass(20);
      const all = [ANN, BO].flatMap((x) => strife(w.kit, x, w.s).acts.filter((a) => a.verb === 'ask')), a = all[0]!, post = a.want[0]!.what as `j:${string}`;
      const sack = (): boolean => w.does('dismiss', [a.by], { about: post }).charges.some((c) => c.harm);
      expect(sack()).toBe(true);
      w.does('ask', [YOU], a, 'asked');
      expect(sack()).toBe(false);
      expect(w.does('dismiss', [a.by], { about: 'j:judge@l:ferry' }).charges.some((c) => c.harm)).toBe(true);
      w.now += 91 * DAY;
      expect(sack()).toBe(true);
    }
  });
  it('and not because of somebody else in the same year', () => {
    for (const w of at(8)) {
      w.pass(20);
      const all = [ANN, BO].flatMap((x) => strife(w.kit, x, w.s).acts.filter((a) => a.verb === 'ask')), a = all[0]!;
      w.does('ask', [YOU], { ...a, about: CY }, 'asked');
      expect([ANN, BO].flatMap((x) => strife(w.kit, x, w.s).acts.filter((b) => b.verb === 'ask'))).toEqual([]);
    }
  });
  it('and not if the other one has asked', () => {
    for (const w of at(8)) {
      w.pass(20);
      const all = [ANN, BO].flatMap((x) => strife(w.kit, x, w.s).acts.filter((a) => a.verb === 'ask')), other = all[0]!.by === ANN ? BO : ANN;
      expect(all).toHaveLength(1);
      w.does('ask', [YOU], { ...all[0]!, by: other, about: all[0]!.by }, 'asked');
      expect([ANN, BO].flatMap((x) => strife(w.kit, x, w.s).acts.filter((a) => a.verb === 'ask'))).toEqual([]);
    }
  });
  it('and nobody asks twice in one morning, also between two such neighbours', () => {
    let asked = 0;
    for (const a of T.types) for (const b of T.types) for (const x of 'DCNH') for (const y of 'DCNH') {
      if (T.relation[a][b] !== 'reviser' && T.relation[a][b] !== 'revised') continue;
      const w = table(`${a}-${ORDER[x as Letter]}`, `${b}-${ORDER[y as Letter]}`);
      w.person(CY, `${b}-${ORDER[y as Letter]}`);
      Object.assign(w.s.slices.court.seats, { 1: CY, 6: null });
      for (const other of [BO, CY]) w.s.slices.mind.pairs[`${ANN}|${other}`] = { since: w.now - 41 * MONTH, hardship: null, flipsAt: 40, parts: 0 };
      const n = strife(w.kit, ANN, w.s).acts.filter((x) => x.verb === 'ask').length;
      expect(n).toBeLessThanOrEqual(1);
      asked += n;
    }
    expect(asked).toBeGreaterThan(0);
  });
});

describe('what three readers found', () => {
  const tells = (w: Living) => w.acts.filter((a) => a.verb === 'tell' && a.by === ANN), visits = (w: Living) => w.acts.filter((a) => a.verb === 'see' && a.by === ANN);
  /** Bo has sat apart until today, and now comes to sit beside Ann. */
  const moves = (w: Living): void => {
    w.fact('seat.moved', { from: 'j:seat-6' }, { by: YOU, who: [BO], act: w.act('seat', [BO], { about: 'j:seat-4' }) });
  };
  /** Five at the table who make it hot. */
  const council = (w: Living): void => {
    const more: PersonId[] = ['p:dee', 'p:eve'], all = [ANN, BO, CY, ...more];
    for (const [i, id] of more.entries()) { w.person(id, 'SEI-DCNH'); w.body(id); w.s.slices.court.seats[i] = id; }
    w.s.slices.court.people[CY]!.code = 'SEI-DCNH';
    for (let i = 0; i < 4; i++) { w.now += DAY; w.tell(w.fact('met', null, { who: all, act: w.act('see', all), seenBy: [YOU, ...all] })); }
  };
  it('new neighbours have some weeks before the sign, also at a council', () => {
    for (const way of ['loud', 'terms', 'silent', 'yields'] as const) {
      const w = two(way);
      moves(w);
      council(w);
      w.pass(40);
      expect([signs(w, 'sign.rub.').length, falls(w).length], way).toEqual([0, 0]);
      w.pass(90);
      expect(falls(w).length, way).toBeGreaterThan(0);
      expect(falls(w)[0]!.at - signs(w, 'sign.rub.')[0]!.at, way).toBeGreaterThanOrEqual(27 * DAY);
    }
  });
  it('a sign that you were not there to see was no warning', () => {
    for (const way of ['loud', 'terms', 'silent', 'yields'] as const) {
      const w = two(way);
      w.place('l:hill', {});
      w.s.slices.time.bodies[YOU]!.at = 'l:hill';
      while (signs(w, 'sign.rub.').length === 0) w.pass(1);
      w.s.slices.time.bodies[YOU]!.at = FERRY;
      w.pass(100);
      const seen = signs(w, 'sign.rub.').find((f) => f.seenBy.includes(YOU))!;
      expect(falls(w)[0]!.at - seen.at, way).toBeGreaterThanOrEqual(27 * DAY);
    }
  });
  it('the same deed is told once, and not if you heard it from somebody else', () => {
    const w = two('terms'), f = w.fact('order.bent', { aim: 'guard' } as never, { by: BO, who: [], seenBy: [ANN, BO] });
    w.pass(57);
    expect(tells(w)).toHaveLength(1);
    w.does('tell', [YOU], tells(w)[0]!);
    w.pass(300);
    expect(falls(w).length).toBeGreaterThan(1);
    expect(tells(w)).toHaveLength(1);
    const other = two('terms'), g = other.fact('order.bent', { aim: 'guard' } as never, { by: BO, who: [], seenBy: [ANN, BO] });
    other.s.slices.court.heard[YOU] = [{ fact: g.id, as: g.data, from: CY, at: other.now, how: 'told' }, ...Array.from({ length: 300 }, () => ({ fact: 'f:other' as const, as: null, from: null, at: other.now, how: 'saw' as const }))];
    other.pass(57);
    expect(tells(other)).toEqual([]);
  });
  it('and not if it is older than what your memory reaches back to', () => {
    const w = two('terms');
    w.fact('order.bent', { aim: 'guard' } as never, { by: BO, who: [], seenBy: [ANN, BO] });
    w.now += DAY;
    w.dues[0]!.at += DAY;
    w.s.slices.court.heard[YOU] = Array.from({ length: 60 }, () => ({ fact: 'f:other' as const, as: null, from: null, at: w.now, how: 'saw' as const }));
    w.pass(57);
    expect(falls(w)).toHaveLength(1);
    expect(tells(w)).toEqual([]);
  });
  it('whoever serves somebody else tells them, and not you', () => {
    const w = two('terms'), KING: PersonId = 'p:king';
    w.person(KING, 'SEI-HNCD');
    w.body(KING);
    w.s.slices.rivals.powers['w:hills'] = { id: 'w:hills', head: KING } as never;
    w.s.slices.court.seats.fill(null);
    for (const p of Object.values(w.s.slices.court.posts)) Object.assign(p, { of: 'w:hills', givenBy: KING });
    w.fact('order.bent', { aim: 'guard' } as never, { by: BO, who: [], seenBy: [ANN, BO] });
    w.pass(57);
    expect(tells(w).map((a) => a.to)).toEqual([[KING]]);
  });
  it('a council keeps the manner: a trick and one visit, and of a silent one nobody hears', () => {
    const w = two('terms');
    w.fact('order.bent', { aim: 'guard' } as never, { by: BO, who: [], seenBy: [ANN, BO] });
    council(w);
    expect([falls(w).length, tells(w).length]).toEqual([1, 1]);
    w.pass(100);
    expect(visits(w)).toHaveLength(1);
    for (let n = 1; n < 20; n++) {
      const x = two('terms');
      x.seed = n;
      x.dues[0]!.at += (n % 7) * DAY;
      council(x);
      x.pass(100);
      expect(visits(x), String(n)).toHaveLength(1);
    }
    const quiet = two('silent');
    council(quiet);
    expect(falls(quiet).map((f) => f.seenBy)).toEqual([[ANN, BO]]);
  });
  it('two people begin one quarrel in one morning and not two', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const w = two('loud');
      w.seed = seed;
      for (const x of [ANN, BO]) w.s.slices.mind.inner[x] = { ...w.s.slices.mind.inner[x]!, load: 5 };
      w.pass(60);
      const days = falls(w).map((f) => f.at);
      expect(new Set(days).size, String(seed)).toBe(days.length);
    }
  });
  it('a quarrel is judged by the two who had it, and a day on the road ends nothing', () => {
    const w = two('loud');
    w.pass(57);
    const [f] = falls(w), hurt = { ...stanceOf(CY, ANN, w.s), injuries: [{ fact: f!.id, repairedBy: null }] };
    w.s.slices.mind.stances[CY] = [hurt as never];
    expect(over(w.kit, CY, w.s)).toEqual([]);
    w.s.slices.time.bodies[BO]!.at = { road: [FERRY, FERRY] } as never;
    expect([...over(w.kit, BO, w.s), ...over(w.kit, CY, w.s)]).toEqual([]);
    w.s.slices.time.bodies[BO]!.at = FERRY;
    Object.assign(w.s.slices.court.seats, { 3: null, 5: BO });
    expect(over(w.kit, CY, w.s)).toEqual([f!.id]);
  });
  it('who falls out every month goes on holding it against the other', () => {
    let hurt = 0;
    for (const b of T.types) {
      const w = table('ESE-DCNH', `${b}-DCNH`);
      if (!quarrels(w.kit, ANN, BO, w.s) || starts(ANN, BO, w.s)[0] !== ANN) continue;
      const open = (): boolean => stanceOf(BO, ANN, w.s).injuries.some((i) => !i.repairedBy);
      w.pass(57);
      // Some are not hurt by words at all.
      if (!open()) continue;
      w.pass(120);
      // Whoever breaks down over it is left in peace for a season.
      if (w.made.some((f) => f.kind === 'broke-down')) continue;
      hurt++;
      expect(falls(w).length, b).toBeGreaterThan(4);
      expect(open(), b).toBe(true);
    }
    expect(hurt).toBeGreaterThan(3);
  });
  it('a holder and a voice work together wherever they sleep, and not if one is a prisoner', () => {
    const w = two('loud');
    w.s.slices.court.seats.fill(null);
    w.s.slices.court.posts = {};
    w.place('l:mill', { holder: ANN, voice: BO });
    for (const x of [ANN, BO]) w.s.slices.time.bodies[x]!.at = 'l:mill';
    w.s.slices.court.people[BO]!.home = FERRY;
    expect([daily(ANN, w.s), daily(BO, w.s)]).toEqual([[BO], [ANN]]);
    expect(quarrels(w.kit, ANN, BO, w.s)).toBe(true);
    w.s.slices.war.taken[BO] = { by: YOU, since: w.now } as never;
    expect(quarrels(w.kit, ANN, BO, w.s)).toBe(false);
  });
});

describe('what a fourth reader found', () => {
  const load = (w: Living, who: PersonId, n: number): void => { w.s.slices.mind.inner[who] = { ...w.s.slices.mind.inner[who]!, load: n }; };
  it('you see where somebody came from, however much has happened since, and somebody who has just left still sat there', () => {
    const w = two('loud');
    w.fact('seat.moved', { from: 'j:seat-7' }, { by: YOU, who: [BO] });
    expect(rubs(w.kit, ANN, BO, w.s)).toBe(false);
    for (let i = 0; i < 80; i++) w.fact('said', { claims: null }, { by: YOU, who: [BO] });
    expect(rubs(w.kit, ANN, BO, w.s)).toBe(false);
    w.now += 50 * DAY;
    expect(rubs(w.kit, ANN, BO, w.s)).toBe(true);
  });
  it('a stool that was taken away makes nobody a neighbour', () => {
    const w = two('loud');
    Object.assign(w.s.slices.court.seats, { 3: null, 6: BO });
    w.fact('seat.moved', { from: 'j:seat-7' }, { by: YOU, who: [BO] });
    w.s.slices.court.seats[6] = null;
    expect(daily(ANN, w.s)).toContain(BO);
    expect(rubs(w.kit, ANN, BO, w.s)).toBe(false);
    w.now += 50 * DAY;
    expect(rubs(w.kit, ANN, BO, w.s)).toBe(true);
  });
  it('work that is new is no old work, and a second post somewhere else does not make the old one new', () => {
    const w = two('loud'), { posts } = w.s.slices.court;
    posts['j:tollmaster@l:ferry']!.since = w.now;
    expect(rubs(w.kit, ANN, BO, w.s)).toBe(false);
    posts['j:tollmaster@l:ferry']!.since = 0;
    w.place('l:hill', {});
    w.post('judge', ANN, 'l:hill');
    posts['j:judge@l:hill']!.since = w.now;
    expect(rubs(w.kit, ANN, BO, w.s)).toBe(true);
  });
  it('an errand of some days ends nothing, and to live somewhere else does', () => {
    const w = two('loud');
    w.place('l:hill', {});
    w.pass(57);
    expect(over(w.kit, BO, w.s)).toEqual([]);
    w.s.slices.time.bodies[BO]!.at = 'l:hill';
    w.fact('came', { from: FERRY }, { by: BO, where: 'l:hill' });
    expect(over(w.kit, BO, w.s)).toEqual([]);
    w.now += 15 * DAY;
    expect(over(w.kit, BO, w.s).length).toBeGreaterThan(0);
  });
  it('what breaks out today needs no sign, and only whoever stopped talking is said to have', () => {
    let both = 0;
    for (const way of ['loud', 'silent'] as const) for (let seed = 1; seed <= 30; seed++) {
      const w = two(way);
      w.seed = seed;
      for (const x of [ANN, BO]) load(w, x, 6);
      w.pass(120);
      for (const f of falls(w)) {
        both++;
        expect(w.made.filter((x) => x.kind === 'sign' && x.at === f.at && x.who.includes(ANN) && x.who.includes(BO)), `${way} ${seed}`).toEqual([]);
      }
      for (const x of signs(w, 'sign.silence')) expect(falls(w).some((f) => f.at < x.at && f.because?.[0].kind !== 'load'), `${way} ${seed}`).toBe(true);
    }
    expect(both).toBeGreaterThan(20);
  });
  const ORDER: Record<Letter, string> = { D: 'DCNH', C: 'CDHN', N: 'NHDC', H: 'HNCD' };
  /** Every pair in revision, in the year of their turn. */
  const turning = (): Living[] => T.types.flatMap((a) => T.types.filter((b) => T.relation[a][b] === 'reviser').map((b) => {
    const w = table(`${a}-${ORDER.H}`, `${b}-${ORDER.N}`);
    Object.assign(w.s.slices.mind.pairs[`${ANN}|${BO}`]!, { since: w.now - 41 * MONTH, flipsAt: 40, parts: 0 });
    return w;
  }));
  const asks = (w: Living, who: PersonId): ReturnType<typeof strife>['acts'] => strife(w.kit, who, w.s).acts.filter((a) => a.verb === 'ask');
  it('whoever is let go as they wished holds nothing against you', () => {
    for (const w of turning()) {
      const a = [ANN, BO].flatMap((x) => asks(w, x))[0]!, before = w.load(a.by);
      w.tell(w.does('ask', [YOU], a, 'asked'));
      w.now += DAY;
      w.tell(w.does('dismiss', [a.by], { about: a.want[0]!.what }, 'post.taken'));
      expect(openInjury(stanceOf(a.by, YOU, w.s))).toBeNull();
      // Only LSI and ESI, whose brake is the open road, sleep a little worse.
      expect(w.load(a.by) - before).toBeLessThanOrEqual(['LSI', 'ESI'].includes(codeOf(a.by, w.s)!.type) ? 1 : 0);
    }
  });
  it('they ask for the post in which the other one is beside them, also if they have another', () => {
    for (const w of turning()) {
      w.s.slices.court.seats.fill(null);
      const { posts } = w.s.slices.court;
      w.s.slices.court.posts = {};
      w.place('l:hill', {});
      w.post('judge', ANN, 'l:hill');
      w.post('judge', BO, 'l:mill');
      Object.assign(w.s.slices.court.posts, posts);
      for (const a of [ANN, BO].flatMap((x) => asks(w, x))) expect(a.want[0]!.what).toMatch(/@l:ferry$/);
    }
  });
  it('whoever has no post asks once a year too, and nobody asks for the same thing twice in one morning', () => {
    for (const w of turning()) {
      w.s.slices.court.posts = {};
      w.place(FERRY, { holder: YOU });
      const a = [ANN, BO].flatMap((x) => asks(w, x))[0];
      if (!a) continue;
      expect(a.want[0]!.what).toBe('t:freedom');
      w.does('ask', [YOU], { ...a, about: CY }, 'asked');
      expect([ANN, BO].flatMap((x) => asks(w, x)).filter((x) => x.by === a.by)).toEqual([]);
    }
    let asked = 0;
    for (const w of turning()) {
      for (const x of [ANN, BO]) load(w, x, 8);
      for (const x of [ANN, BO]) w.s.slices.mind.cards[x]!.fear = { that: 'loses', who: x, what: 't:sleep' } as never;
      for (let day = 0; day < 60; day++) {
        w.pass(1);
        const morning = w.acts.splice(0).filter(wantsOut).map((a) => a.by);
        asked += morning.length;
        expect(new Set(morning).size).toBe(morning.length);
      }
    }
    expect(asked).toBeGreaterThan(0);
  });
});
