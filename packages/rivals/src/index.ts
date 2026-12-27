import type { Make } from '@holds/contracts';
import { join, nothing, type Half } from './half.ts';
import { league } from './league/index.ts';
import { plan, see } from './plan/index.ts';

const LEAGUES = /^(?:league|heir|claim)\./;

/** Both halves as one system. In the deal the plan goes first, because it makes the powers. Afterwards the league does, so that whoever plans has a head. */
export const rulers = (halves: { plan: Half; league: Half } = { plan, league }): Make<'rivals'> => () => ({
  system: {
    owns: 'rivals',
    begin(setup, c, cast) {
      const first = halves.plan.begin?.(setup, c, cast);
      return join(c, [first, halves.league.begin?.(setup, c, [...cast, ...(first?.cast ?? [])])]);
    },
    due: (d, c) => (LEAGUES.test(d.what) ? halves.league : halves.plan).due?.(d, c) ?? nothing(c),
    hear: (f, c) => join(c, [halves.league.hear?.(f, c), halves.plan.hear?.(f, c)]),
    news: (who, h, c) => join(c, [halves.league.news?.(who, h, c), halves.plan.news?.(who, h, c)]),
    see,
  },
});

/** Rivals's part of the game. Null until the real one exists: packages/whole then takes the stub. */
export const make: Make<'rivals'> | null = null;
