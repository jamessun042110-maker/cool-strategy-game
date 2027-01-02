/** A field in the world, from the evening on which two hosts stand at one place to the minute somebody holds it. War.md, sections 5 to 8 and 12. */
import type { Act, Band, BandId, Field, Int, Json, Part, PersonId, PlaceId, PowerId, Sentence } from '@holds/contracts';
import { inLine, isFront, isSmall, LAST_BREATH, other, partOf, PARTS, sentence, type Side, SIDES, sideOf, standardOf } from '../field/shape.ts';
import {
  act, also, bandsOf, base, BREATH, type C, charge, dawnAfter, due, here, isFree, lately, leaderOf, type Made, NOBODY, nothing, order, type Out, placeAt, placeOf, present, say, seatOf, standsAt, why,
} from '../world.ts';
import { home } from '../road.ts';
import { after, secretly } from '../siege.ts';
import { asksOf, captainsOf, defeat, type Step, step, triumph } from './breaths.ts';
import { fieldOf, hostAt } from './host.ts';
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
  for (const part of PARTS) {
    const p = mine[part], left = p.bands.filter((id) => !there.includes(id)), late = part === 'reserve' ? came : [];
    p.bands = [...p.bands.filter((id) => !left.includes(id)), ...late];
    p.men = Math.max(0, p.men - count(left)) + count(late);
    if (p.captain && !here.includes(p.captain)) p.captain = null;
    p.captain ??= late.map((id) => c.mine.bands[id]!.captain).find((x) => here.includes(x)) ?? null;
    p.state = p.men > 0 ? 'line' : 'spent';
    if (p.nerve === 0 && p.men > 0) p.nerve = Math.min(...late.map((id) => PARTS.find((q) => now[q].bands.includes(id))).map((q) => (q ? now[q].nerve : 3)));
    p.told ??= sentence('hold');
    p.ground = now[part].ground;
  }
  const own = old.standards.filter((x) => sideOf(old, betweenOf(old)!.leads, x.who) === side), theirs = fresh.standards.filter((x) => sideOf(fresh, betweenOf(fresh)!.leads, x.who) !== side);
  return { ...fresh, parts: side === 0 ? [mine, fresh.parts[1]] : [fresh.parts[0], mine], standards: [...own, ...theirs] };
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
  const field = c.mine.field as Fought | null, b = betweenOf(field);
  if (!field || !b || b.phase !== 'day') return nothing(c);
  const { out, facts } = step(c, field, b, asksOf(c, b.how));
  const all: Made[] = [{ ...here(c.s, b.at, null, b.cause), kind: 'field.breath', data: { breath: field.breath } }, ...facts];
  if (!out.end) return { ...nothing(c), facts: all, dues: [due('field.breath', c.s.slices.time.now + BREATH, b.at)] };
  c.mine.field = null;
  return over(field, b, out.end.holds, all, c);
}

// ------------------------------------------------------------------ how it ends

/** Somebody holds the field, or nobody. The men who fell are taken off, and everybody learns what it was. */
function over(field: Fought, b: Between, holds: Side | null, before: Made[], c: C): Out {
  const began = SIDES.map((s) => b.bands[s].reduce((n, id) => n + (c.mine.bands[id]?.men ?? 0), b.hands[s])) as [Int, Int];
  const lost = SIDES.map((s) => bury(field, b, s, holds, c)) as [Int, Int], facts = [...before];
  const said = b.act;
  const all = SIDES.map((s) => [...new Set([b.leads[s], ...captainsOf(field, s)])].filter((x): x is PersonId => x !== null)) as [PersonId[], PersonId[]];
  const won = (s: Side): number => facts.push({ ...here(c.s, b.at, b.leads[s], b.cause, { who: all[s].filter((x) => x !== b.leads[s]), charges: triumph(all[s]), act: s === 0 ? said : null }), kind: 'field.won', data: { of: field.sides[s], over: known(field.sides[other(s)]), men: [began[s], began[other(s)]], lost: lost[s] } });
  const lose = (s: Side): number => facts.push({ ...here(c.s, b.at, b.leads[s], [...b.cause, ...undoing(field, s, before, c)], { who: all[s].filter((x) => x !== b.leads[s]), charges: defeat(all[s]), act: s === 0 ? said : null }), kind: 'field.lost', data: { of: field.sides[s], to: holds === null ? null : known(field.sides[other(s)]), men: [began[s], began[other(s)]], lost: lost[s] } });
  if (b.how === 'raid') return raided(b, field.sides[0], b.bands[0], b.leads[0], holds === 0, facts, c);
  for (const s of SIDES) if (known(field.sides[s])) { if (holds === s) won(s); else lose(s); }
  const out: Out = { ...nothing(c), facts }, runs = (s: Side): Out => flee(b.bands[s].flatMap((id) => c.mine.bands[id] ?? []), b.at, c);
  const aim = said?.say?.aim ?? 'take';
  after(b.at, holds === null ? null : field.sides[holds], holds === 0 && aim === 'take' && placeAt(b.at, c.s)?.answersTo !== field.sides[0], c);
  if (holds === 0) return also(out, taken(b, c, field.sides[0], b.leads[0], [facts.findIndex((f) => f.kind === 'field.won')]), runs(1));
  if (said) facts.push(order(said, c, aim, [facts.findIndex((f) => f.kind === 'field.lost')], why0));
  return also(out, runs(0));
}
/** What took the last heart of each part that broke. Whoever asks why the day was lost gets one of these. */
function undoing(field: Field, side: Side, now: readonly Made[], c: C): Made['cause'] {
  const last = (part: Part): boolean => field.parts[side][part].state === 'broken', then = (part: Part): number => c.s.slices.time.now - BREATH * (field.breath - field.parts[side][part].memo.moves.length), found: Made['cause'] = [];
  for (const f of lately(c.s, field.at, c.s.slices.time.now - LAST_BREATH * BREATH, 'nerve.lost')) if (f.data.side === side && last(f.data.part) && f.at === then(f.data.part)) found.push(f.id);
  now.forEach((f, i) => { if (f.kind === 'nerve.lost' && f.data.side === side && last(f.data.part)) found.push(i); });
  return found;
}
const why0 = why('because.they-held', 1), known = (of: PowerId): PowerId | null => (of === NOBODY ? null : of);

/** Takes the dead off their bands, and those of a broken part who have gone home. */
function bury(field: Field, b: Between, side: Side, holds: Side | null, c: C): Int {
  const broken = new Set(PARTS.filter((p) => field.parts[side][p].state === 'broken').flatMap((p) => field.parts[side][p].bands));
  let lost = Math.floor((b.fell[side].hands ?? 0) / 100);
  for (const id of b.bands[side]) {
    const band = c.mine.bands[id];
    if (!band) continue;
    // Whoever runs is run down, unless nobody holds the field behind them.
    const fell = Math.min(band.men, Math.floor(((b.fell[side][id] ?? 0) + (broken.has(id) && holds === other(side) ? 10 * band.men : 0)) / 100));
    band.men -= fell;
    lost += fell;
    if (band.from !== null && broken.has(id)) band.men -= Math.floor(band.men / 3);
    if (band.men < 1) delete c.mine.bands[id];
  }
  return lost;
}
/** Their band is inside. From then on the place answers to whoever holds it by force, until its people have another reason. */
function taken(m: Pick<Meets, 'at' | 'how' | 'cause' | 'act'>, c: C, by: PowerId, who: PersonId | null, cause: Made['cause']): Out {
  const place = placeAt(m.at, c.s), a = m.act, aim = a?.say?.aim ?? 'hold', out: Out = nothing(c);
  if (!who || !place) return out;
  if (aim === 'take' && place.answersTo !== by) out.facts.push({ ...here(c.s, m.at, who, [...m.cause, ...cause], { act: a }), kind: 'gate.opened', data: null });
  if (aim === 'burn') out.facts.push(burns(m.at, who, a, c, [...m.cause, ...cause]));
  if (a) out.facts.push(order(a, c, aim, [...m.cause, ...cause]));
  return out;
}
/** Nobody gains anything by it. */
export const burns = (at: PlaceId, by: PersonId, a: Act | null, c: C, cause: Made['cause']): Made => {
  const there = present(at, c.s).filter((p) => p !== by && base(c.s.slices.court.people[p]?.home ?? 'l:') === base(at));
  return { ...here(c.s, at, by, cause, { act: a, who: there, charges: [charge('S', 3, -1, 'pressed', there, true), charge('R', 3, -1, 'pressed', there, true)] }), kind: 'place.burned', data: { households: placeAt(at, c.s)?.households ?? 0 } };
};
/** Beaten men go to where they are at home, or to the nearest place that is still theirs. */
export function flee(who: readonly Band[], at: PlaceId, c: C): Out {
  const bands = who.filter((x) => standsAt(x) === base(at)), acts = home(bands, c, [], at), go = acts.flatMap((a) => a.say!.means.bands);
  // Nobody leads them, or there is nowhere to go.
  for (const x of bands) if (!go.includes(x.id) && x.captain !== leaderOf(c.s)) delete c.mine.bands[x.id];
  return { ...nothing(c), acts };
}

/** A sack for each man and two for each rider, or a silver for four sacks, out of the store first. */
function raided({ at, cause, act: a }: Ground, of: PowerId, who: readonly BandId[], by: PersonId | null, won: boolean, facts: Made[], c: C): Out {
  const place = placeAt(at, c.s), bands = who.flatMap((id) => c.mine.bands[id] ?? []), out = { ...nothing(c), facts };
  if (won && place && by) {
    const sacks = bands.reduce((n, x) => n + x.men * (x.mounted ? 2 : 1), 0), silver = Math.min(place.stock.silver, Math.floor(sacks / 4)), grain = Math.min(place.stock.grain, sacks - 4 * silver);
    const robbed = present(at, c.s).filter((p) => !bands.some((x) => x.captain === p)), raid = facts.length;
    facts.push({ ...here(c.s, at, by, cause, { act: a, who: place.holder ? [place.holder] : [], charges: [charge('P', 2, -1, 'pressed', robbed, true)] }), kind: 'raid.done', data: { of, took: { grain, silver } } });
    for (const [stock, n] of [['silver', silver], ['grain', grain]] as const) if (n > 0) facts.push({ ...here(c.s, at, by, [raid]), kind: 'stock.drawn', data: { from: at, stock, n, to: seatOf(of, c.s) } });
    if (a) facts.push(order(a, c, 'raid', [raid]));
  } else if (a) facts.push(order(a, c, 'raid', facts.length > 0 ? [facts.length - 1] : cause, why0));
  out.acts.push(...home(bands, c, [], at));
  return out;
}

// ------------------------------------------------------------------ what a leader says on it

/** On the evening an act changes the plan at once. By day it waits for its breath, and everybody moves together. */
export function said(a: Act, c: C): Out {
  const field = c.mine.field as Fought | null, b = betweenOf(field), side = field && b ? sideOf(field, b.leads, a.by) : null;
  if (!field || !b || side === null) return nothing(c);
  const about = a.verb === 'send-rider' || (a.verb === 'shout' && b.phase === 'eve') ? partOf(a.about) ?? PARTS.find((p) => a.to.includes(field.parts[side][p].captain ?? 'p:')) ?? null : partOf(a.about);
  const clear: Act = { ...a, about: about && `x:${about}` };
  if (b.phase === 'eve' && a.verb === 'break-off') return refuses(field, b, side, a, c);
  if (b.phase === 'eve') plans(field, side, clear); else b.acts.push(clear);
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
