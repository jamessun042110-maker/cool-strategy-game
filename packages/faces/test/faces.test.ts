import { describe, expect, it } from 'vitest';
import { contrast, palette, shade } from '@holds/cloth';
import type { Bearing, Face } from '@holds/contracts';
import { alike, designs, gestures, glance, portrait, someone, threads } from '../src/index.ts';
import { posture } from '../src/pose.ts';
import { stool } from '../src/things.ts';

const rest: Bearing = { pose: 'still', at: null, tired: 0, hands: null };
const face = (seed: number, more: Partial<Face> = {}): Face => ({ id: `p:${seed}`, name: 'Somebody', they: 'he', seed, age: 34, people: 'n:river', bearing: rest, wears: [], ...more });
const seat = { w: 170, h: 248, venue: 'hall' as const, look: null };
/** Middle of the dark of both eyes, in pixels. The pupils are the last pieces of felt. */
const pupils = (f: Face, o: Partial<Parameters<typeof portrait>[1]> = {}): number[] => portrait(f, { ...seat, ...o }).felt.filter((p) => p.name === 'pupil').map((p) => p.outline.reduce((a, [x]) => a + x, 0) / p.outline.length).sort((a, b) => a - b);

describe('faces', () => {
  it('has fourteen heads, each around a fact of its own', () => {
    expect(designs).toHaveLength(14);
    expect(new Set(designs.map((d) => d.fact)).size).toBe(14);
  });

  it('draws the same person the same way every time', () => {
    expect(portrait(face(5), seat)).toEqual(portrait(face(5), seat));
  });

  it('keeps head, skin, eyes and haircut through a life', () => {
    for (let seed = 0; seed < 28; seed++) for (const they of ['he', 'she'] as const) {
      const [young, old] = [36, 74].map((age) => someone(face(seed, { age, they })));
      expect([old!.design.id, old!.skin, old!.iris, old!.style?.id, old!.beard?.id, old!.dyes]).toEqual([young!.design.id, young!.skin, young!.iris, young!.style?.id, young!.beard?.id, young!.dyes]);
    }
  });

  it('gives no two halves of a face the same width', () => {
    for (let seed = 0; seed < 60; seed++) expect(Math.abs(someone(face(seed)).uneven.side)).toBeGreaterThanOrEqual(0.03);
  });

  it('turns pupils at least four pixels towards whoever is looked at', () => {
    for (const seed of [0, 3, 6, 9, 12]) {
      const at = (look: number): number => { const p = pupils(face(seed, { bearing: { ...rest, pose: 'looking-at', at: 'p:x' } }), { look }); return p.reduce((a, x) => a + x, 0) / p.length; };
      const ahead = pupils(face(seed)), middle = ahead.reduce((a, x) => a + x, 0) / ahead.length;
      expect(at(0.5) - middle).toBeGreaterThan(4);
      expect(middle - at(-0.5)).toBeGreaterThan(4);
    }
  });

  it('shows something of its own in each of the fifteen poses', () => {
    const poses: Bearing['pose'][] = ['still', 'leaning-in', 'eyes-shut', 'looking-at', 'amused', 'jaw-set', 'nodding-fast', 'looking-down', 'looking-at-door', 'slumped', 'laughing', 'face-in-hands', 'turned-away', 'moved-closer', 'hands-busy'];
    const seen = poses.map((pose) => JSON.stringify(portrait(face(4, { bearing: { ...rest, pose } }), { ...seat, venue: 'table', look: pose === 'looking-at' ? 0.4 : null }).felt));
    expect(new Set(seen).size).toBe(poses.length);
  });

  it('has four gestures or more for each of the eight functions, each another picture', () => {
    for (const fn of ['F', 'S', 'E', 'R', 'I', 'T', 'P', 'L']) {
      expect(gestures(fn).length).toBeGreaterThanOrEqual(4);
      expect(new Set(gestures(fn).map((g) => JSON.stringify(g))).size).toBe(gestures(fn).length);
      // The same View gives the same hands, and a person does not always do the same thing.
      const seen = new Set(Array.from({ length: 12 }, (_, i) => JSON.stringify(posture({ ...rest, hands: `gesture.${fn}` }, { venue: 'hall', look: null }, i).hands.lead)));
      expect(seen.size).toBeGreaterThan(1);
    }
  });

  it('sews every pose and posture without a point that is nowhere', () => {
    const habits: Bearing['habit'][] = [undefined, 'square', 'sideways', 'upright', 'set-back', 'good-seat', 'feet-up', 'sleeves-up', 'cup-in-hands'];
    habits.forEach((habit, i) => {
      const f = face(i * 5 + 1, { age: 9 + i * 9, they: i % 2 ? 'she' : 'he', people: (['n:river', 'n:salt', 'n:immery', 'n:walkers', 'n:low-boats', 'n:twice-housed'] as const)[i % 6]!, bearing: { ...rest, tired: (i % 4) as 0, ...(habit && { habit }) }, wears: [{ what: ['cloak', 'keys', 'mourning thread', 'tally cord', 'horse bridle', 'scale coat', 'scar', 'lamp', 'shrine key'][i]!, from: 'p:you' }] });
      const work = portrait(f, { ...seat, venue: i > 4 ? 'table' : i === 3 ? 'road' : 'hall', look: i % 3 === 0 ? null : -0.5 });
      expect(work.stitches.length).toBeGreaterThan(1500);
      expect(work.stitches.every((s) => [s.x1, s.y1, s.x2, s.y2, s.w].every(Number.isFinite))).toBe(true);
      expect(work.felt.every((p) => p.outline.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y)))).toBe(true);
    });
    for (const dark of [true, 'eyes'] as const) expect(portrait(face(3), { ...seat, dark }).stitches.length).toBeLessThan(400);
    expect(stool(170, 248).stitches.length).toBeGreaterThan(200);
  });

  it('shows a cloak you gave, and shows that it is missing', () => {
    const wears = [{ what: 'cloak', from: 'p:you' as const }], thread = (f: Face, venue: 'hall' | 'table' = 'hall'): boolean => portrait(f, { ...seat, venue }).stitches.some((s) => s.thread === palette.saffron);
    expect([thread(face(8, { wears })), thread(face(8)), thread(face(8, { wears }), 'table')]).toEqual([true, false, false]);
  });

  it('gives the hem the same person in a few threads', () => {
    const all = Array.from({ length: 80 }, (_, i) => threads(face(i, { age: 20 + (i % 50), they: i % 2 ? 'she' : 'he', people: i % 3 ? 'n:river' : 'n:salt' })));
    expect(new Set(all.map((t) => t.head)).size).toBe(8);
    expect(all.every((t) => [t.skin, t.hair, t['cloth-a'], t['cloth-b']].every((c) => /^#[0-9a-f]{6}$/i.test(c)))).toBe(true);
  });

  it('gives nobody hair in the colour of their skin, and knows three widths of shoulder', () => {
    const all = Array.from({ length: 300 }, (_, i) => someone(face(i, { they: i % 2 ? 'she' : 'he' })));
    for (const w of all) expect(contrast(palette.hair[w.hair]!, palette.skin[w.skin]!)).toBeGreaterThanOrEqual(1.5);
    for (const [from, to] of [[0.8, 1.01], [1.01, 1.15], [1.15, 1.4]] as const) expect(all.filter((w) => w.build.wide > from && w.build.wide < to).length).toBeGreaterThan(45);
  });

  it('puts the hood up on the road only, with its edge folded over the brow', () => {
    const all = Array.from({ length: 120 }, (_, i) => face(i, { people: 'n:walkers' })), up = all.filter((f) => someone(f, false, true).cover?.kind === 'hood');
    expect(up.length).toBeGreaterThan(20);
    expect(all.some((f) => someone(f).cover?.kind === 'hood')).toBe(false);
    expect(up.every((f) => someone(f).hood)).toBe(true);
    // At seven a table hardly ever has more than two heads covered.
    let many = 0;
    for (let t = 0; t < 100; t++) if (Array.from({ length: 7 }, (_, i) => someone(face(t * 7 + i, { people: 'n:salt' }))).filter((w) => w.cover).length > 2) many++;
    expect(many).toBeLessThan(15);
  });

  it('dresses somebody the same all day, and lays off only what is for outside', () => {
    for (let i = 0; i < 90; i++) {
      const f = face(i * 7, { people: (['n:river', 'n:salt', 'n:immery', 'n:walkers', 'n:low-boats', 'n:twice-housed'] as const)[i % 6]!, age: 20 + (i % 50) }), [out, near] = [someone(f), someone(f, true)];
      expect([near.garment, near.dyes, near.cut, near.cover?.dyes]).toEqual([out.garment, out.dyes, out.cut, out.cover?.dyes]);
      expect(near.hood ?? near.cloak).toBeUndefined();
    }
  });
  it('mends the coats of the Salt Houses again and again, so the oldest are the brightest', () => {
    const patches = (age: number): number => Array.from({ length: 200 }, (_, i) => someone(face(i, { people: 'n:salt', age })).cut?.patches?.length ?? 0).reduce((a, b) => a + b, 0);
    expect(patches(65)).toBeGreaterThan(3 * patches(24));
  });
  it('has several ways to hold the hands for every habit', () => {
    for (const habit of ['square', 'sideways', 'upright', 'set-back', 'good-seat', 'feet-up', 'sleeves-up', 'cup-in-hands'] as const) {
      const ways = new Set(Array.from({ length: 14 }, (_, i) => JSON.stringify(posture({ ...rest, habit }, { venue: 'hall', look: null }, i).hands.lead) + JSON.stringify(posture({ ...rest, habit }, { venue: 'hall', look: null }, i).hands.other)));
      expect(ways.size, habit).toBeGreaterThanOrEqual(3);
    }
  });

  it('knows whom a stranger would mix up', () => {
    expect(alike(face(3), face(17))).toBe(true);
    let pairs = 0, close = 0;
    for (let a = 0; a < 40; a++) for (let b = a + 1; b < 40; b++) if ((a - b) % 14 !== 0) { pairs++; if (alike(face(a * 14 + (a % 14), { age: 20 + a }), face(b * 14 + (b % 14), { age: 20 + b }))) close++; }
    expect(close / pairs).toBeLessThan(0.05);
  });

  it('seats people with different heads so that never more than two hold their hands alike', () => {
    const ways = Array.from({ length: 14 }, (_, i) => JSON.stringify(posture(rest, { venue: 'hall', look: null }, i).hands.lead) + JSON.stringify(posture(rest, { venue: 'hall', look: null }, i).hands.other));
    for (const w of ways) expect(ways.filter((x) => x === w).length).toBeLessThanOrEqual(2);
    expect(new Set(ways).size).toBeGreaterThanOrEqual(8);
  });
  it('lays a thread from the one who looks to the one looked at, and not far above the heads', () => {
    const t = glance(935, 425, 248, 'x'), high = t.flatMap((s) => [s.y1, s.y2]);
    expect(Math.max(...t.map((s) => s.x1))).toBeLessThan(880);
    expect(Math.min(...t.map((s) => s.x2))).toBeLessThan(435);
    // It stays in the picture, or a row could not show it.
    expect(Math.min(...high)).toBeGreaterThan(1);
    expect(Math.max(...high)).toBeLessThan(95);
  });

  it('moves no thread of a coat when somebody blinks', () => {
    for (const seed of [1, 4, 9]) {
      const [open, shut] = [false, true].map((s) => portrait(face(seed), { ...seat, shut: s }).stitches.filter((t) => t.y1 > 200).map((t) => JSON.stringify(t)));
      expect(shut).toEqual(open);
    }
  });
  it('lays hands on the table, and never a coat', () => {
    // The first holds the hands before them, the third keeps them under the table.
    const low = (seed: number): number => portrait(face(seed), { ...seat, over: 22 }).stitches.filter((t) => Math.max(t.y1, t.y2) > seat.h + 4).length;
    expect(low(0)).toBeGreaterThan(40);
    expect(low(2)).toBe(0);
  });
  it('ends in loose threads where nobody has a table, and lets the hands hang there', () => {
    const [plain, loose] = [false, true].map((l) => portrait(face(0), { ...seat, loose: l }).stitches);
    const low = (s: typeof plain): number => s!.filter((t) => t.y1 > seat.h - 8).length;
    expect(low(loose)).toBeLessThan(low(plain) / 2);
    expect(low(loose)).toBeGreaterThan(5);
  });
  it('shows on the road what somebody has from you, and to an absent friend not the player', () => {
    const f = face(4, { wears: [{ what: 'cloak', from: 'p:you' }], bearing: { ...rest, habit: 'sleeves-up' } });
    expect(portrait(f, { ...seat, venue: 'road' }).stitches.some((t) => t.thread === palette.saffron)).toBe(true);
    expect(posture({ ...rest, pose: 'looking-at', at: 'p:x' }, seat, 4).yaw).not.toBe(0);
  });
  it('shows whom somebody serves, at the neck as well as at the wrists', () => {
    const gold = (wears: Face['wears'], from: number, to: number): number => portrait(face(1, { wears }), seat).stitches.filter((t) => [shade(palette.saffron, 12), shade(palette.saffron, -12), shade(palette.saffron, 15)].includes(t.thread) && t.y1 > from && t.y1 <= to).length;
    expect(gold([], 0, 248)).toBe(0);
    expect(gold([{ what: 'cuff 0', from: null }], 0, 180)).toBeGreaterThan(20);
    expect(gold([{ what: 'cuff 0', from: null }], 180, 248)).toBeGreaterThan(20);
  });
  it('knows every word that it says it knows', () => {
    const drawn = (wears: Face['wears']): string => JSON.stringify(portrait(face(1, { people: 'n:none', wears }), { ...seat, venue: 'road' }).stitches), bare = drawn([]);
    // The same list as in packages/contracts/uses/faces.ts, which no test may import.
    const words = ['cloak', 'headcloth', 'knotted-cloth', 'back-cloth', 'keys', 'shrine key', 'lamp', 'tally cord', 'mourning thread', 'scar', 'scale coat', 'horse bridle', 'door-peg', 'reed-whistle', 'cuff 1', 'voyages 2'];
    expect(words.filter((what) => drawn([{ what, from: null }]) === bare)).toEqual([]);
    expect(drawn([{ what: 'a word nobody knows', from: null }])).toBe(bare);
  });
});
