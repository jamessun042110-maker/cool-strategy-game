/** Undertakings, section 6 of docs/plan/time-and-trouble.md and card 7: what the leader begins, and how fast it may go. And one case of section 12 about orders. */
import { describe, expect, it } from 'vitest';
import type { Affair, AffairId, Aim, FactId, Goal, Int, Kernel, Minute, PersonId, PlaceId, Ref, View } from '@holds/contracts';
import { empty, form } from '@holds/contracts/canned/parts/say';
import { AUTHORS, DAY, SEEDS, SETUP, TIMEOUT, actOf, begins, campaign, campaigns, kernelWith, open, played, wait, type See, type Small } from './helper.ts';

const SEASON = 90 * DAY;

/** The wishes that could be begun now: an `order` with the wish in `want`, and somebody who hears it. */
const wishes = (v: View): Goal[] => open(v, 'order').filter(begins).flatMap((f) => f.goals?.want ?? []);
const mine = (v: View): Ref[] => [v.me.id, ...v.powers.filter((p) => p.head === v.me.id).map((p) => p.id)];
/** "Would bring a second place": the leader, or the leader's power, `gets` or `holds` a place that does not answer to them yet. A gate or a store is no place. */
function bringsPlace(g: Goal, v: View): boolean {
  const us = mine(v), to = g.what;
  if (g.not || !['gets', 'holds'].includes(g.that) || !us.includes(g.who) || !to?.startsWith('l:') || to.includes('/')) return false;
  return !v.places.some((p) => p.id === to && p.whose.value !== null && us.includes(p.whose.value));
}
const same = (a: Goal, b: Goal): boolean => a.that === b.that && a.who === b.who && a.what === b.what && (a.not ?? false) === (b.not ?? false);
const undertakings = (open: Record<AffairId, Affair>): Affair[] => Object.values(open).filter((a) => a.kind === 'undertaking');

/** Waits, and begins one thing as soon as it is offered. */
function beginning(which: (g: Goal, v: View) => boolean): Small & { began: Goal | null } {
  const who = { name: 'waits', began: null as Goal | null, choose(v: View) {
    if (!who.began && v.scene.kind === 'map') for (const f of open(v, 'order').filter(begins)) {
      const wish = f.goals?.want?.find((g) => which(g, v));
      if (!wish) continue;
      who.began = wish;
      return actOf(v, f, { want: [wish] });
    }
    // Something new may be offered on any day, so this one looks every morning.
    return wait(v, v.now + DAY);
  } };
  return who;
}

/** How often each undertaking had taken a step, whenever somebody looked. */
interface Step { of: AffairId; at: Minute; tried: Int; inCharge: PersonId | null }
/** "Steps. At most one a season." "With nobody in charge, the undertaking stands still." */
function wrongSteps(looks: readonly Step[]): string[] {
  const bad: string[] = [], last = new Map<AffairId, Step>(), taken = new Map<string, Int>();
  for (const l of looks) {
    const was = last.get(l.of), more = l.tried - (was?.tried ?? 0), key = `${l.of} in season ${Math.floor(l.at / SEASON)}`;
    last.set(l.of, l);
    if (more <= 0) continue;
    taken.set(key, (taken.get(key) ?? 0) + more);
    if (was && !was.inCharge && !l.inCharge) bad.push(`${l.of} went on with nobody in charge at ${l.at}`);
  }
  return [...bad, ...[...taken].filter(([, n]) => n > 1).map(([key, n]) => `${n} steps of ${key}`)];
}

describe('undertakings', () => {
  played('at least two can be begun in the first season, and one would bring a second place', () => {
    const k = kernelWith();
    for (const seed of SEEDS) {
      const offered: { wish: Goal; place: boolean }[] = [];
      const see: See = (_, v) => { for (const wish of wishes(v)) if (!offered.some((x) => same(x.wish, wish))) offered.push({ wish, place: bringsPlace(wish, v) }); };
      campaign(k, seed, beginning(() => false), { until: SEASON, see });
      expect(offered.length, `offered in world ${seed}`).toBeGreaterThanOrEqual(2);
      expect(offered.some((x) => x.place), `a place among them in world ${seed}`).toBe(true);
      // Offered is not enough. Each has to open, with somebody in charge, and the leader has to see it.
      for (const { wish } of [...offered].sort((a, b) => Number(b.place) - Number(a.place)).slice(0, 2)) {
        let opened = false;
        const who = beginning((g) => same(g, wish));
        campaign(k, seed, who, { until: SEASON, see: (s, v) => {
          opened ||= undertakings(s.slices.affairs.open).some((a) => same(a.wish, wish) && a.of === v.me.id && a.inCharge !== null && v.begun.some((b) => b.about === a.id));
        } });
        expect([opened, who.began], `begun in world ${seed}`).toEqual([true, wish]);
      }
    }
  }, TIMEOUT);

  played('three at most are open, each takes one step a season, and none moves with nobody in charge', () => {
    let steps: Step[] = [], most = 0, ever = 0;
    const see: See = (s, v) => {
      const now = undertakings(s.slices.affairs.open);
      most = Math.max(most, now.length);
      if (now.length === 3) expect(wishes(v), `a fourth is offered at ${v.now}`).toEqual([]);
      steps.push(...now.map((a) => ({ of: a.id, at: v.now, tried: a.tried.length, inCharge: a.inCharge })));
    };
    for (const c of campaigns(() => see)) {
      expect(wrongSteps(steps), `world ${c.seed}, the author who ${c.by}`).toEqual([]);
      ever = Math.max(ever, ...steps.map((x) => x.tried));
      steps = [];
    }
    // Without these two the lines above would pass in a game where nothing is ever begun or taken further.
    expect(most).toBeGreaterThanOrEqual(1);
    expect(most).toBeLessThanOrEqual(3);
    expect(ever).toBeGreaterThanOrEqual(1);
  }, TIMEOUT);

  played('one is given up by an order to leave it', () => {
    const k = kernelWith();
    for (const seed of SEEDS) {
      const who = beginning(() => true);
      let gaveUp: Minute | null = null, left: Int | null = null;
      campaign(k, seed, { name: 'gives up', choose(v) {
        const [b] = v.begun, f = b && gaveUp === null && v.scene.kind === 'map' ? open(v, 'order').find((x) => x.aims.includes('leave') && x.about.includes(b.about)) : undefined;
        if (!b || !f) return who.choose(v);
        gaveUp = v.now;
        return actOf(v, f, { about: b.about, to: f.to.includes(b.inCharge ?? 'p:nobody') ? [b.inCharge!] : f.to.slice(0, 1) }, 'leave');
      } }, { until: SEASON, see: (s, v) => { if (gaveUp !== null && v.now >= gaveUp) left ??= undertakings(s.slices.affairs.open).length + v.begun.length; } });
      expect([gaveUp !== null, left], `world ${seed}`).toEqual([true, 0]);
    }
  }, TIMEOUT);
});

/** Two aims for one person who is in the room, neither of them a word to the doorkeeper. */
function twoOrders(v: View): { to: PersonId; aims: [Aim, Aim] } | null {
  const plain = (a: Aim) => !['wake-me', 'keep-from-me', 'decide-yourself', 'leave', 'come-back'].includes(a);
  for (const f of open(v, 'order')) {
    const [a, b] = f.aims.filter(plain), [to] = f.to;
    if (!begins(f) && f.venue !== 'letter' && a && b && to) return { to, aims: [a, b] };
  }
  return null;
}
describe('section 12', () => {
  played('of two orders to one person the second replaces the first', () => {
    const k = kernelWith();
    let tried = 0;
    for (const seed of SEEDS) {
      const given: FactId[] = [], done: FactId[] = [];
      let plan: ReturnType<typeof twoOrders> = null, said = 0;
      const see: See = (_, v, fresh) => {
        for (const f of fresh) {
          if (f.kind === 'order.given' && plan && f.by === v.me.id && f.who.includes(plan.to)) given.push(f.id);
          if (f.kind === 'order.done' || f.kind === 'order.bent') done.push(...f.cause);
        }
      };
      campaign(k, seed, { name: 'orders twice', choose(v) {
        if (v.scene.kind === 'map' && v.now >= DAY + 840 && said < 2) plan ??= twoOrders(v);
        const aim = plan?.aims[said], f = aim && open(v, 'order').find((x) => !begins(x) && x.venue !== 'letter' && x.to.includes(plan!.to) && x.aims.includes(aim));
        if (!plan || !f) return wait(v, v.now + 240);
        said++;
        return actOf(v, f, { to: [plan.to] }, aim);
      } }, { until: 20 * DAY, see });
      if (said < 2) continue;
      tried++;
      expect(given.length, `orders heard in world ${seed}`).toBeGreaterThanOrEqual(2);
      expect([done.includes(given[0]!), done.includes(given[1]!)], `what was carried out in world ${seed}`).toEqual([false, true]);
    }
    expect(tried).toBeGreaterThan(0);
  }, TIMEOUT);
});

// ------------------------------------------------------------------ the measures themselves, on small things made by hand

const place = (id: PlaceId, whose: string) => ({ id, whose: { value: whose } }) as unknown as View['places'][number];
const small = (want: Goal[], more: Partial<View> = {}): View => ({
  ...empty(DAY, { id: 'p:you' } as unknown as View['me'], 'l:home'),
  places: [place('l:home', 'w:us'), place('l:mill', 'w:us'), place('l:far', 'w:them')], powers: [{ id: 'w:us', head: 'p:you' } as unknown as View['powers'][number]],
  can: [form('order', 'l:home', 'table', ['p:one'], 0, { seenBy: ['p:two'], aims: ['hold', 'count'], goals: { want } }), form('order', 'l:home', 'table', ['p:two'], 0, { aims: ['wake-me', 'hold', 'count'] }), form('wait', 'l:home', 'hall', [], 0)],
  ...more,
});
const FAR: Goal = { that: 'gets', who: 'p:you', what: 'l:far' }, BRIDGE: Goal = { that: 'gets', who: 'l:home', what: 's:hands' };

it('knows which wish would bring a second place', () => {
  const v = small([]);
  expect([FAR, { ...FAR, who: 'w:us' as const }, BRIDGE, { ...FAR, what: 'l:mill' as const }, { ...FAR, what: 'l:far/gate' as const }, { ...FAR, not: true as const }, { ...FAR, who: 'p:one' as const }]
    .map((g) => bringsPlace(g, v))).toEqual([true, true, false, false, false, false, false]);
});

it('finds what can be begun, and begins it once', () => {
  const v = small([BRIDGE, FAR]), who = beginning(bringsPlace), act = who.choose(v);
  expect(wishes(v)).toEqual([BRIDGE, FAR]);
  expect([act.verb, act.to, act.before, act.want]).toEqual(['order', ['p:one'], ['p:two'], [FAR]]);
  expect([who.choose(v).verb, who.began]).toEqual(['wait', FAR]);
  expect(wishes(small([FAR], { can: [form('order', 'l:home', 'table', ['p:one'], 0, { goals: { want: [FAR] } })] }))).toEqual([]);
});

it('finds two orders for one person that are no words to the door', () => expect(twoOrders(small([FAR]))).toEqual({ to: 'p:two', aims: ['hold', 'count'] }));

it('counts the steps of a season, and those that nobody was there to take', () => {
  const at = (day: Int, tried: Int, inCharge: PersonId | null = 'p:one'): Step => ({ of: 'a:1', at: day * DAY, tried, inCharge });
  expect(wrongSteps([at(1, 0), at(60, 1), at(95, 2), at(170, 2)])).toEqual([]);
  expect(wrongSteps([at(1, 0), at(20, 1), at(60, 2)])).toEqual(['2 steps of a:1 in season 0']);
  expect(wrongSteps([at(1, 0), at(20, 0, null), at(60, 1, null)])).toEqual([`a:1 went on with nobody in charge at ${60 * DAY}`]);
});

it('goes to what closes first, and sends whoever is nearest', () => {
  const matter = (about: FactId, at: PlaceId, day: Int) => ({ about, at, due: { value: day * DAY }, nearest: 'p:two' }) as unknown as View['matters'][number];
  const v = small([], { matters: [matter('f:late', 'l:home/gate', 9), matter('f:soon', 'l:home/mill', 3)] });
  v.can.push(...(['l:home/gate', 'l:home/mill'] as const).map((at) => form('see', at, 'hall', ['p:one'], 240, { about: [] })));
  const goes = AUTHORS.goes(), sends = AUTHORS.sends();
  expect([goes.choose(v).at, goes.choose(v).at, goes.choose(v).verb]).toEqual(['l:home/mill', 'l:home/gate', 'wait']);
  expect([sends.choose(v).to, sends.choose(v).say?.at, sends.choose(v).verb]).toEqual([['p:two'], 'l:home/gate', 'wait']);
  expect([AUTHORS.fills().choose({ ...v, now: DAY + 600, matters: [] }).verb, AUTHORS.fills().choose({ ...v, now: DAY + 1380, matters: [] }).until]).toEqual(['see', 2 * DAY + 360]);
});
