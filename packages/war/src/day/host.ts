/** Who stands on a field in the morning, in which part, and with what heart. War.md, sections 6 and 7. */
import type { Band, BandId, Field, FieldPart, Int, Part, PersonId, PlaceId, PowerId } from '@holds/contracts';
import { manner } from '../field/hour.ts';
import { FACES, type Front, freshMemo, FRONTS, inLine, isRiders, nobody, other, PARTS, sentence, type Side, SIDES } from '../field/shape.ts';
import { outfit, rides, ridingOf, skyOn } from '../riders.ts';
import { ruleOf } from '../spoils.ts';
import { alive, bandsOf, type C, DAY, handsAt, isFree, lately, leaderOf, menIn, NOBODY, placeAt, placeOf, powerOf, standsAt, strongest, YEAR } from '../world.ts';
import { friendsOf } from '../call.ts';
import { asksOf } from './breaths.ts';
import type { Between, Fought, Ground, Host, Troop } from './kept.ts';

const SMALL_MEN = 300, SMALL_CAPTAINS = 3;

const headAt = (power: PowerId, at: PlaceId, c: C): PersonId | null => {
  const head = c.s.slices.rivals.powers[power]?.head ?? null;
  return isFree(head, c.s) && placeOf(head, c.s) === at ? head : null;
};
/** Whoever rules somewhere and has come with their own men to stand in somebody else's line leads those men themselves. */
const troop = (b: Band, at: PlaceId, power: PowerId, c: C): Troop => ({ bands: [b.id], hands: 0, men: b.men, captain: (b.of === power ? null : headAt(b.of, at, c)) ?? (isFree(b.captain, c.s) && placeOf(b.captain, c.s) === at ? b.captain : null) });
/** Everybody under arms for a power at one place. In an assault half the hands at home stand with them. A raid is over before those have come from the fields. */
export function hostAt(side: Side, power: PowerId, g: Ground, c: C, foe?: PowerId): Host {
  const place = placeAt(g.at, c.s), friends = friendsOf(power, c).filter((w) => w !== foe), troops = bandsOf(c, (b) => friends.includes(b.of) && standsAt(b) === g.at && b.men > 0).sort(strongest).map((b) => troop(b, g.at, power, c));
  if (place && (place.answersTo ?? NOBODY) === power && g.how === 'assault') {
    const hands = Math.floor(handsAt(place, c.mine) / 2), lead = [place.holder, place.voice].find((p) => isFree(p, c.s) && placeOf(p, c.s) === g.at && p !== leaderOf(c.s)) ?? null;
    if (hands > 0) troops.push({ bands: [], hands, men: hands, captain: lead });
  }
  return { side, power, troops: troops.sort((a, b) => b.men - a.men), leader: headAt(power, g.at, c), comes: side === 0 };
}

/** The strongest in the middle, the smallest behind them, the others left and right in turn. */
function places(troops: readonly Troop[], small: boolean): Partial<Record<Part, Troop[]>> {
  const [first, ...rest] = troops, out: Partial<Record<Part, Troop[]>> = first ? { middle: [first] } : {};
  if (small) {
    const last = rest.pop();
    if (last) out.reserve = [last];
    out.middle?.push(...rest);
    return out;
  }
  const last = rest.length >= 3 ? rest.pop() : undefined;
  if (last) out.reserve = [last];
  rest.forEach((t, i) => (out[i % 2 === 0 ? 'left' : 'right'] ??= []).push(t));
  return out;
}

/** Those who stand together have one captain, and the heart of the faintest among them. */
export function partOfTroops(list: readonly Troop[], host: Host, part: Part, c: C, g: Ground): FieldPart {
  if (list.length === 0) return nobody();
  const by = [...list].sort((a, b) => b.men - a.men), captain = (by.find((t) => t.captain && powerOf(t.captain, c.s)) ?? by.find((t) => t.captain))?.captain ?? null, stands = part === 'middle' && host.leader !== null;
  const nerve = Math.min(...list.map((t) => heart(t, host, stands, c)));
  return {
    bands: list.flatMap((t) => t.bands), captain, told: sentence(host.comes && part !== 'reserve' ? 'take' : 'hold'), nerve: Math.max(2, Math.min(5, nerve)), ground: 125, men: menIn(list), state: 'line',
    memo: { ...freshMemo(), stood: stands },
  };
}

/** What somebody brings to the field: bread, a captain they know, a ruler's word, the standard, and the day they were promised to be home. */
export function heart(t: Troop, host: Host, standard: boolean, c: C): Int {
  const { now } = c.s.slices.time, bands = t.bands.map((id) => c.mine.bands[id]!), head = c.s.slices.rivals.powers[host.power]?.head ?? null;
  let n = 3;
  // The hands of a place have eaten at home. Paid men want their pay as well, and after two months they say so.
  n += bands.every((b) => b.food >= 3 * b.men && b.unpaid < 2) ? 1 : -1;
  if (t.captain) {
    const from = bands[0]?.from ?? null, home = c.s.slices.court.people[t.captain]?.home ?? null, since = now - 30 * DAY;
    if (bands.some((b) => b.captain !== t.captain) || strange(t.captain, since, c)) n -= 1;
    else if (bands.length === 0 || (from !== null && home === from) || fought(t.captain, c)) n += 1;
  }
  if (head && t.captain && head !== t.captain) n += word(head, [t.captain, bands[0]?.from ? placeAt(bands[0].from, c.s)?.holder ?? null : null], c);
  if (standard) n += 1;
  if (bands.some((b) => b.homeBy !== null && now > b.homeBy)) n -= 1;
  return n;
}
const strange = (who: PersonId, since: number, c: C): boolean => { for (const f of lately(c.s, who, since, 'post.given')) if (f.who.includes(who) && f.at > 0) return true; return false; };
const fought = (who: PersonId, c: C): boolean => { for (const _ of lately(c.s, who, c.s.slices.time.now - 10 * YEAR, 'field.won', 'field.lost', 'raid.done')) return true; return false; };
/** A promise kept within two years and none broken steadies them. One that is broken weighs more. */
export function word(head: PersonId, to: (PersonId | null)[], c: C): Int {
  let kept = 0;
  for (const who of new Set(to)) if (alive(who, c.s)) for (const f of lately(c.s, who, c.s.slices.time.now - 2 * YEAR, 'vow.kept', 'vow.broken')) {
    if (f.by !== head || !f.who.includes(who)) continue;
    if (f.kind === 'vow.broken') return -1;
    kept = 1;
  }
  return kept;
}

/** The ground is dealt with the country and is the same on every visit: a bank before somebody, a wet meadow, the width of a gate. */
function lie(g: Ground, small: boolean, open: boolean, c: C): { fronts: Field['fronts']; banks: [Front[], Front[]] } {
  const names: Front[] = small ? ['middle'] : [...FRONTS], place = placeAt(g.at, c.s);
  if (g.how !== 'field' && !open) return { fronts: names.map(() => ({ wet: g.how === 'assault', width: g.how === 'raid' ? null : (place?.wall ?? 0) > 0 ? 200 : 400, met: 0 })), banks: [[], []] };
  const dealt = (what: string, front: string): boolean => c.dice.chance(200, 'ground', g.at, what, front);
  return { fronts: names.map((n) => ({ wet: dealt('wet', n), width: null, met: 0 })), banks: SIDES.map((s) => names.filter((n) => dealt(`bank-${s}`, n))) as [Front[], Front[]] };
}
/** Months together before somebody dares to ride off as if beaten. */
const TOGETHER = 6;
/** What a man counts who stands behind it, in hundredths: an open place, a bank, stone. */
const WALLS = [125, 150, 200] as const;

/** Two hosts, put into their parts as each oldest captain would. Null if one side has nobody. */
export function fieldOf(g: Ground, hosts: [Host, Host], c: C): Fought | null {
  if (hosts.some((h) => menIn(h.troops) === 0)) return null;
  // Where everybody rides, an open camp is no fort. They fight for it on the grass before it.
  const wall = placeAt(g.at, c.s)?.wall ?? 0, open = rides(c) && wall === 0 && g.how === 'assault';
  const small = (g.how !== 'field' && !open) || hosts.some((h) => menIn(h.troops) < SMALL_MEN || h.troops.filter((t) => t.captain).length < SMALL_CAPTAINS);
  const { fronts, banks } = lie(g, small, open, c);
  const parts = hosts.map((h) => {
    const at = g.how === 'raid' ? { middle: h.troops } : places(h.troops, small);
    return Object.fromEntries(PARTS.map((part) => {
      const p = partOfTroops(at[part] ?? [], h, part, c, g);
      if (part !== 'reserve' && banks[h.side].includes(part)) p.ground = 150;
      if (g.how === 'assault' && !open && h.side === 1) p.ground = WALLS[wall];
      return [part, p];
    })) as Record<Part, FieldPart>;
  }) as [Record<Part, FieldPart>, Record<Part, FieldPart>];
  // Where the head of the power is not there, a captain of its own men stands in for them, and a guest only if there is none.
  const own = (h: Host): PersonId | null => h.troops.find((t) => t.captain && (t.bands.length === 0 || t.bands.some((id) => c.mine.bands[id]?.of === h.power)))?.captain ?? null;
  const leads = hosts.map((h) => h.leader ?? own(h) ?? h.troops.find((t) => t.captain)?.captain ?? null) as Between['leads'];
  const field: Fought = {
    at: g.at, breath: 0, quiet: 0, sides: [hosts[0].power, hosts[1].power], parts, fronts, riders: [4, 4],
    standards: g.how === 'raid' ? [] : hosts.flatMap((h) => [...(h.leader ? [{ who: h.leader, part: 'middle' as Part }] : []), ...PARTS.flatMap((part) => { const who = parts[h.side][part].captain; return who && who !== h.leader && powerOf(who, c.s) ? [{ who, part }] : []; })]),
    between: {
      ...g, phase: 'eve', leads, chiefs: [...leads], ran: [], acts: [], coming: [], heart: [], gone: [[], []], shaken: [[], []], bands: hosts.map((h) => h.troops.flatMap((t) => t.bands)) as [BandId[], BandId[]],
      hands: hosts.map((h) => h.troops.reduce((n, t) => n + t.hands, 0)) as [Int, Int], behind: SIDES.map((x) => parts[x].reserve.men > 0) as [boolean, boolean], fell: [{}, {}], words: [], heard: null, before: {}, untold: [], caught: null, slept: null, held: false, sat: null, walked: false, dug: null, asked: [], shut: null,
    },
  };
  if (!mounts(field, c)) return field;
  field.weather = skyOn(g.at, c);
  field.spoils = SIDES.map((s) => ruleOf(leads[s], c)) as NonNullable<Field['spoils']>;
  for (const s of SIDES) wonts(field, s, c);
  return field;
}
/** What everybody in each part has with them, if they all ride. */
export function mounts(f: Field, c: C): boolean {
  const place = placeAt(f.at, c.s), all = SIDES.flatMap((s) => PARTS.map((part) => f.parts[s][part])).filter((p) => p.men > 0);
  const has = all.map((p) => { const home = p.men - p.bands.reduce((n, id) => n + (c.mine.bands[id]?.men ?? 0), 0); return ridingOf(p.bands, p.men, p.nerve, home > 0 && place ? outfit(place, place.answersTo ?? NOBODY, home, false, c) : null, c); });
  const ok = has.length > 0 && has.every((r) => r !== null);
  all.forEach((p, i) => { if (ok) p.riding = has[i]!; else delete p.riding; });
  return ok;
}

/** What the captains of one side would do by themselves. It stands in the plan until somebody tells them something else. */
function wonts(f: Fought, side: Side, c: C): void {
  const mine = f.parts[side], foe = f.sides[other(side)], ask = asksOf(c, f.between?.how ?? 'field'), not = { doNot: { aim: 'chase' as const, about: null } }, when = (that: 'wavers' | 'follows', part: Front) => ({ ifThen: { sign: { that, who: foe, what: `x:${FACES[part]}` as const }, then: 'take' as const } });
  let drawn: Front | null = null;
  for (const part of FRONTS) {
    const p = mine[part];
    if (!inLine(p) || !isRiders(f)) continue;
    const is = p.captain ? manner(f, p.captain, sentence('hold'), part, ask).is : 'stand';
    if (is === 'elsewhere' && !drawn && p.riding!.drilled >= TOGETHER && inLine(mine.reserve)) { drawn = part; p.told = sentence('draw'); } else p.told = is === 'stand' ? sentence('hold', not) : is === 'away' ? sentence('shoot', not) : sentence('shoot', when('wavers', part));
  }
  const r = mine.reserve;
  if (!inLine(r)) return;
  const is = r.captain ? manner(f, r.captain, sentence('hold'), 'middle', ask).is : 'stand';
  r.told = drawn ? sentence('wait', when('follows', drawn)) : sentence(is === 'on' || is === 'elsewhere' ? 'take' : 'hold');
}
/** Whether the head of a power commands here in person. */
export const inPerson = (power: PowerId, at: PlaceId, c: C): boolean => headAt(power, at, c) !== null;
export { powerOf };
