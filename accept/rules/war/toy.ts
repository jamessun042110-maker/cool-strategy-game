/**
 * A small War with which the stage and the proofs of a battle are tried out: sections 7 to 9 of war.md on top of the stand-in, and little of the rest.
 * It shows that whoever keeps to the plan can pass these proofs. It is nobody's model: everything around the battle is cut short, and nothing is explained.
 */
import type {
  Act, Aim, Band, Ctx, Emits, Fact, Field, FieldPart, FieldScene, Form, Int, Make, Move, NerveWhy, NewFact, Outcome, Part, PartId, PersonId, PlaceId, PowerId, Sentence,
} from '@holds/contracts';
import { part } from '@holds/whole';
import { DAY, FACING, FRONTS, type Front, GAPS, PARTS_OF_A_LINE, sentence, wouldLoose } from './stage.ts';

type C = Ctx<'war'>;
type Side = 0 | 1;
type Made = NewFact<Emits['war']>;
type Moved = { move: Move; to: Front };
type Two<T> = [T, T];
/** What the toy remembers besides the contract: acts of this breath, who went in the last one, what is on its way, and what the day has cost. */
type Its = Field & {
  acts: Two<Act | null>; went: Two<Part[]>; loosed: Two<{ to: Front; in: Int } | null>; rides: Two<Part | null>; leaving: Two<boolean>;
  shaken: Two<Part[]>; fell: Two<Partial<Record<Part, Int>>>; riding: { side: Side; to: Part; told: Sentence }[];
};
const SIDES = [0, 1] as const, BESIDE: Record<Part, readonly Front[]> = { left: ['middle'], middle: ['left', 'right'], right: ['middle'], reserve: FRONTS };
const other = (side: Side): Side => (side === 0 ? 1 : 0);
const clamp = (n: Int, low: Int, high: Int): Int => Math.max(low, Math.min(high, n));
const nothing = (c: C): Outcome<'war'> => ({ mine: c.mine, facts: [], dues: [], acts: [] });
const inLine = (p: FieldPart): boolean => p.state === 'line';
const lastOf = (p: FieldPart): Move | undefined => p.memo.moves.at(-1);
const stepped = (p: FieldPart): boolean => lastOf(p) === 'turn' || lastOf(p) === 'give';
const due = (at: Int, what: string, data: PlaceId | null = null) => ({ at, to: 'war' as const, what, data });
const headOf = (of: PowerId, c: C): PersonId | null => c.s.slices.rivals.powers[of]?.head ?? null;
const sideOf = (f: Field, who: PersonId, c: C): Side => (headOf(f.sides[0], c) === who ? 0 : 1);
const standardOf = (f: Field, side: Side, c: C) => f.standards.find((x) => x.who === headOf(f.sides[side], c));
export const hostsAt = (at: PlaceId, c: C): PowerId[] => [...new Set(Object.values(c.mine.bands).filter((b) => b.at === at && b.from !== null).map((b) => b.of))].sort();

export const toy: Make<'war'> = (kit) => {
  const { api, system } = part('war', ['war'])(kit), there = (who: PersonId, c: C): boolean => c.mine.field?.standards.some((x) => x.who === who) ?? false;
  return { api, system: {
    ...system,
    hear(f, c) {
      const o = system.hear(f, c);
      if (f.kind === 'band.arrived' && f.where && !c.mine.field && hostsAt(f.where, c).length === 2) o.dues.push(due(Math.floor(f.at / DAY) * DAY + 1320, 'dusk', f.where));
      return o;
    },
    due(d, c) {
      const at = c.s.slices.time.now, f = c.mine.field;
      if (d.what === 'dusk') { if (f || hostsAt(d.data as PlaceId, c).length < 2) return nothing(c); eve(d.data as PlaceId, c); return { ...nothing(c), dues: [due(at + 480, 'dawn')] }; }
      if (d.what === 'dawn' && f) { f.breath = 1; return { ...nothing(c), dues: [due(at + 30, 'breath')] }; }
      if (d.what === 'breath' && f) return f.breath > 10 ? after(c) : breath(c);
      return system.due(d, c);
    },
    act: { ...system.act, stand: keep, ride: keep, loose: keep, 'send-rider': keep, 'break-off': keep },
    aim: { ...system.aim, take: (a, c) => (hostsAt(a.at, c).length === 2 ? nothing(c) : system.aim!.take!(a, c)) },
    see: (who, c) => ({ ...system.see!(who, c), ...(there(who, c) ? { scene: scene(who, c) } : {}) }),
    can: (who, c) => (there(who, c) ? forms(who, c) : system.can!(who, c)),
  } };
};
function keep(a: Act, c: C): Outcome<'war'> {
  const f = c.mine.field as Its | null;
  if (f) f.acts[sideOf(f, a.by, c)] = a;
  return nothing(c);
}

/** The plan with which the council of war.md 6 opens: by the number of men, and going forward if the place is not theirs. */
function eve(at: PlaceId, c: C): void {
  const s = c.s.slices, me = s.court.leader, sides = hostsAt(at, c).sort((a, b) => Number(headOf(b, c) === me) - Number(headOf(a, c) === me)) as Two<PowerId>;
  const bands = sides.map((of) => Object.values(c.mine.bands).filter((b) => b.at === at && b.of === of && b.from).sort((a, b) => b.men - a.men || (a.id < b.id ? -1 : 1)));
  const one = bands.some((list) => list.length < 3 || list.reduce((n, b) => n + b.men, 0) < 300), here = sides.map((w) => { const p = headOf(w, c); return p !== null && s.time.bodies[p]?.at === at; });
  const line = (side: Side): Record<Part, FieldPart> => {
    const list = bands[side]!, order: Part[] = one ? ['middle'] : ['middle', 'left', 'right'], aim = s.land.places[at]?.answersTo === sides[side] ? 'hold' : 'take';
    return Object.fromEntries(PARTS_OF_A_LINE.map((name) => {
      const b = name === 'reserve' ? (list.length > order.length ? list.at(-1) : undefined) : list[order.indexOf(name)];
      return [name, partWith(b, sentence(aim), name === 'middle' && here[side]!, c)];
    })) as Record<Part, FieldPart>;
  };
  const field: Its = {
    at, breath: 0, quiet: 0, sides, parts: [line(0), line(1)], fronts: (one ? [0] : [0, 1, 2]).map(() => ({ wet: false, width: null, met: 0 })), riders: [4, 4],
    standards: sides.flatMap((w, i) => (here[i] ? [{ who: headOf(w, c)!, part: 'middle' as const }] : [])), acts: [null, null], went: [[], []], loosed: [null, null],
    rides: [null, null], leaving: [false, false], shaken: [[], []], fell: [{}, {}], riding: [],
  };
  c.mine.field = field;
}
/** War.md 7, as far as this stage needs it. */
function partWith(b: Band | undefined, told: Sentence, standard: boolean, c: C): FieldPart {
  const memo = { moves: [], gone: false, fought: false, stood: standard, warned: false, tempted: false, asked: false, helpBy: null, backBy: null };
  if (!b) return { bands: [], captain: null, told: null, nerve: 0, ground: 125, men: 0, state: 'spent', memo };
  const late = b.homeBy !== null && b.homeBy < c.s.slices.time.now, own = c.s.slices.court.people[b.captain]?.home === b.from;
  return { bands: [b.id], captain: b.captain, told, nerve: clamp(3 + (b.food >= 3 * b.men ? 1 : -1) + Number(own) + Number(standard) - Number(late), 2, 5), ground: 125, men: b.men, state: 'line', memo };
}

// ------------------------------------------------------------------ one breath, by the steps of war.md 8

function breath(c: C): Outcome<'war'> {
  const f = c.mine.field as Its, t = f.breath, at = c.s.slices.time.now, one = f.fronts.length === 1, facts: Made[] = [], went: Two<Part[]> = [[], []];
  const sums = SIDES.map(() => ({ left: 0, middle: 0, right: 0, reserve: 0 })) as Two<Record<Part, Int>>, common = { at, where: f.at, by: null, act: null, charges: [], cause: calls(f, c) };
  const facing = (side: Side, front: Front): FieldPart => f.parts[other(side)][FACING[front]], standard = (side: Side) => standardOf(f, side, c);
  const open = (side: Side, front: Front): boolean => !inLine(facing(side, front)) || stepped(facing(side, front));
  const ask = (who: PersonId, told: Sentence): Act | undefined => c.ask.mind.fill(who, told, c.s).does[0];
  const lose = (side: Side, name: Part, n: Int, why: NerveWhy): void => {
    const { captain } = f.parts[side][name], who = captain ? [captain] : [];
    sums[side][name] -= n;
    if (!f.shaken[side].includes(name)) f.shaken[side].push(name);
    facts.push({ ...common, kind: 'nerve.lost', who, data: { side, part: name, by: n, why }, seenBy: who, because: [{ kind: 'others-gone', weight: n, fact: null, fn: null, line: `because.${why}` }] });
  };
  facts.push({ ...common, kind: 'field.breath', who: [], data: { breath: t }, seenBy: f.standards.map((x) => x.who) });

  // 1 ARRIVE. A reserve sent last breath joins, and so do riders and a standard on its way.
  const join = (side: Side, to: Front): void => {
    const p = f.parts[side][to], r = f.parts[side].reserve;
    f.loosed[side] = null;
    if (inLine(p)) {
      p.men += r.men;
      p.bands.push(...r.bands);
      if (p.memo.helpBy !== null) { sums[side][to] += 1; p.memo.helpBy = null; }
      if (f.shaken[side].includes(to)) sums[side][to] += 1;
    } else f.parts[side][to] = { ...r, told: sentence(one && to !== 'middle' ? 'take' : 'hold'), memo: { ...r.memo, moves: [], gone: true } };
    f.parts[side].reserve = { ...r, bands: [], men: 0, state: 'spent' };
  };
  for (const x of f.riding.splice(0)) f.parts[x.side][x.to].told = x.told;
  for (const side of SIDES) {
    if (f.loosed[side] && f.loosed[side].in <= t) join(side, f.loosed[side].to);
    for (const name of FRONTS) { const p = f.parts[side][name]; if (p.state === 'away' && p.memo.moves.length + 3 <= t) { p.state = 'line'; p.memo.gone = true; } }
    const x = standard(side);
    if (x && f.rides[side]) { x.part = f.rides[side]; f.rides[side] = null; }
    const p = x?.part && f.parts[side][x.part];
    if (p && x.part !== 'reserve' && !p.memo.stood) { p.memo.stood = true; sums[side][x.part!] += 1; }
  }
  // 2 CHOOSE. Whoever does nothing stands. War chooses for every leader but you, and the oldest captain does for a side without one.
  const firm: Two<Part | null> = [null, null], you = c.s.slices.court.leader, prisoner = SIDES.find((side) => { const x = standard(side); return x?.who === you && x.part && f.parts[side][x.part].state === 'broken'; });
  const acts = SIDES.map((side) => (standard(side)?.who === you ? f.acts[side] : theirs(f, side)));
  for (const side of SIDES) {
    const a = acts[side], x = standard(side), to = a?.about?.slice(2) as Part | undefined;
    if (!a || a.verb === 'stand') firm[side] = x?.part ?? null;
    if (a?.verb === 'break-off') f.leaving[side] = true;
    if (a?.verb === 'send-rider' && to) { f.riders[side] -= 1; f.riding.push({ side, to, told: a.say! }); }
    if (a?.verb === 'loose' && inLine(f.parts[side].reserve) && !f.loosed[side]) { f.loosed[side] = { to: to as Front, in: t + 1 }; if (x?.part === 'reserve') join(side, to as Front); }
    if (a?.verb === 'ride' && x?.part && to) {
      const left = f.parts[side][x.part], sign = left.told?.ifThen?.sign, told = left.memo.warned || (sign?.that === 'moves' && sign.who === x.who);
      if (x.part !== 'reserve' && inLine(left) && !told) lose(side, x.part, 1, 'standard-went');
      if (told && left.told?.ifThen) left.told = sentence(left.told.ifThen.then);
      f.rides[side] = to;
      x.part = null;
    }
  }
  f.acts = [null, null];
  // 3 MOVE
  const moves: Two<Partial<Record<Front, Moved>>> = [{}, {}];
  for (const side of SIDES) for (const name of FRONTS) {
    const p = f.parts[side][name];
    if (!inLine(p) || !p.captain || !p.told) continue;
    const n = BESIDE[name].filter((x) => inLine(facing(side, x)) && !stepped(facing(side, x)))
      .sort((a, b) => facing(side, a).nerve - facing(side, b).nerve || facing(side, a).men - facing(side, b).men || FRONTS.indexOf(a) - FRONTS.indexOf(b))[0];
    const keeps = p.nerve >= 3 || (p.nerve === 2 && (standard(side)?.part === name || p.memo.helpBy !== null || p.memo.backBy !== null)), { aim } = p.told;
    const as = (move: Move, to: Front = name): void => { moves[side][name] = { move, to }; };
    if (f.leaving[side]) as(keeps ? 'give' : 'run');
    else if (keeps && open(side, name)) {
      const broke = facing(side, name).state === 'broken' && p.memo.fought && !p.memo.tempted;
      if (broke) p.memo.tempted = true;
      if (broke && ask(p.captain, { ...p.told, aim: 'chase' })?.say?.aim === 'chase') as('chase');
      else if (aim === 'take' && n) as('turn', n); else as('hold');
    } else if (keeps) as(aim === 'take' ? 'press' : aim === 'come-back' ? 'give' : 'hold');
    else {
      const say = ask(p.captain, { ...p.told, left: [...GAPS] })?.say, wants = say?.aim === 'take' ? (say.about === `x:${FACING[name]}` ? 'charge' : 'turn') : say?.aim === 'come-back' ? 'give' : 'hold';
      const charge = !open(side, name);
      if (wants === 'give' || wants === 'hold') as(wants);
      else if (n && (wants === 'turn' || !charge)) as('turn', n);
      else as(charge ? 'charge' : 'hold');
    }
  }
  // 4 MEET, never in the first breath
  const hurt: Two<Partial<Record<Part, Int>>> = [{}, {}], forward = (m: Moved): boolean => m.move !== 'hold';
  let met = false;
  if (t >= 2) for (const front of one ? (['middle'] as const) : FRONTS) {
    const here = SIDES.map((side) => (Object.entries(moves[side]) as [Front, Moved][]).filter(([name, m]) => {
      const own = side === 0 ? front : FACING[front];
      return m.move === 'turn' ? (side === 0 ? m.to : FACING[m.to]) === front : name === own && ['hold', 'press', 'charge'].includes(m.move);
    })) as Two<[Front, Moved][]>;
    if (here[0].length === 0 || here[1].length === 0 || !here.flat().some(([, m]) => forward(m))) continue;
    const its = f.fronts[one ? 0 : FRONTS.indexOf(front)]!, weight = [0, 0] as Two<Int>;
    its.met += 1;
    met = true;
    for (const side of SIDES) for (const [name, m] of here[side]) {
      const p = f.parts[side][name], ground = forward(m) ? (its.wet ? 75 : 100) : p.memo.gone ? 125 : p.ground;
      p.memo.fought = true;
      p.memo.gone ||= forward(m);
      weight[side] += Math.floor((p.men * ground) / 100);
    }
    for (const side of SIDES) { const men = here[side].reduce((n, [name]) => n + f.parts[side][name].men, 0); if (its.width && men > its.width) weight[side] = Math.floor((weight[side] * its.width) / men); }
    const heavy: Side = weight[0] >= weight[1] ? 0 : 1, light = other(heavy), even = 4 * weight[heavy] <= 5 * weight[light];
    for (const side of SIDES) for (const [name] of here[side]) {
      const against = here[other(side)], under = !even && side === light;
      hurt[side][name] = under ? 2 : 1;
      if (even && its.met % 2 === 0) lose(side, name, 1, 'even-fight');
      if (under) lose(side, name, weight[heavy] > 2 * weight[light] ? 2 : 1, 'outweighed');
      if (against.some(([, m]) => m.move === 'charge')) lose(side, name, 1, 'charged');
      if (!inLine(f.parts[side].reserve) && against.some(([x, m]) => m.move === 'turn' && !f.parts[other(side)][x].memo.moves.includes('turn'))) lose(side, name, 2, 'struck-from-the-side');
    }
  }
  // 5 FEAR
  for (const side of SIDES) for (const name of PARTS_OF_A_LINE) {
    const p = f.parts[side][name];
    if (!inLine(p)) continue;
    for (const x of BESIDE[name]) if (f.went[side].includes(x) && firm[side] !== name) lose(side, name, 1, 'neighbour-went');
    for (const key of ['helpBy', 'backBy'] as const) if (p.memo[key] !== null && p.memo[key] < t) { lose(side, name, 2, 'nobody-came'); p.memo[key] = null; }
    if (name !== 'reserve' && lastOf(p) === 'charge' && moves[side][name]?.move !== 'charge' && inLine(facing(side, name))) lose(side, name, 1, 'charge-failed');
  }
  // 6 LAND, all at once
  for (const side of SIDES) for (const name of PARTS_OF_A_LINE) {
    const p = f.parts[side][name], m = name === 'reserve' ? undefined : moves[side][name]?.move, gave = lastOf(p) === 'give';
    if (!inLine(p)) continue;
    if (m) p.memo.moves.push(m);
    const fell = (n: Int): void => { f.fell[side][name] = (f.fell[side][name] ?? 0) + n; };
    fell(hurt[side][name] ?? 0);
    p.nerve = m === 'run' ? 0 : clamp(p.nerve + clamp(sums[side][name], -3, 2), 0, 5);
    if (p.nerve === 0 && m === 'hold' && !p.memo.asked && ask(p.captain!, p.told!)?.verb === 'stand') { p.memo.asked = true; p.nerve = 1; }
    if (p.nerve === 0) { p.state = 'broken'; went[side].push(name); fell(5); }
    else if (m === 'give' && gave) { p.state = 'off'; went[side].push(name); }
    else if (m === 'chase') p.state = 'away';
  }
  f.went = went;
  if (prisoner !== undefined && firm[prisoner] !== null) taken(f, prisoner, you, c, facts);
  // 7 END
  f.quiet = t < 2 || met ? 0 : f.quiet + 1;
  // Verdict 56: a reserve of fewer than 15 men in a hundred does not count.
  const counts = (side: Side): boolean => { const { reserve } = f.parts[side]; return inLine(reserve) && 100 * reserve.men >= 15 * PARTS_OF_A_LINE.reduce((n, x) => n + f.parts[side][x].men, 0); };
  const standing = SIDES.map((side) => FRONTS.filter((x) => ['line', 'away'].includes(f.parts[side][x].state)).length + Number(counts(side))) as Two<Int>;
  const beaten = SIDES.map((side) => standing[side] <= (one ? 0 : 1) && !f.loosed[side]), over = beaten[0]! || beaten[1]! || f.quiet === 3 || t === 10;
  let winner: Side | null = null;
  if (beaten[0] !== beaten[1]) winner = beaten[0] ? 1 : 0;
  else if (!beaten[0] && over) {
    const [a, b] = one && f.fronts[0]!.met > 0 ? SIDES.map((side) => (inLine(f.parts[side].middle) ? f.parts[side].middle.nerve : 0)) as Two<Int> : f.quiet === 3 ? [0, 0] : standing;
    winner = a === b ? null : a > b ? 0 : 1;
  }
  f.breath = over ? 11 : t + 1;
  if (over) facts.push(...ended(f, winner, c));
  return { ...nothing(c), facts, dues: [due(at + 30, 'breath')] };
}
const calls = (f: Field, c: C): Fact['id'][] => c.mine.calls.filter((x) => f.sides.some((w) => headOf(w, c) === x.by)).map((x) => x.fact);
/** You stayed with a part that has broken. The captain opposite is asked, and nobody on this stage knows why anybody would refuse. */
function taken(f: Its, side: Side, you: PersonId, c: C, facts: Made[]): void {
  const x = standardOf(f, side, c)!, opposite = f.parts[other(side)][FACING[x.part as Front]].captain, at = c.s.slices.time.now, by = f.sides[other(side)];
  if (opposite) c.ask.mind.decide(opposite, { by: you, verb: 'yield', to: [opposite], venue: 'hall', at: f.at, before: [], about: null, say: null, give: [], want: [], until: null }, c.s);
  c.mine.taken[you] = { by, since: at };
  f.standards = f.standards.filter((y) => y.who !== you);
  facts.push({ kind: 'person.taken', at, where: f.at, by: opposite, who: [you], act: null, data: { by }, charges: [], cause: calls(f, c), seenBy: [you] });
}
function theirs(f: Its, side: Side): Act {
  const to = f.loosed[side] ? null : wouldLoose(f, side), about: PartId | null = to && `x:${to}`;
  return { by: 'p:nobody', verb: to ? 'loose' : 'stand', to: [], venue: 'hall', at: f.at, before: [], about, say: null, give: [], want: [], until: null };
}
/** The count comes when the day is over: a man in a hundred for each breath of contact, two if outweighed, and five more for a part that broke. */
function count(f: Its, side: Side, c: C): Int {
  let lost = 0;
  for (const name of PARTS_OF_A_LINE) for (const id of f.parts[side][name].bands) {
    const b = c.mine.bands[id]!, n = Math.floor((b.men * (f.fell[side][name] ?? 0)) / 100);
    b.men -= n;
    lost += n;
  }
  return lost;
}
function ended(f: Its, winner: Side | null, c: C): Made[] {
  const men = SIDES.map((side) => PARTS_OF_A_LINE.reduce((n, x) => n + f.parts[side][x].bands.reduce((m, id) => m + c.mine.bands[id]!.men, 0), 0)) as Two<Int>;
  const common = { at: c.s.slices.time.now, where: f.at, by: null, who: [], act: null, charges: [], cause: calls(f, c), seenBy: f.standards.map((x) => x.who) }, lost = SIDES.map((side) => count(f, side, c)) as Two<Int>;
  const facts: Made[] = ['pursuit', 'baggage', 'leader', 'wounded', 'gate', 'credit'].map((x): Made => ({ ...common, kind: `after.${x}`, data: null }));
  if (winner === null) return facts;
  const loser = other(winner), won = f.sides[winner], beaten = f.sides[loser];
  return [
    { ...common, kind: 'field.won', data: { of: won, over: beaten, men: [men[winner], men[loser]], lost: lost[winner] } },
    { ...common, kind: 'field.lost', data: { of: beaten, to: won, men: [men[loser], men[winner]], lost: lost[loser] } }, ...facts,
  ];
}
function after(c: C): Outcome<'war'> {
  const f = c.mine.field!;
  if (f.breath < 13) { f.breath += 1; return { ...nothing(c), dues: [due(c.s.slices.time.now + 30, 'breath')] }; }
  c.mine.field = null;
  return nothing(c);
}

// ------------------------------------------------------------------ what a leader sees and can do

const STANCES = ['running', 'leaking', 'bunching', 'leaning', 'straight', 'straight'] as const, AIMS: Aim[] = ['hold', 'take', 'come-back'];
function scene(who: PersonId, c: C): FieldScene {
  const f = c.mine.field!, side = sideOf(f, who, c), mine = f.standards.find((x) => x.who === who)?.part ?? null, asOf = c.s.slices.time.now;
  const seen = (name: Part, whose: 'ours' | 'theirs'): FieldScene['see'][number] => ({ part: name, side: whose, stance: STANCES[f.parts[whose === 'ours' ? side : other(side)][name].nerve]!, how: 'saw', asOf });
  const see = !mine || f.breath === 0 ? [] : mine === 'reserve' ? FRONTS.map((x) => seen(x, 'ours')) : [seen(mine, 'ours'), seen(FACING[mine], 'theirs')];
  return {
    kind: 'field', phase: f.breath === 0 ? 'eve' : f.breath > 10 ? 'after' : 'day', mine, breath: f.breath, see, heard: null, ridersLeft: f.riders[side],
    told: PARTS_OF_A_LINE.filter((x) => f.parts[side][x].captain).map((x) => ({ part: x, captain: f.parts[side][x].captain, say: f.parts[side][x].told })),
  };
}
function forms(who: PersonId, c: C): Form[] {
  const f = c.mine.field as Its, side = sideOf(f, who, c), mine = f.standards.find((x) => x.who === who)?.part;
  if (f.breath < 1 || f.breath > 10) return [];
  const one = (verb: Form['verb'], about: readonly Part[], more: Partial<Form> = {}): Form =>
    ({ verb, at: f.at, venue: 'hall', to: [], about: about.map((x): PartId => `x:${x}`), aims: [], parts: [], costs: 0, full: null, seenBy: [], ...more });
  const list = [one('stand', []), one('ride', PARTS_OF_A_LINE.filter((x) => x !== mine)), one('break-off', [])];
  if (inLine(f.parts[side].reserve) && !f.loosed[side]) list.push(one('loose', FRONTS));
  if (f.riders[side] > 0) list.push(one('send-rider', FRONTS, { aims: AIMS, parts: ['aim', 'about'] }));
  return list;
}
