/** What somebody sees who stands in a field, and what they can say there. War.md, section 10. */
import type { FactId, Field, FieldPart, FieldScene, Form, Goal, Line, Minute, Part, PersonId, PlaceId, Sentence } from '@holds/contracts';
import { FACES, facing, goesRound, inLine, isFront, isRiders, isSmall, LAST_BREATH, other, PARTS, type Side, sideOf, standardOf } from '../field/shape.ts';
import { type C, form, lately, leaderOf, placeOf, seatOf, powerOf } from '../world.ts';
import { can as canAfter, scene as afterwards } from './after.ts';
import { can as canEvening } from './eve.ts';
import { betweenOf, type Between } from './kept.ts';

type Seen = FieldScene['see'][number];
const STANCES = ['running', 'leaking', 'bunching', 'leaning', 'straight', 'straight'] as const;
const stanceOf = (p: Pick<FieldPart, 'nerve'>): Seen['stance'] => STANCES[Math.max(0, Math.min(5, p.nerve))]!;
/** Whoever broke a breath ago is still running. Later there is nobody. */
const look = (p: FieldPart, breath: number): Seen['stance'] => (inLine(p) ? stanceOf(p) : p.state === 'broken' && p.memo.moves.length === breath ? 'running' : 'gone');
/** Where somebody begins the day and nobody ever stood, nothing is drawn. */
const was = (p: FieldPart): boolean => p.state !== 'spent';

interface Stand { field: Field; b: Between; side: Side; part: Part | null }
/** Whether somebody stands in the field of this minute, and where. Whoever saw his part run is still among them for a breath. */
export function standsIn(who: PersonId, c: C): Stand | null {
  const field = c.mine.field, b = betweenOf(field), standard = field && standardOf(field, who), side = field && b ? sideOf(field, b.leads, who) : null;
  return field && b && standard && side !== null && placeOf(who, c.s) === field.at ? { field, b, side, part: b.caught?.part ?? standard.part } : null;
}

export function scene(who: PersonId, c: C): FieldScene | null {
  const at = standsIn(who, c);
  if (!at) return null;
  if (at.b.after) return afterwards(at.field, at.b);
  const { field, b, side, part } = at, { now } = c.s.slices.time, eve = b.phase === 'eve', mine = field.parts[side], see: Seen[] = [];
  const saw = (p: Part, whose: Side, stance: Seen['stance']): void => {
    const q = field.parts[whose][p], does = eve || !q.riding || stance === 'gone' ? undefined : q.memo.moves.at(-1);
    see.push({ part: p, side: whose === side ? 'ours' : 'theirs', stance, ...(does ? { does } : {}), ...(does && q.riding!.strung > 0 ? { strung: true as const } : {}), how: 'saw', asOf: now });
  };
  // On the evening you walk among your own fires, and theirs are too far away.
  if (eve) { for (const p of PARTS) if (inLine(mine[p])) saw(p, side, stanceOf(mine[p])); }
  else if (part && isFront(part)) {
    if (was(mine[part])) saw(part, side, look(mine[part], field.breath));
    const foe = facing(field, side, part), behind = field.parts[other(side)].reserve;
    if (was(foe)) saw(FACES[part], other(side), look(foe, field.breath));
    if (isSmall(field) && b.behind[other(side)]) saw('reserve', other(side), inLine(behind) ? 'straight' : 'gone');
  } else if (part) for (const p of PARTS) if (was(mine[p])) saw(p, side, p === 'reserve' || inLine(mine[p]) ? 'straight' : look(mine[p], field.breath));
  if (!eve && side !== null && who === leaderOf(c.s)) for (const w of b.words) if (!see.some((x) => x.side === 'ours' && x.part === w.part)) see.push({ part: w.part, side: 'ours', stance: w.gone ? 'gone' : stanceOf(w), how: 'told', asOf: w.at });
  // His captains can count. Arrows are for each rider, as somebody says it aloud.
  const numbers = (p: FieldPart): Partial<FieldScene['told'][number]> => (p.riding ? { men: p.men, arrows: Math.floor(p.riding.arrows / Math.max(1, p.men)), fell: p.bands.reduce((n, id) => n + Math.floor((b.fell[side][id] ?? 0) / 100), 0) } : {});
  const told = PARTS.filter((p) => was(mine[p])).map((p) => ({ part: p, captain: mine[p].captain, say: mine[p].told, ...numbers(mine[p]) }));
  return { kind: 'field', phase: b.phase, mine: part, breath: eve ? 0 : Math.min(LAST_BREATH, field.breath + 1), see, told, heard: eve ? null : rider(at, c), ridersLeft: field.riders[side], ...(field.weather ? { weather: field.weather } : {}) };
}
/** Whoever comes from there says how it stood when he left. */
function rider({ field, b, side }: Stand, c: C): Line | null {
  const w = b.words.find((x) => x.part === b.heard), who = w ? field.parts[side][w.part].captain : null;
  if (!w || !who) return null;
  const key = `field.rider.${w.gone ? 'gone' : stanceOf(w)}`, fact = lastLoss(field, w.part, side, w.at, c);
  return { who, key, fact, at: w.at, text: c.ask.voice.text({ at: w.at, who, key, slots: {}, fact, because: null }, c.s) };
}
function lastLoss(field: Field, part: Part, side: Side, at: Minute, c: C): FactId | null {
  for (const f of lately(c.s, field.at, at - 300, 'nerve.lost')) if (f.at <= at && f.data.side === side && f.data.part === part) return f.id;
  return null;
}

const ref = (p: Part): `x:${Part}` => `x:${p}`;
const AIMS: Sentence['aim'][] = ['hold', 'take', 'come-back'], RIDE: Sentence['aim'][] = ['hold', 'shoot', 'draw', 'wait', 'take'];
/** What can be said about one part: hold, go forward or come back, and one clause. Riders also shoot, lead them on, or wait, and watch for what the others do. */
const words = (field: Field, side: Side, who: PersonId, own: Part | null, evening: boolean): Pick<Form, 'aims' | 'parts' | 'nots' | 'goals'> => {
  const moves = PARTS.filter((p) => p !== own).map((p): Goal => ({ that: 'moves', who, what: ref(p) })), breaks = evening ? PARTS.filter((p) => isFront(p) && inLine(field.parts[side][p])).map((p): Goal => ({ that: 'breaks', who: ref(p), what: null })) : [];
  const theirs = isRiders(field) ? PARTS.filter((p) => isFront(p) && inLine(field.parts[other(side)][p])).flatMap((p) => (['follows', 'wavers'] as const).map((that): Goal => ({ that, who: field.sides[other(side)], what: ref(p) }))) : [];
  return { aims: isRiders(field) ? [...RIDE, ...(evening ? [] : ['come-back' as const])] : evening ? ['hold', 'take'] : AIMS, parts: ['aim', 'about', 'doNot', 'ifThen'], nots: [{ aim: 'chase', about: null }], goals: { sign: [...(own ? moves : []), ...breaks, ...theirs] } };
};

const shut = (why: NonNullable<Between['shut']>, c: C): Line => { const at = c.s.slices.time.now, key = `blocked.no-way-back.${why}`; return { who: null, key, fact: null, at, text: c.ask.voice.text({ at, who: null, key, slots: {}, fact: null, because: null }, c.s) }; };
/** The part you stood in is gone. You can ride, or stay with whoever stays, or give yourself up. */
function caught({ field, b, side }: Stand): Form[] {
  const make = (verb: Form['verb'], about: Form['about'] = []): Form => form({ verb, at: field.at, venue: 'hall', about });
  const left = PARTS.filter((p) => inLine(field.parts[side][p]));
  return [make('ride', (left.length > 0 ? left : ['reserve' as const]).map(ref)), make('stand', [ref(b.caught!.part)]), make('yield')];
}
/** In somebody else's line you have your own men, and what you tell them. In the reserve you can go in without being asked. */
function beside({ field, side, part, b }: Stand, who: PersonId, c: C): Form[] {
  if (!part || field.parts[side][part].captain !== who || b.phase === 'eve') return [];
  const { aims, parts } = words(field, side, who, part, false), make = (more: Pick<Form, 'verb'> & Partial<Form>): Form => form({ at: field.at, venue: 'hall', about: [ref(part)], ...more });
  const mine = field.parts[side], home = powerOf(who, c.s)?.seat, list = [make({ verb: 'stand' })], others = PARTS.filter((p) => p !== part && inLine(mine[p]) && mine[p].captain && mine[p].captain !== who);
  if (isFront(part)) list.push(make({ verb: 'shout', aims, parts: parts.filter((p) => p === 'aim' || p === 'about') }));
  else if (inLine(mine.reserve)) list.push(make({ verb: 'loose', about: loosed(field, side).map(ref) }));
  if (field.riders[side] > 0 && others.length > 0) list.push(make({ verb: 'send-rider', venue: 'letter', to: [...new Set(others.map((p) => mine[p].captain!))], about: others.map(ref), full: 0, ...words(field, side, who, part, false) }));
  if (home && home !== field.at && inLine(mine[part])) list.push(make({ verb: 'break-off', about: [home] }));
  return list;
}
/** Where a reserve can be sent: to the middle, and round a side if there is room. On one front it can also take the place of a side that is gone. */
const loosed = (field: Field, side: Side): Part[] => (['left', 'middle', 'right'] as const).filter((p) => p === 'middle' || (goesRound(field) && (!isSmall(field) || !inLine(field.parts[side][p]))));
/** A leader has one act in a breath. On the evening the same words make the plan. */
export function can(who: PersonId, c: C): Form[] {
  const at = standsIn(who, c);
  if (!at) return [];
  if (at.b.after) return canAfter(at.field, at.b, who, c);
  if (at.b.caught) return caught(at);
  if (at.b.leads[at.side] !== who) return beside(at, who, c);
  const { field, b, side, part } = at, mine = field.parts[side], here = field.at, eve = b.phase === 'eve', near = part ? mine[part].captain : null, seenBy = near && near !== who ? [near] : [];
  const make = (verb: Form['verb'], more: Partial<Form>): Form => form({ verb, at: here, venue: 'hall', seenBy, ...more });
  const captains = (fits: (p: Part) => boolean): PersonId[] => [...new Set(PARTS.filter((p) => fits(p)).flatMap((p) => mine[p].captain ?? []))].filter((x) => x !== who);
  const standing = PARTS.filter((p) => inLine(mine[p])), home = powerOf(who, c.s)?.seat ?? seatOf(field.sides[side], c.s), away: PlaceId[] = home && home !== here ? [home] : [];
  const others = standing.filter((p) => p !== part), list: Form[] = [];
  if (eve) {
    const to = captains((p) => inLine(mine[p]));
    if (to.length > 0) list.push(make('shout', { to, about: standing.map(ref), full: 0, seenBy: [], ...words(field, side, who, part, true) }));
    if (others.length > 0) list.push(make('ride', { about: others.map(ref) }));
    if (away.length > 0) list.push(make('break-off', { about: away, ...(b.shut ? { blocked: shut(b.shut, c) } : {}) }));
    return [...list, ...canEvening(field, b, side, who, c)];
  }
  if (part) list.push(make('stand', { about: [ref(part)] }));
  const goals = part === 'reserve' ? others : [...others.filter((p) => p !== 'reserve'), 'reserve' as const];
  if (goals.length > 0) list.push(make('ride', { about: goals.map(ref) }));
  const far = captains((p) => p !== part && (inLine(mine[p]) || mine[p].state === 'away')), fresh = inLine(mine.reserve) && !b.coming.some((x) => x.side === side && x.act.verb === 'loose');
  if (field.riders[side] > 0 && far.length > 0) {
    const say = words(field, side, who, part, false), give: Goal[] = fresh ? others.filter(isFront).map((p) => ({ that: 'comes', who: 'x:reserve', what: ref(p) })) : [];
    list.push(make('send-rider', { venue: 'letter', to: far, about: others.map(ref), full: 0, ...say, goals: { ...say.goals, give } }));
  }
  if (fresh) {
    list.push(make('loose', { to: mine.reserve.captain && mine.reserve.captain !== who ? [mine.reserve.captain] : [], about: loosed(field, side).map(ref) }));
  }
  if (part && near && near !== who) {
    const say = words(field, side, who, part, false);
    list.push(make('shout', { to: [near], about: [ref(part)], full: 0, ...say, goals: { ...say.goals, give: [{ that: 'returns', who, what: ref(part) }] } }));
  }
  if (away.length > 0 && standing.length > 0) list.push(make('break-off', { about: away }));
  return list;
}
