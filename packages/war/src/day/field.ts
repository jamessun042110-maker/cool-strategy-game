/** A field in the world, from the evening on which two hosts stand at one place to the minute somebody holds it. War.md, sections 5 to 8 and 12. */
import type { Act, Band, BandId, FactOf, Field, Int, Json, Part, PersonId, PlaceId, PowerId, Sentence } from '@holds/contracts';
import { facing, inLine, isFront, isSmall, LAST_BREATH, other, partOf, PARTS, sentence, type Side, SIDES, sideOf, standardOf } from '../field/shape.ts';
import {
  act, also, bandsOf, base, BREATH, type C, charge, DAY, dawnAfter, due, here, isFree, lately, leaderOf, type Made, NOBODY, nothing, order, type Out, placeAt, placeOf, powerOf, present, say, seatOf, standsAt, under, why,
} from '../world.ts';
import { friendsOf } from '../call.ts';
import { secretly } from '../siege.ts';
import { hour, starts } from './after.ts';
import { asksOf, captainsOf, type Step, step } from './breaths.ts';
import { falls, over, raided, refusal, taken } from './end.ts';
import { closed, digs, plans, refuses, sits, wary } from './eve.ts';
import { fieldOf, hostAt, word } from './host.ts';
import { betweenOf, type Between, type Fought, type Ground, type Host } from './kept.ts';

/** What a due needs to find its field again. */
interface Meets extends Ground { sides: [PowerId, PowerId] }
/** Men called up stand before an open place. A garrison, and whoever is behind a bank or a wall, is stormed. */
const howIs = (m: Meets, c: C): Ground['how'] => {
  if (m.how !== 'assault') return m.how;
  return (placeAt(m.at, c.s)?.wall ?? 0) === 0 && bandsOf(c, (b) => b.of === m.sides[1] && b.from !== null && standsAt(b) === m.at).length > 0 ? 'field' : 'assault';
};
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
  if (c.s.slices.time.queue.some((q) => 'due' in q.what && q.what.due.to === 'war' && WAITS.includes(q.what.due.what) && sameField(meetsOf(q.what.due.data), m))) return nothing(c);
  // Whoever walks beside the leader arrives in the same minute, and after them.
  return { ...nothing(c), dues: raid ? [due('field.far', now + 4 * BREATH, m as unknown as Json)] : [due('field.eve', now, m as unknown as Json), due('field.dawn', dawn, m as unknown as Json)] };
}
/** Two hosts lie at one place, and there is time until the morning. */
export function evening(m: Meets, c: C): Out {
  if (attended(m, c) && !c.mine.field) {
    const field = fieldOf(m, hostsOf(m, c), c), b = betweenOf(field);
    if (field && b && standardOf(field, leaderOf(c.s))) { b.shut = closed(field, b, c); c.mine.field = field; }
  }
  return nothing(c);
}
const WAITS: readonly string[] = ['field.dawn', 'field.far'];
/** Nobody walks away from a line in the morning, and nobody lays a table before it. */
export const inBattle = (at: PlaceId, c: C): boolean =>
  c.mine.field?.at === at || c.s.slices.time.queue.some((q) => 'due' in q.what && q.what.due.to === 'war' && WAITS.includes(q.what.due.what) && meetsOf(q.what.due.data).at === at);
const sameField = (a: Meets, b: Meets): boolean => a.at === b.at && a.sides.includes(b.sides[0]) && a.sides.includes(b.sides[1]);

/** A whole host that sets out before the morning has refused the day, and whoever lies opposite has seen it. Nobody who rides away has an evening there. */
export function turnsBack(f: FactOf<'set-out'>, c: C): Out {
  const out = nothing(c), at = f.where && base(f.where), a = f.act, by = f.by, of = by && under(by, c.s), eve = c.mine.field?.at === at && betweenOf(c.mine.field)?.phase === 'eve';
  if (!at || !a || !by || !of) return out;
  const waits = c.s.slices.time.queue.find((q) => 'due' in q.what && q.what.due.to === 'war' && q.what.due.what === 'field.dawn' && meetsOf(q.what.due.data).at === at), m = waits && 'due' in waits.what ? meetsOf(waits.what.due.data) : null;
  const own = m?.sides.map((w) => friendsOf(w, c)).find((list) => list.includes(of)), goes = a.say?.means.bands ?? [], there = own ? bandsOf(c, (b) => own.includes(b.of) && (standsAt(b) === at || goes.includes(b.id))) : [];
  if (eve && by === leaderOf(c.s)) c.mine.field = null;
  if (there.length === 0 || there.some((b) => !goes.includes(b.id))) return out;
  for (const x of lately(c.s, at, c.s.slices.time.now - DAY, 'field.refused')) if (x.by && own!.includes(under(x.by, c.s) ?? NOBODY)) return out;
  const who = there.map((b) => b.captain).filter((p) => p !== by);
  return { ...out, facts: [{ ...here(c.s, at, by, [...m!.cause, f.id], { act: a, who: [...new Set(who)], seenBy: [...new Set([by, ...who, ...present(at, c.s)])] }), kind: 'field.refused', data: null }] };
}
/** The morning. Those who came in the night stand with the reserve, and whoever is not played by anybody is placed anew. */
export function dawn(m: Meets, c: C): Out {
  m = { ...m, how: howIs(m, c) };
  const opened = m.how === 'assault' && m.act?.say?.aim === 'take' ? secretly(m.at, m.sides[0], c) : null;
  if (opened) { if (c.mine.field?.at === m.at) c.mine.field = null; return opened; }
  const { now } = c.s.slices.time, hosts = hostsOf(m, c), fresh = fieldOf(m, hosts, c), old = c.mine.field as Fought | null, mine = old && betweenOf(old)?.phase === 'eve' && old.at === m.at ? old : null;
  if (!fresh) { if (mine) c.mine.field = null; return gone(m, hosts, c); }
  if (!attended(m, c) || !standardOf(fresh, leaderOf(c.s)) || (old && !mine)) {
    if (mine) c.mine.field = null;
    return { ...nothing(c), dues: [due('field.far', now + BREATH * through(fresh, c).breath, m as unknown as Json)] };
  }
  const me = leaderOf(c.s), side = sideFor(fresh, c), field = mine ? stays(mine, fresh, side, c) : fresh, b = betweenOf(field)!;
  b.phase = 'day';
  wary(field, b, c);
  b.slept = mine ? betweenOf(mine)!.sat ?? standardOf(field, me)?.part ?? null : null;
  c.mine.field = field;
  return { ...nothing(c), dues: [due('field.breath', now + BREATH, m.at)] };
}
/** Your own plan as you left it in the evening, with whoever has come or gone since. */
function stays(old: Fought, fresh: Fought, side: Side, c: C): Fought {
  const mine = old.parts[side], now = fresh.parts[side], here = PARTS.flatMap((p) => now[p].captain ?? []);
  if (isSmall(old) !== isSmall(fresh)) {
    // What was said still holds, even if the ground has become too narrow for the plan, or too wide.
    for (const p of PARTS) for (const q of PARTS) if (mine[q].captain !== null && mine[q].captain === now[p].captain) now[p].told = mine[q].told;
    return fresh;
  }
  const known = betweenOf(old)!.bands[side], there = betweenOf(fresh)!.bands[side], came = there.filter((id) => !known.includes(id)), count = (ids: BandId[]): Int => ids.reduce((n, id) => n + (c.mine.bands[id]?.men ?? 0), 0);
  const ours = (f: Fought) => f.standards.filter((x) => sideOf(f, betweenOf(f)!.leads, x.who) === side), guests = ours(fresh).filter((x) => !old.standards.some((y) => y.who === x.who)).map((x) => ({ who: x.who, part: 'reserve' as Part }));
  for (const part of PARTS) {
    const p = mine[part], left = p.bands.filter((id) => !there.includes(id)), late = part === 'reserve' ? came : [];
    p.bands = [...p.bands.filter((id) => !left.includes(id)), ...late];
    p.men = Math.max(0, p.men - count(left)) + count(late);
    if (p.captain && !here.includes(p.captain)) p.captain = null;
    // Whoever rules somewhere and has come in the night has the word for those he stands with.
    const guest = part === 'reserve' ? guests[0]?.who : undefined;
    if (guest) p.captain = guest;
    p.captain ??= late.map((id) => c.mine.bands[id]!.captain).find((x) => here.includes(x)) ?? null;
    p.state = p.men > 0 ? 'line' : 'spent';
    if (p.nerve === 0 && p.men > 0) p.nerve = Math.min(...late.map((id) => PARTS.find((q) => now[q].bands.includes(id))).map((q) => (q ? now[q].nerve : 3)));
    p.told ??= sentence('hold');
    // What somebody has dug in the night, or chosen by daylight, stays theirs.
    if (!betweenOf(old)!.walked && betweenOf(old)!.dug === null) p.ground = now[part].ground;
  }
  const theirs = fresh.standards.filter((x) => sideOf(fresh, betweenOf(fresh)!.leads, x.who) !== side);
  return { ...fresh, parts: side === 0 ? [mine, fresh.parts[1]] : [fresh.parts[0], mine], standards: [...ours(old), ...guests, ...theirs] };
}
/** One of the two has left in the night, or nobody was there. */
function gone(m: Meets, hosts: [Host, Host], c: C): Out {
  const [came, kept] = hosts.map((h) => h.troops.length > 0);
  const who = hosts[0].leader ?? hosts[0].troops[0]?.captain ?? m.act?.by ?? null;
  if (came && !kept) return m.how === 'raid' ? raided(m, m.sides[0], hosts[0].troops.flatMap((t) => t.bands), who, true, [], c) : taken(m, c, m.sides[0], who, []);
  return { ...nothing(c), facts: [{ ...here(c.s, m.at, m.act?.by ?? null, m.cause), kind: 'field.none', data: null }] };
}

/** The whole day at once, on a copy, for a field the leader does not see. */
function through(field: Fought, c: C): { field: Fought; breath: Int; holds: Side | null; broke: Made[] } {
  const b = betweenOf(field)!, ask = asksOf(c, b.how), most = b.how === 'raid' ? 4 : LAST_BREATH, broke: Made[] = [], own = new Map<PersonId, Made>();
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
const lastBlows = ({ out, facts }: Step): Made[] => out.went.flatMap((x) => (x.how === 'broken' ? facts.filter((f) => f.kind === 'nerve.lost' && f.data.side === x.side && f.data.part === x.part).slice(-1) : []));
export function far(m: Meets, c: C): Out {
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
  const on = (facts: Made[]): Out => ({ ...nothing(c), facts, dues: [due('field.breath', c.s.slices.time.now + BREATH, b.at)] });
  const done = (holds: Side | null, facts: Made[]): Out => { c.mine.field = null; return over(field, b, holds, facts, c); };
  if (b.phase === 'after') { const facts = hour(field, c); return b.after!.over ? done(b.after!.holds, facts) : on(facts); }
  const side = sideOf(field, b.leads, me), ends = (holds: Side | null, facts: Made[]): Out => (holds !== null && side !== null && b.leads[side] === me && b.how !== 'raid' && isFree(me, c.s) ? on([...facts, ...starts(field, b, holds, side, facts.length > 0 ? [facts.findLastIndex((f) => f.kind === 'nerve.lost' || f.kind === 'field.breath')] : b.cause, c)]) : done(holds, facts));
  if (b.caught && side !== null) {
    const { part, end } = b.caught, a = b.acts.find((x) => x.by === me), p = field.parts[side][part];
    b.caught = null;
    if (a && a.verb !== 'stand' && a.verb !== 'yield') { if (end) return ends(end.holds, []); } else if (a?.verb !== 'yield' && stays3(field, side, part, c)) {
      // They have turned round once more, for whoever stood there.
      b.held = true;
      Object.assign(p, { state: 'line', nerve: 1 });
      field.standards.find((x) => x.who === me)!.part = part;
    } else return given(field, b, side, part, c);
  }
  const at = standardOf(field, me)?.part ?? null, { out, facts } = step(c, field, b, asksOf(c, b.how));
  const all: Made[] = [{ ...here(c.s, b.at, null, b.cause), kind: 'field.breath', data: { breath: field.breath } }, ...facts];
  if (side !== null && at && at !== 'reserve' && b.how !== 'raid' && !out.end && inLine(field.parts[side][at]) && out.went.some((x) => x.side === side && x.part === at)) {
    // Fresh men have come just as the others ran, and now they stand round you.
    standardOf(field, me)!.part = at;
  } else if (side !== null && at && at !== 'reserve' && b.how !== 'raid' && out.went.some((x) => x.side === side && x.part === at && x.how === 'broken')) {
    b.caught = { part: at, end: out.end };
    return on([...all, ...warned(field, side, at, all.length - 1, c)]);
  }
  return out.end ? ends(out.end.holds, all) : on(all);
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
function given(field: Fought, b: Between, side: Side, part: Part, c: C): Out {
  const me = leaderOf(c.s), facts = falls(me, opposite(field, side, part, b), field.sides[other(side)], b, c);
  field.standards = field.standards.filter((x) => x.who !== me);
  b.acts = [];
  const { holds, broke } = field.breath >= LAST_BREATH || inLineNone(field, side) ? { holds: other(side) as Side | null, broke: [] } : through(field, c);
  c.mine.field = null;
  return over(field, b, holds, [...facts, ...broke], c);
}
const inLineNone = (field: Field, side: Side): boolean => PARTS.every((p) => !inLine(field.parts[side][p]));

// ------------------------------------------------------------------ what a leader says on it

/** On the evening an act changes the plan at once. By day it waits for its breath, and everybody moves together. */
export function said(a: Act, c: C): Out {
  const field = c.mine.field as Fought | null, b = betweenOf(field), side = field && b ? sideOf(field, b.leads, a.by) : null;
  if (!field || !b || side === null) return nothing(c);
  const about = a.verb === 'send-rider' || (a.verb === 'shout' && b.phase === 'eve') ? partOf(a.about) ?? PARTS.find((p) => a.to.includes(field.parts[side][p].captain ?? 'p:')) ?? null : partOf(a.about);
  const clear: Act = { ...a, about: about && `x:${about}` };
  if (b.phase === 'eve' && a.verb === 'break-off') return refuses(field, b, side, a, c);
  if (b.phase === 'eve') { if (a.verb === 'stand') sits(field, b, side, about); else if (a.say?.aim === 'build') digs(field, b, side, about); else plans(field, side, clear); } else b.acts.push(b.phase === 'after' ? a : clear);
  return nothing(c);
}
/** A sentence given in an open talk, with a clause more than the council has time for. */
export function briefed(who: readonly PersonId[], told: Sentence, c: C): void {
  const field = c.mine.field, b = betweenOf(field);
  if (!field || b?.phase !== 'eve') return;
  for (const side of SIDES) for (const part of PARTS) { const p = field.parts[side][part]; if (p.captain && who.includes(p.captain)) p.told = told; }
}
export type { Meets };
