/** One breath of a field that stands in the world: the seven steps, with Mind for the captains, and what everybody on it learns and loses. */
import type { BandId, Field, Int, NerveWhy, Part, PersonId } from '@holds/contracts';
import { breath, type Asks, type Breath } from '../field/breath.ts';
import { leader } from '../field/leader.ts';
import { BESIDE, FACES, hasGone, inLine, isFront, PARTS, type Side, SIDES, sideOf, standardOf } from '../field/shape.ts';
import { type C, charge, here, leaderOf, type Made, why } from '../world.ts';
import { type Between, type Fought, fightOf, type Ground, put } from './kept.ts';

/** A captain is asked with this very field in the State, in the breath that is being fought. */
export const asksOf = (c: C, how: Ground['how']): Asks => ({
  fill: (who, told, f) => c.ask.mind.fill(who, told, { ...c.s, slices: { ...c.s.slices, war: { ...c.mine, field: { ...f, breath: f.breath + 1 } } } }),
  // Nobody rides up a ladder.
  band: (id) => { const b = c.mine.bands[id]; return b && how === 'assault' ? { men: b.men, mounted: false } : b; },
});

export interface Step { out: Breath; facts: Made[] }
export function step(c: C, field: Fought, b: Between, ask: Asks): Step {
  const me = leaderOf(c.s), standing = SIDES.map((side) => Object.fromEntries(PARTS.map((part) => [part, { bands: [...field.parts[side][part].bands], men: field.parts[side][part].men, captain: field.parts[side][part].captain }]))) as Stood;
  const mine = standardOf(field, me), side = mine && sideOf(field, b.leads, me);
  b.before = side === null ? {} : Object.fromEntries(PARTS.map((part) => { const p = field.parts[side][part]; return [part, { nerve: p.nerve, gone: !inLine(p) }]; }));
  // Whoever is played by nobody acts now, by the same rules.
  const fight = fightOf(field, b), acts = [...b.acts];
  for (const s of SIDES) if (b.leads[s] !== me) { const a = leader(fight, s); if (a) acts.push(a); }
  b.acts = [];
  const out = breath(fight, acts, ask);
  put(b, fight);
  bleed(c, b, standing, out);
  if (side !== null) hears(c, field, b, side);
  return { out, facts: telling(c, field, b, standing, out) };
}
type Stood = [Record<Part, { bands: BandId[]; men: Int; captain: PersonId | null }>, Record<Part, { bands: BandId[]; men: Int; captain: PersonId | null }>];

/** One man in a hundred for a breath of contact, two if they were outweighed, five more when a part breaks. The weights stay those of the morning. */
function bleed(c: C, b: Between, stood: Stood, out: Breath): void {
  const lose = (side: Side, part: Part, percent: Int): void => {
    const p = stood[side][part], fell = b.fell[side];
    let under = 0;
    for (const id of p.bands) { const men = c.mine.bands[id]?.men ?? 0; under += men; fell[id] = (fell[id] ?? 0) + men * percent; }
    if (p.men > under) fell.hands = (fell.hands ?? 0) + (p.men - under) * percent;
  };
  for (const { side, part, outweighed } of out.met) lose(side, part, outweighed ? 2 : 1);
  for (const { side, part, how } of out.went) if (how === 'broken') lose(side, part, 5);
}

/** Every loss of nerve is a fact. Whoever stood in that part or beside it knows it, and so does whoever faced it with a standard there. */
function telling(c: C, field: Field, b: Between, stood: Stood, out: Breath): Made[] {
  const seen = new Set<string>(), facts: Made[] = [];
  for (const { side, part, by, why: reason } of out.lost) {
    const captain = stood[side][part].captain, key = `${side}${part}${reason}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const near = [part, ...BESIDE[part]].map((p) => stood[side][p].captain), sees = field.standards.filter((x) => x.part && (sideOf(field, b.leads, x.who) === side ? x.part === part : isFront(part) && x.part === FACES[part]));
    facts.push({
      ...here(c.s, b.at, captain, b.cause, { seenBy: [...new Set([...near, ...sees.map((x) => x.who)])].filter((x): x is PersonId => x !== null) }),
      kind: 'nerve.lost', data: { side, part, by, why: reason }, because: why(`because.nerve.${reason satisfies NerveWhy}`, by),
    });
  }
  return facts;
}

/** One rider a breath, from the part out of sight that has changed most since its last word. He says how it stood a breath ago. */
function hears(c: C, field: Field, b: Between, side: Side): void {
  const { now } = c.s.slices.time, at = standardOf(field, leaderOf(c.s))?.part ?? null;
  let best: Part | null = null, most = -1;
  for (const part of ['middle', 'left', 'right', 'reserve'] as const) {
    const was = b.before[part], last = b.words.find((w) => w.part === part);
    if (!was || part === at || at === 'reserve' || (!last && was.gone)) continue;
    const change = last ? Math.abs(last.nerve - was.nerve) + (last.gone === was.gone ? 0 : 5) : 5;
    if (change > most) { most = change; best = part; }
  }
  b.heard = best;
  if (!best) return;
  const was = b.before[best]!, captain = field.parts[side][best].captain;
  const quiet = captain ? (c.s.slices.mind.silences[captain] ?? []).some((x) => x.about === leaderOf(c.s) && x.rung >= 3) : false;
  b.words = [...b.words.filter((w) => w.part !== best), { part: best, nerve: Math.min(5, was.nerve + (quiet ? 1 : 0)), gone: was.gone, at: now - 30 }];
}
/** What a won or a lost field means to those who were in it. */
export const triumph = (on: PersonId[]) => [charge('E', 2, 1, 'gave', on), charge('F', 2, 1, 'gave', on)];
export const defeat = (on: PersonId[]) => [charge('E', 2, -1, 'pressed', on), charge('F', 2, -1, 'pressed', on)];
export const captainsOf = (field: Field, side: Side): PersonId[] => PARTS.flatMap((p) => field.parts[side][p].captain ?? []);
export const wentHow = (field: Field, side: Side): Part[] => PARTS.filter((p) => hasGone(field.parts[side][p]));
