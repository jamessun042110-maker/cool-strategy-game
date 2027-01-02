/**
 * The sentence on the card of the Rivals, measured over many worlds of eight years in which you sit at home and do nothing.
 * HOLDS_PROVE=rivals HOLDS_WORLDS=100 npx vitest run accept/rules/rivals/done.test.ts
 *
 * As soon as Land and War are built, the worlds are those of the real game. Until then they are the small country of the stage, and what is measured
 * there says little about balance: the stand-ins know none of the ties that make a large realm fall apart again.
 */
import { expect } from 'vitest';
import type { Goal, PowerId } from '@holds/contracts';
import { isStub } from '@holds/robots';
import { causes, count, holderNow, names, once, proof, seeds, Stage, TRUTH as asks, wills, YOU } from './stage.ts';

const N = Number(process.env['HOLDS_WORLDS'] ?? 6), YEARS = 8, REAL = !isStub('land') && !isStub('war'), TIME = Math.max(60_000, N * 15_000);


/** What is kept of a world. The world itself is thrown away, or a hundred of them would fill the memory. */
interface Lived {
  /** Out of how many places the largest power has how many, and how often a place has gone from one ruler to another. */
  places: number; largest: number; moved: number;
  did: number; refused: string[]; unsaid: string[]; peeped: string[];
  leagues: { made: number; ended: number; odd: string[] };
  /** Rulers you have heard of on two days or more, and who have reached for what they want. */
  faces: PowerId[];
}
function looked(x: Stage): Lived {
  const { rivals, land, mind } = x.s.slices, held = Object.values(land.places), sizes = Object.keys(rivals.powers).map((w) => count(held, (p) => p.answersTo === w));
  const deeds = x.acts.map(({ a }) => a).filter((a) => x.rulers.has(a.by)), made = x.facts('league.made'), ended = x.facts('league.ended');
  /** A place, or whoever counts there. */
  const reaches = (w: PowerId, want: Goal | undefined): boolean => {
    const what = want?.what ?? null, there = what?.startsWith('l:') ? [holderNow(x, what as `l:${string}`), land.places[what as `l:${string}`]?.voice ?? null] : [];
    return what !== null && wills(x, w).some((y) => names(y, what, ...there));
  };
  const yours = [...x.all.values()].filter((f) => f.at >= 0 && x.known.has(`${YOU} ${f.id}`));
  const heardOf = (w: PowerId): number => new Set(yours.filter((f) => x.about(f).has(w)).map((f) => Math.floor(f.at / 1440))).size;
  return {
    places: held.length, largest: Math.max(...sizes), moved: count(x.facts('place.joined', 'place.left'), (f) => f.at > 0),
    did: deeds.length, refused: x.refused.filter((f) => f.by && x.rulers.has(f.by)).map((f) => `${f.by} ${f.act?.verb}: ${f.because?.[0].line}`),
    unsaid: [...deeds.filter((a) => !a.cause?.length).map((a) => `${a.by} ${a.verb}`),
      ...x.moves.flatMap((m) => m.unheard).filter((u) => x.rulers.has(u.by)).map((u) => `${u.by} ${u.id}`)],
    peeped: [...x.moves.flatMap((m) => m.asked).map((a) => a.what), ...x.moves.flatMap((m) => m.saw).filter((p) => !x.rulers.has(p))],
    leagues: { made: made.length, ended: ended.length, odd: [
      ...made.filter((f) => !(f.by ?? f.act?.by) || causes(x, f).length === 0 || f.data.until <= f.at).map((f) => `made on day ${Math.floor(f.at / 1440)}`),
      ...ended.filter((e) => causes(x, e).length === 0 || !made.some((f) => f.id === e.data.league))
        .map((e) => `ended on day ${Math.floor(e.at / 1440)} by ${e.data.how}`),
    ] },
    faces: (Object.keys(rivals.powers) as PowerId[]).filter((w) => {
      const head = x.head(w);
      return head !== null && head !== YOU && heardOf(w) >= 2 && reaches(w, mind.cards[head]?.want);
    }),
  };
}
const lived = once((seed: number) => looked(new Stage({ seed, asks, ...(REAL ? { game: true as const } : {}) }).until(YEARS * 360)));
const under = once((seed: number) => looked(new Stage({ seed, asks, giant: 'w:saltby' }).until(YEARS * 360)));

// PLAN, card 16, the second part: nobody swallows the map by year eight, but for 15 per cent of worlds at most.
proof(`by year eight one power has swallowed the map in no more than 15 per cent of ${N} worlds`, () => {
  // The plan does not say what it is to swallow a map. Here: more than half of it, and in the small country, where every place is next door, three quarters.
  const all = seeds(N).map((seed) => ({ seed, ...lived(seed) })), swallowed = all.filter((l) => (REAL ? 2 * l.largest > l.places : 4 * l.largest >= 3 * l.places));
  // If it is 15 per cent in truth, a handful of worlds will show more by chance, but only one time in twenty more than this.
  const most = Math.floor(0.15 * N + 1.65 * Math.sqrt(0.15 * 0.85 * N));
  expect(all.reduce((n, l) => n + l.moved, 0), 'no place has changed hands anywhere, so nobody could have swallowed anything').toBeGreaterThan(0);
  expect(swallowed.length, swallowed.map((l) => `world ${l.seed}: ${l.largest} of ${l.places}`).join(', ')).toBeLessThanOrEqual(most);
}, TIME);

// PLAN, card 16: they use only View and Act.
proof('in all these years no ruler looks through any eyes but their own, or does anything without a form and a reason', () => {
  const all = seeds(N).map(lived), did = all.reduce((n, l) => n + l.did, 0), refused = all.flatMap((l) => l.refused);
  expect(did).toBeGreaterThan(0);
  // One in twenty may be overtaken by something else that happened in the same minute.
  expect(refused.length, [...new Set(refused)].slice(0, 10).join('; ')).toBeLessThanOrEqual(Math.max(N, Math.floor(did / 20)));
  expect([...new Set(all.flatMap((l) => l.unsaid))]).toEqual([]);
  expect([...new Set(all.flatMap((l) => l.peeped))]).toEqual([]);
}, TIME);

// PLAN, card 16: there are reasons on record for every league and its end. Rivals 13: one to three in twenty years, so a few worlds may well have none.
proof('leagues form and break, and each time it is on record why', () => {
  const all = [...seeds(N).map(lived), ...(REAL ? [] : seeds(Math.min(N, 4)).map(under))].map((l) => l.leagues);
  expect(all.flatMap((l) => l.odd)).toEqual([]);
  if (REAL && N * YEARS < 160) return;
  expect(all.reduce((n, l) => n + l.made, 0), 'nobody has ever called one').toBeGreaterThan(0);
  expect(all.reduce((n, l) => n + l.ended, 0), 'none has ever broken').toBeGreaterThan(0);
}, TIME);

// PLAN, card 16: one rival at least can be described as a person. Only players can say that. What can be counted is whether there would be anything to
// describe: deeds, and a wish behind them.
proof('in most worlds there is a ruler of whom you have heard more than once, and who went after what they wanted', () => {
  expect(2 * count(seeds(N).map(lived), (l) => l.faces.length > 0), 'you could say nothing about anybody').toBeGreaterThan(N);
}, TIME);
