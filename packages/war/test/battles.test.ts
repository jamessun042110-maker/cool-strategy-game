/** The battles worked through by hand in war.md, section 14, number for number. */
import { describe, expect, it } from 'vitest';
import type { Act, Part } from '@holds/contracts';
import { breath, type Breath, type Fight } from '../src/field/breath.ts';
import { leader, order } from '../src/field/leader.ts';
import { hasGone, PARTS, sentence, type Side } from '../src/field/shape.ts';
import { meet, type Men } from '../lab/setup.ts';

/** The nerve of every part, `gone` once it went, and `in` when the reserve was loosed. */
const nerves = (f: Fight, side: Side): (number | 'gone' | 'in')[] =>
  PARTS.map((p) => f.field.parts[side][p]).map((p) => (hasGone(p) ? 'gone' : p.state === 'spent' ? 'in' : p.nerve));
function play(set: ReturnType<typeof meet>, mine: (t: number) => Act | null, theirs: (t: number) => Act | null): { rows: string[]; end: Breath['end'] } {
  const rows: string[] = [];
  for (let t = 1; t <= 10; t++) {
    const acts = [mine(t), theirs(t)].filter((a): a is Act => a !== null), { end } = breath(set.fight, acts, set.asks);
    rows.push(`${nerves(set.fight, 0).join(' ')} | ${nerves(set.fight, 1).join(' ')}`);
    if (end) return { rows, end };
  }
  throw new Error('It never ended.');
}
const you = 'p:you', ormec = 'p:ormec', at = 'l:ford';
const act = (by: `p:${string}`, verb: Act['verb'], part?: Part): Act => order(by, verb, at, part ? `x:${part}` : null);

describe('the toll house at the ford', () => {
  const field = (keth: Men['told']) => meet([
    { leader: 'you', at: 'middle', parts: {
      left: { captain: 'daro', code: 'SEE-CDNH', men: 280, nerve: 3, told: 'hold' }, middle: { captain: 'keth', code: 'LSE-NHDC', men: 340, nerve: 4, told: keth, bank: true },
      right: { captain: 'sunnet', code: 'SLI-NHDC', men: 220, nerve: 4, told: 'hold' }, reserve: { captain: 'yessa', code: 'SLE-DNCH', men: 200, nerve: 3, told: 'hold' },
    } },
    // Their left is Haddo, who faces your right through the meadow.
    { leader: 'ormec', at: 'middle', parts: {
      left: { captain: 'haddo', code: 'LIE-CDNH', men: 300, nerve: 4, told: 'take' }, middle: { captain: 'merrun', code: 'LSE-DNCH', men: 420, nerve: 3, told: 'take' },
      right: { captain: 'tovik', code: 'LIE-NHDC', men: 280, nerve: 3, told: 'take' }, reserve: { captain: 'bress', code: 'SEE-DCNH', men: 200, nerve: 3, told: 'hold' },
    } },
  ], { wet: ['right'] });
  const chase = { doNot: { aim: 'chase', about: null } } as const;
  const his = (t: number): Act => (t === 4 ? act(ormec, 'loose', 'middle') : act(ormec, 'stand'));
  const mine = (t: number): Act => (t === 4 ? act(you, 'ride', 'left') : t === 6 ? act(you, 'loose', 'right') : act(you, 'stand'));

  it('is lost when the middle sees the standard go', () => {
    const { rows, end } = play(field(sentence('hold', chase)), mine, his);
    // As the field stands when everybody chooses again: a reserve loosed in this breath has already gone in. His left is Haddo.
    expect(rows).toEqual([
      '3 4 4 3 | 4 3 3 3', '3 4 4 3 | 4 3 3 3', '2 3 3 3 | 3 2 2 3', '2 2 3 3 | 3 1 2 in', '3 gone 2 3 | 2 1 2 in', '2 gone 2 in | 2 1 2 in', '2 gone gone in | 1 gone 2 in',
    ]);
    expect(end).toEqual({ holds: 1, how: 'beaten' });
  });

  it('is won when the captain was told', () => {
    const told = sentence('hold', { ifThen: { sign: { that: 'moves', who: you, what: 'x:left' }, then: 'hold' } });
    const { rows, end } = play(field(told), mine, his);
    expect(rows.slice(3)).toEqual(['2 3 3 3 | 3 1 2 in', '3 1 2 3 | 2 1 2 in', '3 gone 2 in | 1 gone 2 in', '3 gone 1 in | gone gone 1 in']);
    expect(end).toEqual({ holds: 0, how: 'beaten' });
  });

  it('is lost by staying in the middle all day', () => {
    const { rows, end } = play(field(sentence('hold', chase)), (t) => (t === 6 ? act(you, 'loose', 'right') : act(you, 'stand')), his);
    expect(end).toEqual({ holds: 1, how: 'beaten' });
    expect(rows).toHaveLength(7);
  });
});

describe('a first battle with one front', () => {
  const field = (varroc = 'SEE-CDNH') => meet([
    { leader: 'you', at: 'middle', parts: { middle: { captain: 'hannet', code: 'LSE-NCDH', men: 140, nerve: 4, told: 'hold', bank: true }, reserve: { captain: 'varroc', code: varroc, men: 60, nerve: 4, told: 'hold' } } },
    { leader: 'ormec', at: 'middle', parts: { middle: { captain: 'orrel', code: 'SLE-DNCH', men: 160, nerve: 4, told: 'take' }, reserve: { captain: 'senke', code: 'SEI-DCNH', men: 80, nerve: 3, told: 'hold' } } },
  ]);
  const day = (loose: number | null, part: Part, varroc?: string) => {
    const set = field(varroc), seen: string[] = [];
    const r = play(set, (t) => (t === loose ? act(you, 'loose', part) : act(you, 'stand')), (t) => { const a = leader(set.fight, 1); if (a?.verb === 'loose') seen.push(`${t}:${a.about}`); return a; });
    return { ...r, seen };
  };
  it.each([
    ['into the front at breath 2', 2, 'middle', undefined, 1, 7],
    ['round a side at breath 2, with N', 2, 'left', 'SEE-NDCH', 0, 7],
    ['round a side at breath 2, with H', 2, 'left', 'SEE-HDCN', 1, 7],
    ['round a side at breath 2, with C', 2, 'left', undefined, null, 7],
    ['into the front at breath 5', 5, 'middle', undefined, null, 7],
    ['round a side at breath 5', 5, 'left', undefined, 0, 6],
    ['never', null, 'middle', undefined, 0, 7],
  ] as const)('%s', (_, loose, part, varroc, holds, breaths) => {
    const { rows, end, seen } = day(loose, part, varroc);
    expect({ holds: end!.holds, breaths: rows.length, rows, seen }).toMatchObject({ holds, breaths });
  });
  it('goes as the table says when the guard comes round a side at breath 5', () => {
    const { rows } = day(5, 'left');
    const front = rows.map((r) => r.split(' | ').map((s) => s.split(' ')[1]));
    expect(front).toEqual([['4', '4'], ['4', '3'], ['4', '2'], ['4', '1'], ['2', '1'], ['2', 'gone']]);
  });
});
