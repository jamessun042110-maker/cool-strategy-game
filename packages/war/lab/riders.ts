/**
 * Battles of riders without a world round them: what they have with them, captains, plans and ground are dealt, and the real rules fight them out.
 * `node packages/war/lab/riders.ts [--days=3000]` prints the table of questions. Shares are in per cent.
 */
import type { Act, Dice, Field, FieldPart, Int, Part, PersonId, Sentence } from '@holds/contracts';
import { diceOf } from '@holds/whole';
import type { Breath, Fight, Lost } from '../src/field/breath.ts';
import { hour } from '../src/field/hour.ts';
import { leader, order } from '../src/field/leader.ts';
import { freshMemo, type Front, FRONTS, inLine, nobody, PARTS, sentence, type Side, SIDES } from '../src/field/shape.ts';
import { captains, dealt } from './captains.ts';

/** What a hundred of them have, arrows for each bow, how often they can change horses, hard rides in a horse, months together. */
export interface Found { bows: Int; arrows: Int; lances: Int; armour: Int; fresh: Int; best: Int; drilled: Int }
export const CLAN: Found = { bows: 75, arrows: 30, lances: 15, armour: 5, fresh: 1, best: 3, drilled: 4 };
type Shape = Record<Part, Int>;
/** `reserve`: it goes where somebody needs it, where the others waver, in a given hour, never, or as soon as they follow on that front. */
export interface Plan { shape: Shape; told: Record<Front, Sentence>; reserve: 'need' | 'gap' | Int | null | `x:${Front}`; to: Front; at: Part }
export interface Host { men: Int; has: Found; codes: Record<Part, string>; nerves: Record<Part, Int>; tricked?: Int }
export interface Land { wet: Front[]; banks: [Front[], Front[]]; weather: 'dry' | 'rain' }

const no: Sentence['doNot'] = { aim: 'chase', about: null };
export const if_ = (that: 'wavers' | 'follows', what: Front | null = null): Sentence['ifThen'] => ({ sign: { that, who: 'w:foe', what: what && `x:${what}` }, then: 'take' });
/** Everything one captain can be told that makes sense. */
export const TELL: readonly Sentence[] = [
  sentence('hold'), sentence('hold', { doNot: no }), sentence('hold', { ifThen: if_('wavers') }), sentence('shoot'), sentence('shoot', { doNot: no }), sentence('shoot', { ifThen: if_('wavers') }), sentence('draw'), sentence('take'),
];
export const SHAPES: readonly Shape[] = [[25, 25, 25, 25], [20, 40, 20, 20], [30, 20, 30, 20], [20, 25, 20, 35], [34, 33, 33, 0]].map(([left, middle, right, reserve]) => ({ left: left!, middle: middle!, right: right!, reserve: reserve! }));
export function host(d: Dice, key: string, men: Int, has: Partial<Found> = {}): Host {
  const fed = d.int(0, 99, key, 'fed') < 65, each = <T>(f: (p: Part) => T) => Object.fromEntries(PARTS.map((p) => [p, f(p)])) as Record<Part, T>, r = (p: Part, what: string, n: Int): Int => (d.int(0, 99, key, p, what) < n ? 1 : 0);
  return { men, has: { ...CLAN, ...has }, codes: each((p) => dealt(d, key, p)), nerves: each((p) => 3 + (fed ? r(p, 'a', 50) : 0) + r(p, 'b', 35) - r(p, 'c', 15)) };
}
export const land = (d: Dice, key: string): Land => ({ wet: FRONTS.filter((x) => d.chance(120, key, 'wet', x)), banks: SIDES.map((s) => FRONTS.filter((x) => d.chance(150, key, 'bank', String(s), x))) as Land['banks'], weather: d.chance(100, key, 'rain') ? 'rain' : 'dry' });
/** Any plan, or only one that somebody would make who knows their trade. */
export function plan(d: Dice, key: string, sense = true): Plan {
  const list = sense ? [5, 5, 2, 1, 4, 6, 7] : [0, 1, 2, 3, 4, 5, 6, 7], told = Object.fromEntries(FRONTS.map((x) => [x, TELL[d.pick(list, key, x)]!])) as Plan['told'], drawn = FRONTS.find((x) => told[x].aim === 'draw');
  const reserve: Plan['reserve'] = drawn && d.chance(650, key, 'trap') ? `x:${drawn}` : d.pick(sense ? (['need', 'gap'] as const) : (['need', 'need', 'gap', 'gap', 3, 5, null] as const), key, 'reserve');
  return { shape: d.pick(SHAPES, key, 'shape'), told, reserve, to: d.pick(FRONTS, key, 'to'), at: d.pick(PARTS, key, 'at') };
}
const FACE: Record<Front, Front> = { left: 'right', middle: 'middle', right: 'left' };
export const name = (side: Side, part: Part): PersonId => `p:${side}${part}`;
export function field(hosts: [Host, Host], plans: [Plan, Plan], l: Land): Fight {
  const side = (s: Side): Record<Part, FieldPart> => Object.fromEntries(PARTS.map((part): [Part, FieldPart] => {
    const { men: all, has, codes, nerves } = hosts[s], p = plans[s], men = Math.floor((all * p.shape[part]) / 100), of = (n: Int): Int => Math.floor((men * n) / 100), nerve = Math.max(2, Math.min(5, nerves[part] + (p.at === part ? 1 : 0)));
    void codes;
    if (men === 0) return [part, nobody()];
    const trap = typeof p.reserve === 'string' && p.reserve.startsWith('x:') ? (p.reserve.slice(2) as Front) : null;
    const told = part !== 'reserve' ? p.told[part] : trap ? sentence('wait', { ifThen: if_('follows', FACE[trap]) }) : sentence(p.reserve === 'gap' ? 'take' : 'hold');
    return [part, {
      bands: [`b:${s}${part}`], captain: name(s, part), told: named(told, s), nerve, ground: part !== 'reserve' && l.banks[s].includes(part) ? 150 : 125, men, state: 'line', memo: { ...freshMemo(), stood: p.at === part },
      riding: { bows: of(has.bows), arrows: of(has.bows) * has.arrows, lances: of(has.lances), armour: of(has.armour), drilled: has.drilled, wind: has.best, best: has.best, fresh: has.fresh, strung: 0, drew: 0, met: 0, from: nerve, rallied: false },
    }];
  })) as Record<Part, FieldPart>;
  const f: Field = {
    at: 'l:grass', breath: 0, quiet: 0, sides: ['w:0', 'w:1'], parts: [side(0), side(1)], riders: [4, 4], weather: l.weather, spoils: ['one-heap', 'one-heap'],
    fronts: FRONTS.map((x) => ({ wet: l.wet.includes(x), width: null, met: 0 })), standards: SIDES.map((s) => ({ who: `p:${s}`, part: plans[s].at })),
  };
  return { field: f, leads: ['p:0', 'p:1'], coming: [], heart: [], gone: [[], []], shaken: [[], []], ran: [] };
}
/** The sign of a sentence names the other side, whichever side it is said on. */
const named = (told: Sentence, s: Side): Sentence => (told.ifThen ? { ...told, ifThen: { ...told.ifThen, sign: { ...told.ifThen.sign, who: s === 0 ? 'w:1' : 'w:0' } } } : told);

export interface Day { end: NonNullable<Breath['end']>; hours: Int; lost: Lost[]; followed: [Int, Int]; fight: Fight }
export function day(hosts: [Host, Host], plans: [Plan, Plan], l: Land, tell?: (fight: Fight, out: Breath) => void): Day {
  const fight = field(hosts, plans, l), f = fight.field, lost: Lost[] = [], followed: Day['followed'] = [0, 0];
  const codes = Object.fromEntries(SIDES.flatMap((s) => PARTS.map((p) => [name(s, p), hosts[s].codes[p]]))) as Record<PersonId, string>, fill = captains(codes);
  const act = (s: Side): Act => {
    const p = plans[s], who: PersonId = `p:${s}`, still = order(who, 'stand', f.at);
    if (p.reserve === 'need' || p.reserve === 'gap') return leader(fight, s) ?? still;
    return p.reserve === f.breath + 1 && inLine(f.parts[s].reserve) ? order(who, 'loose', f.at, `x:${p.to}`) : typeof p.reserve === 'string' && f.breath > 4 ? leader(fight, s) ?? still : still;
  };
  for (;;) {
    const out = hour(fight, [act(0), act(1)], { fill, band: () => undefined, tricked: (who) => hosts[who[2] === '0' ? 0 : 1].tricked ?? 0 });
    lost.push(...out.lost);
    for (const s of SIDES) for (const x of FRONTS) if (f.parts[s][x].memo.moves.at(-1) === 'follow') followed[s] += 1;
    tell?.(fight, out);
    if (out.end) return { end: out.end, hours: f.breath, lost, followed, fight };
  }
}

// ------------------------------------------------------------------ questions

export interface Share { won: Int; nobody: Int; hours: Int; long: Int; why: Record<string, Int> }
/** How many of a hundred decided days the first side wins, in tenths of a per cent for `won` and `nobody`. */
export function shares(n: Int, deal: (d: Dice, i: string) => { hosts: [Host, Host]; plans: [Plan, Plan]; land?: Land }, seed = 1): Share {
  let won = 0, lost = 0, hours = 0, long = 0;
  const why: Record<string, Int> = {};
  for (let i = 0; i < n; i++) {
    const d = diceOf(seed * 100_003 + i), x = deal(d, 'w'), r = day(x.hosts, x.plans, x.land ?? land(d, 'land'));
    if (r.end.holds === 0) won++; else if (r.end.holds === 1) lost++;
    hours += r.hours;
    if (r.hours >= 6) long++;
    for (const y of r.lost) why[y.why] = (why[y.why] ?? 0) + y.by;
  }
  return { won: Math.round((1000 * won) / Math.max(1, won + lost)) / 10, nobody: Math.round((1000 * (n - won - lost)) / n) / 10, hours: Math.round((10 * hours) / n) / 10, long: Math.round((100 * long) / n), why };
}
/** 500 of each, or as many as somebody says, with sensible plans. */
export const against = (a: Partial<Found> = {}, b: Partial<Found> = {}, men: [Int, Int] = [500, 500]) => (d: Dice): { hosts: [Host, Host]; plans: [Plan, Plan] } => ({ hosts: [host(d, 'a', men[0], a), host(d, 'b', men[1], b)], plans: [plan(d, 'pa'), plan(d, 'pb')] });
export const ratio = (low: Int, high: Int, sense = true) => (d: Dice): { hosts: [Host, Host]; plans: [Plan, Plan] } => ({ hosts: [host(d, 'a', 400), host(d, 'b', Math.floor((400 * d.int(low, high, 'ratio')) / 100))], plans: [plan(d, 'pa', sense), plan(d, 'pb', sense)] });
