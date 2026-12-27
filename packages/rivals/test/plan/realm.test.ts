import { describe, expect, it } from 'vitest';
import type { PowerId } from '@holds/contracts';
import { HEAD, NEIGHBOUR, withRulers, World, YOU } from '../play.ts';

describe('the powers of the deal', () => {
  const w = new World(withRulers());
  it('are one for each head, with a seat, a council that Court has made, and names on the map', () => {
    const power = w.s.slices.rivals.powers[NEIGHBOUR]!;
    expect(power).toMatchObject({ head: HEAD, seat: 'l:grey-stairs' });
    expect(power.council.length).toBeGreaterThanOrEqual(2);
    for (const who of power.council) expect(w.s.slices.court.people[who]?.home).toBe(power.seat);
    expect(w.s.slices.rivals.powers['w:you']!.council).toEqual([]);
  });
  it('have better councils if the player asked for that, and nothing else', () => {
    const more = new World(withRulers(), 1, 2), size = (x: World): number => x.s.slices.rivals.powers[NEIGHBOUR]!.council.length;
    expect(size(more)).toBe(size(w) + 2);
    expect(more.s.slices.war.bands).toEqual(w.s.slices.war.bands);
  });
  it('wear a thread and a mark of their own, and the player wears the first', () => {
    const { powers } = w.view();
    expect(powers.find((p) => p.head === YOU)!.thread).toBe(0);
    expect(new Set(powers.map((p) => p.mark)).size).toBe(powers.length);
    expect(powers.filter((p) => p.head !== YOU).every((p) => p.thread >= 1)).toBe(true);
  });
});

it('the dead rule on in the minds of those who have not heard of it', () => {
  const w = new World(withRulers()), at = 'l:grey-stairs' as const, { now } = w;
  const here = ['p:captain-grey-stairs'] as const;
  const died = { id: 'f:test-death' as const, kind: 'person.died' as const, at: now, where: at, by: null, who: [HEAD], act: null, charges: [], cause: [], seenBy: [...here], data: { of: 'age' as const } };
  w.s.facts[died.id] = died;
  (w.s.about[HEAD] ??= []).push(died.id);
  w.s.slices.court.people[HEAD]!.dead = now;
  const ruler = (who: typeof YOU): string | null => w.view(who).powers.find((p) => p.id === (NEIGHBOUR as PowerId))!.head;
  expect(ruler(YOU)).toBe(HEAD);
  expect(ruler(here[0])).toBeNull();
});
