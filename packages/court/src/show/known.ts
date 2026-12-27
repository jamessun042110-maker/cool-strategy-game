/** What somebody has in mind when they open their mouth: what they could speak of, what was asked of them, and whom they believe where. */
import type { Fact, FactId, Goal, PersonId, PlaceId, PowerId, Ref } from '@holds/contracts';
import { about, alive, base, type C, DAY, goal, headOf, holdsPlace, isFact, leaderOf, now, once, ownPower, personOf, type S, seatOf, YEAR } from '../look.ts';
import type { Numbers } from '../numbers.ts';
import { HOLLOW, lastHeard, mourns } from '../news/heard.ts';
import { agreed } from '../say/vows.ts';

/** What somebody could bring up: the last things they have heard of. */
const SPOKEN = 12;
export interface Mind {
  /** Worth speaking of, the latest first. */
  facts: FactId[];
  /** What somebody here last answered or bent, so that one can ask why. */
  answers: FactId[];
  /** All that has been asked of them and has had no answer. */
  asked: Fact[];
  /** What these people have asked for and are waiting to hear. */
  offers(from: readonly PersonId[]): FactId[];
  /** Dead, as far as this person knows. */
  gone(p: PersonId): boolean;
}
export function mindOf(who: PersonId, here: readonly PersonId[], c: C, n: Numbers): Mind {
  const s = c.s, facts: FactId[] = [], answers = new Map<PersonId, FactId>(), list = c.mine.heard[who] ?? [], seen = new Set<FactId>(), asked: Fact[] = [];
  for (let i = list.length - 1; i >= 0; i--) {
    const f = s.facts[list[i]!.fact];
    if (!f || seen.has(f.id)) continue;
    seen.add(f.id);
    if (f.kind === 'asked' && isOpen(f, who, list[i]!.at, s)) asked.push(f);
    if ((f.kind === 'answered' || f.kind === 'order.bent') && f.by && f.by !== who && here.includes(f.by) && !answers.has(f.by)) answers.set(f.by, f.id);
    if (!HOLLOW.has(f.kind) && facts.length < SPOKEN) facts.push(f.id);
  }
  // Whoever leads can speak of whatever waits for them, however long ago they heard of it.
  if (who === leaderOf(s)) for (const d of s.slices.affairs.demands) {
    const f = s.facts[d.id];
    if (f && (d.state === 'open' || d.state === 'went') && !HOLLOW.has(f.kind) && !facts.includes(f.id) && lastHeard(who, f.id, s)) facts.push(f.id);
  }
  return {
    facts, answers: [...answers.values()], asked, offers: (from) => asked.filter((f) => f.by && from.includes(f.by)).map((f) => f.id), gone: (p) => mourns(who, p, s, n.keepHeard),
  };
}
/** Somebody wants something of this person and has had no answer. A question that only asks for news is none of these. */
function isOpen(f: Fact, who: PersonId, heard: number, s: S): boolean {
  const a = f.act, t = now(s), vow = isFact(a?.about) && s.facts[a.about]?.kind === 'vow.made';
  if (!a || !f.by || !f.who.includes(who) || t - heard > 30 * DAY || (a.verb !== 'offer' && a.want.length === 0 && !vow) || (typeof a.until === 'number' && a.until < t)) return false;
  if (agreed(f.id, who, s)) return false;
  for (const x of about(who, s)) {
    if (x.at < f.at) break;
    // They have said yes or no to it, or it has gone unheard for too long.
    if ((x.by === who && x.act?.about === f.id && (x.act.verb === 'refuse' || x.act.verb === 'promise')) || (x.kind === 'unattended' && x.data.demand === f.id)) return false;
  }
  return !s.slices.time.queue.some((q) => 'due' in q.what && q.what.due.to === 'court' && q.what.due.act?.by === who && q.what.due.act.about === f.id && q.what.due.act.verb !== 'ask');
}

/** What this person can speak of at all, so everything of it needs a name. */
export const speaksOf = (who: PersonId, m: Mind, s: S): FactId[] => once([
  ...m.facts, ...m.answers, ...m.asked.map((f) => f.id), ...(s.slices.court.heard[who] ?? []).filter((h) => s.facts[h.fact]?.kind === 'judged').map((h) => h.fact),
]);

/**
 * Somebody who had work, ruled, held a place or did things that people heard of. Nobody learns by a gap that they are dead, and nobody hears of a
 * child far away only because it has died.
 */
export function counted(dead: PersonId, s: S): boolean {
  const p = s.slices.court.people[dead]!, home = base(p.home), holder = s.slices.land.places[home]?.holder ?? null;
  // Their place is empty, or a child, a brother or a sister has it now.
  if (p.born <= now(s) - 18 * YEAR && (holder === null || p.kin.some((k) => k.who === holder && k.as !== 'spouse') || Object.values(s.slices.rivals.powers).some((w) => w.seat === home && w.head === null))) return true;
  for (const f of about(dead, s)) if (f.kind === 'post.empty' || f.kind === 'ruler.named' || (f.by === dead && f.act !== null)) return true;
  return false;
}

// ------------------------------------------------------------------ what one can give, want and wish for

/** Nobody knows how much lies in another's store. So much could be asked for. */
const MOST = { grain: 2000, silver: 400 };
export const isAdult = (p: PersonId, s: S): boolean => (personOf(p, s)?.born ?? now(s)) <= now(s) - 18 * YEAR;
const isChild = (p: PersonId, s: S): boolean => (personOf(p, s)?.born ?? 0) > now(s) - 16 * YEAR;
export interface Trade { gives(to: readonly PersonId[]): Goal[]; wants(to: readonly PersonId[]): Goal[]; wishes(): Goal[] }
export function tradeOf(who: PersonId, spot: PlaceId, m: Mind, free: readonly Ref[], s: S): Trade {
  const own = headOf(who, s) ?? (who === leaderOf(s) ? ownPower(s) : null), all = Object.values(s.slices.land.places).sort((a, b) => (a.id < b.id ? -1 : 1)), mine = own ? all.filter((p) => p.answersTo === own.id).map((p) => p.id) : [];
  const stock = (own && s.slices.land.places[own.seat]?.stock) ?? { grain: 0, silver: 0, hands: 0 };
  const kinOf = (p: PersonId): PersonId[] => personOf(p, s)!.kin.filter((k) => k.as !== 'spouse' && !m.gone(k.who)).map((k) => k.who);
  const single = (p: PersonId): boolean => isAdult(p, s) && !personOf(p, s)!.kin.some((k) => k.as === 'spouse' && !m.gone(k.who)), hands = [who, ...kinOf(who)].filter(single), wards = kinOf(who).filter((p) => isChild(p, s));
  return {
    /** Everything one could give: goods, a place, a post, an evening, one's own hand or a child's. */
    gives: (to) => [
      ...to.flatMap((p) => [
        goal('gets', p, 's:grain', Math.max(1, stock.grain)), goal('gets', p, 's:silver', Math.max(1, stock.silver)), ...mine.filter((x) => x !== own!.seat).map((x) => goal('gets', p, x)),
        ...free.map((x) => goal('holds', p, x)), ...(single(p) ? hands.map((x) => goal('marries', x, p)) : []), ...wards.map((x) => goal('stays', x, p)),
      ]),
      ...all.map((p) => goal('comes', who, p.id)), ...(own ? [goal('holds', own.id, base(spot)), goal('stays', who, own.seat)] : []),
    ],
    wants: (to) => to.flatMap((p) => {
      const held = holdsPlace(p, s), roof = kinOf(p), n = headOf(p, s) || held ? MOST : { grain: 40, silver: 10 };
      return [
        goal('stays', p, null), ...(own ? [goal('stays', p, own.id), goal('comes', p, own.seat), ...(held && held !== own.seat ? [goal('stays', held, own.id), goal('gets', own.id, held)] : [])] : []),
        goal('gets', who, 's:grain', n.grain), goal('gets', who, 's:silver', n.silver), ...(single(p) ? hands.map((x) => goal('marries', p, x)) : []),
        ...roof.filter(single).flatMap((x) => hands.map((y) => goal('marries', x, y))), ...roof.filter((x) => isChild(x, s)).map((x) => goal('stays', x, who)),
      ];
    }),
    /** What somebody who rules could set their heart on, and have somebody else see to: a place, a work, peace, a marriage. */
    wishes: () => {
      const seat = own && s.slices.land.places[own.seat];
      if (!own || !seat) return [];
      const far = (p: { x: number; y: number }): number => (p.x - seat.x) * (p.x - seat.x) + (p.y - seat.y) * (p.y - seat.y), close = all.filter((p) => p.id !== seat.id).sort((a, b) => far(a) - far(b) || (a.id < b.id ? -1 : 1)), others = close.filter((p) => p.answersTo !== own.id);
      const works: PlaceId[] = [...(s.slices.land.roads.some((r) => r.kind === 'river' && (r.a === seat.id || r.b === seat.id)) ? (['bridge'] as const) : []), 'granary', 'bank', ...(seat.wall > 0 ? [] : (['wall'] as const))].map((x) => `${seat.id}/${x}` as PlaceId);
      const rulers = [...new Set(close.map((p) => p.answersTo))].filter((w): w is PowerId => w !== null && w !== own.id).slice(0, 4), matches = close.flatMap((p) => (p.holder ? [p.holder, ...kinOf(p.holder)] : [])).filter(single).slice(0, 6);
      return [
        ...others.slice(0, 6).map((p) => goal('gets', who, p.id)), ...works.map((x) => goal('holds', x, null)), ...rulers.map((w): Goal => ({ ...goal('comes', w, seat.id), not: true })),
        ...hands.flatMap((x) => matches.filter((y) => personOf(x, s)!.sex !== personOf(y, s)!.sex).map((y) => goal('marries', x, y))), ...kinOf(who).filter((x) => base(seatOf(x, s)) !== seat.id && alive(x, s)).map((x) => goal('returns', x, seat.id)),
      ];
    },
  };
}
