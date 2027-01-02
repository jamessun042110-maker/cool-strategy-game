/**
 * PLAN.md card 15, measured over many fields: the smaller side wins 20 to 33 in a hundred of what is decided, for reasons with a name, no standing plan
 * wins everywhere, and whoever has lost can be told why. Every field has other people, other nerves and other ground. HOLDS_WORLDS=600 asks for more of them.
 * Near a limit a hundred fields prove nothing, so every limit is widened by two standard errors, and grows sharp by itself when there are more fields.
 */
import { describe, expect } from 'vitest';
import type { Code, Fact, FactOf, NerveWhy } from '@holds/contracts';
import {
  anyPlan, battle, BIG, by, dice, drawn, fight, likeThem, type Lines, made, OURS, PARTS_OF_A_LINE, proof, type Reign, type Rolls, sideOf, SMALL, THEIRS, type Word,
} from './stage.ts';

const WORLDS = Math.max(10, Number(process.env['HOLDS_WORLDS'] ?? 120)), LONG = Math.max(60_000, WORLDS * 600);
/** Two standard errors of a share of so many, in per cent. */
const slack = (share: number, of: number): number => 200 * Math.sqrt((share * (100 - share)) / 10_000 / Math.max(1, of));
const percent = (n: number, of: number): number => (100 * n) / Math.max(1, of);
const field = (hosts: typeof BIG, lines: Lines): Reign => drawn(battle(hosts, { watched: false }), lines);

// ------------------------------------------------------------------ two thousand men against 2,100 to 3,200

interface Past { won: string | null; light: string; whys: NerveWhy[]; mine: { gone: string[]; known: string[] } }
/** What may be otherwise in the same fields: how many men the heavier side has, and one code for everybody. */
interface Change { many?: number; code?: Code }
/** You lead the lighter side in every second field, and the heavier one in the others. */
const fought = ({ many: men, code }: Change = {}): Past[] => Array.from({ length: WORLDS }, (_, i): Past => {
  const d = dice(1000 + i), few = 2000, many = men ?? d.int(2100, 3200, 'men'), light = i % 2 === 0 ? OURS : THEIRS, lost: FactOf<'nerve.lost'>[] = [];
  const lines = { ours: anyPlan(d, light === OURS ? few : many, 'ours'), theirs: anyPlan(d, light === OURS ? many : few, 'theirs') };
  if (code) for (const side of Object.values(lines)) for (const x of Object.values(side)) x.code = code;
  const r = field(BIG, lines);
  const me = sideOf(r.war.field!, OURS), { people } = r.s.slices.court, heavy = light === OURS ? 1 - me : me, gone = new Set<string>();
  const day = fight(r, likeThem(), (_breath, facts: Fact[]) => {
    lost.push(...made(facts, 'nerve.lost'));
    const now = r.war.field;
    if (now) for (const x of PARTS_OF_A_LINE) if (now.parts[me][x].state === 'broken') gone.add(x);
  });
  /** Somebody of yours was there, and has a line to say about it. */
  const told = lost.filter((f) => f.data.side === me && (f.because?.[0].line ?? '') !== '' && f.seenBy.some((p) => ['l:thin-acre', 'l:two-ovens'].includes(people[p]?.home ?? '')));
  return { won: day.won, light, whys: lost.filter((f) => f.data.side === heavy).map((f) => f.data.why), mine: { gone: [...gone], known: told.map((f) => f.data.part) } };
});
let past: Past[] | null = null;
const fields = (): Past[] => (past ??= fought());

describe('two thousand men against 1.05 to 1.6 times as many', () => {
  // PLAN.md card 15, war.md 16, the first row and the third: that nobody wins is the exception.
  proof('win 20 to 33 in a hundred of the fields that anybody wins, and that is most of them', () => {
    const decided = fields().filter((x) => x.won), share = percent(decided.filter((x) => x.won === x.light).length, decided.length);
    expect(share, `${decided.length} decided fields`).toBeGreaterThanOrEqual(20 - slack(20, decided.length));
    expect(share, `${decided.length} decided fields`).toBeLessThanOrEqual(33 + slack(33, decided.length));
    expect(percent(WORLDS - decided.length, WORLDS), 'days after which nobody holds the field').toBeLessThanOrEqual(25 + slack(25, WORLDS));
  }, LONG);

  // PLAN.md 2.10 and card 15, war.md 16, the second row: more than weight and even fights was needed to beat the heavier side.
  proof('win for a reason that somebody can name', () => {
    const upsets = fields().filter((x) => x.won === x.light), named = upsets.filter((x) => x.whys.some((why) => why !== 'outweighed' && why !== 'even-fight'));
    expect(upsets.length).toBeGreaterThan(0);
    expect(percent(named.length, upsets.length), `${upsets.length} times`).toBeGreaterThanOrEqual(90 - slack(90, upsets.length));
  }, LONG);

  // PLAN.md card 15, and war.md 8, the last sentence but one: ask why a part went, and one of yours tells you a reason.
  proof('can always be told by one of their own why a part of their line went', () => {
    const beaten = fields().filter((x) => x.won === THEIRS && x.mine.gone.length > 0);
    expect(beaten.length).toBeGreaterThan(0);
    for (const x of beaten) for (const part of x.mine.gone) expect(x.mine.known, `the ${part} went`).toContain(part);
  }, LONG);
});

describe('the same two thousand', () => {
  // War.md 16, the first row, its second half: skill and luck of the ground do not make up for everything.
  proof('win less than one field in ten against twice as many', () => {
    const decided = fought({ many: 4000 }).filter((x) => x.won), share = percent(decided.filter((x) => x.won === x.light).length, decided.length);
    expect(decided.length).toBeGreaterThan(WORLDS / 2);
    expect(share, `${decided.length} decided fields`).toBeLessThanOrEqual(10 + slack(10, decided.length));
  }, LONG);

  // War.md 16, the row of the mild person, who is the one in packages/stubs/src/mind.ts. Men, ground, nerve and sentences stay as they were, and only the captains are others.
  proof('and those before them would have ended every third day differently, if all their captains were one and the same mild person', () => {
    const mild = fought({ code: 'SEI-NHCD' }), others = fields().filter((x, i) => x.won !== mild[i]!.won);
    expect(percent(others.length, WORLDS), `${others.length} of ${WORLDS} days`).toBeGreaterThanOrEqual(35 - slack(35, WORLDS));
  }, LONG);
});

// ------------------------------------------------------------------ habits

type Habit = () => (breath: number, r: Reign) => Word;
const never: Habit = () => by(), early: Habit = () => by('stand', 'loose middle');

describe('two hundred men against 210 to 320 who come on, on one front', () => {
  const spent = (r: Reign): boolean => r.war.field!.parts[sideOf(r.war.field!, THEIRS)].reserve.state === 'spent';
  /** The habits that war.md 16 and VERDICTS.md 28 name, for whoever is outnumbered. */
  const HABITS: Record<string, Habit> = {
    'to wait': never, 'the reserve into the front at once': early, 'the reserve round a side at once': () => by('stand', 'loose left'),
    'to wait for theirs and then go round a side': () => { let sent = false; return (_breath, r) => { if (sent || !spent(r)) return 'stand'; sent = true; return 'loose left'; }; },
  };
  const wins = (habit: Habit, ground: number): number => percent(Array.from({ length: WORLDS }, (_, i) => {
    const d = dice(20_000 + i), men = d.int(210, 320, 'men'), both = ['middle', 'reserve'] as const, ours = anyPlan(d, 200, 'ours', both), theirs = anyPlan(d, men, 'theirs', both);
    ours.middle = { ...ours.middle!, ground, told: 'hold' };
    theirs.middle = { ...theirs.middle!, ground: 125, told: 'take' };
    return fight(field(SMALL, { ours, theirs }), habit()).won === OURS;
  }).filter(Boolean).length, WORLDS);

  // War.md 16, the row of the best standing plan: none over 45 on flat ground, none over 65 dug in.
  proof('have no habit that wins them half of their battles, nor two thirds on a bank', () => {
    for (const [name, habit] of Object.entries(HABITS)) {
      expect(wins(habit, 125), `${name}, on flat ground`).toBeLessThanOrEqual(45 + slack(45, WORLDS));
      expect(wins(habit, 150), `${name}, on a bank`).toBeLessThanOrEqual(65 + slack(65, WORLDS));
    }
  }, LONG);
});

describe('a plan that has won once', () => {
  type Shape = [middle: number, reserve: number, left: 'take' | 'hold', centre: 'take' | 'hold', right: 'take' | 'hold'];
  /** War.md 16 calls the third the strongest. The last two hold back only one man in ten. */
  const SHAPES: Record<string, Shape> = {
    'all hold': [30, 20, 'hold', 'hold', 'hold'], 'all go forward': [30, 20, 'take', 'take', 'take'], 'the middle holds and the sides go': [40, 20, 'take', 'hold', 'take'],
    'the middle goes and the sides hold': [40, 20, 'hold', 'take', 'hold'],
    'the sides go, and few stay behind': [30, 10, 'take', 'hold', 'take'], 'half of them go in the middle': [50, 10, 'hold', 'take', 'hold'],
  };
  /** The plan is the same everywhere. Who carries it out is not. */
  const people = (d: Rolls, whose: string, [middle, reserve, left, centre, right]: Shape): Lines['ours'] => {
    const lines = anyPlan(d, 2000, whose), side = 10 * (100 - middle - reserve), men = { left: side, middle: 20 * middle, right: side, reserve: 20 * reserve };
    for (const x of PARTS_OF_A_LINE) lines[x] = { ...lines[x]!, men: men[x], told: x === 'left' ? left : x === 'middle' ? centre : x === 'right' ? right : 'hold' };
    return lines;
  };

  // PLAN.md card 15, war.md 16: whatever plan it is, with equal numbers there is another before which it wins no more often than it loses.
  proof('does not win against every other', () => {
    const each = Math.max(10, Math.floor(WORLDS / 4)), always: string[] = [];
    for (const name of Object.keys(SHAPES).slice(0, 4)) for (const habit of [never, early]) {
      const beatsAll = Object.values(SHAPES).every((other) => {
        let score = 0;
        for (let i = 0; i < each; i++) {
          const d = dice(40_000 + i), { won } = fight(field(BIG, { ours: people(d, 'ours', SHAPES[name]!), theirs: people(d, 'theirs', other) }), habit());
          score += won === OURS ? 1 : won === THEIRS ? -1 : 0;
        }
        return score > 0;
      });
      if (beatsAll) always.push(`${name}, the reserve ${habit === never ? 'kept' : 'sent at once'}`);
    }
    expect(always).toEqual([]);
  }, LONG);
});
