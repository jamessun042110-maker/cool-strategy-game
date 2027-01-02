/** The hour after: three breaths, and more places to be than breaths. Where you do not go, whoever is nearest does as he thinks. War.md, section 12. */
import type { Act, Aim, Fact, Field, FieldScene, Form, Int, Part, PersonId } from '@holds/contracts';
import { FRONTS, inLine, LAST_BREATH, other, PARTS, type Side } from '../field/shape.ts';
import { act, type C, charge, form, here, isFree, lately, leaderOf, type Made, placeAt, placeOf, present, say } from '../world.ts';
import { captainsOf } from './breaths.ts';
import { betweenOf, type Between, type Fought } from './kept.ts';

/** If you hold the field: the first six. If you do not: the others. */
export const PLACES = {
  pursuit: ['come-back', 'chase', 'promise'], baggage: ['guard', 'settle'], leader: ['take', 'promise', 'leave'], wounded: ['bring'], gate: ['guard', 'raid', 'burn'], credit: ['win-over'],
  road: ['guard'], crossing: ['hold'], stand: ['come-back'], lame: ['bring'], carts: ['guard'],
} as const satisfies Record<string, readonly Aim[]>;
export type Where = keyof typeof PLACES;
export type Did = Partial<Record<Where, Aim>>;
/** What stands in `Between` while it lasts. `near`: whoever is nearest to each place. */
export interface After { holds: Side | null; mine: Side; near: Partial<Record<Where, PersonId | null>>; did: Did; since: Int; ended: Int; over: boolean }
const isWhere = (x: string): x is Where => x in PLACES;

const standing = (field: Field, side: Side): Part[] => PARTS.filter((p) => inLine(field.parts[side][p]) || field.parts[side][p].state === 'away');
const broken = (field: Field, side: Side): Part[] => PARTS.filter((p) => field.parts[side][p].state === 'broken');
/** Who is nearest to it. Whoever stood where it happened, or else the next one. Null: only you. */
function nearest(field: Field, side: Side, parts: readonly Part[], but: readonly (PersonId | null)[], me: PersonId): PersonId | null {
  const all = [...parts, ...PARTS].flatMap((p) => field.parts[side][p].captain ?? []).filter((x) => x !== me);
  return all.find((x) => !but.includes(x)) ?? all[0] ?? null;
}

/** The day is over. Which places there are follows from what happened on it. If nobody holds the field, both have lost it. */
export function starts(field: Fought, b: Between, holds: Side | null, mine: Side, cause: Made['cause'], c: C): Made[] {
  const me = leaderOf(c.s), won = holds === mine, foe = other(mine), lead = b.leads[foe], near: After['near'] = {}, held = standing(field, mine);
  const put = (x: Where, parts: readonly Part[] = held): void => { near[x] = nearest(field, mine, parts, Object.values(near), me); };
  const place = placeAt(b.at, c.s);
  if (won) {
    if (broken(field, foe).length > 0) put('pursuit', FRONTS.filter((p) => held.includes(p)));
    if (b.bands[foe].length > 0) put('baggage', ['reserve']);
    if (lead && c.s.slices.rivals.powers[field.sides[foe]]?.head === lead && isFree(lead, c.s) && placeOf(lead, c.s) === b.at) near.leader = null;
    if (mine === 0 && b.act?.say?.aim === 'take' && place && place.answersTo !== field.sides[0]) put('gate');
    if (captainsOf(field, mine).filter((x) => x !== me).length > 1) { const [first] = [...held].sort((p, q) => field.parts[mine][q].men - field.parts[mine][p].men).flatMap((p) => field.parts[mine][p].captain ?? []).filter((x) => x !== me); near.credit = first ?? null; }
  } else {
    put('road');
    if (c.s.slices.land.roads.some((r) => r.kind === 'river' && (r.a === b.at || r.b === b.at))) put('crossing');
    if (held.length > 0) put('stand');
    if (holds !== null && b.bands[mine].length > 0) put('carts', ['reserve']);
  }
  if (Object.values(b.fell[mine]).some((n) => (n ?? 0) >= 100)) put(won ? 'wounded' : 'lame', broken(field, mine));
  b.phase = 'after';
  b.after = { holds, mine, near, did: {}, since: c.s.slices.time.now, ended: field.breath, over: false };
  b.heard = null;
  field.breath = LAST_BREATH;
  return (Object.keys(near) as Where[]).map((x) => ({ ...here(c.s, b.at, near[x] ?? null, cause, { who: x === 'leader' && lead ? [lead] : [], seenBy: [me, ...(near[x] ? [near[x]!] : [])] }), kind: `after.${x}` as const, data: null }));
}

const factOf = (x: Where, b: Between, c: C): Fact | null => { for (const f of lately(c.s, b.at, b.after!.since, `after.${x}`)) return f; return null; };
const open = (b: Between, field: Field): Where[] => (Object.keys(b.after!.near) as Where[]).filter((x) => b.after!.did[x] === undefined && (x !== 'leader' || field.breath === LAST_BREATH));

/** One of them in each breath, with a word to whoever is there. */
export function can(field: Field, b: Between, who: PersonId, c: C): Form[] {
  if (who !== leaderOf(c.s) || b.leads[b.after!.mine] !== who) return [];
  const make = (more: Partial<Form>): Form => form({ verb: 'shout', at: b.at, venue: 'hall', ...more });
  return [
    ...open(b, field).flatMap((x) => { const f = factOf(x, b, c), near = b.after!.near[x]; return f ? [make({ to: near ? [near] : [], about: [f.id], aims: [...PLACES[x]], parts: ['aim', 'about'], seenBy: x === 'credit' ? captainsOf(field, b.after!.mine).filter((p) => p !== who && p !== near) : [] })] : []; }),
    make({ verb: 'stand' }),
  ];
}
export const scene = (field: Field, b: Between): FieldScene => ({ kind: 'field', phase: 'after', mine: null, breath: field.breath + 1, see: [], told: PARTS.filter((p) => field.parts[b.after!.mine][p].captain).map((p) => ({ part: p, captain: field.parts[b.after!.mine][p].captain, say: field.parts[b.after!.mine][p].told })), heard: null, ridersLeft: 0 });

/** A breath of it is over. Whatever you went to is done, and after the third the others have done the rest. */
export function hour(field: Fought, c: C): Made[] {
  const b = betweenOf(field)!, x = b.after!, me = leaderOf(c.s), facts: Made[] = [];
  for (const a of b.acts.splice(0)) {
    const f = a.about?.startsWith('f:') ? c.s.facts[a.about as Fact['id']] : null, where = f?.kind.slice('after.'.length) ?? '', aim = a.say?.aim;
    if (a.by !== me || !f || !isWhere(where) || !aim || !open(b, field).includes(where) || !(PLACES[where] as readonly Aim[]).includes(aim)) continue;
    x.did[where] = aim;
    facts.push(...leaves(where, aim, me, a, [f.id], field, b, c));
  }
  field.breath += 1;
  if (field.breath < LAST_BREATH + 3 && open(b, field).length > 0) return facts;
  x.over = true;
  for (const where of Object.keys(x.near) as Where[]) {
    if (x.did[where]) continue;
    const near = x.near[where] ?? null, aim = near ? alone(where, near, field, x.mine, b, c) : null, f = factOf(where, b, c);
    if (aim) x.did[where] = aim;
    facts.push(...leaves(where, aim, near, null, f ? [f.id] : [], field, b, c));
  }
  return facts;
}

const YES: readonly string[] = ['as-you-would', 'own-way', 'usual'];
/** What somebody does there whom nobody sees. "Do not" holds where somebody would listen to it, and otherwise it is their own nature. */
export function alone(where: Where, near: PersonId, field: Field, side: Side, b: Between, c: C): Aim | null {
  const told = PARTS.map((p) => field.parts[side][p]).find((p) => p.captain === near)?.told ?? null, not = told?.doNot?.aim, head = b.leads[side];
  const asked = (who: PersonId, more: Partial<Act>): boolean => YES.includes(c.ask.mind.decide(near, act({ by: who, verb: 'order', to: [near], at: b.at, about: b.at, ...more }), c.s).does);
  switch (where) {
    case 'pursuit': {
      if (not === 'chase') return 'come-back';
      const foe = captainsOf(field, other(side))[0];
      if (foe && asked(foe, { verb: 'ask', about: foe, want: [{ that: 'stays', who: foe, what: b.at }] })) return 'promise';
      return 'chase';
    }
    case 'gate': return not === 'raid' || not === 'burn' || not === 'take' || (head && head !== near && asked(head, { say: say({ aim: 'guard', about: b.at }) })) ? 'guard' : 'raid';
    case 'wounded': case 'lame': return told?.why || not ? 'bring' : null;
    case 'road': case 'crossing': case 'stand': return null;
    default: return null;
  }
}

/** The facts a place leaves behind, with somebody there or without. */
function leaves(where: Where, aim: Aim | null, by: PersonId | null, a: Act | null, cause: Fact['id'][], field: Field, b: Between, c: C): Made[] {
  const { mine } = b.after!, me = leaderOf(c.s), all = captainsOf(field, mine).filter((x) => x !== by), foes = captainsOf(field, other(mine)).filter((x) => isFree(x, c.s)), foe = b.leads[other(mine)], there = [...new Set([me, ...(by ? [by] : []), ...all])];
  const fact = (what: string, who: PersonId[], charges: Made['charges'] = []): Made => ({ ...here(c.s, b.at, by, cause, { act: a, who: who.filter((x) => x !== by), charges, seenBy: [...new Set([...there, ...who])] }), kind: `after.${what}`, data: null });
  switch (where) {
    case 'pursuit': return aim === 'promise' ? [fact('quarter', foes, [charge('R', 2, 1, 'gave', foes)])] : aim === 'chase' ? [fact('run-down', foes, [charge('F', 2, -1, 'pressed', foes, true)])] : [fact('called-back', foes)];
    case 'baggage': return aim === 'guard' ? [fact('kept-for-you', all)] : aim === 'settle' ? [fact('shared-out', all, [charge('L', 2, 1, 'gave', all), charge('S', 2, 1, 'gave', all)])] : [fact('plundered', all, [charge('L', 2, -1, 'pressed', all)])];
    case 'leader': return !foe ? [] : aim === 'take' ? [fact('laid-hands-on', [foe], [charge('F', 3, -1, 'pressed', [foe])])] : aim === 'promise' ? [fact('terms', [foe], [charge('L', 2, 1, 'gave', [foe])])] : aim === 'leave' ? [fact('let-go', [foe], [charge('R', 3, 1, 'gave', [foe])])] : [fact('got-away', [foe])];
    case 'wounded': case 'lame': return aim ? [fact('fetched', all, [charge('S', 2, 1, 'gave', all), charge('R', 2, 1, 'gave', all)])] : [fact('lay-till-night', all, [charge('S', 2, -1, 'pressed', all)])];
    case 'gate': { const town = present(b.at, c.s).filter((p) => !there.includes(p) && !foes.includes(p)); return aim === 'guard' ? [fact('orderly', town, [charge('L', 2, 1, 'gave', town)])] : aim === 'raid' ? [fact('sacked', town, [charge('S', 3, -1, 'pressed', town, true)])] : []; }
    case 'credit': return aim ? [fact('named', b.after!.near.credit ? [b.after!.near.credit] : [], [charge('E', 3, 1, 'gave', b.after!.near.credit ? [b.after!.near.credit] : [])])] : [fact('claimed', all, [charge('E', 2, -1, 'pressed', all)])];
    case 'road': return aim ? [fact('kept-together', all)] : [fact('scattered', all)];
    case 'crossing': return aim ? [fact('held-the-ford', all, [charge('F', 2, 1, 'gave', all)])] : [];
    case 'stand': return aim ? [fact('brought-off', b.after!.near.stand ? [b.after!.near.stand] : [], [charge('F', 2, 1, 'gave', b.after!.near.stand ? [b.after!.near.stand] : [])])] : [fact('left-standing', b.after!.near.stand ? [b.after!.near.stand] : [], [charge('R', 3, -1, 'pressed', b.after!.near.stand ? [b.after!.near.stand] : [])])];
    case 'carts': return aim ? [fact('carts-saved', all)] : [fact('carts-lost', all)];
  }
}
