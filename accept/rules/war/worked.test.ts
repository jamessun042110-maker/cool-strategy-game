/** The battles that war.md 14 tells breath by breath. The plan calls them the first tests of War. Whoever turns a number of section 8 changes this table too. */
import { describe, expect } from 'vitest';
import { battle, BIG, by, CALM, drawn, fight, type Day, type Lines, OUR_CAPTAINS, OURS, partOf, proof, type Reign, sarnFord, SMALL, THEIRS, type Word, YOU } from './stage.ts';

const ford = (lines: Lines, ...words: Word[]): Day => fight(drawn(battle(BIG), lines), by(...words));

describe('Sarn Ford', () => {
  // War.md 14, the first table: 1,040 men of yours against 1,200. The last lines come from below the second one.
  proof('is lost in the seventh breath, because the middle saw you ride left and nobody had told it why', () => {
    const day = ford(sarnFord(), 'stand', 'stand', 'stand', 'ride left', 'stand', 'loose right', 'stand');
    expect(day.rows.slice(0, 6)).toEqual(['3 4 4 | 3 3 4', '3 4 4 | 3 3 4', '2 3 3 | 2 2 3', '2 2 3 | 2 1 3', '3 gone 2 | 2 1 2', '2 gone gone | 2 1 2']);
    expect([day.won, day.breaths]).toEqual([THEIRS, 7]);
    const stayed = ford(sarnFord(), 'stand', 'stand', 'stand', 'stand', 'stand', 'loose right', 'stand');
    expect([stayed.won, stayed.breaths], 'not leaving the middle at all does not save it either').toEqual([THEIRS, 7]);
  });

  // War.md 14, the second table. Everything else is as before.
  proof('is held on the same day with one clause more: if my standard goes left, stay where you are', () => {
    const told = { ...CALM, ifThen: { sign: { that: 'moves', who: YOU, what: 'x:left' }, then: 'hold' } } as const;
    const day = ford(sarnFord(told), 'stand', 'stand', 'stand', 'ride left', 'stand', 'loose right', 'stand');
    expect(day.rows.slice(0, 6)).toEqual(['3 4 4 | 3 3 4', '3 4 4 | 3 3 4', '2 3 3 | 2 2 3', '2 3 3 | 2 1 3', '3 1 2 | 2 1 2', '3 gone 2 | 2 gone 1']);
    expect([day.won, day.breaths]).toEqual([OURS, 7]);
  });
});

describe('the first battle, with one front', () => {
  /** A hundred and forty hands on a bank and sixty guards behind them, against a hundred and sixty who come on and eighty who wait. */
  const small = (): Reign => drawn(battle(SMALL), {
    ours: { middle: { men: 140, nerve: 4, code: 'LSE-NCDH', ground: 150 }, reserve: { men: 60, nerve: 4, code: 'SEE-CDHN' } },
    theirs: { middle: { men: 160, nerve: 4, code: 'SLE-DNHC', told: 'take' }, reserve: { men: 80, nerve: 3, code: 'SEI-DCHN' } },
  });
  const at = (breath: number, word: Word): Word[] => [...Array.from({ length: breath - 1 }, (): Word => 'stand'), word];
  const end = (...words: Word[]): string => { const day = fight(small(), by(...words)); return `${day.won ?? 'nobody'} at ${day.breaths}`; };

  // War.md 14, the last table, and under it the nerve of both fronts in its fourth row.
  // Which side a reserve goes round is left to whoever sends it, and the plan does not say which one the enemy takes.
  proof('ends in four ways, depending on when and where you send sixty guards', () => {
    expect(end(...at(2, 'loose middle'))).toBe(`${THEIRS} at 6`);
    expect([end(...at(2, 'loose left')), end(...at(2, 'loose right'))]).toContain(`${THEIRS} at 6`);
    expect(end(...at(5, 'loose middle'))).toBe('nobody at 7');
    expect(end(...at(5, 'loose left'))).toBe(`${OURS} at 6`);
    expect(end()).toBe(`${OURS} at 7`);
    expect(fight(small(), by(...at(5, 'loose left'))).rows.slice(0, 5)).toEqual(['4 | 4', '4 | 3', '4 | 2', '4 | 1', '2 | 1']);
  });

  // War.md 17, 1: help that comes does not end the day by coming. War.md 8, step 7: nobody is beaten as long as it is on its way.
  // The front goes in the second breath. Whoever takes its place may be drawn there at once, and is there when the third is fought.
  proof('is not over while a reserve is on its way to a front that has just gone', () => {
    const r = drawn(battle(SMALL), {
      ours: { middle: { men: 100, nerve: 2 }, reserve: { men: 60, nerve: 5 } }, theirs: { middle: { men: 400, nerve: 5, told: 'take' }, reserve: { men: 60, nerve: 5 } },
    });
    const front: unknown[] = [], day = fight(r, by('stand', 'loose middle'), () => { const p = r.war.field && partOf(r, OURS, 'middle'); front.push(p && [p.captain, p.state, p.nerve > 0]); });
    expect(day.rows[0]).toMatch(/^2 /);
    expect(day.rows[1], 'whoever began the day there').toMatch(/^gone /);
    expect(day.breaths).toBeGreaterThan(2);
    expect(front[2]).toEqual([OUR_CAPTAINS.reserve, 'line', true]);
  });
});
