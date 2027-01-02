/** The stage itself, without the package: a small War of its own stands in for it (toy.ts), or the ordinary stand-in where nothing is fought. */
import { describe, expect, it } from 'vitest';
import { part } from '@holds/whole';
import {
  ACRE, anyPlan, battle, BIG, by, dawn, DAY, dice, does, drawn, fieldOf, fight, FORD, HEAD, HOME, KITCHEN, leads, likeThem, LETTERS, made, marches, morning, nerves, origin, OUR_CAPTAINS, OURS,
  partOf, PARTS_OF_A_LINE, Reign, sarnFord, sentence, SMALL, THEIRS, TYPES, YOU,
} from './stage.ts';
import { toy } from './toy.ts';

const stub = part('war', ['war']), T = { war: toy }, S = { war: stub };

describe('two hosts', () => {
  it('march to Red Ford by themselves and stand before each other on the morning of the fifth day', () => {
    const r = battle(BIG, T);
    expect([Math.floor(r.now / DAY), r.war.field?.at, fieldOf(r.view)?.phase]).toEqual([5, FORD, 'day']);
    for (const of of [OURS, THEIRS]) expect(Object.values(r.war.bands).filter((b) => b.of === of && b.at === FORD)).toHaveLength(4);
    expect(r.war.field!.standards.map((x) => x.who).sort()).toEqual([HEAD, YOU]);
  });

  it('do not meet where nobody makes a battle, and the stage says so in words', () => {
    const quiet = { war: ((kit) => { const { api, system } = stub(kit); return { api, system: { ...system, aim: {} } }; }) as typeof toy };
    expect(() => dawn(marches(SMALL, quiet))).toThrow(/there is still no battle by breaths/);
  });
});

describe('a line', () => {
  it('stands as it was drawn', () => {
    const r = drawn(battle(BIG, T), {
      ours: { left: { men: 111, nerve: 2, code: 'SEE-CDHN' }, middle: { men: 222, ground: 150 } }, theirs: { middle: { men: 333, told: 'take' }, reserve: { men: 44, nerve: 5 } },
      you: 'left', wet: ['right'],
    });
    expect(nerves(r.war.field!)).toBe('2 4 gone | gone 4 gone');
    expect([partOf(r, OURS, 'left').men, partOf(r, OURS, 'middle').ground, partOf(r, THEIRS, 'middle').told?.aim]).toEqual([111, 150, 'take']);
    expect(leads(r.war.field!, OUR_CAPTAINS.left)?.part).toBe('left');
    expect([r.s.slices.court.people[OUR_CAPTAINS.left]?.code, r.war.field!.fronts.map((f) => f.wet)]).toEqual(['SEE-CDHN', [false, false, true]]);
  });

  it('is fought by the numbers of the plan, down to the nerve of every part', () => {
    const r = drawn(battle(BIG, T), sarnFord());
    const day = fight(r, by('stand', 'stand', 'stand', 'ride left', 'stand', 'loose right', 'stand'));
    expect([day.rows[3], day.rows[4], day.won, day.breaths]).toEqual(['2 2 3 | 2 1 3', '3 gone 2 | 2 1 2', THEIRS, 7]);
  });

  it('that is drawn by the dice has everybody in it, and is the same for the same dice', () => {
    const plan = anyPlan(dice(3), 2000, 'ours'), men = PARTS_OF_A_LINE.map((x) => plan[x]!.men);
    expect(men.reduce((a, b) => a + b, 0)).toBeGreaterThan(1990);
    for (const x of PARTS_OF_A_LINE) { const [type, letters] = plan[x]!.code!.split('-'); expect(TYPES).toContain(type); expect([...letters!].sort()).toEqual([...LETTERS].sort()); }
    expect(anyPlan(dice(3), 2000, 'ours')).toEqual(plan);
    expect(anyPlan(dice(4), 2000, 'ours')).not.toEqual(plan);
    const first = battle(BIG, T), second = first.again(T), lines = { ours: plan, theirs: anyPlan(dice(3), 2000, 'theirs') };
    expect(fight(drawn(first, lines), likeThem())).toEqual(fight(drawn(second, lines), likeThem()));
  });

  it('does only what somebody offers, and otherwise says what there is', () => {
    const r = drawn(battle(BIG, T), { ours: { left: { men: 200 }, middle: { men: 200 }, right: { men: 200 } }, theirs: { middle: { men: 200 }, left: { men: 200 } } });
    expect(() => does(r, 'loose left')).toThrow(/Nobody offers "loose" about x:left on day 5\. There is: .*stand/);
  });
});

describe('a captain in the field', () => {
  // War.md 9, the table that the double for `fill` keeps to.
  it('acts by their first letter at nerve 2, by their type at nerve 1, and stands once more at 0 if they are one of two types', () => {
    const answer = (code: string, nerve: number): string => {
      const r = drawn(battle(BIG, T), { ours: { left: { men: 100, nerve, code }, middle: { men: 100 } }, theirs: { right: { men: 100 }, middle: { men: 100 } } });
      let said = '';
      const war: typeof toy = (kit) => { const { api, system } = toy(kit); return { api, system: { ...system, see: (_who, c) => {
        const [a] = c.ask.mind.fill(OUR_CAPTAINS.left, sentence('hold'), c.s).does;
        said = a ? `${a.verb} ${a.say?.aim ?? ''} ${a.say?.about ?? ''}`.trim() : 'nothing';
        return {};
      } } }; };
      void r.again({ war }).view;
      return said;
    };
    expect(['DCNH', 'CDNH', 'NDCH', 'HDCN'].map((x) => answer(`LII-${x}`, 2))).toEqual(['order take x:right', 'order take x:middle', 'order hold', 'order come-back']);
    expect(['LSE', 'SEE', 'ESI', 'ILI'].map((x) => answer(`${x}-NHDC`, 1))).toEqual(['order take x:right', 'order take x:middle', 'order hold', 'order come-back']);
    expect(['LSI', 'ESI', 'LII', 'SEE'].map((x) => answer(`${x}-NHDC`, 0))).toEqual(['stand', 'stand', 'nothing', 'nothing']);
  });
});

describe('a world', () => {
  it('carries what was written into it by hand: a band, its captain, a war, and an order to march', () => {
    const r = new Reign(S);
    r.until(morning(2));
    const call = r.atWar(YOU, 'take', FORD, ['p:daro']), id = r.band('p:daro', { men: 90 });
    r.sends(r.now, 'p:daro', 'hold', KITCHEN, [id], { cause: [call] });
    const arrived = made(r.days(3), 'band.arrived').filter((f) => f.data.band === id);
    expect([r.war.bands[id]?.from, arrived.map((f) => f.where)]).toEqual([ACRE, [HOME, KITCHEN]]);
    expect(origin(r.s, arrived[1]!, 'war.called')?.id).toBe(call);
    expect(origin(r.s, arrived[1]!, 'field.won')).toBeNull();
  });

  it('keeps every question that was put to somebody, and gives the answer that was written down for them', () => {
    const holder = 'p:holder-thin-acre', r = new Reign({ ...S, says: { [holder]: ['refuses', 'fear'] } });
    r.until(morning(1));
    r.call([holder], FORD);
    r.days(3);
    expect(r.asked.filter((x) => x.who === holder && x.act.verb === 'call').map((x) => x.does)).toEqual(['refuses']);
    expect(r.war.calls[0]?.answers[holder]).toBe('excuse');
  });

  it('can be doubled, and one copy knows nothing of the other', () => {
    const r = new Reign(S), other = r.again(S);
    other.until(morning(4));
    expect([r.now < DAY, other.now >= morning(4)]).toEqual([true, true]);
    r.until(morning(4));
    expect(r.k.hash(r.s)).toBe(other.k.hash(other.s));
  });
});
