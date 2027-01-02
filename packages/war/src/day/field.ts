/** A field in the world, from the evening on which two hosts stand at one place to the minute somebody holds it. War.md, sections 5 to 8 and 12. */
import type { Act, Band, BandId, Field, Int, Json, Part, PersonId, PlaceId, PowerId, Sentence } from '@holds/contracts';
import { facing, inLine, isFront, isSmall, LAST_BREATH, other, partOf, PARTS, sentence, type Side, SIDES, sideOf, standardOf } from '../field/shape.ts';
import {
  act, also, bandsOf, base, BREATH, type C, charge, dawnAfter, due, here, isFree, lately, leaderOf, type Made, NOBODY, nothing, order, type Out, placeAt, placeOf, present, say, seatOf, standsAt, why,
} from '../world.ts';
import { home } from '../road.ts';
import { secretly } from '../siege.ts';
import { hour, starts } from './after.ts';
import { asksOf, captainsOf, type Step, step } from './breaths.ts';
import { falls, over, raided, refusal, taken } from './end.ts';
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
/** Whether the leader stands there and one of the sides is theirs. */
const attended = (m: Meets, c: C): boolean => { const me = leaderOf(c.s); return m.how !== 'raid' && isFree(me, c.s) && placeOf(me, c.s) === m.at && m.sides.some((w) => c.s.slices.rivals.powers[w]?.head === me); };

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
  if (attended(m, c) && !c.mine.field) c.mine.field = fieldOf(m, hostsOf(m, c), c);
  return nothing(c);
}
const WAITS: readonly string[] = ['field.dawn', 'field.far'];
/** Nobody walks away from a line in the morning, and nobody lays a table before it. */
export const inBattle = (at: PlaceId, c: C): boolean =>
  c.mine.field?.at === at || c.s.slices.time.queue.some((q) => 'due' in q.what && q.what.due.to === 'war' && WAITS.includes(q.what.due.what) && meetsOf(q.what.due.data).at === at);
const sameField = (a: Meets, b: Meets): boolean => a.at === b.at && a.sides.includes(b.sides[0]) && a.sides.includes(b.sides[1]);

/** The morning. Those who came in the night stand with the reserve, and whoever is not played by anybody is placed anew. */
export function dawn(m: Meets, c: C): Out {
  m = { ...m, how: howIs(m, c) };
  const opened = m.how === 'assault' && m.act?.say?.aim === 'take' ? secretly(m.at, m.sides[0], c) : null;
  if (opened) { if (c.mine.field?.at === m.at) c.mine.field = null; return opened; }
  const { now } = c.s.slices.time, hosts = hostsOf(m, c), fresh = fieldOf(m, hosts, c), old = c.mine.field as Fought | null, mine = old && betweenOf(old)?.phase === 'eve' && old.at === m.at ? old : null;
  if (!fresh) { if (mine) c.mine.field = null; return gone(m, hosts, c); }
  if (!attended(m, c) || (old && !mine)) {
    if (mine) c.mine.field = null;
    return { ...nothing(c), dues: [due('field.far', now + BREATH * through(fresh, c).breath, m as unknown as Json)] };
  }
  const me = leaderOf(c.s), side: Side = c.s.slices.rivals.powers[m.sides[0]]?.head === me ? 0 : 1, field = mine ? stays(mine, fresh, side, c) : fresh, b = betweenOf(field)!;
  b.phase = 'day';
  b.slept = mine ? standardOf(field, me)?.part ?? null : null;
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
    p.ground = now[part].ground;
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
function through(field: Fought, c: C): { field: Fought; breath: Int; holds: Side | null; last: Step } {
  const b = betweenOf(field)!, ask = asksOf(c, b.how), most = b.how === 'raid' ? 4 : LAST_BREATH;
  b.phase = 'day';
  for (;;) {
    const last = step(c, field, b, ask), { end } = last.out;
    if (end) return { field, breath: field.breath, holds: end.holds, last };
    if (field.breath < most) continue;
    // After four breaths of a raid the side with the higher heart has what it came for.
    const [x, y] = SIDES.map((s) => (inLine(field.parts[s].middle) ? field.parts[s].middle.nerve : 0)) as [Int, Int];
    return { field, breath: field.breath, holds: x === y ? 1 : x > y ? 0 : 1, last };
  }
}
export function far(m: Meets, c: C): Out {
  const hosts = hostsOf(m, c), field = fieldOf(m, hosts, c);
  if (!field) return gone(m, hosts, c);
  const { holds, last } = through(field, c);
  return over(field, betweenOf(field)!, holds, last.facts.filter((f) => f.kind === 'nerve.lost' && holds !== null && f.data.side === other(holds)), c);
}

/** The breath the leader is in. */
export function next(c: C): Out {
  const field = c.mine.field as Fought | null, b = betweenOf(field), me = leaderOf(c.s);
  if (!field || !b || b.phase === 'eve') return nothing(c);
  const on = (facts: Made[]): Out => ({ ...nothing(c), facts, dues: [due('field.breath', c.s.slices.time.now + BREATH, b.at)] });
  const done = (holds: Side | null, facts: Made[]): Out => { c.mine.field = null; return over(field, b, holds, facts, c); };
  if (b.phase === 'after') { const facts = hour(field, c); return b.after!.over ? done(b.after!.holds, facts) : on(facts); }
  const side = b.leads.indexOf(me) as Side | -1, ends = (holds: Side | null, facts: Made[]): Out => (holds !== null && side !== -1 && b.how !== 'raid' && isFree(me, c.s) ? on([...facts, ...starts(field, b, holds, side, facts.length > 0 ? [facts.findLastIndex((f) => f.kind === 'nerve.lost' || f.kind === 'field.breath')] : b.cause, c)]) : done(holds, facts));
  if (b.caught && side !== -1) {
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
  if (side !== -1 && at && at !== 'reserve' && b.how !== 'raid' && out.went.some((x) => x.side === side && x.part === at && x.how === 'broken')) {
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
  const { holds, last } = field.breath >= LAST_BREATH || inLineNone(field, side) ? { holds: other(side) as Side | null, last: null } : through(field, c);
  c.mine.field = null;
  return over(field, b, holds, [...facts, ...(last?.facts.filter((f) => f.kind === 'nerve.lost') ?? [])], c);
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
  if (b.phase === 'eve') plans(field, side, clear); else b.acts.push(b.phase === 'after' ? a : clear);
  return nothing(c);
}
/** Going back before anybody has touched anybody. It costs the way, and both hosts have seen it. */
function refuses(field: Field, b: Between, side: Side, a: Act, c: C): Out {
  const out = nothing(c), to = placeAt((a.about ?? 'l:') as PlaceId, c.s)?.id ?? null;
  out.facts.push({ ...here(c.s, b.at, a.by, b.cause, { act: a, who: captainsOf(field, side).filter((x) => x !== a.by) }), kind: 'field.refused', data: null });
  out.acts.push(...home(b.bands[side].flatMap((id) => c.mine.bands[id] ?? []), c, [], b.at));
  const lead = b.bands[side].filter((id) => c.mine.bands[id]?.captain === a.by);
  if (to) out.acts.push(act({ by: a.by, verb: 'go', venue: 'road', at: to, about: to, say: say({ aim: 'come-back', about: to, at: to, means: { stock: {}, bands: lead, people: [] } }) }));
  c.mine.field = null;
  return out;
}
/** The council at nightfall: who stands where, with which sentence, and where your standard will be. */
function plans(field: Field, side: Side, a: Act): void {
  const parts = field.parts[side], to = partOf(a.about), standard = standardOf(field, a.by);
  if (a.verb === 'ride' && standard && to) {
    if (standard.part) { const p = parts[standard.part]; if (p.memo.stood) { p.memo.stood = false; p.nerve = Math.max(2, p.nerve - 1); } }
    standard.part = to;
    const p = parts[to];
    if (inLine(p) && !p.memo.stood) { p.memo.stood = true; p.nerve = Math.min(5, p.nerve + 1); }
  }
  if (a.verb !== 'shout' || !to) return;
  const from = PARTS.find((p) => a.to.includes(parts[p].captain ?? 'p:'));
  if (from && from !== to && !(isSmall(field) && isFront(to) && to !== 'middle')) {
    const [x, y] = [parts[from], parts[to]], ground = [x.ground, y.ground], stood = [x.memo.stood, y.memo.stood];
    parts[from] = y;
    parts[to] = x;
    [parts[from].ground, parts[to].ground] = ground as [Int, Int];
    [parts[from].memo.stood, parts[to].memo.stood] = stood as [boolean, boolean];
  }
  if (a.say) parts[to].told = a.say;
}
/** A sentence given in an open talk, with a clause more than the council has time for. */
export function briefed(who: readonly PersonId[], told: Sentence, c: C): void {
  const field = c.mine.field, b = betweenOf(field);
  if (!field || b?.phase !== 'eve') return;
  for (const side of SIDES) for (const part of PARTS) { const p = field.parts[side][part]; if (p.captain && who.includes(p.captain)) p.told = told; }
}
export type { Meets };
