/** Nothing is done except by an act, whoever does it. Here it is checked that rivals pay what the player pays, and that each of their acts says why. */
import { expect } from 'vitest';
import type { Act, FactKind, PowerId } from '@holds/contracts';
import { attacks, blows, causes, dies, fond, isHarm, names, once, proof, rulerAt, RULED, seeds, Stage } from './stage.ts';

const worlds = [...seeds(3).map((seed) => ({ seed, level: 0 as const })), { seed: 4, level: 2 as const }];
const lived = once((i: number) => new Stage({ ...worlds[i]!, says: fond('arms') }).until(720));
const all = (): Stage[] => worlds.map((_, i) => lived(i));
/** What the rulers themselves have done. */
const deeds = (x: Stage): Act[] => x.acts.map(({ a }) => a).filter((a) => x.rulers.has(a.by));
const called = (a: Act | null): string => `${a?.by} ${a?.verb} ${a?.say?.aim ?? ''} ${a?.about ?? ''}`;

// PLAN 2.8: they can do nothing you cannot. PLAN 3.4, item 6: only what a form covers may be done. Everything else comes back as `cannot`.
proof('whatever a ruler does stands in the list of what they could do', () => {
  for (const x of all()) {
    const no = x.refused.filter((f) => f.by && x.rulers.has(f.by));
    expect(deeds(x).length, 'no ruler has done anything in two years').toBeGreaterThan(0);
    // One in twenty may be overtaken by something else that happened in the same minute.
    expect(no.length, no.map((f) => `${called(f.act)}: ${f.because?.[0].line}`).join('; ')).toBeLessThanOrEqual(Math.max(1, Math.floor(deeds(x).length / 20)));
  }
});

// PLAN 3.1: they have the player's verbs, and the player moves no captain but by telling him. Rivals 11, step 6: `order` to those who must carry it.
// War 3: men march for a call or for an order. A ruler may ride at their head.
proof('no band goes out to hurt anybody unless its ruler has said so aloud, or leads it', () => {
  const hits = all().flatMap((x) => blows(x).map((b) => ({ x, b })));
  expect(hits.length, 'nobody has attacked anybody in eight years').toBeGreaterThan(0);
  for (const { x, b } of hits) {
    const said = causes(x, b.from).filter((f) => f.kind === 'order.given' || f.kind === 'war.called').map((f) => f.by);
    const from = [b.from.act?.by, ...said].map((p) => (p ? x.rulers.get(p) : undefined));
    expect(from, `men of ${b.by} came to ${b.where} on day ${Math.floor(b.at / 1440)}, and nobody had sent them`).toContain(b.by);
  }
  const moved = all().flatMap((x) => x.acts.filter(({ a }) => !x.rulers.has(a.by) && a.verb !== 'show' && (isHarm(a) || (a.say?.means.bands.length ?? 0) > 0)));
  expect(moved.map(({ a }) => called(a)), 'Rivals has moved captains by itself').toEqual([]);
});

// Rivals 11, step 7: the sentence goes into `plans`, and what is seen of it later comes from there. A league is a plan that its members share.
proof('whatever a ruler sends men for has stood among their plans before', () => {
  const sent = all().flatMap((x) => RULED.flatMap((w) => attacks(x, w).map((o) => ({ x, w, ...o }))));
  expect(sent.length, 'nobody was ever sent out').toBeGreaterThan(0);
  for (const { x, w, a, m } of sent) {
    if (x.facts('league.made').some((f) => f.at <= m.at)) continue;
    const planned = x.moves.some((y) => y.at <= m.at && (y.plans[w] ?? []).some((p) => p.aim === a.say!.aim && names(p, a.about, a.say!.about, a.say!.at)));
    expect(planned, `${called(a)} on day ${Math.floor(m.at / 1440)}, and no plan of ${w} had said so`).toBe(true);
  }
});

// The contract on `Act.cause`: the reason somebody had, which only the leader may leave out. PLAN 2.10: every result can be traced back.
proof('every act of a ruler names something that has happened, and that they had heard of by then', () => {
  for (const x of all()) {
    expect(deeds(x).length).toBeGreaterThan(0);
    expect(deeds(x).filter((a) => !a.cause?.length).map(called)).toEqual([]);
    expect(deeds(x).flatMap((a) => a.cause!.filter((id) => !x.all.has(id)))).toEqual([]);
    expect(x.moves.flatMap((m) => m.unheard).filter((u) => x.rulers.has(u.by)), 'moved by news that had not come yet').toEqual([]);
  }
});

// The contract on `FactBase.cause`: nothing that a rival does is on the short list of things without one. On `Emits`: six kinds.
proof('whatever Rivals says has happened has a cause, and is of a kind that Rivals may say', () => {
  const kinds: readonly FactKind[] = ['ruler.named', 'claim.made', 'league.made', 'league.ended', 'office', 'sign'];
  const made = all().flatMap((x) => x.moves.filter((m) => m.on !== 'begin').flatMap((m) => m.facts));
  expect(made.length, 'two years without one fact').toBeGreaterThan(0);
  expect(made.filter((f) => f.cause.length === 0).map((f) => f.kind)).toEqual([]);
  expect(made.filter((f) => !kinds.includes(f.kind)).map((f) => f.kind)).toEqual([]);
});

// PLAN 3.4: each system changes its own slice alone, and every number is whole. In such a world the kernel stops whoever breaks that, with their name.
proof('no ruler reaches into what belongs to somebody else, in war and mourning either', () => {
  const x = new Stage({ seed: 2, giant: 'w:saltby', says: fond('arms'), watched: true }), dead: PowerId = 'w:kettle';
  dies(x.s, 60, rulerAt(dead));
  expect(() => x.until(300)).not.toThrow();
  expect(x.moves.some((m) => m.saw.length > 0), 'nobody thought about anything').toBe(true);
});
