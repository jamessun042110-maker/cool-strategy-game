import { describe, expect, it } from 'vitest';
import type { Fact } from '@holds/contracts';
import { DAY } from '../src/look.ts';
import { kernel, Reign, YOU } from './reign.ts';

/** Whoever only waits lets the doorkeeper decide more than anybody else. */
const k = kernel(), waited = [1, 2, 3, 4, 5].map((seed) => new Reign(k, seed).until(700)), held = waited.flatMap((r) => r.all('held').map((h) => ({ r, h, news: h.data.news })));
const told = (r: Reign, news: string): Fact | undefined => r.facts.find((f) => ['told-late', 'wake', 'told', 'met'].includes(f.kind) && f.cause.includes(news as `f:1`) && f.seenBy.includes(YOU));

describe('the door', () => {
  it('holds something back now and then', () => { expect(held.length).toBeGreaterThan(5); });
  it('stops the clock in the minute somebody beside the leader knows of the four kinds', () => {
    for (const r of waited) for (const f of r.facts) {
      if (!['fire', 'person.died', 'enemy-in-sight'].includes(f.kind) || !f.seenBy.includes(YOU) || f.by === YOU) continue;
      const mine = f.kind === 'person.died' ? f.who.some((x) => r.s.slices.court.people[YOU]?.kin.some((y) => y.who === x)) : f.where === 'l:two-ovens';
      if (mine) expect(r.facts.some((w) => w.kind === 'wake' && w.at === f.at), `${f.id} ${f.kind}`).toBe(true);
    }
  });
  it('tells everything within thirty days, and says who kept it and why', () => {
    for (const { r, h, news } of held) {
      if (h.at > r.now - 30 * DAY) continue;
      const late = told(r, news);
      expect(late, `${h.id} of day ${Math.floor(h.at / DAY)}`).toBeDefined();
      expect((late?.at ?? 0) - h.at).toBeLessThanOrEqual(30 * DAY);
      // Whoever takes over the door may see it otherwise at once.
      if (late?.by === h.by) expect((late?.at ?? 0) - h.at).toBeGreaterThanOrEqual(DAY);
      expect(h.because?.[0], h.id).toBeDefined();
      if (late?.kind === 'told-late') { expect(late.by).not.toBeNull(); expect(late.because?.[0]).toBeDefined(); }
    }
  });
  it('lets two signs of it fall first, and as many that mean nothing', () => {
    for (const r of waited) {
      const signs = r.all('sign').filter((f) => f.data.line.startsWith('sign.held.')), kept = new Set(r.all('held').map((h) => h.data.news as string));
      const real = signs.filter((f) => f.cause.some((x) => kept.has(x))), idle = signs.filter((f) => !f.cause.some((x) => kept.has(x)));
      for (const late of r.all('told-late')) expect(real.filter((f) => f.cause.includes(late.data.news) && f.at <= late.at).length, late.id).toBeGreaterThanOrEqual(2);
      expect(Math.abs(idle.length - r.all('held').length)).toBeLessThanOrEqual(2);
    }
  });
  it('keeps what can wait for a second visitor, and never so long that less than two days are left', () => {
    let together = 0;
    for (const r of waited) for (const w of r.all('wake')) {
      const all = w.cause.map((id) => r.mine.demands.find((d) => d.id === id)).filter((d) => d !== undefined).filter((d) => !r.all('held').some((h) => h.data.news === d.id));
      if (all.length > 1) together++;
      for (const d of all) {
        expect(w.at - d.opens, d.id).toBeLessThanOrEqual(10 * DAY);
        if (w.at - d.opens > DAY) expect(d.closes - w.at, d.id).toBeGreaterThanOrEqual(2 * DAY);
      }
    }
    expect(together).toBeGreaterThan(0);
  });
  it('brings along whoever waits for company when something held back is told at last', () => {
    let late = 0, company = 0;
    for (const r of waited) for (const w of r.all('wake')) {
      const held = r.all('told-late').filter((f) => f.at === w.at && w.cause.includes(f.data.news));
      if (held.length === 0) continue;
      late++;
      if (w.cause.some((id) => r.mine.demands.some((d) => d.id === id) && !held.some((f) => f.data.news === id))) company++;
      // Nothing is told twice in one breath, and whoever could have come along is not left for the next day.
      expect(new Set(w.cause).size, w.id).toBe(w.cause.length);
      const next = r.all('wake').find((x) => x.at > w.at && x.at <= w.at + DAY);
      for (const id of next?.cause ?? []) { const d = r.mine.demands.find((x) => x.id === id); if (d && w.by === next?.by) expect(d.opens, `${d.id} after ${w.id}`).toBeGreaterThan(w.at); }
    }
    expect([late > 5, company > 0], `${company} of ${late}`).toEqual([true, true]);
  });
  it('never shows what is held', () => {
    for (const seed of [1, 2, 3]) new Reign(k, seed).until(400, (v) => {
      const kept = new Set<string>();
      for (const x of v.matters) kept.add(x.about);
      expect(v.matters.every((x) => x.line.text.length > 0)).toBe(true);
    });
    for (const { r } of held.slice(0, 5)) for (const x of r.mine.held) { const v = r.view(); expect(v.matters.some((m) => m.about === x.news)).toBe(false); expect(v.door.some((d) => d.who.id === r.mine.demands.find((d2) => d2.id === x.news)?.who)).toBe(false); }
  }, 30_000);
  it('opens by a word left there, by a watch kept open, and by a question to whoever keeps it', () => {
    // The same world up to that day, with a word at the door. The word may have changed what comes before, so only the same matter counts.
    let word = 0;
    for (const { r, h, news } of held) {
      const f = r.s.facts[news], other = new Reign(k, waited.indexOf(r) + 1);
      if (!f || word > 2) continue;
      other.mine.standing = [{ does: 'wake', about: f.by ?? 'l:two-ovens', kind: null }];
      other.until(Math.floor(h.at / DAY) + 1);
      const same = other.s.facts[news];
      if (same?.kind !== f.kind || same.by !== f.by || same.at !== f.at) continue;
      expect(other.all('held').some((x) => x.data.news === news), news).toBe(false);
      expect(other.all('wake').some((x) => x.cause.includes(news)), news).toBe(true);
      word++;
    }
    expect(word).toBeGreaterThan(0);

    let [asked, opened] = [0, 0];
    // Two of the first kind and one of the second are enough, and then it stops.
    for (const seed of [1, 2, 3]) for (let r = new Reign(k, seed), day = 1; day < 400 && !(asked > 1 && opened > 0); day++) {
      const had = r.mine.held.length;
      r.until(day);
      const x = r.mine.held.at(-1);
      if (!x || r.mine.held.length <= had) continue;
      const alone = r.again(), by = x.by;
      if (alone.view().can.some((f) => f.verb === 'see' && f.venue === 'table' && !f.blocked && f.to.includes(by))) {
        alone.do((f) => f.verb === 'see' && f.venue === 'table' && f.to.includes(by), { to: [by] });
        alone.do((f) => f.verb === 'ask' && f.to.includes(by), { to: [by], about: 'l:two-ovens' });
        expect(alone.all('told-late').some((f) => f.data.news === x.news), `${x.news}, asked alone`).toBe(true);
        asked++;
      }
      const d = r.mine.demands.find((y) => y.id === x.news);
      if (!d?.who || d.closes <= r.now || r.s.facts[x.news]?.act?.venue === 'letter' || r.s.slices.time.bodies[d.who]?.at !== 'l:two-ovens') continue;
      const wide = r.again();
      wide.do((f) => f.verb === 'see' && f.to.length === 0);
      expect(wide.all('told-late').some((f) => f.data.news === x.news), `${x.news}, a watch kept open`).toBe(true);
      // Whoever has waited longer comes first, and the other one after them in the same watch.
      expect(wide.view().scene).toMatchObject({ kind: 'meeting', who: [r.view().door[0]?.who.id ?? d.who] });
      opened++;
    }
    expect([asked > 1, opened > 0]).toEqual([true, true]);
  }, 30_000);
  it('decides nothing at all with the switch at nought', () => {
    const r = new Reign(kernel({ 'door.decides': 0 }), 1).until(400);
    expect(r.all('held')).toEqual([]);
    for (const d of r.mine.demands) expect(r.all('wake').some((w) => w.cause.includes(d.id) && w.at - d.opens <= 9 * DAY), d.id).toBe(true);
  });
  it('lets nobody wait at the gate because everybody is out', () => {
    for (const seed of [1, 2, 3]) {
      const r = new Reign(k, seed), { bodies } = r.s.slices.time, { people } = r.s.slices.court;
      const away = Object.values(bodies).find((b) => typeof b.at === 'string' && b.at !== 'l:two-ovens')?.at as `l:${string}`;
      for (const [who, b] of Object.entries(bodies)) if (who !== YOU && b.at === 'l:two-ovens') { b.at = away; (people[who as `p:${string}`] as { home: string }).home = away; }
      let before = 0, longest = 0;
      r.until(300, () => { longest = Math.max(longest, r.now - before); before = r.now; });
      const came = r.facts.filter((f) => f.kind === 'asked' && f.act?.venue === 'hall' && f.act.to.includes(YOU) && f.where === 'l:two-ovens' && f.at > 2 * DAY);
      expect(came.length, `world ${seed}`).toBeGreaterThan(0);
      for (const f of came) expect(r.all('wake').some((w) => w.cause.includes(f.id) && w.at - f.at < 10 * DAY), `${f.id} in world ${seed}`).toBe(true);
      expect(longest / DAY, `world ${seed}`).toBeLessThan(90);
    }
  });
});
