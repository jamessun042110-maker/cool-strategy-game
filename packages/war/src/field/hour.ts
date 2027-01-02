/**
 * One hour of a battle in which everybody rides. Arrows shake people, and only a charge drives them off. Whoever rides after somebody is strung out,
 * and then he can be broken in one blow. There are no dice in here, and as on foot everything that is given and taken lands together at the end.
 */
import type { Act, Because, Field, FieldPart, Gap, Int, Move, NerveWhy, Part, PersonId, Riding, Sentence } from '@holds/contracts';
import { arrive, type Asks, type Breath, ending, type Fight, type Sums, speaks, zero } from './breath.ts';
import { type Choice, keeps, stays } from './captain.ts';
import { gap, order } from './leader.ts';
import {
  BESIDE, counts, FACES, facing, frontAt, FRONTS, type Front, hasReserve, inLine, isFront, isOpen, isSmall, lastMove, type Leads, other, partOf, PARTS, sentence, type Side, SIDES, sideOf,
  sideward, standardOf, wentIn,
} from './shape.ts';

/** What a man counts, in hundredths: shooting by how he stands, and hand to hand by what he does. */
const SHOOTS = { ride: 125, stand: 100, bank: 150 } as const, FIGHTS = { charge: 150, tired: 125, again: 100, stand: 125, bank: 150, strung: 75, caught: 75, wet: 50 } as const;
/** Arrows each bow sends off in an hour: by whoever rides up and shoots, and by whoever answers. */
const RIDES_UP = 10, ANSWERS = 6;
/** What iron adds, if everybody has it. Up to these ratios nobody has the better of it, and beyond the last they are crushed. */
const ARMOUR = 50, LANCES = 50, EVEN_ARROWS = 150, EVEN = 125, CRUSHED = 200;
/** Months together before the others know that it is a trick, and before a broken part comes together again. */
const KNOWS = 6, RALLIES = 12;
const EVERY_GAP: Gap[] = ['about', 'at', 'by', 'means', 'doNot', 'ifThen', 'tellMe', 'why'];

type Task = 'hold' | 'shoot' | 'draw' | 'wait' | 'strike' | 'give';
const TASK: Partial<Record<Sentence['aim'], Task>> = { shoot: 'shoot', draw: 'draw', wait: 'wait', take: 'strike', cross: 'strike', chase: 'strike', raid: 'strike', 'come-back': 'give', leave: 'give' };
const share = (most: Int, n: Int, p: FieldPart): Int => Math.floor((most * Math.min(n, p.men)) / Math.max(1, p.men));
const onBank = (p: FieldPart): boolean => p.ground >= 150 && !p.memo.gone;
const comesOn = (m: Move | null): boolean => m === 'strike' || m === 'round' || m === 'follow';

/** What their arrows are worth: everybody who has a good bow and arrows for the hour. Rain halves it, and in a storm nobody shoots. */
export function archery(p: FieldPart, move: Move, weather: Field['weather']): Int {
  const r = p.riding!, need = move === 'shoot' ? RIDES_UP : ANSWERS, how = move === 'shoot' ? SHOOTS.ride : move === 'hold' || move === 'wait' ? (onBank(p) ? SHOOTS.bank : SHOOTS.stand) : 0;
  if (weather === 'storm') return 0;
  return Math.floor((Math.min(r.bows, p.men, Math.floor(r.arrows / need)) * how * (100 + share(ARMOUR, r.armour, p))) / (weather === 'rain' ? 20_000 : 10_000));
}
export function handToHand(p: FieldPart, how: keyof typeof FIGHTS): Int {
  const r = p.riding!, lances = how === 'charge' || how === 'tired' ? share(LANCES, r.lances, p) : 0;
  return Math.floor((p.men * FIGHTS[how] * (100 + share(ARMOUR, r.armour, p) + lances)) / 10_000);
}

/** What a captain would do if nobody had told him anything: again, elsewhere, stand, or away. */
type Manner = 'on' | 'elsewhere' | 'stand' | 'away';
export function manner(f: Field, who: PersonId, told: Sentence, part: Front, ask: Pick<Asks, 'fill'>): { is: Manner; because: Because } {
  const { does: [act], because } = ask.fill(who, { ...told, left: EVERY_GAP }, f), task = TASK[act?.say?.aim ?? 'hold'] ?? 'hold';
  return { is: task === 'strike' ? (partOf(act!.say!.about) === FACES[part] ? 'on' : 'elsewhere') : task === 'give' ? 'away' : 'stand', because };
}

export function choose(f: Field, leads: Leads, side: Side, part: Front, t: Int, ask: Asks): Choice {
  const p = f.parts[side][part], r = p.riding!, e = facing(f, side, part), q = e.riding!, told = p.told ?? sentence('hold'), task = TASK[told.aim] ?? 'hold', did = lastMove(e, t), open = isOpen(f, side, part, t);
  const beside = sideward(f, side, part, t), { captain } = p, there = captain !== null && standardOf(f, captain)?.part === part;
  const go = (move: Move, why: Because | null = null, to: Front | null = null): Choice => ({ move, to, why });
  const fresh = (why: Because | null, otherwise: Move = 'hold'): Choice => go(r.fresh > 0 ? 'change' : otherwise, why);
  const strike = (why: Because | null = null): Choice => {
    if (r.wind < 1) return fresh(why);
    const to = partOf(told.about);
    if (!why && to && isFront(to) && to !== part && inLine(facing(f, side, to))) return go('round', why, to);
    return open ? (beside ? go('round', why, beside) : go('hold', why)) : go('strike', why);
  };
  const shoot = (): Choice => (r.wind >= 1 && 3 * r.bows >= p.men && 2 * r.arrows >= RIDES_UP * r.bows && f.weather !== 'storm' ? go('shoot') : r.wind < 1 ? fresh(null) : go('hold'));
  // Whoever is strung out comes together again first.
  if (r.strung > 0) return go('hold');
  const kept = keeps(f, leads, side, part);
  if (told.aim === 'leave') return go(kept || !captain ? 'give' : 'run');
  if (!kept && captain) {
    const { is, because } = manner(f, captain, told, part, ask);
    if (is === 'on') return r.wind >= 1 && !open ? go('strike', because) : go('hold', because);
    if (is === 'elsewhere') return r.wind >= 1 && beside ? go('round', because, beside) : go('hold', because);
    return go(is === 'away' ? 'give' : 'hold', because);
  }
  if (!kept) return go('hold');
  if (captain && !p.memo.tempted && r.wind >= 1 && task !== 'wait' && task !== 'give') {
    // They seem to run, or the line before them has gone. Does he go after them?
    const seems = did === 'draw', gone = e.state === 'broken' && p.memo.fought && !there, seen = seems ? ask.tricked?.(captain) ?? 0 : 0, rule = f.spoils?.[side] ?? null;
    if (seems || gone) {
      p.memo.tempted = true;
      const warned = told.doNot?.aim === 'chase', say: Sentence = { ...told, left: told.left.filter((gap) => gap !== 'means'), ...((seen > 0 || (gone && rule === 'one-heap')) && !warned ? { doNot: { aim: 'chase', about: null } } : {}) };
      const answer = there ? null : ask.fill(captain, say, f), goes = answer?.does[0]?.say?.aim === 'chase' || (gone && rule !== 'one-heap' && !warned);
      if (seems && seen < 2 && (goes || (task === 'strike' && !warned))) return go('follow', answer?.because ?? null);
      if (gone && goes) return go('plunder', answer?.because ?? null);
    }
  }
  if (task === 'strike') return strike();
  if (task === 'give') return go('give');
  if (task === 'draw') {
    if (q && e.riding!.strung > 0 && r.drew > 0) return strike();
    return r.drew < 2 && r.wind >= 1 && !open && (r.drew === 0 || lastMove(p, t) === 'draw') ? go('draw') : shoot();
  }
  if (task === 'wait') return r.wind < r.best && r.fresh > 0 ? go('change') : go('wait');
  if (task === 'hold') return go('hold');
  if (open) return beside ? (r.wind >= 1 ? go('round', null, beside) : shoot()) : go('hold');
  // Nobody has said when to charge. The hot one goes too early, and the careful one never.
  if (!told.ifThen && captain && !there && p.memo.fought && r.wind >= 1) {
    const { is, because } = manner(f, captain, told, part, ask), strung = e.riding!.strung > 0;
    if (strung ? is !== 'stand' : is === 'on' ? e.nerve <= 2 || e.nerve < e.riding!.from : is === 'elsewhere' ? e.nerve <= 2 && p.men >= e.men : is === 'away' && e.nerve <= 1) return strike(because);
  }
  return shoot();
}

export function hour(fight: Fight, acts: readonly Act[], ask: Asks): Breath {
  const f = fight.field, { leads, gone: before } = fight, t = f.breath + 1, sum: Sums = [zero(), zero()], arrows: Sums = [zero(), zero()], out: Breath = { lost: [], own: [], went: [], met: [], end: null };
  const at = (side: Side, part: Part): FieldPart => f.parts[side][part];
  const loses = (side: Side, part: Part, by: Int, why: NerveWhy): void => { sum[side][part] -= by; if (why === 'outshot' || why === 'even-arrows') arrows[side][part] += by; out.lost.push({ side, part, by, why }); };
  const heart = (): void => { for (const { side, part, by } of fight.heart) sum[side][part] += by; fight.heart = []; };
  heart();
  const firm = speaks(fight, acts, loses);
  heart();
  // Behind the line somebody has waited to ride since the morning, and was told to strike. He does not need to hear it twice.
  for (const side of SIDES) {
    const r = at(side, 'reserve'), open = inLine(r) && r.captain && r.told?.aim === 'take' && !r.told.ifThen && !fight.coming.some((x) => x.side === side && x.act.verb === 'loose') ? gap(f, side) : null;
    if (open) fight.coming.push({ side, act: order(r.captain!, 'loose', f.at, `x:${open}`) });
  }

  const moves: [Partial<Record<Part, Choice>>, Partial<Record<Part, Choice>>] = [{}, {}];
  for (const side of SIDES) {
    for (const part of FRONTS) if (inLine(at(side, part))) moves[side][part] = choose(f, leads, side, part, t, ask);
    if (inLine(at(side, 'reserve'))) moves[side].reserve = { move: at(side, 'reserve').told?.aim === 'leave' ? 'give' : 'wait', to: null, why: null };
    for (const part of PARTS) { const c = moves[side][part]; if (c?.why) out.own.push({ side, part, did: c.move, because: c.why }); }
  }

  let contact = SIDES.some((side) => FRONTS.some((part) => moves[side][part]?.move === 'draw'));
  /** Who has been struck while strung out. That can take the whole heart of a part at once. */
  const struck: [Front[], Front[]] = [[], []];
  if (t > 1) for (const name of FRONTS) {
    const front = frontAt(f, 0, name), own = (side: Side): Front => (side === 0 ? name : FACES[name]), does = (side: Side): Move | null => moves[side][own(side)]?.move ?? null;
    if (!front && !isSmall(f)) continue;
    const here = SIDES.map((side) => {
      const mine = does(side);
      return [...(mine && mine !== 'round' && mine !== 'plunder' && mine !== 'change' ? [own(side)] : []), ...FRONTS.filter((x) => x !== own(side) && moves[side][x]?.move === 'round' && moves[side][x]!.to === own(side))];
    }) as [Front[], Front[]];
    const comes = (side: Side): Front[] => here[side].filter((x) => x !== own(side) || comesOn(moves[side][x]!.move));
    // Whoever changes horses is caught if somebody rides at him.
    for (const side of SIDES) if (does(side) === 'change' && comes(other(side)).length > 0) here[side].unshift(own(side));
    // Riding away from somebody who rides at you: he rides into the air, and is strung out.
    for (const side of SIDES) {
      const foe = other(side), on = comes(foe), mine = does(side), r = at(side, own(side)).riding;
      if (on.length === 0 || !r || !here[side].includes(own(side)) || comes(side).includes(own(side))) continue;
      const fast = Math.max(...on.map((x) => at(foe, x).riding!.wind));
      if (mine === 'shoot' ? r.wind < fast : mine !== 'draw' || r.wind < 1 || r.wind + 1 < fast) continue;
      for (const x of on) { const p = at(foe, x), a = p.riding!; a.strung = 2; a.wind = Math.max(0, a.wind - 1); p.memo.gone = true; }
      here[side] = [];
      contact = true;
    }
    if (here.some((list) => list.length === 0)) continue;
    if (SIDES.some((side) => comes(side).length > 0)) meet(name, front, here, comes, does, own); else if (SIDES.some((side) => does(side) === 'shoot')) volley(front, does, own); else continue;
    contact = true;
    if (front) front.met += 1;
  }

  /** Hand to hand on one front. */
  function meet(name: Front, front: Field['fronts'][number] | null, here: [Front[], Front[]], comes: (side: Side) => Front[], does: (side: Side) => Move | null, own: (side: Side) => Front): void {
    const wet = front?.wet === true;
    const w = SIDES.map((side) => here[side].reduce((n, x) => {
      const p = at(side, x), r = p.riding!, m = moves[side][x]!.move, last = lastMove(p, t);
      const how = r.strung > 0 && !(m === 'strike' && last === 'draw') ? 'strung' : comesOn(m) ? (last === m && p.memo.fought ? 'again' : wet ? 'wet' : r.wind >= 2 ? 'charge' : 'tired') : m === 'hold' || m === 'wait' ? (onBank(p) ? 'bank' : 'stand') : 'caught';
      return n + handToHand(p, how);
    }, 0)) as [Int, Int];
    for (const side of SIDES) {
      const foe = other(side), p = at(foe, own(foe)), r = p.riding, x = own(side);
      // A steady line that has arrows costs somebody before the riders are there, unless half of them wear iron.
      if (!r || (does(foe) !== 'hold' && does(foe) !== 'wait') || p.nerve < 3 || r.strung > 0 || 2 * r.bows < p.men || r.arrows < ANSWERS * r.bows || f.weather === 'storm' || !comes(side).includes(x)) continue;
      r.arrows -= ANSWERS * r.bows;
      const q = at(side, x);
      if (lastMove(q, t) !== 'strike' && 2 * q.riding!.armour < q.men) loses(side, x, 1, 'rode-through-arrows');
    }
    const heavy: Side = w[1] > w[0] ? 1 : 0, light = other(heavy), even = 100 * w[heavy] <= EVEN * w[light], crushed = 100 * w[heavy] > CRUSHED * w[light];
    for (const side of SIDES) for (const x of here[side]) {
      const p = at(side, x);
      p.riding!.met += 1;
      p.memo.fought = true;
      out.met.push({ side, part: x, outweighed: !even && side === light });
      if (even ? p.riding!.met % 2 === 0 : side === light) loses(side, x, even || !crushed ? 1 : 2, even ? 'even-fight' : 'outweighed');
    }
    for (const side of SIDES) for (const x of comes(side)) {
      const p = at(side, x), foe = other(side), e = at(foe, own(foe)), r = e.riding, m = does(foe);
      p.riding!.wind = Math.max(0, p.riding!.wind - 1);
      p.riding!.lances = Math.floor((p.riding!.lances + 1) / 2);
      p.memo.gone = true;
      if (!r || !counts(f, side, x) || !here[foe].includes(own(foe))) continue;
      if (x !== own(side)) { if (!p.memo.moves.includes('round') && !hasReserve(f, foe)) loses(foe, own(foe), 4 * p.men < e.men ? 1 : 2, 'struck-from-the-side'); }
      else if (r.strung > 0) { if (!struck[foe].includes(own(foe))) { loses(foe, own(foe), 2, 'caught-strung-out'); struck[foe].push(own(foe)); } }
      else if (m === 'shoot' || m === 'change' || m === 'draw') loses(foe, own(foe), 1, m === 'change' ? 'caught-changing-horses' : 'caught-on-tired-horses');
      else if (e.nerve <= 2) loses(foe, own(foe), 1, 'ridden-down-while-shaken');
    }
  }
  /** Arrows on one front. They wear people down, and take nobody's last heart. */
  function volley(front: Field['fronts'][number] | null, does: (side: Side) => Move | null, own: (side: Side) => Front): void {
    void front;
    const w = SIDES.map((side) => archery(at(side, own(side)), does(side)!, f.weather)) as [Int, Int], heavy: Side = w[1] > w[0] ? 1 : 0, light = other(heavy), even = 100 * w[heavy] <= EVEN_ARROWS * w[light];
    for (const side of SIDES) {
      const p = at(side, own(side)), r = p.riding!, m = does(side);
      r.met += 1;
      p.memo.fought = true;
      if (w[side] > 0) r.arrows = Math.max(0, r.arrows - r.bows * (m === 'shoot' ? RIDES_UP : ANSWERS));
      if (m === 'shoot') { p.memo.gone = true; r.wind = Math.max(0, r.wind - 1); }
      out.met.push({ side, part: own(side), outweighed: !even && side === light });
      if (even ? r.met % 2 === 0 : side === light && m !== 'draw') loses(side, own(side), 1, even ? 'even-arrows' : 'outshot');
    }
  }

  // Riding off as if beaten, and how it looks to those beside them. Changing horses.
  for (const side of SIDES) for (const part of FRONTS) {
    const p = at(side, part), r = p.riding, m = moves[side][part]?.move;
    if (!r) continue;
    if (m === 'draw') {
      r.drew += 1;
      p.memo.gone = true;
      if (r.drew === 1) {
        r.wind = Math.max(0, r.wind - 1);
        if (r.drilled < KNOWS) for (const x of BESIDE[part]) if (inLine(at(side, x)) && firm[side] !== x) loses(side, x, 1, 'thought-they-ran');
      }
    }
    if (m === 'change' && !struck[side].includes(part)) { r.wind = r.best; r.fresh -= 1; }
  }
  if (t > 1) f.quiet = contact ? 0 : f.quiet + 1;

  // What each part sees around it.
  for (const side of SIDES) for (const part of PARTS) {
    const p = at(side, part);
    if (!inLine(p)) continue;
    if (firm[side] !== part) for (const x of BESIDE[part]) if (before[side].includes(x) && counts(f, side, x)) loses(side, part, 1, 'neighbour-went');
    for (const promise of ['helpBy', 'backBy'] as const) if (p.memo[promise] !== null && p.memo[promise]! < t) { loses(side, part, 2, 'nobody-came'); p.memo[promise] = null; }
  }
  for (const { side, part } of out.lost) if (isFront(part) && !fight.shaken[side].includes(part)) fight.shaken[side].push(part);

  // All of it lands at once.
  const asked: { side: Side; part: Part }[] = [];
  for (const side of SIDES) for (const part of PARTS) {
    const p = at(side, part), r = p.riding, c = moves[side][part];
    if (p.state === 'away') p.memo.moves.push('plunder');
    if (!inLine(p) || !c || !r) continue;
    const was = p.nerve, by = sum[side][part];
    p.nerve = c.move === 'run' ? 0 : Math.max(0, Math.min(5, was + Math.max(isFront(part) && struck[side].includes(part) ? -4 : -3, Math.min(2, by))));
    if (p.nerve < 1 && c.move !== 'run' && -by === arrows[side][part]) p.nerve = Math.min(was, 1);
    r.strung = Math.max(0, r.strung - 1);
    const twice = c.move === 'give' && lastMove(p, t) === 'give';
    p.memo.moves.push(c.move);
    if (p.nerve === 0) asked.push({ side, part }); else if (twice) goes(side, part, 'off'); else if (c.move === 'plunder') p.state = 'away';
  }
  for (const { side, part } of asked) {
    const p = at(side, part), r = p.riding!, move = moves[side][part]!.move;
    // People who have ridden together for a year break, ride out of reach and come together again. Once.
    if (r.drilled >= RALLIES && !r.rallied && r.wind >= 1 && r.strung === 0 && move !== 'run' && isFront(part)) {
      p.nerve = 2;
      p.told = sentence('hold', { doNot: { aim: 'chase', about: null } });
      r.rallied = true;
      if (r.fresh > 0) { r.fresh -= 1; r.wind = r.best; }
      continue;
    }
    const stay = move === 'hold' ? stays(f, p, ask.fill) : null;
    if (stay) { p.nerve = 1; out.own.push({ side, part, did: 'stay', because: stay }); } else goes(side, part, 'broken');
  }
  function goes(side: Side, part: Part, how: 'broken' | 'off'): void { at(side, part).state = how; out.went.push({ side, part, how }); }

  // Whether anybody is left to go on.
  f.breath = t;
  fight.gone = SIDES.map((side) => FRONTS.filter((part) => wentIn(at(side, part), t))) as Fight['gone'];
  for (const x of f.standards) { const side = sideOf(f, leads, x.who); if (side !== null && x.part && (at(side, x.part).state === 'broken' || at(side, x.part).state === 'off')) x.part = 'reserve'; }
  out.end = ending(fight);
  if (!out.end) arrive(fight);
  return out;
}
export type { Riding };
