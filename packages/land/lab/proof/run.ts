/** One ruler in one world, from the first year of peace to ten years after their death. */
import type { FactId, Int, PlaceId } from '@holds/contracts';
import { holdWith, type Weights } from '../mind.ts';
import { diceOf } from '../dice.ts';
import { fresh, simOf, type Data } from '../sim.ts';
import { tuneWith } from '../state.ts';
import { giveSilver, mine, now, owed, seat, type Lab, type Own } from './acts.ts';
import * as acts from './acts.ts';
import { DAY, fact, GIVEN, LEADER, realm, YEAR, YOU, type Gathered } from './realm.ts';
import * as rulers from './rulers.ts';
import * as trouble from './trouble.ts';

export interface Setting { size: Int; table: readonly Weights[]; changed?: Record<string, number>; how?: Gathered }
export interface World { data: Data; own: Own }

/** Puts a world on its feet again, new or copied. */
export function wake(w: World, set: Setting): Lab {
  const { own, data } = w, script = rulers.RULERS[own.script]!;
  const l = { own, table: set.table, kinds: script.kinds, reader: !!script.reader, market: tuneWith(set.changed)('land.marketHouseholds'), r: { s: data.s, dice: diceOf(own.seed ^ 0x51ed), had: own.had, minds: own.minds } } as unknown as Lab;
  const on: Record<string, (d: never) => void> = {
    month: (d: Int) => trouble.month(l, d), year: (d: Int) => trouble.year(l, d), dies: (d: `p:${string}`) => trouble.dies(l, d), heir: (d: PlaceId) => trouble.heir(l, d),
    raid: (d: { y: Int; n: Int }) => trouble.raid(l, d), help: (d: PlaceId) => trouble.help(l, d), short: (d: PlaceId) => trouble.short(l, d), cut: (d: { y: Int }) => trouble.cut(l, d),
    coup: () => trouble.coup(l), end: () => trouble.end(l), named: () => trouble.named(l), claimed: () => trouble.claimed(l),
    owed: (d: never) => owed(l, d), decide: () => rulers.decide(l), arrive: (d: never) => rulers.arrive(l, d), leave: (d: PlaceId) => rulers.leave(l, d),
    /** The field the ruler looked for. */
    field: ({ who }: { who: `p:${string}`[] }) => {
      if (!l.own.ruling) return;
      const t = now(l), here = seat(l);
      l.own.road += 35 * DAY;
      trouble.missed(l, 35);
      if (l.r.dice.int(1, 100, 'field', String(t)) > GIVEN.fieldsWon) return acts.lose(l, LEADER, here, null);
      l.own.purse[l.reader ? 'all' : 'name'] = acts.purse(l, 'name') + GIVEN.fieldSilver;
      l.sim.emit(fact({ kind: 'field.won', at: t, where: here, by: LEADER, who, data: { of: YOU, over: null, men: [400, 400], lost: 30 }, seenBy: [LEADER] }));
      if (l.kinds.includes('need')) for (const p of mine(l)) { const n = Math.ceil(p.households / 8); if (p.id !== here && acts.pay(l, 'name', n)) giveSilver(l, p, n); }
    },
    /** Bad news, and the ruler drops everything and rides to one place. */
    ride: (to: PlaceId) => { l.own.busy = true; l.sim.later(now(l) + Math.max(60, acts.rideTime(l, to)), 'arrive', { to, evenings: 0, what: 'stand oath', time: acts.rideTime(l, to) }); },
  };
  l.sim = simOf(data, holdWith((who) => own.minds[who]!), {
    changed: set.changed ?? {}, on, listens: (at, s) => s.slices.land.places[at]!.answersTo === YOU,
    saw(f, sim) {
      if (f.kind === 'place.left' && f.data.from === YOU && f.at >= 0) own.lost.push({ at: f.where!, day: f.at / DAY, households: sim.s.slices.land.places[f.where!]!.households, root: rootOf(sim.s.facts, f.id) });
      if (f.kind === 'office' && f.where === seat(l)) sim.later(f.at, 'coup');
      if (script.reader && own.ruling && f.at > YEAR && (f.kind === 'place.left' || f.kind === 'field.lost' || f.kind === 'vow.broken'))
        sim.later(f.at + (acts.foot(l, own.at, f.where!) + 1) * DAY, 'alarm');
    },
  });
  on.alarm = () => rulers.alarm(l);
  return l;
}
const rootOf = (facts: Data['s']['facts'], id: FactId): Int => {
  let f = facts[id]!;
  for (let n = 0; n < 40; n++) { const before = f.cause.map((c) => facts[c]).find((c) => c && c.at >= f.at - 60 * DAY && (c.kind === 'place.left' || c.kind === 'field.lost' || c.kind === 'vow.broken' || c.kind === 'person.died' || c.kind === 'band.left')); if (!before) break; f = before; }
  return f.at;
};
export function begin(seed: Int, script: string, set: Setting): Lab {
  const r = realm(seed, set.size, set.table, set.how), home = r.s.slices.rivals.powers[YOU]!.seat;
  const own: Own = { seed, script, had: r.had, minds: r.minds, purse: {}, at: home, busy: false, road: 0, raidsStop: 0, quietUntil: 0, ruling: true, turn: 0, lastField: -YEAR, oaths: {}, sworn: {}, deeds: {}, lost: [], bad: [], ride: null };
  const l = wake({ data: fresh(r.s), own }, set);
  l.sim.later(0, 'month', 0);
  l.sim.later(YEAR, 'year', 1);
  l.sim.later(0, 'decide');
  return l;
}
export const fork = (l: Lab, set: Setting): Lab => wake(structuredClone({ data: l.sim.data, own: l.own }), set);
export const answering = (l: Lab): Int => mine(l).reduce((n, p) => n + p.households, 0);
