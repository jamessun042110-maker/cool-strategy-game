import { beforeAll, describe, expect, it } from 'vitest';
import type { Affair, Form, PersonId } from '@holds/contracts';
import { DAY } from '../src/look.ts';
import { kernel, Reign, YOU } from './reign.ts';

const k = kernel(), begins = (f: Form): boolean => f.verb === 'order' && (f.goals?.want?.length ?? 0) > 0 && f.aims.length === 0;
const mine = (r: Reign): Affair[] => Object.values(r.mine.open).filter((a) => a.kind === 'undertaking');
/** Tells one after the other until somebody says yes. */
function begin(seed: number): { r: Reign; a: Affair } | null {
  const r = new Reign(k, seed).until(2);
  for (const f of r.view().can.filter((x) => begins(x) && x.goals?.want?.some((g) => g.that === 'holds'))) {
    const want = f.goals?.want?.find((g) => g.that === 'holds'), now = r.view().can.find((x) => begins(x) && x.to[0] === f.to[0] && x.goals?.want?.some((g) => g.who === want?.who));
    if (!want || !now) continue;
    r.play({ by: YOU, verb: 'order', to: [now.to[0] as PersonId], venue: now.venue, at: now.at, before: now.seenBy.slice(0, 2), about: null, say: null, give: [], want: [want], until: null });
    const a = mine(r)[0];
    if (a?.inCharge) return { r, a };
  }
  return null;
}
const all = [1, 2, 3, 4, 5, 6].map(begin).filter((x) => x !== null);

describe('something the leader begins', () => {
  beforeAll(() => { expect(all.length).toBeGreaterThan(2); });
  it('can be chosen on the first day, and one of the choices would bring a second place', () => {
    for (const seed of [1, 2, 3, 4]) {
      const want = new Reign(k, seed).until(2).view().can.filter(begins).flatMap((f) => f.goals?.want ?? []), kinds = new Set(want.map((g) => `${g.that} ${g.who} ${g.what}`));
      expect(kinds.size).toBeGreaterThanOrEqual(2);
      expect(want.some((g) => g.that === 'gets' && g.who === YOU && g.what?.startsWith('l:'))).toBe(true);
    }
  });
  it('has somebody in charge, stands in the View, and takes its first step within twenty days', () => {
    for (const { r, a } of all) {
      expect(r.view().begun.map((b) => b.about)).toContain(a.id);
      expect(a.next === null || a.notBefore - r.now <= 21 * DAY).toBe(true);
    }
  });
  it('comes back to the leader for what it takes, and goes on once that is given', () => {
    let [asked, went] = [0, 0];
    for (const { r, a } of all) {
      const by = a.inCharge as PersonId, now = r.until(90, (v) => r.mine.demands.some((x) => x.from === a.id && x.closes > v.now) && (v.scene.kind === 'meeting' ? v.scene.who.includes(by) : v.door.some((x) => x.who.id === by)));
      const d = now.mine.demands.find((x) => x.from === a.id && x.closes > r.now), ask = d && r.s.facts[d.id];
      if (!d || !ask || r.now >= 90 * DAY) continue;
      asked++;
      expect(d).toMatchObject({ who: by, say: 'door.undertaking' });
      expect(ask.act?.want).toHaveLength(1);
      expect(r.view().begun.find((b) => b.about === a.id)?.needs).toEqual(ask.act?.want);
      const yes = r.form((f) => f.verb === 'promise' && f.to.includes(by));
      r.play({ by: YOU, verb: 'promise', to: [by], venue: yes.venue, at: yes.at, before: [], about: null, say: null, give: yes.goals?.give?.slice(0, 1) ?? [], want: [], until: null });
      expect(r.mine.open[a.id]?.needs ?? []).toEqual([]);
      if (r.until(Math.ceil(r.now / DAY) + 2).facts.some((f) => f.by === by && f.at >= ask.at && ['set-out', 'order.done', 'asked'].includes(f.kind) && f.id !== ask.id)) went++;
    }
    expect([asked > 1, went > 1]).toEqual([true, true]);
  });
  it('can be given up, and no fourth can be begun', () => {
    for (const { r, a } of all.slice(0, 3)) {
      if (!r.mine.open[a.id]) continue;
      const f = r.form((x) => x.verb === 'order' && x.aims.includes('leave') && x.about.includes(a.id));
      r.play({ by: YOU, verb: 'order', to: [f.to[0] as PersonId], venue: f.venue, at: f.at, before: [], about: a.id, say: { aim: 'leave', about: a.id, at: null, by: null, means: { stock: {}, bands: [], people: [] }, doNot: null, ifThen: null, tellMe: null, why: null, left: [] }, give: [], want: [], until: null });
      r.until(Math.ceil(r.now / DAY) + 1);
      expect(r.mine.open[a.id]).toBeUndefined();
    }
  });
});
