/** Harder means better councils and faster news. It never means a man, a sack or a coin more (PLAN 2.8). And the same world is always the same. */
import { expect } from 'vitest';
import type { KnownPower, State } from '@holds/contracts';
import { proof, RULED, seeds, Stage, YOU } from './stage.ts';

const BIG = { giant: 'w:saltby' } as const;

// PLAN 2.8: it never means free soldiers. Rivals 11: only councils and news get better. The contract on `rivals.level`: from the setup, and missing is easy.
proof('a harder world is dealt with the same places, stores, silver and men, and only written down as harder', () => {
  for (const seed of seeds(3)) for (const big of [{}, BIG]) {
    const deal = (level: 0 | 1 | 2): State => new Stage({ seed, level, ...big }).s, easy = deal(0);
    expect(easy.slices.rivals.level ?? 0).toBe(0);
    for (const level of [1, 2] as const) {
      const hard = deal(level);
      // Court carries the news, and later knows of the setup only what stands here.
      expect(hard.slices.rivals.level).toBe(level);
      expect(hard.slices.land, `level ${level}`).toEqual(easy.slices.land);
      expect(hard.slices.war, `level ${level}`).toEqual(easy.slices.war);
      for (const w of RULED) expect({ ...hard.slices.rivals.powers[w], council: [] }).toEqual({ ...easy.slices.rivals.powers[w], council: [] });
    }
  }
});

// PLAN 3.1: seed and acts make a campaign. Whatever Rivals remembers has to stand in its slice, or a loaded game goes on differently.
proof('a world that was saved and opened again goes on exactly as if nobody had stopped', () => {
  for (const big of [{}, BIG]) {
    const x = new Stage({ seed: 2, ...big }).until(100), again = x.twin().until(400), on = x.until(400);
    expect(on.moves.some((m) => m.at > 100 * 1440 && m.saw.length > 0), 'nobody thought about anything').toBe(true);
    expect(again.k.hash(again.s)).toBe(on.k.hash(on.s));
  }
});

// The contract on `Power.sewn`: thread and house mark are dealt once, and 0 is the player's. The map would be unreadable otherwise.
proof('every ruler keeps their own thread and mark on your map, and the first thread is yours', () => {
  const x = new Stage({ seed: 3 }), look = (): KnownPower[] => x.k.view(x.s, YOU).powers, first = look();
  expect(first.length, 'you have heard of nobody').toBeGreaterThanOrEqual(3);
  expect(first.find((p) => p.id === 'w:you')?.thread).toBe(0);
  expect(first.filter((p) => p.thread === 0)).toHaveLength(1);
  expect(new Set(first.map((p) => `${p.thread} ${p.mark}`)).size).toBe(first.length);
  x.until(400);
  for (const now of look()) { const was = first.find((p) => p.id === now.id); if (was) expect([now.thread, now.mark], now.id).toEqual([was.thread, was.mark]); }
});
