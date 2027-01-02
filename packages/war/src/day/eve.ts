/** The evening before: what a leader can still do for the morning, and what the ground, the men and somebody on the other side make of it. War.md, sections 5 and 6. */
import type { Act, FactOf, Field, Form, Int, Part, PersonId, PlaceId } from '@holds/contracts';
import { friendsOf } from '../call.ts';
import { toldTo } from '../field/breath.ts';
import { facing, FRONTS, inLine, isFront, isSmall, other, PARTS, partOf, sentence, type Side, sideOf, standardOf } from '../field/shape.ts';
import { home } from '../road.ts';
import { act, bandsOf, base, type C, DAY, form, here, isFree, leaderOf, menIn, nothing, type Out, placeAt, placeOf, powerOf, say, standsAt } from '../world.ts';
import { captainsOf } from './breaths.ts';
import { betweenOf, type Between } from './kept.ts';

const YES: readonly string[] = ['as-you-would', 'own-way', 'usual'], DIGGERS = 100;
export const BANK = 150;

/** Going back before anybody has touched anybody. It costs the way, and both hosts have seen it. */
export function refuses(field: Field, b: Between, side: Side, a: Act, c: C): Out {
  const out = nothing(c), to = placeAt((a.about ?? 'l:') as PlaceId, c.s)?.id ?? null;
  out.facts.push({ ...here(c.s, b.at, a.by, b.cause, { act: a, who: captainsOf(field, side).filter((x) => x !== a.by) }), kind: 'field.refused', data: null });
  out.acts.push(...home(b.bands[side].flatMap((id) => c.mine.bands[id] ?? []), c, [], b.at));
  const lead = b.bands[side].filter((id) => c.mine.bands[id]?.captain === a.by);
  if (to) out.acts.push(act({ by: a.by, verb: 'go', venue: 'road', at: to, about: to, say: say({ aim: 'come-back', about: to, at: to, means: { stock: {}, bands: lead, people: [] } }) }));
  c.mine.field = null;
  return out;
}
/** The council at nightfall: who stands where, with which sentence, and where your standard will be. */
export function plans(field: Field, side: Side, a: Act): void {
  const parts = field.parts[side], to = partOf(a.about), standard = standardOf(field, a.by);
  if (a.verb === 'ride' && standard && to) {
    if (standard.part) { const p = parts[standard.part]; if (p.memo.stood) { p.memo.stood = false; p.nerve = Math.max(2, p.nerve - 1); } }
    standard.part = to;
    const p = parts[to];
    if (inLine(p) && !p.memo.stood) { p.memo.stood = true; p.nerve = Math.min(5, p.nerve + 1); }
  }
  if (a.verb !== 'shout' || !to) return;
  // Whoever leads two parts is told about one of them, and stays where he is.
  const from = a.to.includes(parts[to].captain ?? 'p:') ? to : PARTS.find((p) => a.to.includes(parts[p].captain ?? 'p:'));
  if (from && from !== to && !(isSmall(field) && isFront(to) && to !== 'middle')) {
    const [x, y] = [parts[from], parts[to]], ground = [x.ground, y.ground], stood = [x.memo.stood, y.memo.stood];
    parts[from] = y;
    parts[to] = x;
    [parts[from].ground, parts[to].ground] = ground as [Int, Int];
    [parts[from].memo.stood, parts[to].memo.stood] = stood as [boolean, boolean];
  }
  if (a.say) parts[to].told = toldTo(parts[to], a.say);
}

/** Why a host cannot go back any more: they would be hungry before they came to bread, or somebody stands on every road. */
export function closed(field: Field, b: Between, c: C): Between['shut'] {
  const me = leaderOf(c.s), side = b.leads.indexOf(me) as Side | -1;
  if (side === -1) return null;
  const mine = b.bands[side].flatMap((id) => c.mine.bands[id] ?? []), foes = friendsOf(field.sides[other(side)], c), own = friendsOf(field.sides[side], c), men = Math.max(1, menIn(mine)), days = Math.floor(mine.reduce((n, x) => n + x.food, 0) / men);
  if (placeAt(field.at, c.s)?.answersTo === field.sides[side]) return null;
  const ways = c.s.slices.land.roads.flatMap((r) => (base(r.a) === field.at ? [base(r.b)] : base(r.b) === field.at ? [base(r.a)] : []));
  if (ways.length > 0 && ways.every((at) => bandsOf(c, (x) => standsAt(x) === at && foes.includes(x.of) && x.men >= 40).length > 0)) return 'roads';
  // Within a day and a half of eating nothing they still get somewhere.
  const reach = (days + 1) * DAY + DAY / 2;
  const fed = Object.values(c.s.slices.land.places).some((p) => p.id !== field.at && (p.answersTo === null || own.includes(p.answersTo)) && (c.ask.land.travel(field.at, p.id, 'foot', c.s.slices.time.now, c.s)?.minutes ?? Infinity) <= reach);
  return fed ? null : 'bread';
}

/** What the evening is good for besides the council: their fires, the ground, a ditch, and somebody on the other side who has a reason. */
export function can(field: Field, b: Between, side: Side, who: PersonId, c: C): Form[] {
  const mine = field.parts[side], list: Form[] = [], ref = (p: Part) => `x:${p}` as const, make = (f: Pick<Form, 'verb'> & Partial<Form>): Form => form({ at: field.at, venue: 'hall', ...f });
  const standing = PARTS.filter((p) => inLine(mine[p])), fronts = FRONTS.filter((p) => inLine(mine[p]));
  if (b.sat === null && standing.length > 0) list.push(make({ verb: 'stand', about: standing.map(ref) }));
  if (!b.walked && b.how === 'field' && fronts.length > 0) list.push(make({ verb: 'go', venue: 'road', about: fronts.map(ref), aims: ['find-out'], parts: ['about'] }));
  const deep = fronts.filter((p) => mine[p].ground < BANK && mine[p].men >= DIGGERS && mine[p].captain && mine[p].captain !== who);
  if (b.how === 'field' && b.dug === null) for (const p of deep) list.push(make({ verb: 'shout', to: [mine[p].captain!], about: [ref(p)], aims: ['build'], parts: ['about'] }));
  // Their standards can be told apart by the light of their own fires.
  const theirs = captainsOf(field, other(side)).filter((x) => x !== b.leads[other(side)] && !b.asked.includes(x)), seat = placeAt(powerOf(who, c.s)?.seat ?? 'l:', c.s);
  if (theirs.length > 0) list.push(make({ verb: 'offer', venue: 'letter', to: theirs, about: [field.at], aims: ['leave'], parts: ['about'], goals: { give: theirs.map((p) => ({ that: 'gets', who: p, what: 's:silver', n: Math.max(1, seat?.stock.silver ?? 0) })) } }));
  return list;
}
/** An evening among the fires of one part. Once: nobody sleeps at two. */
export function sits(field: Field, b: Between, side: Side, part: Part | null): void {
  if (!part || b.sat !== null || !inLine(field.parts[side][part])) return;
  b.sat = part;
  field.parts[side][part].nerve = Math.min(5, field.parts[side][part].nerve + 1);
}
/** They dig instead of sleeping. It is a bank until they first go forward, and they are tired. */
export function digs(field: Field, b: Between, side: Side, part: Part | null): void {
  const p = part && isFront(part) ? field.parts[side][part] : null;
  if (!p || b.dug !== null || b.how !== 'field' || p.men < DIGGERS || p.ground >= BANK) return;
  b.dug = part;
  Object.assign(p, { ground: BANK, told: sentence('hold'), nerve: Math.max(2, p.nerve - 1) });
}
/** Whoever comes on and sees a bank in the morning goes against it with three men to two, and a leader who pushes with as many as they are. Otherwise he waits there. If nobody touches anybody, his host goes home. */
export function wary(field: Field, b: Between, c: C): void {
  const lead = b.leads[0] ?? captainsOf(field, 0)[0] ?? null, enough = lead && c.s.slices.court.people[lead]?.code?.split('-')[1]?.startsWith('D') ? 100 : 150;
  if (b.how !== 'field' || lead === leaderOf(c.s)) return;
  for (const p of FRONTS) {
    const mine = field.parts[0][p], foe = facing(field, 0, p);
    if (inLine(mine) && inLine(foe) && foe.ground >= BANK && 100 * mine.men < enough * foe.men && mine.told?.aim === 'take') mine.told = sentence('hold');
  }
}
/** You have walked the ground by the last light. You know every front, and the part you named gets the best of it. */
export function walks(f: FactOf<'order.done'>, c: C): Out {
  const out = nothing(c), field = c.mine.field, b = betweenOf(field), a = f.act, side = field && b && f.by ? sideOf(field, b.leads, f.by) : null, part = partOf(a?.say?.about ?? a?.about);
  if (!field || !b || side === null || b.phase !== 'eve' || b.walked || b.how !== 'field' || a?.verb !== 'go' || a.say?.aim !== 'find-out' || f.by !== b.leads[side] || (!part && base(a.at) !== field.at)) return out;
  const mine = field.parts[side], names = isSmall(field) ? (['middle'] as const) : FRONTS, best = names.find((p) => mine[p].ground >= BANK);
  b.walked = true;
  if (part && isFront(part) && best && best !== part && names.includes(part as never)) [mine[part].ground, mine[best].ground] = [mine[best].ground, mine[part].ground];
  const tells = (line: string): void => { out.facts.push({ ...here(c.s, field.at, null, [f.id], { seenBy: [f.by!] }), kind: 'sign', data: { line } }); };
  names.forEach((p, i) => {
    const x = field.fronts[side === 0 || isSmall(field) ? i : 2 - i]!;
    if (mine[p].ground >= BANK) tells(`sign.ground.${p}.bank`);
    if (x.wet) tells(`sign.ground.${p}.wet`);
    if (x.width !== null) tells(`sign.ground.${p}.narrow`);
  });
  if (out.facts.length === 0) tells('sign.ground.flat');
  return out;
}
/** Somebody opposite was asked to be elsewhere in the morning. If he says yes and the silver is there, he goes in the night, and his men with him. If not, his leader hears of it. */
export function tempted(f: FactOf<'answered'>, c: C): Out {
  const out = nothing(c), field = c.mine.field, b = betweenOf(field), a = f.act, who = f.by;
  if (!field || !b || b.phase !== 'eve' || !a || !who || a.verb !== 'offer' || a.say?.aim !== 'leave' || !b.leads.includes(a.by) || b.asked.includes(who)) return out;
  const side = sideOf(field, b.leads, who), lead = side === null ? null : b.leads[side];
  if (side === null || side === sideOf(field, b.leads, a.by) || lead === who) return out;
  b.asked.push(who);
  const seat = placeAt(powerOf(a.by, c.s)?.seat ?? 'l:', c.s), n = a.give.reduce((sum, g) => sum + (g.that === 'gets' && g.what === 's:silver' ? g.n ?? 0 : 0), 0), pays = n === 0 || (seat !== null && seat.stock.silver >= n);
  if (!YES.includes(f.data.does) || !pays) return (f.data.does === 'refuses' || !pays) && lead && isFree(lead, c.s) && placeOf(lead, c.s) === placeOf(who, c.s) ? { ...out, acts: [act({ by: who, verb: 'tell', to: [lead], at: field.at, venue: 'table', about: f.id, cause: [f.id] })] } : out;
  const bands = b.bands[side].flatMap((id) => c.mine.bands[id] ?? []).filter((x) => x.captain === who);
  return { ...out, facts: n > 0 && seat ? [{ ...here(c.s, seat.id, a.by, [f.id], { who: [who], seenBy: [a.by, who] }), kind: 'stock.drawn', data: { from: seat.id, stock: 'silver', n, to: null } }] : [], acts: home(bands, c, [f.id], field.at) };
}
