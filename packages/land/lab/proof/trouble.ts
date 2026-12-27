/** What happens to every ruler of the proof alike: raids, short larders, deaths, a rival who cuts the commonest tie, and in the end their own death. */
import type { Int, PersonId, PlaceId, PowerId, TieKind } from '@holds/contracts';
import { breakWord, foot, giveGrain, homeGuard, lose, mine, monthly, now, pay, place, seat, station, type Lab } from './acts.ts';
import { both, DAY, fact, GIVEN, goal, injure, LEADER, MONTH, newPerson, YEAR, YOU } from './realm.ts';

const KINDS: readonly TieKind[] = ['force', 'need', 'word', 'office', 'name'];
/** The places of the realm that lie nearest to another power. */
const border = (l: Lab): PlaceId[] => {
  const others = Object.values(l.sim.s.slices.land.places).filter((p) => p.answersTo && p.answersTo !== YOU);
  const far = (at: PlaceId): Int => Math.min(99, ...others.map((o) => foot(l, at, o.id)));
  return mine(l).filter((p) => p.id !== seat(l)).map((p) => ({ id: p.id, d: far(p.id) })).sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : 1)).map((x) => x.id);
};
const nextRival = (l: Lab, at: PlaceId): PowerId | null =>
  Object.values(l.sim.s.slices.land.places).filter((p) => p.answersTo && p.answersTo !== YOU).sort((a, b) => foot(l, at, a.id) - foot(l, at, b.id) || (a.id < b.id ? -1 : 1))[0]?.answersTo ?? null;

/** Silver for half the dues, posts and guards paid, and what falls into an absence. */
export function month(l: Lab, m: Int): void {
  const { s } = l.sim, t = now(l);
  const income = monthly(l);
  const kinds = l.reader ? (['all'] as const) : l.kinds;
  for (const k of kinds) l.own.purse[k] = (l.own.purse[k] ?? 0) + income / kinds.length;
  for (const j of Object.values(s.slices.court.posts)) {
    if (j.of !== YOU || !j.who) continue;
    if (place(l, j.at[0]!).answersTo !== YOU) delete s.slices.court.posts[j.id];
    // Posts in the ruler's own town cost nothing.
    else if (j.at[0] === seat(l) || pay(l, 'office', GIVEN.postPay)) j.unpaid = 0;
    else j.unpaid++;
  }
  for (const b of Object.values(s.slices.war.bands)) if (b.of === YOU && b.id !== 'b:guard0') {
    if (pay(l, 'force', b.men)) b.unpaid = 0;
    else if (++b.unpaid > 2) station(l, Number(b.id.slice(7)), 0, null);
  }
  // The guard at the seat, as strong as the silver allows. It is made good twice a year.
  if (l.own.ruling && m % 6 === 0) station(l, 0, homeGuard(l), seat(l));
  l.sim.later(t + MONTH, 'month', m + 1);
}
/** A matter at home in their absence. `days` is how long they were away. */
export function missed(l: Lab, days: Int): void {
  const all = mine(l).flatMap(both).filter((x) => x !== LEADER), home = place(l, seat(l)).voice;
  for (let d = 0; d < days && all.length > 0; d++) {
    const key = `${now(l)}`;
    if (l.r.dice.int(1, 360 * GIVEN.absentHurts, 'missed', key, String(d)) > GIVEN.mattersAYear) continue;
    const f = l.sim.emit(fact({ kind: 'unattended', at: now(l), where: seat(l), who: [LEADER], seenBy: [] }));
    injure(l.sim.s, home && l.r.dice.int(1, GIVEN.hurtsAtHome, 'missed at home', key, String(d)) === 1 ? home : l.r.dice.pick(all, 'missed whom', key, String(d)), LEADER, f);
  }
}
/** Throws what this year brings, and puts it on the calendar. */
export function year(l: Lab, y: Int): void {
  const { dice } = l.r, t = now(l), key = String(y), day = (what: string): Int => t + dice.int(1, 355, what, key) * DAY;
  l.sim.later(t + YEAR, 'year', y + 1);
  l.sim.later(t + 330 * DAY, 'accounts');
  const raids = dice.int(0, GIVEN.raidsMost, 'raids in this world');
  for (let n = 0; n < Math.round((raids * l.own.had.length) / 16); n++) l.sim.later(day(`raid${n}`), 'raid', { y, n });
  if (y % GIVEN.cutEveryYears === 1) l.sim.later(day('cut'), 'cut', { y });
  if (dice.int(1, 4, 'harvest', key) === 1) for (const p of mine(l)) if (dice.int(0, 1, 'short', key, p.id) === 1) l.sim.later(t + dice.int(270, 350, 'when', key, p.id) * DAY, 'short', p.id);
  const alive = mine(l).flatMap((p) => [...both(p), ...Object.values(l.sim.s.slices.court.posts).filter((j) => j.at[0] === p.id && j.who).map((j) => j.who!)]).filter((x) => x !== LEADER);
  for (const who of new Set(alive)) if (dice.int(1, GIVEN.diesOneIn, 'dies', key, who) === 1) l.sim.later(day(`dies${who}`), 'dies', who);
}
export function dies(l: Lab, who: PersonId): void {
  const p = l.sim.s.slices.court.people[who]!, at = p.home;
  if (p.dead !== null) return;
  p.dead = now(l);
  l.sim.emit(fact({ kind: 'person.died', at: now(l), where: at, who: [who], data: { of: 'age' }, seenBy: both(place(l, at)) }));
  const q = place(l, at);
  if (!q.holder || !q.voice) l.sim.later(now(l) + 10 * DAY, 'heir', at);
}
export function heir(l: Lab, at: PlaceId): void {
  const p = place(l, at), n = Math.floor(now(l) / DAY);
  p.holder ??= newPerson(l.r, `p:next${n}-${at.slice(2)}`, at, l.table);
  p.voice ??= newPerson(l.r, `p:other${n}-${at.slice(2)}`, at, l.table);
}
/** Raiders come to one place. A ruler who believes in Need or in Force sends men, forty from home or the band that lies near. */
export function raid(l: Lab, d: { y: Int; n: Int }): void {
  if (now(l) < l.own.raidsStop) return;
  const at = l.r.dice.pick(l.own.had, 'raided', String(d.y), String(d.n)), p = place(l, at);
  if (p.answersTo !== YOU || at === seat(l)) return;
  l.sim.emit(fact({ kind: 'raid.done', at: now(l), where: at, data: { of: null, took: {} }, seenBy: both(p) }));
  const near = Object.values(l.sim.s.slices.war.bands).filter((b) => b.of === YOU && typeof b.at === 'string').map((b) => foot(l, b.at as PlaceId, at)).sort((a, b) => a - b)[0] ?? 99;
  const days = l.own.ruling && (l.reader || l.kinds.includes('need')) ? Math.min(near, foot(l, seat(l), at)) : near <= 5 ? near : 99;
  if (days + foot(l, seat(l), at) <= 18 || near <= 5) l.sim.later(now(l) + (near <= 5 ? near + 2 : days * 2 + 2) * DAY, 'help', at);
}
export function help(l: Lab, at: PlaceId): void {
  const p = place(l, at);
  if (p.answersTo === YOU) l.sim.emit(fact({ kind: 'band.arrived', at: now(l), where: at, by: `p:helper-${now(l) / DAY}`, data: { band: `b:help-${now(l) / DAY}`, of: YOU, men: 0 }, seenBy: both(p) }));
}
/** The larders are empty before the cut. */
export function short(l: Lab, at: PlaceId): void {
  const p = place(l, at);
  if (p.answersTo !== YOU) return;
  place(l, seat(l)).stock.grain = 9999;
  l.sim.emit(fact({ kind: 'store.short', at: now(l), where: at, data: { sacks: p.households }, seenBy: both(p) }));
  if (at !== seat(l) && l.own.ruling && (l.reader || l.kinds.includes('need'))) giveGrain(l, p);
}

/** A rival looks for the tie that holds most of this realm, and cuts it where it can. */
export function cut(l: Lab, d: { y: Int }): void {
  const { s, land } = l.sim, edge = border(l), count = new Map<TieKind, Int>(), by = new Map<PlaceId, Set<TieKind>>();
  if (edge.length === 0) return;
  for (const id of edge) for (const who of both(place(l, id))) for (const t of land.reckon({ s, mine: s.slices.land } as never, who, place(l, id), null)?.ties ?? []) {
    count.set(t.kind, (count.get(t.kind) ?? 0) + t.firm);
    (by.get(id) ?? by.set(id, new Set()).get(id)!).add(t.kind);
  }
  const kind = [...KINDS].sort((a, b) => (count.get(b) ?? 0) - (count.get(a) ?? 0))[0]!;
  const where = edge.find((id) => by.get(id)?.has(kind)) ?? edge[0]!, rival = nextRival(l, where), t = now(l);
  const near = edge.filter((id) => foot(l, id, where) <= 4 && by.get(id)?.has(kind)).slice(0, 3);
  l.own.bad.push({ day: t / DAY, root: t });
  if (kind === 'force') {
    const band = Object.values(s.slices.war.bands).filter((b) => b.of === YOU && typeof b.at === 'string').sort((a, b) => b.men - a.men)[0];
    if (!band) return;
    const at = band.at as PlaceId;
    delete s.slices.war.bands[band.id];
    lose(l, band.captain, at, rival);
  } else if (kind === 'name') lose(l, LEADER, where, rival);
  else if (kind === 'need') {
    // Peace with the raiders for two years, and a crossing of the rival's own.
    l.own.raidsStop = t + 2 * YEAR;
    const at = Object.values(s.slices.land.places).filter((p) => p.answersTo === rival && !p.gift).sort((a, b) => foot(l, where, a.id) - foot(l, where, b.id))[0];
    if (at) at.gift = 'crossing';
  } else if (kind === 'word') {
    let left = 2;
    for (const id of near) for (const who of both(place(l, id))) { const v = l.own.oaths[who]; if (left > 0 && v && s.slices.court.vows[v]?.state === 'open') { left--; breakWord(l, { vow: v, who, at: id }); } }
  } else for (const id of near) for (const who of both(place(l, id))) if (rival) {
    // They would leave the posts alone, and they say so.
    const head = s.slices.rivals.powers[rival]!.head!, v = `v:posts${d.y}-${who.slice(2)}` as const;
    const words = { by: head, verb: 'promise', to: [who], venue: 'letter', at: id, before: [], about: null, say: null, give: [goal('stays', who, `j:clerk1@${id}`)], want: [], until: null } as never;
    s.slices.court.vows[v] = { id: v, kind: 'promise', by: head, to: [who], words, heard: [], due: null, state: 'open' };
    l.sim.emit(fact({ kind: 'vow.made', at: t, where: id, by: head, who: [who], act: words, data: { vow: v }, seenBy: [who] }));
  }
}
/** The voice of their own town moves against the ruler. Somebody who is at home can talk it over. Whoever is away has lost the town and the chest. */
export function coup(l: Lab): void {
  const home = place(l, seat(l));
  if (!l.own.ruling) return;
  if (l.own.at === home.id) { if (home.voice) for (const o of l.sim.s.slices.mind.stances[home.voice] ?? []) for (const i of o.injuries) if (o.about === LEADER) i.repairedBy ??= i.fact; return; }
  const next = mine(l).filter((p) => p.id !== home.id).sort((a, b) => b.households - a.households || (a.id < b.id ? -1 : 1))[0];
  home.answersTo = null;
  home.holder = home.voice;
  if (next) { l.sim.s.slices.rivals.powers[YOU]!.seat = next.id; next.holder = LEADER; }
  l.own.purse = {};
  l.own.bad.push({ day: now(l) / DAY, root: now(l) });
  l.sim.emit(fact({ kind: 'place.left', at: now(l), where: home.id, by: home.voice, who: both(home), data: { from: YOU, to: null }, seenBy: both(home) }));
}
/** The ruler dies. Ten days later custom names an heir, and in six cases of ten somebody else claims the power. */
export function end(l: Lab): void {
  const { s } = l.sim, t = now(l), home = seat(l);
  s.slices.court.people[LEADER]!.dead = t;
  l.own.ruling = false;
  l.sim.emit(fact({ kind: 'person.died', at: t, where: home, who: [LEADER], data: { of: 'age' }, seenBy: both(place(l, home)) }));
  l.own.bad.push({ day: t / DAY, root: t });
  l.sim.later(t + 10 * DAY, 'named');
  if (l.r.dice.int(1, 10, 'claimed') <= GIVEN.claimedOfTen) l.sim.later(t + 40 * DAY, 'claimed');
}
export function named(l: Lab): void {
  const { s } = l.sim, home = seat(l), who = newPerson(l.r, 'p:heir', home, l.table);
  s.slices.court.people[LEADER]!.kin.push({ who, as: 'child' });
  s.slices.court.people[who]!.kin.push({ who: LEADER, as: 'parent' });
  s.slices.rivals.powers[YOU]!.head = who;
  place(l, home).holder = who;
  l.sim.emit(fact({ kind: 'ruler.named', at: now(l), where: home, who: [who], data: { of: 'w:you', after: null, custom: 'custom.eldest' }, seenBy: both(place(l, home)) }));
}
/** The claimant takes every place where neither of the two has a reason of their own to stay. */
export function claimed(l: Lab): void {
  const { s, land } = l.sim;
  s.slices.rivals.powers['w:claim'] = { ...s.slices.rivals.powers[YOU]!, id: 'w:claim', head: newPerson(l.r, 'p:claim', seat(l), l.table) };
  for (const p of mine(l)) {
    if (p.id === seat(l)) continue;
    const m = both(p).map((who) => land.reckon({ s, mine: s.slices.land } as never, who, p, null)?.margin ?? 0);
    if (Math.max(...m) >= 1) continue;
    p.answersTo = 'w:claim';
    l.sim.emit(fact({ kind: 'place.left', at: now(l), where: p.id, by: p.holder, who: both(p), data: { from: YOU, to: 'w:claim' }, seenBy: both(p) }));
  }
}
