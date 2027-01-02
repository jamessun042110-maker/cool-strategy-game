/** A field in the world, from the evening on which two hosts stand at one place to the minute somebody holds it. War.md, sections 5 to 8 and 12. */
import type { Act, Band, BandId, FactOf, Field, FieldPart, Int, Json, Part, PersonId, PlaceId, PowerId, Sentence } from '@holds/contracts';
import { toldTo } from '../field/breath.ts';
import { facing, inLine, isFront, isRiders, isSmall, LAST_BREATH, nobody, other, partOf, PARTS, sentence, type Side, SIDES, sideOf, standardOf } from '../field/shape.ts';
import {
  act, also, bandsOf, base, BREATH, type C, charge, DAY, dawnAfter, due, here, isFree, lately, leaderOf, type Made, NOBODY, nothing, order, type Out, placeAt, placeOf, powerOf, present, say, seatOf, standsAt, strongest, under, why,
} from '../world.ts';
import { friendsOf } from '../call.ts';
import { secretly } from '../siege.ts';
import { hour, starts } from './after.ts';
import { asksOf, captainsOf, type Step, step } from './breaths.ts';
import { falls, over, raided, refusal, taken } from './end.ts';
import { BANK, closed, digs, plans, refuses, sits, wary } from './eve.ts';
import { fieldOf, hostAt, mounts, word } from './host.ts';
import { betweenOf, type Between, type Fought, type Ground, type Host, fixed } from './kept.ts';

/** What a due needs to find its field again. */
interface Meets extends Ground { sides: [PowerId, PowerId] }
/** Men called up stand before an open place. A garrison, and whoever is behind a bank or a wall, is stormed. */
const howIs = (m: Meets, c: C): Ground['how'] => {
  if (m.how !== 'assault') return m.how;
  return (placeAt(m.at, c.s)?.wall ?? 0) === 0 && bandsOf(c, (b) => b.of === m.sides[1] && b.from !== null && standsAt(b) === m.at).length > 0 ? 'field' : 'assault';
};
/** A step of a day on foot, and an hour where everybody rides. */
const stepOf = (f: Field): Int => (isRiders(f) ? 2 * BREATH : BREATH);
const meetsOf = (d: Json): Meets => d as unknown as Meets;
const hostsOf = (m: Meets, c: C): [Host, Host] => [hostAt(0, m.sides[0], m, c, m.sides[1]), hostAt(1, m.sides[1], m, c, m.sides[0])];
/** Whether the leader stands there, with one of the sides theirs, or with men of their own in somebody else's line. */
function attended(m: Meets, c: C): boolean {
  const me = leaderOf(c.s), own = powerOf(me, c.s)?.id;
  if (m.how === 'raid' || !own || !isFree(me, c.s) || placeOf(me, c.s) !== m.at) return false;
  return m.sides.includes(own) || (m.sides.some((w) => friendsOf(w, c).includes(own)) && bandsOf(c, (b) => b.of === own && standsAt(b) === m.at).length > 0);
}
const sideFor = (field: Fought, c: C): Side => sideOf(field, betweenOf(field)!.leads, leaderOf(c.s)) ?? 0;

/** Two sides stand at one place. They fight in the morning, and a raid does not wait for it. */
export function meets(m: Meets, c: C): Out {
  const { now } = c.s.slices.time, raid = m.how === 'raid', dawn = dawnAfter(now);
  m = { ...m, how: howIs(m, c) };
  const others = waiting(m.at, c);
  // Two captains of one ruler who were sent for the same thing fight one battle. The second has his answer the day after.
  const same = others.find((x) => sameField(x, m));
  if (same) return m.act && same.act && m.act.by !== same.act.by ? { ...nothing(c), dues: [due('field.dawn', dawn + DAY, m as unknown as Json)] } : nothing(c);
  if (raid) return { ...nothing(c), dues: [due('field.far', now + 4 * BREATH, m as unknown as Json)] };
  // Nobody stands in two fields on one morning. Whoever has one before them already meets the other a day later, if they are still there.
  const later = DAY * others.filter((x) => x.how !== 'raid' && x.sides.some((w) => m.sides.some((v) => friendsOf(w, c).includes(v)))).length;
  // Whoever walks beside the leader arrives in the same minute, and after them.
  return { ...nothing(c), dues: [due('field.eve', later === 0 ? now : dawn + later - Math.floor(DAY / 2), m as unknown as Json), due('field.dawn', dawn + later, m as unknown as Json)] };
}
/** Two hosts lie at one place, and there is time until the morning. */
export function evening(m: Meets, c: C): Out {
  const now = today(m, c);
  if ('facts' in now) return nothing(c);
  m = now;
  if (attended(m, c) && !c.mine.field) {
    const field = fieldOf(m, hostsOf(m, c), c), b = betweenOf(field);
    if (field && b && standardOf(field, leaderOf(c.s))) { b.shut = closed(field, b, c); c.mine.field = field; }
  }
  return nothing(c);
}
const WAITS: readonly string[] = ['field.dawn', 'field.far'];
/** The fields that wait for their morning at one place, or are fought there where the leader does not see it. */
const waiting = (at: PlaceId, c: C): Meets[] => c.s.slices.time.queue.flatMap((q) => ('due' in q.what && q.what.due.to === 'war' && WAITS.includes(q.what.due.what) && meetsOf(q.what.due.data).at === at ? [meetsOf(q.what.due.data)] : []));
/** Nobody walks away from a line in the morning, and nobody lays a table before it. */
export const inBattle = (at: PlaceId, c: C): boolean =>
  c.mine.field?.at === at || waiting(at, c).length > 0;
const sameField = (a: Pick<Meets, 'at' | 'sides'>, b: Pick<Meets, 'at' | 'sides'>): boolean => a.at === b.at && a.sides.includes(b.sides[0]) && a.sides.includes(b.sides[1]);

/** A whole host that sets out before the morning has refused the day, and whoever lies opposite has seen it. Nobody who rides away has an evening there. */
export function turnsBack(f: FactOf<'set-out'>, c: C): Out {
  const out = nothing(c), at = f.where && base(f.where), a = f.act, by = f.by, of = by && under(by, c.s), eve = c.mine.field?.at === at && betweenOf(c.mine.field)?.phase === 'eve';
  if (!at || !a || !by || !of) return out;
  const waits = c.s.slices.time.queue.find((q) => 'due' in q.what && q.what.due.to === 'war' && q.what.due.what === 'field.dawn' && meetsOf(q.what.due.data).at === at), m = waits && 'due' in waits.what ? meetsOf(waits.what.due.data) : null;
  const own = m?.sides.map((w) => friendsOf(w, c)).find((list) => list.includes(of)), goes = a.say?.means.bands ?? [], there = own ? bandsOf(c, (b) => own.includes(b.of) && (standsAt(b) === at || goes.includes(b.id))) : [];
  const stuck = eve ? fixed(c.mine.field!, c) : [];
  if (eve && by === leaderOf(c.s)) c.mine.field = null;
  if (there.length === 0 || there.some((b) => !goes.includes(b.id) || stuck.includes(b.id))) return out;
  for (const x of lately(c.s, at, c.s.slices.time.now - DAY, 'field.refused')) if (x.by && own!.includes(under(x.by, c.s) ?? NOBODY)) return out;
  const who = there.map((b) => b.captain).filter((p) => p !== by);
  return { ...out, facts: [{ ...here(c.s, at, by, [...m!.cause, f.id], { act: a, who: [...new Set(who)], seenBy: [...new Set([by, ...who, ...present(at, c.s)])] }), kind: 'field.refused', data: null }] };
}
/** The morning. Those who came in the night stand with the reserve, and whoever is not played by anybody is placed anew. */
export function dawn(m: Meets, c: C): Out {
  const now = today(m, c);
  if ('facts' in now) return now;
  m = now;
  const opened = m.how === 'assault' && m.act?.say?.aim === 'take' ? secretly(m.at, m.sides[0], c) : null;
  if (opened) { if (c.mine.field?.at === m.at) c.mine.field = null; return opened; }
  const hosts = hostsOf(m, c), fresh = fieldOf(m, hosts, c), old = c.mine.field as Fought | null, mine = old && betweenOf(old)?.phase === 'eve' && sameField(old, m) ? old : null;
  if (!fresh) { if (mine) c.mine.field = null; return gone(m, hosts, c); }
  if (!attended(m, c) || !standardOf(fresh, leaderOf(c.s)) || (old && !mine)) {
    if (mine) c.mine.field = null;
    return { ...nothing(c), dues: [due('field.far', c.s.slices.time.now + stepOf(fresh) * through(fresh, c).breath, m as unknown as Json)] };
  }
  const me = leaderOf(c.s), side = sideFor(fresh, c), field = mine ? stays(mine, fresh, side, c) : fresh, b = betweenOf(field)!;
  b.phase = 'day';
  if (mine && isRiders(field)) mounts(field, c);
  wary(field, b, c);
  b.slept = mine ? betweenOf(mine)!.sat ?? standardOf(field, me)?.part ?? null : null;
  c.mine.field = field;
  return { ...nothing(c), dues: [due('field.breath', c.s.slices.time.now + stepOf(field), m.at)] };
}
/** The place may have changed hands since they came. Then whoever holds it now stands in the gate, and if it is one of their own, there is nothing left to do. */
function today(m: Meets, c: C): Meets | Out {
  const holds = placeAt(m.at, c.s)?.answersTo ?? NOBODY;
  if (!m.act || m.how === 'field' || holds === m.sides[1]) return { ...m, how: howIs(m, c) };
  if (friendsOf(m.sides[0], c).includes(holds)) return { ...nothing(c), facts: [order(m.act, c, m.act.say?.aim ?? 'hold', m.cause)] };
  const next: Meets = { ...m, sides: [m.sides[0], holds] };
  return { ...next, how: howIs(next, c) };
}
/** Your own plan as you left it in the evening, with whoever has come or gone since. If the ground has become narrower or wider, as much of it as still fits. */
function stays(old: Fought, fresh: Fought, side: Side, c: C): Fought {
  const was = betweenOf(old)!, is = betweenOf(fresh)!, mine = old.parts[side], now = fresh.parts[side], there = is.bands[side], came = there.filter((id) => !was.bands[side].includes(id));
  const small = isSmall(fresh), same = isSmall(old) === small, count = (ids: readonly BandId[]): Int => ids.reduce((n, id) => n + (c.mine.bands[id]?.men ?? 0), 0), still = (p: Part): BandId[] => mine[p].bands.filter((id) => there.includes(id));
  // Which parts of the evening each part of the morning is made of.
  const from: Record<Part, Part[]> = { left: small && !same ? [] : ['left'], middle: small && !same ? ['middle', 'left', 'right'] : ['middle'], right: small && !same ? [] : ['right'], reserve: ['reserve'] };
  const plan = Object.fromEntries(PARTS.map((p) => [p, from[p].flatMap(still)])) as Record<Part, BandId[]>;
  if (same || small) plan.reserve.push(...came);
  else [...plan.middle.splice(0), ...came].sort((a, b) => count([b]) - count([a]) || (a < b ? -1 : 1)).forEach((id, i) => plan[i === 0 ? 'middle' : i % 2 === 1 ? 'left' : 'right'].push(id));
  // Nobody lies behind a line that is empty.
  const steps = small && plan.middle.length === 0 && !(mine.middle.men > count(mine.middle.bands) && is.hands[side] > 0) && plan.reserve.length > 0;
  if (steps) { plan.middle = plan.reserve; plan.reserve = []; from.middle = [...from.middle, 'reserve']; from.reserve = []; }
  const ours = (f: Fought) => f.standards.filter((x) => sideOf(f, betweenOf(f)!.leads, x.who) === side), whose = (who: PersonId): Part => PARTS.find((p) => plan[p].some((id) => came.includes(id) && c.mine.bands[id]?.of === powerOf(who, c.s)?.id)) ?? 'reserve';
  const guests = ours(fresh).filter((x) => !old.standards.some((y) => y.who === x.who)).map((x) => ({ who: x.who, part: whose(x.who) }));
  const here = new Set([...there.flatMap((id) => { const who = oldest([id], c); return who ? [who] : []; }), ...PARTS.flatMap((p) => now[p].captain ?? [])]);
  // The hands of a place stand where they were put.
  const spare = (p: Part): Int => mine[p].men - count(mine[p].bands), hands = is.hands[side] > 0 ? [...PARTS].sort((a, b) => spare(b) - spare(a))[0]! : null;
  const parts = Object.fromEntries(PARTS.map((part) => {
    const bands = plan[part], men = count(bands) + (hands && from[part].includes(hands) ? is.hands[side] : 0), stood = from[part].find((q) => mine[q].men > 0), p = mine[stood ?? part];
    if (men === 0) return [part, { ...nobody(), ground: now[part].ground }];
    const captain = guests.find((x) => x.part === part)?.who ?? from[part].map((q) => mine[q].captain).find((x) => x !== null && here.has(x)) ?? oldest(bands, c);
    const kept = from[part].filter((q) => still(q).length > 0 || q === hands).map((q) => mine[q].nerve), nerve = Math.min(...(kept.length > 0 ? kept : bands.map((id) => PARTS.find((q) => now[q].bands.includes(id))).map((q) => (q ? now[q].nerve : 3))));
    // What somebody has dug in the night, or chosen by daylight, stays theirs.
    const ground = was.dug !== null && from[part].includes(was.dug) ? BANK : same && was.walked ? p.ground : now[part].ground;
    return [part, { ...p, bands, men, captain, nerve, ground, state: 'line', told: p.told ?? mine.middle.told ?? sentence('hold'), memo: { ...p.memo } }];
  })) as Record<Part, FieldPart>;
  const moved = (p: Part | null): Part | null => (p && small && (isFront(p) || steps) ? 'middle' : p), standards = ours(old).map((x) => ({ ...x, part: moved(x.part) }));
  for (const x of standards) if (x.part) parts[x.part].memo.stood = true;
  was.sat = moved(was.sat);
  const theirs = fresh.standards.filter((x) => sideOf(fresh, betweenOf(fresh)!.leads, x.who) !== side);
  return { ...fresh, parts: side === 0 ? [parts, fresh.parts[1]] : [fresh.parts[0], parts], standards: [...standards, ...guests, ...theirs] };
}
/** One of the two has left in the night, or nobody was there. */
function gone(m: Meets, hosts: [Host, Host], c: C): Out {
  const [came, kept] = hosts.map((h) => h.troops.length > 0);
  const own = hosts[0].troops.find((t) => t.captain && t.bands.some((id) => c.mine.bands[id]?.of === hosts[0].power))?.captain, who = hosts[0].leader ?? own ?? hosts[0].troops[0]?.captain ?? m.act?.by ?? null;
  if (came && !kept) return m.how === 'raid' ? raided(m, m.sides[0], hosts[0].troops.flatMap((t) => t.bands), who, true, [], c) : taken(m, c, m.sides[0], who, []);
  return { ...nothing(c), facts: [{ ...here(c.s, m.at, m.act?.by ?? null, m.cause), kind: 'field.none', data: null }] };
}

/** The whole day at once, on a copy, for a field the leader does not see. */
function through(field: Fought, c: C): { field: Fought; breath: Int; holds: Side | null; broke: Made[] } {
  const b = betweenOf(field)!;
  without(field, b, c);
  const ask = asksOf(c, b.how), most = b.how === 'raid' ? 4 : LAST_BREATH, broke: Made[] = [], own = new Map<PersonId, Made>();
  b.phase = 'day';
  for (;;) {
    const last = step(c, field, b, ask), { end } = last.out;
    // Of all that nobody sees, only what took the last heart of each part is told.
    broke.push(...lastBlows(last));
    for (const f of [...last.facts, ...b.untold.splice(0)]) if (f.kind === 'order.bent' && f.by) own.set(f.by, f);
    for (const x of last.out.went) { const who = field.parts[x.side][x.part].captain, f = who && own.get(who); if (x.how === 'off' && f) broke.push(f); }
    if (end) return { field, breath: field.breath, holds: end.holds, broke };
    if (field.breath < most) continue;
    // After four breaths of a raid the side with the higher heart has what it came for.
    const [x, y] = SIDES.map((s) => (inLine(field.parts[s].middle) ? field.parts[s].middle.nerve : 0)) as [Int, Int];
    return { field, breath: field.breath, holds: x === y ? 1 : x > y ? 0 : 1, broke };
  }
}
/** The player is not there, or no longer. His oldest captain has his word and his riders. */
function without(field: Fought, b: Between, c: C): void {
  const me = leaderOf(c.s);
  field.standards = field.standards.filter((x) => x.who !== me);
  for (const side of SIDES) {
    if (b.leads[side] === me) b.leads[side] = captainsOf(field, side).find((x) => x !== me && isFree(x, c.s)) ?? null;
    for (const part of PARTS) { const p = field.parts[side][part]; if (p.captain === me) p.captain = oldest(p.bands, c, me); }
  }
}
/** The captain of the largest of these bands who is there and free. */
const oldest = (bands: readonly BandId[], c: C, not: PersonId | null = null): PersonId | null => bands.flatMap((id) => c.mine.bands[id] ?? []).sort(strongest).find((b) => b.captain !== not && isFree(b.captain, c.s) && placeOf(b.captain, c.s) === standsAt(b))?.captain ?? null;
const lastBlows = ({ out, facts }: Step): Made[] => out.went.flatMap((x) => (x.how === 'broken' ? facts.filter((f) => f.kind === 'nerve.lost' && f.data.side === x.side && f.data.part === x.part).slice(-1) : []));
export function far(was: Meets, c: C): Out {
  const m = today(was, c);
  if ('facts' in m) return m;
  const hosts = hostsOf(m, c), field = fieldOf(m, hosts, c);
  if (!field) return gone(m, hosts, c);
  wary(field, betweenOf(field)!, c);
  const { holds, broke } = through(field, c);
  return over(field, betweenOf(field)!, holds, broke.filter((f) => f.kind !== 'nerve.lost' || holds === null || f.data.side === other(holds)), c);
}

/** The breath the leader is in. */
export function next(c: C): Out {
  const field = c.mine.field as Fought | null, b = betweenOf(field), me = leaderOf(c.s);
  if (!field || !b || b.phase === 'eve') return nothing(c);
  const on = (facts: Made[]): Out => ({ ...nothing(c), facts, dues: [due('field.breath', c.s.slices.time.now + (b.phase === 'after' ? BREATH : stepOf(field)), b.at)] });
  const done = (holds: Side | null, facts: Made[]): Out => { c.mine.field = null; return over(field, b, holds, facts, c); };
  if (b.phase === 'after') { const facts = hour(field, c); return b.after!.over ? done(b.after!.holds, facts) : on(facts); }
  // Whoever rides off the field has left his standard's place, and everybody there has seen it go.
  const left = isFree(me, c.s) && placeOf(me, c.s) !== b.at;
  if (left) { b.caught = null; const from = standardOf(field, me)?.part; b.acts = !from || from === 'reserve' ? [] : [act({ by: me, verb: 'ride', at: b.at, about: 'x:reserve' })]; }
  const side = sideOf(field, b.leads, me), ends = ({ holds, how }: NonNullable<Between['caught']>['end'] & object, facts: Made[]): Out => ((holds !== null || how !== 'camp') && side !== null && b.leads[side] === me && b.how !== 'raid' && isFree(me, c.s) ? on([...facts, ...starts(field, b, holds, side, facts.length > 0 ? [facts.findLastIndex((f) => f.kind === 'nerve.lost' || f.kind === 'field.breath')] : b.cause, c)]) : done(holds, facts));
  if (b.caught && side !== null) {
    const { part, end } = b.caught, a = b.acts.find((x) => x.by === me), p = field.parts[side][part];
    b.caught = null;
    // If the day is over and not lost, nobody is left who could lay hands on you.
    if (end && a?.verb !== 'yield' && end.holds !== other(side)) return ends(end, []);
    if (a && a.verb !== 'stand' && a.verb !== 'yield') { if (end) return ends(end, []); } else if (a?.verb !== 'yield' && stays3(field, side, part, c)) {
      // They have turned round once more, for whoever stood there.
      b.held = true;
      Object.assign(p, { state: 'line', nerve: 1 });
      field.standards.find((x) => x.who === me)!.part = part;
    } else return given(field, b, side, part, end, c);
  }
  const at = left ? null : standardOf(field, me)?.part ?? null, { out, facts } = step(c, field, b, asksOf(c, b.how));
  if (left) without(field, b, c);
  const all: Made[] = [{ ...here(c.s, b.at, null, b.cause), kind: 'field.breath', data: { breath: field.breath } }, ...facts];
  if (side !== null && at && at !== 'reserve' && b.how !== 'raid' && !out.end && inLine(field.parts[side][at]) && out.went.some((x) => x.side === side && x.part === at)) {
    // Fresh men have come just as the others ran, and now they stand round you.
    standardOf(field, me)!.part = at;
  } else if (side !== null && at && at !== 'reserve' && b.how !== 'raid' && out.went.some((x) => x.side === side && x.part === at && x.how === 'broken')) {
    b.caught = { part: at, end: out.end };
    return on([...all, ...warned(field, side, at, all.length - 1, c)]);
  }
  return out.end ? ends(out.end, all) : on(all);
}
/** The captain opposite, or whoever leads them. */
const opposite = (field: Field, side: Side, part: Part, b: Between): PersonId | null => (isFront(part) ? facing(field, side, part).captain : null) ?? b.leads[other(side)] ?? captainsOf(field, other(side))[0] ?? null;
/** If somebody beside you knows why the man opposite takes nobody alive, he says so now. */
function warned(field: Field, side: Side, part: Part, cause: Int, c: C): Made[] {
  const me = leaderOf(c.s), foe = opposite(field, side, part, betweenOf(field)!), no = foe && refusal(me, foe, field.at, c);
  return no?.known ? [{ ...here(c.s, field.at, no.known, [no.fact, cause], { who: foe ? [foe] : [], seenBy: [...new Set([me, no.known])] }), kind: 'sign', data: { line: 'sign.no-quarter' } }] : [];
}
/** Two of three: a promise kept to them and none broken, the night among them, and another day in one line with them. Once a day. */
function stays3(field: Field, side: Side, part: Part, c: C): boolean {
  const b = betweenOf(field)!, me = leaderOf(c.s), who = field.parts[side][part].captain;
  if (b.held || field.breath >= LAST_BREATH) return false;
  const before = (): boolean => { if (who) for (const f of lately(c.s, who, 0, 'field.won', 'field.lost')) if ((f.by === me || f.who.includes(me)) && (f.by === who || f.who.includes(who))) return true; return false; };
  return [who !== null && word(me, [who], c) === 1, b.slept === part, before()].filter(Boolean).length >= 2;
}
/** You are in the hands of the captain opposite. The others go on without you. */
function given(field: Fought, b: Between, side: Side, part: Part, end: NonNullable<Between['caught']>['end'], c: C): Out {
  const me = leaderOf(c.s), facts = falls(me, opposite(field, side, part, b), field.sides[other(side)], b, c);
  without(field, b, c);
  b.acts = [];
  const { holds, broke } = end ? { holds: end.holds, broke: [] } : through(field, c);
  c.mine.field = null;
  return over(field, b, holds, [...facts, ...broke], c);
}

// ------------------------------------------------------------------ what a leader says on it

/** On the evening an act changes the plan at once. By day it waits for its breath, and everybody moves together. */
export function said(a: Act, c: C): Out {
  const field = c.mine.field as Fought | null, b = betweenOf(field), side = field && b ? sideOf(field, b.leads, a.by) : null;
  if (!field || !b || side === null) return nothing(c);
  const about = a.verb === 'send-rider' || (a.verb === 'shout' && b.phase === 'eve') ? partOf(a.about) ?? PARTS.find((p) => a.to.includes(field.parts[side][p].captain ?? 'p:')) ?? null : partOf(a.about);
  const clear: Act = { ...a, about: about && `x:${about}` };
  if (b.phase === 'eve' && a.verb === 'break-off') return refuses(field, b, side, a, c);
  // A word to somebody that was begun in the evening reaches him before the first breath, and later it reaches nobody.
  const mine = standardOf(field, a.by)?.part ?? null;
  if (b.phase === 'day' && a.verb === 'shout' && about && about !== mine) { if (field.breath === 0 && a.say && b.leads[side] === a.by) field.parts[side][about].told = toldTo(field.parts[side][about], a.say); return nothing(c); }
  if (b.phase === 'eve') { if (a.verb === 'stand') sits(field, b, side, about); else if (a.say?.aim === 'build') digs(field, b, side, about); else plans(field, side, clear); } else b.acts.push(b.phase === 'after' ? a : clear);
  return nothing(c);
}
/** A sentence given in an open talk, with a clause more than the council has time for. */
export function briefed(who: readonly PersonId[], told: Sentence, c: C): void {
  const field = c.mine.field, b = betweenOf(field);
  if (!field || b?.phase !== 'eve') return;
  for (const side of SIDES) for (const part of PARTS) { const p = field.parts[side][part]; if (p.captain && who.includes(p.captain)) p.told = toldTo(p, told); }
}
export type { Meets };
