/** Players that are programs, and what it takes to let them play. Each player is an `Author` in a file of its own in players/. */
import { readdirSync } from 'node:fs';
import type { Player } from './player.ts';

export type { Player, Robot } from './player.ts';
export * from './campaign.ts';
export * from './score.ts';
export { apart, CHANGES, follow, twins, type Change, type Twin } from './twins.ts';
export { isStub, RULES, TEAM, teamIn, teamOf, Watch, type Broken, type Rule } from './watch.ts';

/** Nobody keeps a list: whatever lies in players/ plays. */
export async function players(): Promise<Player[]> {
  const files = readdirSync(new URL('./players/', import.meta.url)).filter((f) => f.endsWith('.ts')).sort();
  return Promise.all(files.map(async (f) => {
    const { player } = (await import(/* @vite-ignore */ new URL(`./players/${f}`, import.meta.url).href)) as { player?: Player };
    if (player?.id !== f.slice(0, -'.ts'.length)) throw new Error(`players/${f} must export a player whose id is "${f.slice(0, -'.ts'.length)}".`);
    return player;
  }));
}
export async function playerCalled(id: string): Promise<Player> {
  const all = await players(), found = all.find((p) => p.id === id);
  if (!found) throw new Error(`No player is called "${id}". There are: ${all.map((p) => p.id).join(', ')}.`);
  return found;
}
