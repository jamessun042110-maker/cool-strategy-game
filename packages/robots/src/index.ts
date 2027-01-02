/** Players that are programs, and what it takes to let them play. Each player is an `Author` in a file of its own in players/. */
export type { Player, Robot } from './player.ts';
export * from './campaign.ts';
export * from './score.ts';
export { apart, CHANGES, follow, later, other, twins, type Change, type Twin } from './twins.ts';
export { isStub, RULES, TEAM, teamIn, teamOf, Watch, type Broken, type Rule } from './watch.ts';
export { canPlay, FIXED, playerCalled, players, WAYS } from './roster.ts';
export { stepOf, type Step } from './copy.ts';
export { Look, Memory } from './look.ts';
export { both, inTurn, plays, type Habit } from './habit.ts';
export { Acquaintance } from './people.ts';
export { tend } from './skills.ts';
export { byRules, child, inWords, random, type Rule as BredRule } from './rules.ts';
export { rewinds } from './rewind.ts';
