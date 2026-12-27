/**
 * The rhythm once more on the real clock (docs/plan/time-and-trouble.md, section 11): robots play years in the big country, and what reached
 * their leader is read with the same table.   node packages/affairs/lab/real.ts --worlds=6 --years=3 --players=reader,monkey
 */
import type { Demand, Fact, FactId, State } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { campaign, type Player, world } from '@holds/robots';
import { whole } from '@holds/whole';
import { isDeed } from '../src/act.ts';
import { make } from '../src/index.ts';
import { DAY, gatherings, seatOf, YEAR } from '../src/look.ts';
import { court, land } from './big.ts';
import { diceOf } from '@holds/whole';
import { type Felt, knots, type Knot, type Lived } from './measure.ts';

export interface Told { d: Demand; f: Fact; at: number; went: boolean }
export interface Real { life: Lived; told: Told[]; knots: Knot[]; s: State; seed: number; gathered: number }

export function reign(seed: number, who: Player, years: number, knobs: Record<string, number> = {}): Real {
  if (!make) throw new Error('No affairs.');
  const tuned = { ...content, knobs: content.knobs.map((k) => (k.id in knobs ? { ...k, value: knobs[k.id] as number } : k)) };
  const k = whole(tuned, [], { instead: { affairs: make, land: land(seed), court: court(seed) } }), told = new Map<FactId, Told>();
  const life: Lived = { years, demands: [], stops: [], many: [], watches: Array.from({ length: years }, () => 0) };
  let last = 'run', s: State | null = null;
  campaign(k, { world: world(seed), who, days: years * 360, each: (m) => {
    s = m.s;
    const me = m.s.slices.court.leader, { now } = m.s.slices.time, heard = m.s.slices.court.heard[me] ?? [];
    for (const d of m.s.slices.affairs.demands) {
      const had = told.get(d.id);
      if (had) { had.d = { ...d }; had.went ||= d.state === 'went'; continue; }
      const h = heard.find((x) => x.fact === d.id), f = m.s.facts[d.id];
      if (h && f) told.set(d.id, { d: { ...d }, f, at: h.at, went: d.state === 'went' });
    }
    if (m.v && m.played) {
      if (m.v.gear === 'watch' && now - m.before >= 200) life.watches[Math.min(years - 1, Math.floor(now / YEAR))]!++;
      if (last === 'run' && now > m.before) {
        const wake = m.made.filter((f) => f.kind === 'wake' && f.at === now), about = new Set(wake.flatMap((f) => f.cause).filter((id) => m.s.slices.affairs.demands.some((d) => d.id === id)));
        if (wake.length > 0) { life.stops.push(now); life.many?.push(Math.max(1, about.size)); }
      }
    }
    last = m.k.view(m.s, me).gear;
  } });
  const all = [...told.values()].sort((a, b) => a.at - b.at);
  life.demands = all.map(({ d, f, at, went }): Felt => ({ kind: d.from ? (d.from.split('.')[1] as string) : f.kind, hurts: d.hurts, deed: !f.act || isDeed(f.act), opens: at, closes: Math.max(at + 60, d.closes), letter: f.act?.venue === 'letter', went }));
  const found = knots(life.demands, years), end = s as unknown as State, seat = seatOf('p:you', end) ?? 'l:3-2', dice = diceOf(end.seed);
  const days = Array.from({ length: years }, (_, y) => gatherings(seat, y, dice)).flat().map((g) => Math.floor(g / DAY));
  return { life, told: all, knots: found, s: end, seed, gathered: found.filter((n) => days.some((g) => g + 2 >= n.from && g <= n.to)).length };
}
