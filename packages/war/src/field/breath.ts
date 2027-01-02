/**
 * One breath of a battle, as war.md, section 8, has it. There are no dice in here. Whatever steps 1 to 5 give and take is added up first
 * and lands in step 6, so nobody goes because somebody else was counted before them.
 */
import type { Act, Band, BandId, Because, Field, FieldPart, Goal, Int, NerveWhy, Part, PersonId, Ref, Riding, Sentence } from '@holds/contracts';
import { choose, type Choice, type Fill, stays } from './captain.ts';
import {
  BESIDE, counts, FACES, facing, frontAt, FRONTS, type Front, goesRound, hasGone, hasReserve, inLine, isFront, isSmall, LAST_BREATH, lastMove, type Leads, nobody, NOT_YET, other, partOf,
  PARTS, type Ran, sentence, type Side, SIDES, sideOf, standardOf, wentIn,
} from './shape.ts';

/**
 * `coming`: a rider, a standard or a reserve on its way. It is there before anybody chooses again.
 * `heart`: what those who have just arrived give, which lands with everything else. `gone`: which parts went in the breath before.
 * `shaken`: which fronts have lost nerve today. Fresh men steady nobody else. `ran`: whose place the reserve has taken. They are in no part any more.
 */
export interface Fight { field: Field; leads: Leads; coming: { side: Side; act: Act }[]; heart: { side: Side; part: Part; by: Int }[]; gone: [Front[], Front[]]; shaken: [Front[], Front[]]; ran: Ran[] }
export interface Asks {
  fill: Fill;
  band(id: BandId): Pick<Band, 'men' | 'mounted'> | undefined;
  /** How often somebody has been there when others rode off as if beaten. */
  tricked?(who: PersonId): Int;
}
export interface Lost { side: Side; part: Part; by: Int; why: NerveWhy }
/** A captain who did something of their own accord, or who stayed when the men would have gone. */
export interface Own { side: Side; part: Part; did: Choice['move'] | 'stay'; because: Because }
export interface Breath {
  lost: Lost[];
  own: Own[];
  went: { side: Side; part: Part; how: 'broken' | 'off' }[];
  /** Which parts met the enemy, and whether they were outweighed. */
  met: { side: Side; part: Part; outweighed: boolean }[];
  /** Null: it goes on. `holds` null: nobody holds the field. `camp`: nobody has touched anybody for three breaths. */
  end: { holds: Side | null; how: 'beaten' | 'night' | 'camp' } | null;
}

export type Sums = [Record<Part, Int>, Record<Part, Int>];
export const zero = (): Record<Part, Int> => ({ left: 0, middle: 0, right: 0, reserve: 0 });

const on = (fight: Fight, side: Side): boolean => fight.coming.some((x) => x.side === side && x.act.verb === 'loose');

/** The reserve goes in. Where somebody still stands it gives them heart, and otherwise it takes their place. */
function join(fight: Fight, side: Side, part: Front): void {
  const { field: f, leads, heart } = fight, from = f.parts[side].reserve, p = f.parts[side][part];
  if (!inLine(from)) return;
  const many = counts(f, side, 'reserve');
  if (inLine(p)) {
    p.men += from.men;
    p.bands.push(...from.bands);
    // Whoever rules somewhere and stands there in person has the word for both.
    if (from.captain && from.captain !== leads[side] && standardOf(f, from.captain)) p.captain = from.captain;
    const by = (fight.shaken[side].includes(part) ? 1 : 0) + (p.memo.helpBy === null ? 0 : 1);
    if (by > 0 && many) heart.push({ side, part, by });
    p.memo.helpBy = null;
    if (p.riding && from.riding) {
      // Whoever comes to men who are leaving has the word for both, and whoever was told to strike strikes with them.
      if (p.memo.moves.at(-1) === 'give' || p.told?.aim === 'draw') { p.captain = from.captain ?? p.captain; p.told = sentence('hold'); }
      if (from.told?.aim === 'take') p.told = sentence('take');
      pool(p.riding, from.riding);
    }
  } else {
    // Whoever ran after the enemy finds their place taken, and stands there with the others.
    const back = p.state === 'away' ? p : null;
    if (hasGone(p)) fight.ran.push({ side, part, how: p.state === 'off' ? 'off' : 'broken', breath: p.memo.moves.length, bands: p.bands, captain: p.captain });
    f.parts[side][part] = {
      ...from, bands: [...from.bands, ...(back?.bands ?? [])], men: from.men + (back?.men ?? 0), ground: p.ground,
      told: { ...(from.told ?? sentence('hold')), aim: p.state === 'spent' || (from.riding && from.told?.aim === 'take') ? 'take' : 'hold', ifThen: null }, memo: { ...from.memo, gone: true },
    };
    fight.shaken[side] = fight.shaken[side].filter((x) => x !== part);
  }
  f.parts[side].reserve = nobody();
  for (const x of f.standards) if (x.part === 'reserve' && x.who === from.captain && sideOf(f, leads, x.who) === side) x.part = part;
}

/** What two parts have together. The fresher horses lead. */
function pool(a: Riding, b: Riding): void {
  for (const k of ['bows', 'arrows', 'lances', 'armour'] as const) a[k] += b[k];
  a.wind = Math.max(a.wind, b.wind);
  a.fresh = Math.max(a.fresh, b.fresh);
  a.strung = 0;
}

/** Step 1, at the end of the breath before, so that everybody chooses with the arrivals before their eyes. */
export function arrive(fight: Fight): void {
  const f = fight.field, t = f.breath + 1, order = ['loose', 'send-rider', 'ride'];
  const coming = [...fight.coming].sort((a, b) => order.indexOf(a.act.verb) - order.indexOf(b.act.verb));
  fight.coming = [];
  for (const { side, act } of coming) {
    const part = partOf(act.about)!;
    if (act.verb === 'loose' && isFront(part)) join(fight, side, part);
    const p = f.parts[side][part];
    if (act.verb === 'send-rider' && (inLine(p) || p.state === 'away')) {
      if (act.say) p.told = toldTo(p, act.say);
      if (act.give.some((g) => g.that === 'comes')) p.memo.helpBy = t + 2;
    }
    if (act.verb === 'ride') {
      const x = standardOf(f, act.by);
      if (x) x.part = inLine(p) ? part : 'reserve';
      if (!inLine(p)) continue;
      if (p.memo.backBy !== null || !p.memo.stood) fight.heart.push({ side, part, by: 1 });
      p.memo.backBy = null;
      p.memo.stood = true;
    }
  }
  for (const side of SIDES) for (const part of PARTS) {
    const p = f.parts[side][part], then = p.told?.ifThen;
    if (p.state === 'away' && p.memo.moves.slice(-3).every((m) => m === 'chase' || m === 'plunder')) { p.state = 'line'; p.memo.gone = true; }
    if (!inLine(p) || !then || !comesTrue(fight, side, part, then.sign)) continue;
    const where = partOf(then.sign.who) ?? (then.sign.that === 'breaks' ? null : FACES[theirsIn(then.sign, part)]);
    follows(p, where !== part && where && isFront(where) && !partOf(then.sign.who) ? where : null);
    // Its captain needs nobody to tell him that the time has come.
    if (part === 'reserve' && where && isFront(where)) join(fight, side, where);
  }
}

/** Step 2. Everybody who has something to say here does one thing. Gives back where each leader has stood still. */
export function speaks(fight: Fight, acts: readonly Act[], loses: (side: Side, part: Part, by: Int, why: NerveWhy) => void): [Part | null, Part | null] {
  const f = fight.field, { leads } = fight, t = f.breath + 1, firm: [Part | null, Part | null] = [null, null], at = (side: Side, part: Part): FieldPart => f.parts[side][part];
  for (const act of acts) {
    const side = sideOf(f, leads, act.by), standard = standardOf(f, act.by), part = partOf(act.about), here = standard?.part ?? null;
    if (side === null) continue;
    switch (act.verb) {
      case 'stand': if (leads[side] === act.by || firm[side] === null) firm[side] = here; break;
      case 'ride': {
        if (!standard || !part || part === here) break;
        if (here && isFront(here) && inLine(at(side, here))) leaves(side, here, act.by);
        for (const p of PARTS) if (namesStandard(at(side, p).told, act.by, part)) follows(at(side, p));
        standard.part = null;
        fight.coming.push({ side, act });
        break;
      }
      case 'loose':
        if (!part || !isFront(part) || !inLine(at(side, 'reserve')) || on(fight, side) || (part !== 'middle' && !goesRound(f))) break;
        if (here === 'reserve' || at(side, 'reserve').captain === act.by) join(fight, side, part); else fight.coming.push({ side, act });
        break;
      case 'send-rider':
        if (!part || f.riders[side] < 1) break;
        f.riders[side] -= 1;
        fight.coming.push({ side, act });
        break;
      case 'shout': {
        const p = here && at(side, here);
        if (!p) break;
        if (act.say) p.told = toldTo(p, act.say); else p.memo.warned = true;
        if (act.give.some((g) => g.that === 'returns')) p.memo.backBy = NOT_YET;
        break;
      }
      case 'break-off':
        for (const part of PARTS) {
          const p = at(side, part);
          if (inLine(p) && (leads[side] === act.by || p.captain === act.by) && !(part === 'reserve' && on(fight, side))) p.told = sentence('leave');
        }
        break;
      default:
    }
  }
  /** The standard goes from here. Whoever was told does not mind, and whoever was promised a return begins to count. */
  function leaves(side: Side, part: Front, who: Act['by']): void {
    const p = at(side, part), told = p.memo.warned || namesStandard(p.told, who, null);
    if (p.memo.backBy === NOT_YET) p.memo.backBy = t + 3; else if (!told) loses(side, part, 1, 'standard-went');
    p.memo.warned = false;
  }
  return firm;
}

export function breath(fight: Fight, acts: readonly Act[], ask: Asks): Breath {
  const f = fight.field, { leads, gone: before } = fight, t = f.breath + 1, sum: Sums = [zero(), zero()];
  const out: Breath = { lost: [], own: [], went: [], met: [], end: null };
  const at = (side: Side, part: Part): FieldPart => f.parts[side][part];
  const loses = (side: Side, part: Part, by: Int, why: NerveWhy): void => { sum[side][part] -= by; out.lost.push({ side, part, by, why }); };
  for (const { side, part, by } of fight.heart) sum[side][part] += by;
  fight.heart = [];

  const firm = speaks(fight, acts, loses);
  // A reserve that somebody led in themselves is there in this very breath.
  for (const { side, part, by } of fight.heart) sum[side][part] += by;
  fight.heart = [];
  // 3. Every part in line picks one move. All of them see the same field.
  const moves: [Partial<Record<Part, Choice>>, Partial<Record<Part, Choice>>] = [{}, {}];
  for (const side of SIDES) {
    for (const part of FRONTS) if (inLine(at(side, part))) moves[side][part] = choose(f, leads, side, part, t, ask.fill);
    if (inLine(at(side, 'reserve'))) moves[side].reserve = { move: at(side, 'reserve').told?.aim === 'leave' ? 'give' : 'hold', to: null, why: null };
    for (const part of PARTS) { const c = moves[side][part]; if (c?.why) out.own.push({ side, part, did: c.move, because: c.why }); }
  }

  // 4. They meet.
  let contact = false;
  if (t > 1) for (const name of FRONTS) {
    const front = frontAt(f, 0, name);
    if (!front && !isSmall(f)) continue;
    const here = SIDES.map((side) => {
      const own = side === 0 ? name : FACES[name];
      return FRONTS.filter((part) => { const c = moves[side][part]; return c && (part === own ? c.move === 'hold' || c.move === 'press' || c.move === 'charge' : c.move === 'turn' && c.to === own); });
    }) as [Front[], Front[]];
    const forward = (side: Side, part: Front): boolean => { const m = moves[side][part]!.move; return m === 'press' || m === 'charge' || m === 'turn'; };
    if (here.some((list) => list.length === 0) || !SIDES.some((side) => here[side].some((part) => forward(side, part)))) continue;
    contact = true;
    if (front) front.met += 1;
    const met = front?.met ?? t, weights = SIDES.map((side) => weigh(here[side].map((part) => ({ p: at(side, part), forward: forward(side, part) })), front, ask)) as [Int, Int];
    for (const side of SIDES) for (const part of here[side]) {
      const { memo } = at(side, part);
      memo.fought = true;
      if (forward(side, part)) memo.gone = true;
    }
    const heavy: Side = weights[1] > weights[0] ? 1 : 0, light = other(heavy), even = 4 * weights[heavy] <= 5 * weights[light], crushed = weights[heavy] > 2 * weights[light];
    if (even) { if (met % 2 === 0) for (const side of SIDES) for (const part of here[side]) loses(side, part, 1, 'even-fight'); }
    else for (const part of here[light]) loses(light, part, crushed ? 2 : 1, 'outweighed');
    for (const side of SIDES) for (const part of here[side]) {
      out.met.push({ side, part, outweighed: !even && side === light });
      const c = moves[side][part]!, foe = other(side), many = here[foe].reduce((sum, e) => sum + at(foe, e).men, 0);
      if (!counts(f, side, part)) continue;
      if (c.move === 'charge') for (const e of here[foe]) loses(foe, e, 1, 'charged');
      // A handful coming round the side is a fright. A fourth of their number is a second battle.
      if (c.move === 'turn' && !at(side, part).memo.moves.includes('turn') && !hasReserve(f, foe)) for (const e of here[foe]) loses(foe, e, 4 * at(side, part).men < many ? 1 : 2, 'struck-from-the-side');
    }
  }
  if (t > 1) f.quiet = contact ? 0 : f.quiet + 1;

  // 5. What each part sees around it.
  for (const side of SIDES) for (const part of PARTS) {
    const p = at(side, part);
    if (!inLine(p)) continue;
    if (firm[side] !== part) for (const beside of BESIDE[part]) if (before[side].includes(beside) && counts(f, side, beside)) loses(side, part, 1, 'neighbour-went');
    for (const promise of ['helpBy', 'backBy'] as const) if (p.memo[promise] !== null && p.memo[promise]! < t) { loses(side, part, 2, 'nobody-came'); p.memo[promise] = null; }
    if (isFront(part) && lastMove(p, t) === 'charge' && moves[side][part]!.move !== 'charge' && inLine(facing(f, side, part))) loses(side, part, 1, 'charge-failed');
  }

  for (const { side, part } of out.lost) if (isFront(part) && !fight.shaken[side].includes(part)) fight.shaken[side].push(part);

  // 6. All of it lands at once.
  const asked: { side: Side; part: Part }[] = [];
  for (const side of SIDES) for (const part of PARTS) {
    const p = at(side, part), c = moves[side][part];
    if (p.state === 'away') p.memo.moves.push('chase');
    if (!inLine(p) || !c) continue;
    p.nerve = c.move === 'run' ? 0 : Math.max(0, Math.min(5, p.nerve + Math.max(-3, Math.min(2, sum[side][part]))));
    const twice = c.move === 'give' && lastMove(p, t) === 'give';
    p.memo.moves.push(c.move);
    if (p.nerve === 0) asked.push({ side, part });
    else if (twice) goes(side, part, 'off');
    else if (c.move === 'chase') p.state = 'away';
  }
  for (const { side, part } of asked) {
    const p = at(side, part), stay = moves[side][part]!.move === 'hold' ? stays(f, p, ask.fill) : null;
    if (stay) { p.nerve = 1; out.own.push({ side, part, did: 'stay', because: stay }); } else goes(side, part, 'broken');
  }
  function goes(side: Side, part: Part, how: 'broken' | 'off'): void {
    at(side, part).state = how;
    out.went.push({ side, part, how });
  }

  // 7. Whether anybody is left to go on.
  f.breath = t;
  fight.gone = SIDES.map((side) => FRONTS.filter((part) => wentIn(at(side, part), t))) as Fight['gone'];
  for (const x of f.standards) { const side = sideOf(f, leads, x.who); if (side !== null && x.part && hasGone(at(side, x.part))) x.part = 'reserve'; }
  out.end = ending(fight);
  if (!out.end) arrive(fight);
  return out;
}

/** How much of a side still stands. A reserve nobody has loosed counts as one part. */
export const standing = (f: Field, side: Side): Int => PARTS.filter((part) => { const { state } = f.parts[side][part]; return (state === 'line' || (part !== 'reserve' && state === 'away')) && counts(f, side, part); }).length;
export function ending(fight: Fight): Breath['end'] {
  const f = fight.field, small = isSmall(f), left = SIDES.map((side) => standing(f, side)) as [Int, Int];
  // Whoever has put nearly everybody into one part has only that one to lose.
  const least = (side: Side): Int => (small ? 0 : Math.min(1, PARTS.filter((part) => counts(f, side, part)).length - 1));
  const beaten = SIDES.map((side) => left[side] <= least(side) && !on(fight, side));
  if (beaten[0] || beaten[1]) return { holds: beaten[0] && beaten[1] ? null : beaten[0] ? 1 : 0, how: 'beaten' };
  const over = f.breath >= LAST_BREATH ? 'night' as const : f.quiet >= 3 ? 'camp' as const : null;
  if (!over) return null;
  if (small && f.fronts[0]!.met > 0) { const [a, b] = SIDES.map((side) => { const p = f.parts[side].middle; return hasGone(p) ? 0 : p.nerve; }) as [Int, Int]; return { holds: a === b ? null : a > b ? 0 : 1, how: over }; }
  // Where one of them has nearly everybody in one part, everybody who is still there is counted, large or small.
  const lone = SIDES.some((side) => PARTS.filter((part) => counts(f, side, part)).length < 2), there = (side: Side): Int => PARTS.filter((part) => inLine(f.parts[side][part]) || f.parts[side][part].state === 'away').length;
  const [a, b] = lone ? [there(0), there(1)] : left;
  return { holds: over === 'camp' || a === b ? null : a > b ? 0 : 1, how: over };
}

/** Men times ground, in hundredths. No more of them count than there is room for. */
export function weigh(list: { p: FieldPart; forward: boolean }[], front: Field['fronts'][number] | null, ask: Pick<Asks, 'band'>): Int {
  let weight = 0, men = 0;
  for (const { p, forward } of list) {
    let riders = 0, all = 0;
    for (const id of p.bands) { const b = ask.band(id); if (b) { all += b.men; if (b.mounted) riders += b.men; } }
    const horse = all > 0 ? Math.floor((p.men * riders) / all) : 0, foot = p.men - horse, wet = front?.wet === true, narrow = front !== null && front.width !== null;
    weight += foot * (forward ? (wet ? 75 : 100) : p.memo.gone ? 125 : p.ground) + horse * (forward ? (wet || narrow ? 50 : 150) : 100);
    men += p.men;
  }
  const width = front?.width ?? null;
  weight = Math.floor(weight / 100);
  return width !== null && men > width ? Math.floor((weight * width) / men) : weight;
}

// ------------------------------------------------------------------ the one *if* of a sentence

function namesStandard(told: Sentence | null, who: Ref, to: Part | null): boolean {
  const sign = told?.ifThen?.sign;
  return sign?.that === 'moves' && sign.who === who && (to === null || sign.what === null || partOf(sign.what) === to);
}
/** From now on they do what the second half of the sentence says, on their own front or on `where`. */
function follows(p: FieldPart, where: Front | null = null): void { if (p.told?.ifThen) p.told = { ...p.told, aim: p.told.ifThen.then, about: where ? `x:${where}` : p.riding ? null : p.told.about, ifThen: null }; }
/** A sentence is said to the men of one part, so riders need no part in it. In what they are told, a part is the front they go round to. */
export const toldTo = (p: FieldPart, say: Sentence): Sentence => (p.riding ? { ...say, about: null } : say);
/** Which of their parts a sign means. If it names none, it is the one in front of you, and for the men behind the line the middle. */
const theirsIn = (sign: Goal, part: Part): Front => { const x = partOf(sign.what); return x && isFront(x) ? x : isFront(part) ? FACES[part] : 'middle'; };
/** A captain sees what happened in their own part and beside it, a breath ago. `who` is one of ours by its part, or the enemy as a whole with the part in `what`. */
function comesTrue({ field: f, gone }: Fight, side: Side, part: Part, sign: Goal): boolean {
  if (sign.that === 'wavers' || sign.that === 'follows') {
    const theirs = theirsIn(sign, part), e = f.parts[other(side)][theirs];
    return inLine(e) && (part === 'reserve' || FACES[theirs] === part || BESIDE[part].includes(FACES[theirs])) && (sign.that === 'wavers' ? e.nerve <= 2 : (e.riding?.strung ?? 0) > 0);
  }
  if (sign.that !== 'breaks') return false;
  const sees = (p: Part): p is Front => isFront(p) && (p === part || BESIDE[part].includes(p)), ours = partOf(sign.who), theirs = partOf(sign.what);
  if (ours) return sees(ours) && gone[side].includes(ours);
  return sign.who === f.sides[other(side)] && theirs !== null && isFront(theirs) && sees(FACES[theirs]) && gone[other(side)].includes(theirs);
}
