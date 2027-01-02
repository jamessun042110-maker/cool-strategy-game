/** What a day of riders costs them, and who gets what the beaten leave behind. Everything is counted, and nothing comes out of the air. */
import type { Band, BandId, Fact, Field, Form, Int, Outfit, PersonId, SpoilsRule } from '@holds/contracts';
import { isRiders, other, PARTS, type Side, SIDES } from './field/shape.ts';
import { type Between, betweenOf } from './day/kept.ts';
import { grows } from './riders.ts';
import { bandsOf, type C, charge, form, here, isFree, lately, leaderOf, type Made, nothing, type Out, placeOf, powerOf, standsAt } from './world.ts';

/** Single arrows that one man can have with him, the days of rest a hard day costs, and another one if they rode after somebody. */
const CARRIES = 60, HARD = 2, CHASED = 2;
export interface Things { horses: Int; bows: Int; arrows: Int; lances: Int; armour: Int }
const KINDS = ['horses', 'bows', 'arrows', 'lances', 'armour'] as const;
export const none = (): Things => ({ horses: 0, bows: 0, arrows: 0, lances: 0, armour: 0 });

/** So many men are gone from a band. If their own people hold the field, somebody else rides with their bows. Otherwise all of it lies there. */
export function loses(b: Band, n: Int, kept: boolean): Things {
  const left = none(), kit = b.kit, was = kit && { ...kit }, men = Math.max(0, b.men - n);
  grows(b, men);
  if (!kit || !was) return left;
  for (const k of KINDS) if (kept) kit[k] = k === 'horses' || k === 'arrows' ? was[k] : Math.min(men, was[k]); else left[k] = was[k] - kit[k];
  return left;
}

/** Arrows that have been shot, lances that are broken, and tired horses. Whoever holds the field picks up every second arrow. */
export function spends(field: Field, b: Between, holds: Side | null, c: C): void {
  if (!isRiders(field)) return;
  let shot = 0;
  for (const s of SIDES) {
    const parts = [...PARTS.map((part) => field.parts[s][part]).filter((p) => p.riding && p.bands.length > 0), ...b.ran.filter((x) => x.side === s).map((x) => ({ bands: x.bands, riding: null, memo: null }))];
    for (const { bands, riding, memo } of parts) {
      const kits = bands.flatMap((id) => c.mine.bands[id]?.kit ?? []), had = (k: 'arrows' | 'lances'): Int => kits.reduce((n, x) => n + x[k], 0), arrows = had('arrows'), lances = had('lances');
      for (const kit of kits) {
        // Of those whose place somebody else has taken nobody knows more than that it was a hard day.
        const now = riding ? Math.floor((kit.arrows * Math.min(arrows, riding.arrows)) / Math.max(1, arrows)) : Math.floor(kit.arrows / 2);
        shot += kit.arrows - now;
        kit.arrows = now;
        kit.lances = riding ? Math.floor((kit.lances * Math.min(lances, riding.lances)) / Math.max(1, lances)) : Math.floor(kit.lances / 2);
        if (!memo || memo.fought) kit.worn += HARD;
      }
    }
  }
  const ours = holds === null ? [] : b.bands[holds].flatMap((id) => c.mine.bands[id] ?? []), men = ours.reduce((n, x) => n + x.men, 0);
  for (const x of ours) if (x.kit) x.kit.arrows = Math.min(CARRIES * x.men, x.kit.arrows + Math.floor((Math.floor(shot / 2) * x.men) / Math.max(1, men)));
}
/** Somebody rode after them, and somebody rode for his life. */
export const tires = (b: Band): void => { if (b.kit) b.kit.worn += CHASED; };

/** What this ruler has said about the spoils the last time. */
export function ruleOf(who: PersonId | null, c: C): SpoilsRule | null { if (who) for (const f of lately(c.s, who, 0, 'spoils.rule')) if (f.by === who) return f.data.rule; return null; }
const isRule = (aim: string | undefined): aim is SpoilsRule => aim === 'each-keeps' || aim === 'one-heap';
export function ruled(f: Fact, c: C): Out | null {
  const aim = f.act?.say?.aim, own = f.by && powerOf(f.by, c.s);
  if (!isRule(aim)) return null;
  return own ? { ...nothing(c), facts: [{ ...here(c.s, f.where, f.by, [f.id], { act: f.act, who: f.act!.to, seenBy: [f.by!, ...f.act!.to] }), kind: 'spoils.rule', data: { of: own.id, rule: aim } }] } : nothing(c);
}
/** Said to the captains before a fight, and it holds until somebody says otherwise. */
export function can(who: PersonId, c: C): Form[] {
  const own = powerOf(who, c.s), at = placeOf(who, c.s), talk = who === leaderOf(c.s) ? c.s.slices.affairs.meeting : null;
  if (!own || !at || (c.mine.field && betweenOf(c.mine.field)?.phase !== 'eve')) return [];
  const to = [...new Set(bandsOf(c, (b) => b.of === own.id && b.kit !== undefined && standsAt(b) === at).map((b) => b.captain))].filter((p) => p !== who && isFree(p, c.s) && placeOf(p, c.s) === at && (!talk || talk.who.includes(p))), is = ruleOf(who, c);
  const aims = (['each-keeps', 'one-heap'] as const).filter((x) => x !== is);
  return to.length > 0 ? [form({ verb: 'order', at: talk?.at ?? at, venue: talk?.venue ?? 'table', to, upTo: to.length, about: [at], aims, parts: ['aim'] })] : [];
}

/** Whoever broke off to plunder has his hands full, and where each keeps what he takes he keeps it. Out of one heap everybody gets the same. */
export function shares(field: Field, b: Between, holds: Side, left: Things, c: C): Made[] {
  const of = field.sides[holds], from = field.sides[other(holds)], rule = b.leads[holds] ? ruleOf(b.leads[holds], c) ?? 'each-keeps' : 'each-keeps', grabs = new Set<BandId>();
  for (const part of PARTS) { const p = field.parts[holds][part]; if (p.state === 'away' || p.memo.moves.some((m) => m === 'plunder')) for (const id of p.bands) grabs.add(id); }
  const ours = b.bands[holds].flatMap((id) => c.mine.bands[id] ?? []).filter((x) => x.kit), weigh = (x: Band): Int => x.men * (rule === 'each-keeps' && grabs.size > 0 ? (grabs.has(x.id) ? 3 : 1) : 1), all = ours.reduce((n, x) => n + weigh(x), 0);
  if (all === 0 || KINDS.every((k) => left[k] === 0)) return [];
  for (const x of ours) {
    const kit = x.kit as Outfit, part = (k: keyof Things): Int => Math.floor((left[k] * weigh(x)) / all);
    kit.horses += part('horses');
    kit.arrows = Math.min(CARRIES * x.men, kit.arrows + part('arrows'));
    for (const k of ['bows', 'lances', 'armour'] as const) kit[k] = Math.min(x.men, kit[k] + part(k));
  }
  const captains = [...new Set(ours.map((x) => x.captain))], to = captains.map((who) => ({ who, tenths: Math.floor((10 * ours.filter((x) => x.captain === who).reduce((n, x) => n + weigh(x), 0) + Math.floor(all / 2)) / all) }));
  // Each keeps what he takes: whoever held the line while others filled their hands has seen it.
  const less = rule === 'each-keeps' && grabs.size > 0 ? captains.filter((who) => !ours.some((x) => x.captain === who && grabs.has(x.id))) : [], more = captains.filter((who) => !less.includes(who));
  return [{
    ...here(c.s, b.at, b.leads[holds], b.cause, { who: captains.filter((p) => p !== b.leads[holds]), charges: [charge('P', 1, 1, 'gave', more), ...(less.length > 0 ? [charge('L', 1, -1, 'pressed', less)] : [])] }),
    kind: 'spoils.shared', data: { of, from: from === 'w:nobody' ? null : from, rule, horses: left.horses, herds: 0, bows: left.bows, lances: left.lances, armour: left.armour, to, broken: rule === 'one-heap' && grabs.size > 0 },
  }];
}
/** Somebody rode after people who seemed to run. Everybody on his side has seen it, and remembers. */
export function fooled(field: Field, b: Between, all: [PersonId[], PersonId[]], kind: `after.${string}`, c: C): Made[] {
  if (!isRiders(field)) return [];
  return SIDES.flatMap((s) => {
    const part = PARTS.find((p) => field.parts[s][p].memo.moves.includes('follow')), drew = PARTS.find((p) => (field.parts[other(s)][p].riding?.drew ?? 0) > 0);
    return part && drew && all[s].length > 0 ? [{ ...here(c.s, b.at, field.parts[other(s)][drew].captain, b.cause, { who: all[s] }), kind, data: null } as Made] : [];
  });
}
