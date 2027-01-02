import { describe, expect, it } from 'vitest';
import type { Demand, Fact, FactId, PersonId } from '@holds/contracts';
import { isDeed } from '../src/act.ts';
import { base, DAY, WATCH } from '../src/look.ts';
import { live, type AuthorName } from '../lab/rhythm.ts';
import type { Little } from '../lab/little.ts';

/** Everything that ever needed the leader in three small countries, looked at in the minute it did. */
const lived = (['waits', 'goes', 'sends'] as AuthorName[]).map((author, i) => {
  const { world, matters } = live(i + 1, author, 3);
  return { author, w: world, matters };
});
const all = lived.flatMap(({ w, matters }) => matters.map((d) => ({ w, d, f: w.s.facts[d.id] as Fact })));
const ride = (w: Little, d: Demand): number => w.c.ask.land.travel('l:3-2', base(d.at), 'rider', d.opens, w.s)?.minutes ?? 2 * DAY;
const left = (w: Little): Extract<Fact, { kind: 'unattended' }>[] => Object.values(w.s.facts).filter((f): f is Extract<Fact, { kind: 'unattended' }> => f?.kind === 'unattended');
/** What the leader has sat down for. */
const met = (w: Little): Set<string> => new Set(Object.values(w.s.facts).flatMap((f) => (f?.kind === 'met' ? f.cause : [])));

describe('what needs the leader', () => {
  it('touches a place, a person and a word, and never says how it will end', () => {
    expect(new Set(all.map((x) => x.d.hurts))).toEqual(new Set(['place', 'person', 'word']));
    expect(all.length).toBeGreaterThan(150);
  });
  it('waits for days if somebody only asks, for a watch or two if somebody has begun', () => {
    // These two never leave the house, so the way to a place is always the way from there.
    for (const { w, d, f } of all.filter((x) => x.w !== lived[1]?.w)) {
      if (!f.act || f.act.say?.by || w.c.mine.demands.every((x) => x.id !== d.id)) continue;
      const long = d.closes - d.opens;
      if (f.act.venue === 'letter') expect(long, d.id).toBeGreaterThanOrEqual(ride(w, d) + 10 * DAY);
      else if (!isDeed(f.act)) expect([long >= DAY, long <= 12 * DAY + WATCH], d.id).toEqual([true, true]);
      else expect(long, d.id).toBeLessThanOrEqual(ride(w, d) + 3 * WATCH);
    }
  });
  it('is one matter as long as the same thing goes on', () => {
    for (const { w, matters } of lived) for (const a of matters.filter((d) => !met(w).has(d.id))) for (const b of matters) {
      if (a.from && a.from === b.from && a.opens < b.opens) expect(a.closes, `${a.id} ${b.id}`).toBeLessThanOrEqual(b.opens);
    }
  });
  it('leaves a trace after three days if nobody came, with whom it waited for and what the leader did', () => {
    for (const { w, author } of lived) {
      const seen = left(w), ids = seen.map((f) => f.data.demand);
      expect(new Set(ids).size, author).toBe(ids.length);
      for (const f of seen) {
        expect(f.by).toBe(w.leader);
        const on = f.charges[0]?.on[0] as PersonId | undefined;
        if (on) { expect(f.seenBy).toContain(on); expect(f.charges[0]?.harm === true, f.id).toBe(!f.data.sent && !f.data.word); }
      }
    }
    // Whoever only waits leaves everybody who does not come in by themselves.
    const { w, matters } = lived[0] as (typeof lived)[0], named = new Set(left(w).map((f) => f.data.demand as FactId));
    expect(matters.filter((d) => d.closes < w.now - 4 * DAY && d.state === 'past' && !named.has(d.id) && !met(w).has(d.id))).toEqual([]);
  });
  it('sends somebody who was free, and nobody to two things at once', () => {
    for (const { w } of lived) {
      const open = w.c.mine.demands.filter((d) => d.state === 'open' && d.nearest).map((d) => d.nearest);
      expect(new Set(open).size).toBe(open.length);
    }
  });
});
