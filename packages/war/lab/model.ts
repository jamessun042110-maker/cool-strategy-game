/** Battles without a world round them: captains, plans, ground and nerve are dealt, and the real rules fight them out. */
import type { Dice, Int, Part, PersonId } from '@holds/contracts';
import { diceOf } from '@holds/whole';
import { breath, type Breath, type Fight, type Lost } from '../src/field/breath.ts';
import { leader, order } from '../src/field/leader.ts';
import { FACES, type Front, FRONTS, hasGone, inLine, PARTS, sentence, type Side, SIDES } from '../src/field/shape.ts';
import { dealt } from './captains.ts';
import { meet, type Host, type Men } from './setup.ts';

/** Everything a leader settles on the evening before. `loose`: in which breath the reserve goes, when a captain near breaking needs it, or round a side once theirs is spent. */
export interface Plan { shape: Partial<Record<Part, Int>>; aims: Partial<Record<Front, 'hold' | 'take'>>; noChase: boolean; at: Part; loose: Int | 'need' | 'wait' | null; to: Front }
/** What is true before anybody has planned anything. */
export interface Host0 { men: Int; codes: Record<Part, string>; nerves: Record<Part, Int>; standard: Int }
export interface World { hosts: [Host0, Host0]; wet: Front[]; banks: [Front[], Front[]]; small: boolean }
export interface Day {
  end: NonNullable<Breath['end']>;
  breaths: Int;
  lost: Lost[];
  /** Whether a captain of that side did something of their own accord, and whether one took his men off or ran after somebody. */
  own: [boolean, boolean];
  took: [boolean, boolean];
  middle: 'stood' | 'went';
  /** The state of every part at the end. Two days are the same if this and `end` are. */
  last: string;
}

const name = (side: Side, part: Part): string => `${side}${part}`;
export function world(dice: Dice, men: [Int, Int], small: boolean, key: string): World {
  const host = (side: Side): Host0 => {
    const k = `${key}/${side}`, fed = dice.int(0, 99, k, 'fed'), nerves = {} as Host0['nerves'], codes = {} as Host0['codes'];
    for (const part of PARTS) {
      const r = (what: string): Int => dice.int(0, 99, k, part, what);
      codes[part] = dealt(dice, k, part, 'code');
      nerves[part] = 3 + (fed < 65 ? 1 : fed >= 85 ? -1 : 0) + (r('theirs') < 40 ? 1 : r('theirs') >= 88 ? -1 : 0) + (r('word') < 25 ? 1 : r('word') >= 90 ? -1 : 0) - (r('late') < 12 ? 1 : 0);
    }
    return { men: men[side], codes, nerves, standard: 1 };
  };
  const fronts: Front[] = small ? ['middle'] : [...FRONTS];
  return {
    hosts: [host(0), host(1)], small, wet: fronts.filter((f) => dice.chance(200, key, 'wet', f)),
    banks: SIDES.map((s) => fronts.filter((f) => dice.chance(200, key, 'bank', String(s), f))) as World['banks'],
  };
}

const SHAPES: Partial<Record<Part, Int>>[] = [
  { left: 25, middle: 25, right: 25, reserve: 25 }, { left: 20, middle: 40, right: 20, reserve: 20 }, { left: 30, middle: 20, right: 30, reserve: 20 },
  { left: 40, middle: 25, right: 20, reserve: 15 }, { left: 20, middle: 25, right: 40, reserve: 15 }, { left: 30, middle: 30, right: 30, reserve: 10 }, { left: 20, middle: 25, right: 20, reserve: 35 },
];
/** Next to nobody behind the line, as Robots found them: whoever fights like that pays for three parts and would have four. Nobody does it by chance. */
const THIN: typeof SHAPES = [{ left: 33, middle: 34, right: 33 }, { left: 34, middle: 32, right: 33, reserve: 1 }, { left: 32, middle: 32, right: 31, reserve: 5 }];
const SMALL: Partial<Record<Part, Int>>[] = [{ middle: 70, reserve: 30 }, { middle: 60, reserve: 40 }, { middle: 80, reserve: 20 }], THIN_SMALL: typeof SMALL = [{ middle: 90, reserve: 10 }, { middle: 99, reserve: 1 }];
export function randomPlan(dice: Dice, small: boolean, key: string): Plan {
  const aim = (f: Front): 'hold' | 'take' => (dice.chance(500, key, 'aim', f) ? 'take' : 'hold');
  const r = dice.int(0, 9, key, 'loose');
  return {
    shape: dice.pick(small ? SMALL : SHAPES, key, 'shape'), aims: small ? { middle: aim('middle') } : { left: aim('left'), middle: aim('middle'), right: aim('right') },
    noChase: dice.chance(300, key, 'chase'), at: dice.pick(small ? (['middle', 'reserve'] as const) : PARTS, key, 'at'), loose: r < 5 ? 'need' : r === 9 ? null : r - 3, to: dice.pick(FRONTS, key, 'to'),
  };
}
/** The table of ways to fight that somebody could settle on once and use in every battle. */
export function standing(small: boolean): Plan[] {
  const out: Plan[] = [], aims = ['hold', 'take'] as const, looses: Plan['loose'][] = ['need', null, 2, 3, 4, 5];
  if (small) {
    for (const shape of [...SMALL, ...THIN_SMALL]) for (const middle of aims) for (const at of ['middle', 'reserve'] as const) for (const loose of [...looses, 'wait'] as Plan['loose'][])
      for (const to of (typeof loose === 'number' ? ['middle', 'left'] : loose === 'wait' ? ['left'] : ['middle']) as Front[]) out.push({ shape, aims: { middle }, noChase: true, at, loose, to });
    return out;
  }
  for (const shape of [...SHAPES, ...THIN]) for (const left of aims) for (const middle of aims) for (const right of aims) for (const loose of looses) for (const to of loose === null || loose === 'need' ? (['middle'] as const) : FRONTS)
    out.push({ shape, aims: { left, middle, right }, noChase: true, at: 'middle', loose, to });
  return out;
}

/** What somebody changes in the day of one side: a ride of the leader, and whether the captain was told. */
export interface Twist { ride?: { at: Int; to: Part; told: boolean }; codes?: [Partial<Record<Part, string | null>>, Partial<Record<Part, string | null>>]; mild?: true }

export function day(w: World, plans: [Plan, Plan], twist: Twist = {}): Day {
  const hosts = SIDES.map((side): Host => {
    const h = w.hosts[side], p = plans[side], parts: Host['parts'] = {}, all = Object.values(p.shape).reduce((a, b) => a + b, 0);
    for (const part of PARTS) {
      const share = p.shape[part];
      if (!share) continue;
      const swapped = twist.codes?.[side][part], code = twist.mild ? null : swapped === undefined ? h.codes[part] : swapped;
      const told = sentence(part === 'reserve' ? 'hold' : p.aims[part] ?? 'hold', p.noChase ? { doNot: { aim: 'chase', about: null } } : {});
      const x: Men = {
        captain: name(side, part), code, men: Math.floor((h.men * share) / all), nerve: Math.max(2, Math.min(5, h.nerves[part] + (p.at === part ? h.standard : 0))),
        told: side === 0 && part === p.at && twist.ride?.told ? { ...told, doNot: null, ifThen: { sign: { that: 'moves', who: 'p:0', what: null }, then: told.aim } } : told,
      };
      if (part !== 'reserve' && w.banks[side].includes(part)) x.bank = true;
      parts[part] = x;
    }
    return { leader: String(side), at: p.at, parts };
  }) as [Host, Host];
  const { fight, asks } = meet(hosts, { wet: w.wet }), lost: Lost[] = [], own: Day['own'] = [false, false], took: Day['took'] = [false, false];
  for (;;) {
    const t = fight.field.breath + 1, acts = SIDES.map((side) => {
      const p = plans[side], who: PersonId = `p:${side}`, ride = side === 0 ? twist.ride : undefined;
      if (ride?.at === t) return order(who, 'ride', 'l:ford', `x:${ride.to}`);
      if (p.loose === 'need' || (ride && t > ride.at && p.loose === null)) return leader(fight, side) ?? order(who, 'stand', 'l:ford');
      if (p.loose === 'wait') return inLine(fight.field.parts[side === 0 ? 1 : 0].reserve) || !inLine(fight.field.parts[side].reserve) ? order(who, 'stand', 'l:ford') : order(who, 'loose', 'l:ford', `x:${p.to}`);
      return p.loose === t && inLine(fight.field.parts[side].reserve) ? order(who, 'loose', 'l:ford', `x:${p.to}`) : order(who, 'stand', 'l:ford');
    });
    const r = breath(fight, acts, asks);
    lost.push(...r.lost);
    for (const o of r.own) { own[o.side] = true; if (o.did === 'give' || o.did === 'chase') took[o.side] = true; }
    if (r.end) return { end: r.end, breaths: t, lost, own, took, middle: hasGone(fight.field.parts[0].middle) ? 'went' : 'stood', last: shown(fight) };
  }
}
const shown = (f: Fight): string => SIDES.map((s) => PARTS.map((p) => f.field.parts[s][p].state).join(',')).join('|');

const swapped = (h: Host0, order: readonly number[]): Host0 =>
  ({ ...h, codes: Object.fromEntries(PARTS.map((p, i) => [p, h.codes[PARTS[order[i]!]!]])) as Host0['codes'], nerves: Object.fromEntries(PARTS.map((p, i) => [p, h.nerves[PARTS[order[i]!]!]])) as Host0['nerves'] });
const ORDERS: number[][] = (function all(left: number[]): number[][] { return left.length === 0 ? [[]] : left.flatMap((x) => all(left.filter((y) => y !== x)).map((r) => [x, ...r])); })([0, 1, 2, 3]);
const withHost = (w: World, side: Side, h: Host0): World => ({ ...w, hosts: side === 0 ? [h, w.hosts[1]] : [w.hosts[0], h] });

/**
 * A leader who knows their own four captains, thinks a few days through beforehand, and puts each captain where the others need them. Without scouts they
 * guess at the captains opposite and at the plan. With scouts they know both.
 */
export function placed(w: World, plans: readonly Plan[], foes: readonly Plan[], truth: Plan | null, dice: Dice, guesses = 8): { world: World; plan: Plan } {
  const h = w.hosts[0], days = Array.from({ length: truth ? 1 : guesses }, (_, i): { hosts: Host0; plan: Plan } => ({
    hosts: truth ? w.hosts[1] : { ...w.hosts[1], codes: Object.fromEntries(PARTS.map((p) => [p, dealt(dice, 'guess', String(i), p)])) as Host0['codes'], nerves: { left: 3, middle: 3, right: 3, reserve: 3 } },
    plan: truth ?? foes[i % foes.length]!,
  }));
  let best = { score: -1, mine: h, plan: plans[0]! };
  for (const order of ORDERS) for (const plan of plans) {
    const mine = swapped(h, order);
    let score = 0;
    for (const d of days) { const r = day(withHost({ ...w, hosts: [mine, d.hosts] }, 0, mine), [plan, d.plan]); score += r.end.holds === 0 ? 2 : r.end.holds === null ? 1 : 0; }
    if (score > best.score) best = { score, mine, plan };
  }
  return { world: withHost(w, 0, best.mine), plan: best.plan };
}
