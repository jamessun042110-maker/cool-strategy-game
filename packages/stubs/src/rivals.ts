import type { Make, Power } from '@holds/contracts';
import { act, base, byId, DAY, due, nothing, powerOf, say } from './common.ts';

const EVERY = 90 * DAY;
/** The nearest neighbour raids every ninety days. Nobody else does anything. */
export const rivals: Make<'rivals'> = () => ({
  system: {
    owns: 'rivals',
    begin(_setup, c, cast) {
      for (const x of cast) if (x.as === 'head' && x.of) {
        const real = c.content.realms?.find((w) => w.id === x.of);
        const power: Power = {
          id: x.of, name: real?.name ?? c.s.slices.land.places[x.at]?.name ?? x.of, head: x.id, seat: x.at, council: [], heir: real?.heir ?? null, under: real?.under ?? x.under ?? null, custom: 'custom.none',
          ...(real ? { peoples: [...real.peoples], title: { is: real.title, rests: null } } : {}),
        };
        c.mine.powers[x.of] = power;
        c.mine.beliefs[x.of] = [];
        c.mine.plans[x.of] = [];
      }
      return { ...nothing(c), dues: [due('rivals', 'raid', 30 * DAY + 480)] };
    },
    due(d, c) {
      const next = due('rivals', 'raid', d.at + EVERY), me = powerOf(c.s.slices.court.leader, c.s);
      const { now } = c.s.slices.time, { bands } = c.s.slices.war;
      const near = Object.values(c.mine.powers).filter((w) => w.head && w.id !== me?.id && Object.values(bands).some((b) => b.of === w.id && b.at === w.seat))
        .map((w) => ({ id: w.id, w, far: me ? (c.ask.land.travel(w.seat, me.seat, 'foot', now, c.s)?.minutes ?? null) : null }))
        .filter((x) => x.far !== null).sort((a, b) => a.far! - b.far! || byId(a, b))[0]?.w;
      const band = Object.values(bands).filter((b) => b.of === near?.id && b.at === near.seat).sort(byId)[0];
      const goal = Object.values(c.s.slices.land.places).filter((p) => p.answersTo === me?.id && near)
        .map((p) => ({ id: p.id, far: c.ask.land.travel(near!.seat, p.id, 'foot', now, c.s)?.minutes ?? null }))
        .filter((x) => x.far !== null).sort((a, b) => a.far! - b.far! || byId(a, b))[0]?.id;
      if (!near?.head || !band || !goal) return { ...nothing(c), dues: [next] };
      const order = act({
        by: near.head, verb: 'order', to: [band.captain], venue: 'table', at: near.seat, about: goal, cause: [],
        say: say({ aim: 'raid', about: goal, means: { stock: {}, bands: [band.id], people: [] }, tellMe: 'when-done' }),
      });
      return { ...nothing(c), dues: [next], acts: [order] };
    },
    hear(f, c) {
      if (f.kind === 'person.died') for (const w of Object.values(c.mine.powers)) if (w.head !== null && f.who.includes(w.head)) { w.head = w.heir; w.heir = null; }
      // Whoever has lost the seat moves to what is left, or is no power any more.
      if (f.kind === 'place.left' && f.data.from) {
        const w = c.mine.powers[f.data.from], left = Object.values(c.s.slices.land.places).filter((p) => p.answersTo === f.data.from).sort(byId)[0];
        if (w && f.where && w.seat === base(f.where)) { if (left) w.seat = left.id; else if (w.head !== c.s.slices.court.leader) w.head = null; }
      }
      return nothing(c);
    },
    see(_who, c) {
      const mine = powerOf(c.s.slices.court.leader, c.s)?.id, all = Object.values(c.mine.powers).sort((a, b) => Number(b.id === mine) - Number(a.id === mine) || byId(a, b));
      return { powers: all.map((w, i) => ({
        id: w.id, name: w.name, head: w.head, thread: i % 6, mark: `mark.${i}`,
        ...(w.title ? { title: w.title.is, peoples: w.peoples ?? [], under: w.under ? { value: w.under, saidBy: null, asOf: c.s.slices.time.now, how: 'told' as const } : null } : {}),
        ...(w.title && mine && c.ask.war.atWar?.(mine, w.id, c.s) ? { war: true } : {}),
      })) };
    },
  },
});
