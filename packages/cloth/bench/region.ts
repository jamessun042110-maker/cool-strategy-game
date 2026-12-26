/** A country made up for the bench, until Land's is there: 48 places, a river, a coast, a ridge, ten rulers. */
import type { Claim, KnownPlace, KnownPower, PlaceId, PowerId, Road, View } from '@holds/contracts';
import { view as night } from '@holds/contracts/canned/night-map';
import { hand } from '../src/chance.ts';
import { marks, type Ground } from '@holds/cloth';

const DAY = 1440;
export function country(seed: string, ground: Ground = 'ox-red', now = 400 * DAY): View {
  const h = hand(seed), places: KnownPlace[] = [];
  const told = <T,>(value: T, sure = 0.5): Claim<T> => ({ value, saidBy: 'p:nessit', asOf: now - Math.floor(h() ** 3 * 260) * DAY, how: h() < sure ? 'saw' : 'told' });
  const add = (kind: KnownPlace['kind'], x: number, y: number, households: number) => {
    if (places.some((p) => Math.hypot(p.x - x, p.y - y) < 74) || x < 20 || x > 1080 || y < 20 || y > 860) return null;
    const id: PlaceId = `l:${seed}-${places.length}`;
    places.push({
      id, name: id, kind, people: `n:${1 + Math.floor(h() * 4)}`, x: Math.round(x), y: Math.round(y), whose: told(null), proven: h() < 0.5, garrisoned: told(h() < 0.3),
      households: told(Math.round(households)), wall: told(h() < 0.35 ? 1 : h() < 0.25 ? 2 : 0), works: null, holder: null, voice: null,
    });
    return places[places.length - 1]!;
  };
  const river: KnownPlace[] = [], coast: KnownPlace[] = [], pass: KnownPlace[] = [];
  let x = 420 + h() * 200;
  for (let i = 0; i < 8; i++) { x += (h() - 0.45) * 150; const p = add('town', x, 90 + i * 96, i === 7 ? 2300 : 300 + h() * 600); if (p) river.push(p); }
  for (let i = 0; i < 5; i++) { const p = add('harbour', 90 + i * 235 + h() * 60, 800 + h() * 50, 400 + h() * 900); if (p) coast.push(p); }
  for (let i = 0; i < 3; i++) { const p = add('town', 160 + i * 380 + h() * 60, 280 + h() * 30, 200); if (p) pass.push(p); }
  for (let i = 0; i < 400 && places.length < 48; i++) add((['camp', 'town', 'town', 'fort', 'shrine', 'town'] as const)[places.length % 6]!, 20 + h() * 1060, 20 + h() * 760, 80 + h() ** 2 * 900);

  const roads: Road[] = [], links = new Map<PlaceId, number>();
  const join = (a: KnownPlace, b: KnownPlace, kind: Road['kind']) => {
    if (roads.some((r) => (r.a === a.id && r.b === b.id) || (r.a === b.id && r.b === a.id))) return;
    const d = Math.max(1, Math.round(Math.hypot(a.x - b.x, a.y - b.y) / 100));
    roads.push({ id: `r:${roads.length}`, a: a.id, b: b.id, kind, days: { summer: d, winter: kind === 'pass' || kind === 'coast' ? null : d } });
    for (const p of [a, b]) links.set(p.id, (links.get(p.id) ?? 0) + 1);
  };
  river.slice(1).forEach((b, i) => join(river[i]!, b, 'river'));
  coast.slice(1).forEach((b, i) => join(coast[i]!, b, 'coast'));
  const pairs = places.flatMap((a, i) => places.slice(i + 1).map((b) => ({ a, b, d: Math.hypot(a.x - b.x, a.y - b.y) }))).sort((p, q) => p.d - q.d);
  for (const { a, b, d } of pairs) {
    if (d > 260 || places.some((c) => c !== a && c !== b && Math.hypot(c.x - (a.x + b.x) / 2, c.y - (a.y + b.y) / 2) < d / 2)) continue;
    if ((a.y - 240) * (b.y - 240) < 0) { if (pass.includes(a) || pass.includes(b)) join(a, b, 'pass'); continue; }
    join(a, b, h() < 0.6 ? 'road' : 'track');
  }

  const powers: KnownPower[] = Array.from({ length: 9 }, (_, i) => ({ id: i === 0 ? 'w:you' : `w:${i}`, name: `${i}`, head: null, thread: i, mark: marks[(i + 1) % 10]! }));
  const heart = powers.map((_, i) => (i === 0 ? river[4]! : places[Math.floor(h() * places.length)]!));
  for (const p of places) {
    let best: { id: PowerId; d: number } | null = null;
    heart.forEach((q, i) => { const d = Math.hypot(p.x - q.x, p.y - q.y) / (i === 1 || i === 2 ? 1.5 : 1); if (!best || d < best.d) best = { id: powers[i]!.id, d }; });
    p.whose = { ...p.whose, value: h() < 0.12 ? null : best!.id };
  }
  return {
    ...night, now, at: heart[0]!.id, date: { year: 2, season: 'summer', month: 5, day: 11 }, look: { ground, scale: 0, root: 110 }, matters: [], places, roads, powers,
    bands: [
      { id: 'b:1', whose: 'w:you', men: told(180), at: { ...told(heart[0]!.id), how: 'saw', asOf: now } },
      { id: 'b:2', whose: 'w:1', men: told(420), at: { ...told(heart[1]!.id), how: 'told', asOf: now } },
    ],
  };
}
