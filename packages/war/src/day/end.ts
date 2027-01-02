/** What a day leaves behind: the dead, the taken, the baggage, a place with an open gate, and the way home of those who lost. War.md, section 12. */
import type { Act, Band, BandId, Because, Field, Int, Part, PersonId, PlaceId, PowerId } from '@holds/contracts';
import { FACES, isFront, LAST_BREATH, other, PARTS, type Side, SIDES } from '../field/shape.ts';
import { heirs, home } from '../road.ts';
import { after } from '../siege.ts';
import { fooled, loses, none, shares, spends, type Things, tires } from '../spoils.ts';
import { act, also, base, BREATH, type C, charge, here, homeOf, isFree, lately, leaderOf, type Made, menIn, NOBODY, nothing, order, type Out, placeAt, placeOf, present, say, seatOf, standsAt, strayed, under, why } from '../world.ts';
import { alone, type Did } from './after.ts';
import { captainsOf, defeat, DREW, triumph } from './breaths.ts';
import type { Between, Ground } from './kept.ts';

/** Somebody holds the field, or nobody. The men who fell are taken off, and everybody learns what it was. */
export function over(field: Field, b: Between, holds: Side | null, before: Made[], c: C): Out {
  const began = SIDES.map((s) => b.bands[s].reduce((n, id) => n + (c.mine.bands[id]?.men ?? 0), b.hands[s])) as [Int, Int];
  // Where the player was not, whoever won did as he thought.
  const near = holds === null ? null : captainsOf(field, holds).find((x) => isFree(x, c.s)) ?? null, did: Did = b.after?.did ?? (holds !== null && near && b.how !== 'raid' ? { pursuit: alone('pursuit', near, field, holds, b, c) ?? 'chase' } : {});
  spends(field, b, holds, c);
  const left = none(), lost = SIDES.map((s) => bury(field, b, s, holds, did, left, c)) as [Int, Int], facts = [...before, ...b.untold.splice(0).map((f) => ({ ...f, at: c.s.slices.time.now }))];
  const said = b.act;
  const all = SIDES.map((s) => [...new Set([b.leads[s], b.chiefs[s], ...captainsOf(field, s)])].filter((x): x is PersonId => x !== null)) as [PersonId[], PersonId[]];
  const won = (s: Side): number => facts.push({ ...here(c.s, b.at, b.leads[s], b.cause, { who: all[s].filter((x) => x !== b.leads[s]), charges: triumph(all[s]), act: s === 0 ? said : null }), kind: 'field.won', data: { of: field.sides[s], over: known(field.sides[other(s)]), men: [began[s], began[other(s)]], lost: lost[s] } });
  const lose = (s: Side): number => facts.push({ ...here(c.s, b.at, b.leads[s], [...b.cause, ...undoing(field, b, s, before, c)], { who: all[s].filter((x) => x !== b.leads[s]), charges: defeat(all[s]), act: s === 0 ? said : null }), kind: 'field.lost', data: { of: field.sides[s], to: holds === null ? null : known(field.sides[other(s)]), men: [began[s], began[other(s)]], lost: lost[s] } });
  facts.push(...fooled(field, b, all, DREW, c));
  if (b.how === 'raid') return raided(b, field.sides[0], b.bands[0], b.leads[0], holds === 0, facts, c);
  // Three breaths in which nobody has gone forward are no battle, and nobody has lost one.
  const met = holds !== null || SIDES.some((s) => Object.keys(b.fell[s]).length > 0);
  if (!met) facts.push({ ...here(c.s, b.at, null, b.cause, { who: all.flat() }), kind: 'field.none', data: null });
  for (const s of SIDES) if (met && known(field.sides[s])) { if (holds === s) won(s); else lose(s); }
  const out: Out = { ...nothing(c), facts }, near1 = b.after?.near.gate ?? null, no = did.gate === 'burn' && near1 ? unwilling(near1, b.leads[0], b.at, c) : null, runs = (s: Side): Out => { const x = flee(b.bands[s].flatMap((id) => c.mine.bands[id] ?? []), b.at, c); return { ...x, acts: [...x.acts, ...walks(b.leads[s], b.at, x.acts, c)] }; };
  const aim = said?.say?.aim ?? 'take', place = placeAt(b.at, c.s);
  if (holds !== null) out.facts.push(...baggage(field, b, holds, began, did, c), ...shares(field, b, holds, left, c));
  after(b.at, holds === null ? null : field.sides[holds], holds === 0 && aim === 'take' && place?.answersTo !== field.sides[0], c);
  if (holds === 0) return also(out, taken(b, c, field.sides[0], b.leads[0], [facts.findIndex((f) => f.kind === 'field.won')], did.gate === 'burn' && !no), ...(no ? [{ ...nothing(c), facts: [bent(near1!, b.at, no, c, [...b.cause])] }] : []), ...(did.gate === 'raid' ? [sacked(b, b.leads[0], c)] : []), hands(field, b, holds, did, c), runs(1));
  if (said) facts.push(order(said, c, aim, [facts.findIndex((f) => f.kind === (met ? 'field.lost' : 'field.none'))], why0));
  return also(out, holds === null ? nothing(c) : hands(field, b, holds, did, c), runs(0));
}
/** A ruler who led his men and has no band of his own goes home like everybody else, unless somebody has him or he is there already. */
function walks(who: PersonId | null, at: PlaceId, acts: readonly Act[], c: C): Act[] {
  if (!who || who === leaderOf(c.s) || !isFree(who, c.s) || placeOf(who, c.s) !== at || acts.some((a) => a.by === who && a.verb === 'go')) return [];
  const home = homeOf(who, c.s);
  return base(home) === at || !placeAt(home, c.s) ? [] : [act({ by: who, verb: 'go', venue: 'road', at: home, about: home, say: say({ aim: 'come-back', about: home }) })];
}
/** What took the last heart of each part that broke. Whoever asks why the day was lost gets one of these. */
function undoing(field: Field, b: Between, side: Side, now: readonly Made[], c: C): Made['cause'] {
  const since = c.s.slices.time.now - (LAST_BREATH + 4) * 2 * BREATH, when = new Map<Int, Int>(), found: Made['cause'] = [];
  for (const f of lately(c.s, field.at, since, 'field.breath')) if (!when.has(f.data.breath)) when.set(f.data.breath, f.at);
  const went = [...PARTS.map((part) => ({ part, side, how: field.parts[side][part].state, breath: field.parts[side][part].memo.moves.length, captain: field.parts[side][part].captain })), ...b.ran].filter((x) => x.side === side), broken = went.filter((x) => x.how === 'broken');
  for (const f of lately(c.s, field.at, since, 'nerve.lost')) if (f.data.side === side && broken.some((x) => x.part === f.data.part && when.get(x.breath) === f.at)) found.push(f.id);
  // Whoever went back of his own accord has said so himself.
  const off = went.flatMap((x) => (x.how === 'off' ? x.captain ?? [] : []));
  for (const who of off) for (const f of lately(c.s, who, since, 'order.bent')) if (f.by === who && f.where === field.at) { found.push(f.id); break; }
  now.forEach((f, i) => { if (f.kind === 'nerve.lost' ? f.data.side === side && broken.some((x) => x.part === f.data.part) : f.kind === 'order.bent' && f.by && off.includes(f.by)) found.push(i); });
  return found;
}
const why0 = why('because.they-held', 1), known = (of: PowerId): PowerId | null => (of === NOBODY ? null : of);

/** Takes the dead off their bands, those who ran and are run down or taken alive, and those of a broken part who have gone home. */
function bury(field: Field, b: Between, side: Side, holds: Side | null, did: Did, left: Things, c: C): Int {
  const broken = new Set([...PARTS.map((p) => ({ side, how: field.parts[side][p].state, bands: field.parts[side][p].bands })), ...b.ran].filter((x) => x.side === side && x.how === 'broken').flatMap((x) => x.bands)), beaten = holds === other(side), mine = b.after?.mine === side;
  // On horseback twice as many are run down. Whoever is called back, or finds the crossing held, has reached half of them.
  const riders = beaten && b.how === 'field' && b.bands[holds].some((id) => c.mine.bands[id]?.mounted || c.mine.bands[id]?.kit), chase = Math.floor((riders ? 20 : 10) / (did.pursuit === 'come-back' || (mine && did.crossing) ? 2 : 1));
  const fetched = mine && (did.wounded || did.lame) ? 75 : 100;
  let lost = Math.floor(((b.fell[side].hands ?? 0) * fetched) / 10000);
  for (const id of b.bands[side]) {
    const band = c.mine.bands[id];
    if (!band) continue;
    const ran = broken.has(id) && beaten ? Math.floor((chase * band.men) / 100) : 0, fell = Math.min(band.men, Math.floor(((b.fell[side][id] ?? 0) * fetched) / 10000)), alive = did.pursuit === 'promise' && holds !== null ? Math.min(ran, band.men - fell) : 0;
    if (alive > 0) c.mine.captives.push({ from: band.from ?? seatOf(band.of, c.s) ?? b.at, men: alive, at: b.at, heldBy: field.sides[holds!], since: c.s.slices.time.now });
    const dead = Math.min(band.men - alive, fell + ran - alive);
    const things = loses(band, dead + alive, !beaten);
    for (const k in things) left[k as keyof Things] += things[k as keyof Things];
    if (beaten && broken.has(id)) tires(band);
    lost += dead;
    // Whoever broke and is not kept together goes home, one in three of them.
    if (band.from !== null && broken.has(id)) loses(band, Math.floor(band.men / (mine && did.road ? 6 : 3)), false);
    if (band.men < 1) delete c.mine.bands[id];
  }
  return lost;
}
/** Nobody stood in the gate. A sack or a quarter of a silver for each man, out of the store, and nobody carries it home for anybody else. */
function sacked(b: Between, by: PersonId | null, c: C): Out {
  const place = placeAt(b.at, c.s), bands = b.bands[0].flatMap((id) => c.mine.bands[id] ?? []), men = menIn(bands), out = nothing(c);
  if (!place || !by || men < 1) return out;
  for (const [stock, most] of [['silver', Math.floor(men / 4)], ['grain', men]] as const) {
    const n = Math.min(most, place.stock[stock]);
    if (n > 0) out.facts.push({ ...here(c.s, place.id, by, b.cause), kind: 'stock.drawn', data: { from: place.id, stock, n, to: null } });
    if (stock === 'grain') for (const x of bands) x.food = Math.max(x.food, Math.min(20 * x.men, x.food + Math.floor((30 * n * x.men) / men)));
  }
  return out;
}
/** Bread and silver of whoever has lost. Nobody carries off the store of a place that was held from inside. */
function baggage(field: Field, b: Between, holds: Side, began: [Int, Int], did: Did, c: C): Made[] {
  const side = other(holds), of = field.sides[side], seat = placeAt(seatOf(of, c.s) ?? 'l:', c.s), theirs = b.bands[side].flatMap((id) => c.mine.bands[id] ?? []), ours = b.bands[holds].flatMap((id) => c.mine.bands[id] ?? []);
  if (theirs.length === 0 || b.how === 'raid' || placeAt(b.at, c.s)?.answersTo === of || did.carts) return [];
  const bread = theirs.reduce((n, x) => n + Math.max(0, x.food - 2 * x.men), 0), men = Math.max(1, menIn(ours)), to = did.baggage === 'guard' ? seatOf(field.sides[holds], c.s) : null, silver = seat ? Math.min(seat.stock.silver, Math.floor(began[side] / 10)) : 0;
  for (const x of theirs) x.food = Math.min(x.food, 2 * x.men);
  if (did.baggage) for (const x of ours) x.food = Math.max(x.food, Math.min(20 * x.men, x.food + Math.floor((bread * x.men) / men)));
  return silver > 0 && b.leads[holds] ? [{ ...here(c.s, seat!.id, b.leads[holds], b.cause, { seenBy: [b.leads[holds]!] }), kind: 'stock.drawn', data: { from: seat!.id, stock: 'silver', n: silver, to } }] : [];
}
/** Whoever is somebody and could not get away. Their leader if you laid hands on him or let him swear, and a captain who stayed where his men had run. */
function hands(field: Field, b: Between, holds: Side, did: Did, c: C): Out {
  const out = nothing(c), side = other(holds), by = field.sides[holds], lead = b.leads[side], me = leaderOf(c.s);
  if (lead && lead !== me && did.leader === 'take') out.facts.push(takes(lead, by, b.leads[holds], b, c));
  if (lead && lead !== me && did.leader === 'promise' && b.leads[holds]) out.acts.push(act({ by: lead, verb: 'promise', to: [b.leads[holds]!], at: b.at, about: by, say: say({ aim: 'promise' }), give: [{ that: 'stays', who: lead, what: field.sides[side] }] }));
  const ran = [...PARTS.map((part) => ({ part, how: field.parts[side][part].state, captain: field.parts[side][part].captain, told: field.parts[side][part].told })), ...b.ran.filter((x) => x.side === side).map((x) => ({ ...x, told: null }))];
  for (const { part, how, captain: who, told } of ran) {
    if (how !== 'broken' || !who || who === me || who === lead || !isFree(who, c.s) || placeOf(who, c.s) !== b.at) continue;
    const { does } = c.ask.mind.fill(who, { ...(told ?? say({ aim: 'hold' })), left: ['about', 'at', 'by', 'means', 'doNot', 'ifThen', 'tellMe', 'why'] }, c.s), foe = isFront(part) ? field.parts[holds][FACES[part]].captain : null;
    if (does[0]?.verb === 'stand') out.facts.push(...falls(who, foe ?? b.leads[holds], by, b, c));
  }
  const gone = out.facts.flatMap((f) => f.who);
  if (gone.length > 0) heirs(gone, c);
  return out;
}
const takes = (who: PersonId, of: PowerId, by: PersonId | null, b: Pick<Between, 'at' | 'cause'>, c: C): Made => {
  c.mine.taken[who] = { by: of, since: c.s.slices.time.now };
  return { ...here(c.s, b.at, by, b.cause, { who: [who], charges: [charge('F', 3, -1, 'pressed', [who])] }), kind: 'person.taken', data: { by: of } };
};
/** Somebody stands alone among the others and gives themselves up. Whoever is asked for quarter says yes, unless he cannot. */
export function falls(who: PersonId, foe: PersonId | null, of: PowerId, b: Pick<Between, 'at' | 'cause'>, c: C): Made[] {
  const no = foe && refusal(who, foe, b.at, c);
  if (!no || !no.known) return [takes(who, of, foe, b, c)];
  return [{ ...here(c.s, b.at, foe, [no.fact], { who: [who], charges: [charge('F', 3, -1, 'pressed', [who], true)] }), kind: 'person.died', data: { of: 'battle' } }];
}
/** Why he would not, and who on the other side has heard of it. */
export function refusal(who: PersonId, foe: PersonId, at: PlaceId, c: C): { fact: NonNullable<ReturnType<typeof factIn>>; known: PersonId | null } | null {
  const said = c.ask.mind.decide(foe, act({ by: who, verb: 'yield', to: [foe], at, about: who, want: [{ that: 'dies', who, what: null, not: true }] }), c.s), fact = factIn(said.because);
  if (said.does !== 'refuses' || !fact) return null;
  const own = under(who, c.s), mine = [who, ...present(at, c.s).filter((p) => p !== who && under(p, c.s) === own)];
  return { fact, known: mine.find((p) => (c.s.slices.court.heard[p] ?? []).some((h) => h.fact === fact)) ?? null };
}
const factIn = (because: { fact: `f:${string}` | null }[]): `f:${string}` | null => because.find((r) => r.fact)?.fact ?? null;

/** Their band is inside. From then on the place answers to whoever holds it by force, until its people have another reason. */
export function taken(m: Pick<Ground, 'at' | 'how' | 'cause' | 'act'>, c: C, by: PowerId, who: PersonId | null, cause: Made['cause'], burn = false): Out {
  const place = placeAt(m.at, c.s), a = m.act, aim = a?.say?.aim ?? 'hold', out: Out = nothing(c);
  if (!who || !place) return out;
  if (aim === 'take' && place.answersTo !== by) out.facts.push({ ...here(c.s, m.at, who, [...m.cause, ...cause], { act: a }), kind: 'gate.opened', data: null });
  const no = aim === 'burn' ? unwilling(who, giver(a, by, c), m.at, c) : null;
  if ((aim === 'burn' && !no) || burn) out.facts.push(burns(m.at, who, a, c, [...m.cause, ...cause]));
  if (a) out.facts.push(no ? bent(who, m.at, no, c, [...m.cause, ...cause], a) : order(a, c, aim, [...m.cause, ...cause]));
  return out;
}
/** Whose word it was: whoever gave the order, or else the head of the power. */
export const giver = (a: Act | null, of: PowerId, c: C): PersonId | null => (a?.cause ?? []).map((id) => c.s.facts[id]).find((f) => f?.kind === 'order.given')?.by ?? c.s.slices.rivals.powers[of]?.head ?? null;
/** Nobody lights a town because a sentence says so. Whoever is told to asks himself first, and this is why he will not. */
export function unwilling(who: PersonId, by: PersonId | null, at: PlaceId, c: C): Because | null {
  if (!by || by === who) return null;
  const d = c.ask.mind.decide(who, act({ by, verb: 'order', to: [who], at, about: at, say: say({ aim: 'burn', about: at }) }), c.s);
  return ['as-you-would', 'own-way', 'usual'].includes(d.does) ? null : d.because;
}
export const bent = (who: PersonId, at: PlaceId, because: Because, c: C, cause: Made['cause'], a: Act = act({ by: who, verb: 'go', at, venue: 'road', about: at, say: say({ aim: 'burn', about: at }) })): Made => ({ ...order(a, c, 'burn', cause, because), data: { aim: 'guard' } }) as Made;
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
export function raided({ at, cause, act: a }: Ground, of: PowerId, who: readonly BandId[], by: PersonId | null, won: boolean, facts: Made[], c: C): Out {
  const place = placeAt(at, c.s), bands = who.flatMap((id) => c.mine.bands[id] ?? []), out = { ...nothing(c), facts };
  if (won && place && by) {
    const sacks = bands.reduce((n, x) => n + x.men * (x.mounted ? 2 : 1), 0), silver = Math.min(place.stock.silver, Math.floor(sacks / 4)), grain = Math.min(place.stock.grain, sacks - 4 * silver);
    const robbed = present(at, c.s).filter((p) => !bands.some((x) => x.captain === p)), raid = facts.length;
    facts.push({ ...here(c.s, at, by, cause, { act: a, who: place.holder ? [place.holder] : [], charges: [charge('P', 2, -1, 'pressed', robbed, true)] }), kind: 'raid.done', data: { of, took: { grain, silver } } });
    for (const [stock, n] of [['silver', silver], ['grain', grain]] as const) if (n > 0) facts.push({ ...here(c.s, at, by, [raid]), kind: 'stock.drawn', data: { from: at, stock, n, to: seatOf(of, c.s) } });
    if (a && !strayed(a, c)) facts.push(order(a, c, 'raid', [raid]));
  } else if (a && !strayed(a, c)) facts.push(order(a, c, 'raid', facts.length > 0 ? [facts.length - 1] : cause, why0));
  out.acts.push(...home(bands, c, [], at));
  return out;
}
