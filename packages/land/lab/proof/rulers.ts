/** Who rules in the proof. A script believes in one mixture for good. The reader knows how everybody weighs their ties, and changes ground. */
import type { Int, PersonId, Place, PlaceId, Tie, TieKind } from '@holds/contracts';
import { watches } from '../../src/ties/index.ts';
import {
  callToWar, canServe, firmly, nextWord, fillPosts, foot, gift, giveSilver, hasOath, heal, hurts, mine, monthly, now, pay, place, purse, rideTime, seat, station, swear, wellFilled, type Lab,
} from './acts.ts';
import { missed } from './trouble.ts';
import { both, DAY, fact, GIVEN, LEADER, YEAR, YOU, type Gathered } from './realm.ts';

export interface Script { kinds: readonly TieKind[]; reader?: true; special?: 'neighbours' | 'grower' | 'letters' | 'ride' | 'foster' | 'same' | 'two-men' | 'share' | 'nothing' }
const PURE: TieKind[] = ['force', 'need', 'word', 'office', 'name'];
const pairs = PURE.flatMap((a, i) => PURE.slice(i + 1).map((b) => [a, b] as const));
export const FIXED: Record<string, Script> = Object.fromEntries([
  ...PURE.map((k) => [k, { kinds: [k] }]), ...pairs.map(([a, b]) => [`${a}+${b}`, { kinds: [a, b] }]), ['even', { kinds: PURE }],
]);
export const SPECIAL: Record<string, Script> = {
  letters: { kinds: ['word', 'office'], special: 'letters' }, ride: { kinds: ['word'], special: 'ride' }, foster: { kinds: ['word'], special: 'foster' },
  same: { kinds: ['word'], special: 'same' }, neighbours: { kinds: ['word'], special: 'neighbours' }, grower: { kinds: PURE, special: 'grower' }, 'two-men': { kinds: ['force'], special: 'two-men' }, share: { kinds: ['need'], special: 'share' }, nothing: { kinds: [], special: 'nothing' },
};
/** Nine ways to rise, section 15, each with the ties it stands on and what it was gathered with. */
export const WAYS: Record<string, Script & { how: Gathered }> = {
  conqueror: { kinds: ['force', 'name'], how: { oaths: 2, posts: 0, men: 10, helped: 0 } }, shield: { kinds: ['need', 'word'], how: { oaths: 3, posts: 0, men: 2, helped: 10 } },
  gate: { kinds: ['need', 'office'], how: { oaths: 2, posts: 5, men: 2, helped: 2, gate: true } }, sharer: { kinds: ['need', 'name'], how: { oaths: 2, posts: 0, men: 10, helped: 3 } },
  arbiter: { kinds: ['word', 'office'], how: { oaths: 8, posts: 7, men: 0, helped: 0 } }, hand: { kinds: ['force', 'office'], how: { oaths: 2, posts: 8, men: 3, helped: 0 } },
  voice: { kinds: ['name'], how: { oaths: 3, posts: 0, men: 10, helped: 0, kin: true } }, settler: { kinds: ['need', 'office'], how: { oaths: 4, posts: 6, men: 0, helped: 4 } },
  broker: { kinds: ['word'], how: { oaths: 6, posts: 2, men: 2, helped: 0, noDoors: true } },
};
export const RULERS: Record<string, Script> = { ...FIXED, ...SPECIAL, ...WAYS, reader: { kinds: PURE, reader: true } };

const steps = (l: Lab): Script => RULERS[l.own.script]!;
/** Where a band would hold the most households. */
export function bestPlaces(l: Lab, men: Int): PlaceId | null {
  const has = mine(l);
  const worth = (at: PlaceId): Int => has.reduce((sum, p) => { const d = foot(l, at, p.id); return sum + (d <= 5 && men * 8 >= p.households ? p.households : 0) + (d <= 2 ? Math.min(p.households, men * 2) : 0); }, 0);
  return has.map((p) => ({ id: p.id, n: worth(p.id) })).sort((a, b) => b.n - a.n || (a.id < b.id ? -1 : 1))[0]?.id ?? null;
}

/** What is to be done at a place, in words, and how many evenings it takes. */
type Job = { to: PlaceId; what: string; evenings: Int };
const evenings = (l: Lab, p: Place, what: string): Int =>
  both(p).filter((x) => x !== LEADER && (hurts(l, x) > 0 || (what.includes('oath') && !hasOath(l, x) && (canServe(l, x) || (!l.reader && l.own.oaths[x] === undefined))))).length + (what.includes('posts') ? 1 : 0);
/** The ruler has nothing on hand. They look for what to do next. */
export function decide(l: Lab): void {
  if (!l.own.ruling || l.own.busy) return;
  const job = steps(l).reader ? read(l) : follow(l);
  const go = job ?? (l.own.at !== seat(l) ? { to: seat(l), evenings: 0, what: 'home' } : null);
  if (!go) { l.sim.later(now(l) + 10 * DAY, 'decide'); return; }
  const time = rideTime(l, go.to) + go.evenings * GIVEN.eveningDays * DAY;
  l.own.busy = true;
  l.sim.later(now(l) + Math.max(time, 60), 'arrive', { ...go, time });
}
export function arrive(l: Lab, d: Job & { time: Int }): void {
  l.own.busy = false;
  if (!l.own.ruling) return;
  const away = l.own.at !== seat(l) || d.to !== seat(l);
  l.own.at = d.to;
  if (away) { l.own.road += d.time; missed(l, Math.round(d.time / DAY)); }
  const p = place(l, d.to);
  if (d.what === 'win') win(l, p);
  else if (d.what !== 'home' && p.answersTo === YOU) deed(l, p, d.what);
  if (l.own.busy) return;
  l.sim.later(now(l), 'decide');
}
/** A watch open in the market, for as long as it takes, and a word with both while they are at it. */
function stand(l: Lab, p: Place): void {
  l.sim.emit(fact({ kind: 'waited', at: now(l), where: p.id, by: LEADER, seenBy: both(p) }));
  l.own.busy = true;
  l.sim.later(now(l) + 10 * DAY, 'leave', p.id);
}
export function leave(l: Lab, at: PlaceId): void {
  l.own.busy = false;
  l.own.road += 10 * DAY;
  missed(l, 10);
  l.sim.emit(fact({ kind: 'set-out', at: now(l), where: at, by: LEADER, data: { to: seat(l), due: now(l) }, seenBy: both(place(l, at)) }));
  l.sim.later(now(l), 'decide');
}
function deed(l: Lab, p: Place, what: string): void {
  const people = both(p).filter((x) => x !== LEADER);
  for (const who of people) if (hurts(l, who) > 0) heal(l, who);
  if (what.includes('oath')) for (const who of people) if (!hasOath(l, who) && (canServe(l, who) || (!l.reader && l.own.oaths[who] === undefined))) swear(l, p, who, 'table', steps(l).special === 'same');
  if (what.includes('posts')) fillPosts(l, p, true);
  if (what.includes('gift') && pay(l, 'name', 80)) gift(l, p);
  if (!what.includes('stand')) return;
  // There is one evening in the ten days that they stay, and so there is one oath.
  if (!what.includes('oath')) { const who = people.find((x) => !hasOath(l, x) && canServe(l, x)); if (who) swear(l, p, who, 'table'); }
  stand(l, p);
}

const recentDeeds = (l: Lab, at: PlaceId, years: number): Int => (l.own.deeds[at] ?? []).filter((t) => t > now(l) - years * YEAR).length;
/** What one kind of tie still lacks somewhere. */
function lacks(l: Lab, kind: TieKind, p: Place): string | null {
  if (kind === 'word') return both(p).some((x) => x !== LEADER && !hasOath(l, x) && (l.own.oaths[x] === undefined || (steps(l).special !== 'same' && canServe(l, x)))) ? 'oath' : null;
  const has = mine(l).filter((q) => q.id !== seat(l) && wellFilled(l, q.id) > 0).length, spare = monthly(l) / Math.max(1, l.reader ? 2 : l.kinds.length);
  if (kind === 'office') return wellFilled(l, p.id) < 2 && (p.id === seat(l) || wellFilled(l, p.id) === 1 || (has + 1) * 2 * GIVEN.postPay <= spare) ? 'posts' : null;
  if (kind === 'name') return recentDeeds(l, p.id, 2.7) < 2 && purse(l, 'name') >= 80 ? 'gift' : null;
  return null;
}

function follow(l: Lab): Job | null {
  const { special } = steps(l);
  if (special === 'nothing') return null;
  if (l.kinds.includes('force')) guards(l, special === 'two-men');
  if (special === 'share') { const p = mine(l).find((q) => q.id !== seat(l) && recentDeeds(l, q.id, 1) === 0 && purse(l, 'need') >= Math.ceil(q.households / 8)); if (p) { pay(l, 'need', Math.ceil(p.households / 8)); (l.own.deeds[p.id] ??= []).push(now(l)); giveSilver(l, p, Math.ceil(p.households / 8)); } return null; }
  if (special === 'letters') {
    for (const p of mine(l)) if (p.id !== seat(l)) { for (const who of both(p)) if (!hasOath(l, who)) swear(l, p, who, 'letter'); if (purse(l, 'office') > 50) fillPosts(l, p, false); }
    return null;
  }
  if (special === 'foster') foster(l);
  if (special === 'ride') { const has = mine(l).filter((p) => p.id !== seat(l)); return has.length > 0 ? { to: has[l.own.turn++ % has.length]!.id, evenings: 0, what: 'greet' } : null; }
  if (special === 'neighbours') { const next = neighbour(l); if (next) return next; }
  // A field is worth looking for if they live by their name, and never twice in a year.
  if (l.kinds.includes('name') && l.own.lastField < now(l) - 500 * DAY && l.own.at === seat(l) && now(l) > YEAR) { callToWar(l); }
  let best: Job | null = null, least = Infinity;
  for (const p of mine(l)) {
    const what = l.kinds.map((k) => lacks(l, k, p)).filter((w): w is string => w !== null);
    if (what.length === 0) continue;
    const cost = rideTime(l, p.id) - p.households / 10;
    if (cost < least) { least = cost; best = { to: p.id, evenings: evenings(l, p, what.join(' ')), what: what.join(' ') }; }
  }
  return best ?? (special === 'grower' ? neighbour(l) : null);
}
/** The nearest place of somebody else that they have not tried within two years. */
function neighbour(l: Lab): Job | null {
  const has = mine(l), tried = (at: PlaceId): boolean => (l.own.deeds[at] ?? []).some((t) => t > now(l) - 2 * YEAR);
  const near = Object.values(l.sim.s.slices.land.places).filter((p) => p.answersTo !== YOU && p.holder && !tried(p.id) && has.some((q) => foot(l, q.id, p.id) <= 4));
  const next = near.map((p) => ({ p, days: rideTime(l, p.id) })).sort((a, b) => a.days - b.days || (a.p.id < b.p.id ? -1 : 1))[0]?.p;
  return next && purse(l, 'word') >= 60 ? { to: next.id, what: 'win', evenings: both(next).filter((who) => canServe(l, who)).length } : null;
}
/** An oath to both, and then they reckon. How firmly they are held by their own ruler is thrown for each year. */
function win(l: Lab, p: Place): void {
  const { s, land } = l.sim, { dice } = l.r, year = String(Math.floor(now(l) / YEAR));
  (l.own.deeds[p.id] ??= []).push(now(l));
  if (Object.values(s.slices.rivals.powers).some((w) => w.head === p.holder && Object.values(s.slices.land.places).filter((q) => q.answersTo === w.id).length > 1)) return;
  const wavers = dice.int(1, 100, 'wavers', p.id, year) <= GIVEN.wavering, held = (who: PersonId): Int => (wavers ? dice.int(-1, 1, 'held', who, year) : 2);
  for (const who of both(p)) if (canServe(l, who)) swear(l, p, who, 'table');
  if (!land.comes({ s, mine: s.slices.land } as never, p, YOU, held)) return;
  const from = p.answersTo;
  p.answersTo = YOU;
  if (!l.own.had.includes(p.id)) l.own.had.push(p.id);
  l.sim.emit(fact({ kind: 'place.joined', at: now(l), where: p.id, by: p.holder, who: both(p), data: { from, to: YOU }, seenBy: both(p) }));
}
/** As many guards as the silver pays for, where they hold most. */
function guards(l: Lab, two = false): void {
  if (two) { let n = 1; for (const p of mine(l)) if (p.id !== seat(l) && purse(l, 'force') >= 2) station(l, n++, 2, p.id); return; }
  const men = Math.floor(monthly(l) / Math.max(1, l.reader ? 4 : l.kinds.length) / 10) * 10, has = l.sim.s.slices.war.bands['b:guard1'];
  if (men < 20 || (has && Math.abs(has.men - men) < 20 && mine(l).some((p) => p.id === has.at)) || purse(l, 'force') < men) return;
  station(l, 1, men, bestPlaces(l, men));
}
/** A child of every house grows up at home. Eight of them can have an evening every two months, and then the ruler has none left. */
function foster(l: Lab): void {
  const { people } = l.sim.s.slices.court, home = seat(l);
  for (const [i, p] of mine(l).entries()) for (const who of both(p)) {
    if (who === LEADER) continue;
    const child: PersonId = `p:child-${who.slice(2)}`;
    if (!people[child]) {
      people[child] = { ...people[who]!, id: child, home, kin: [{ who, as: 'parent' }, { who: LEADER, as: 'foster' }] };
      people[who]!.kin.push({ who: child, as: 'child' });
      l.sim.emit(fact({ kind: 'person.fostered', at: now(l), where: home, who: [child, LEADER], seenBy: [who, LEADER] }));
    }
    if (i < 4 && l.own.at === home) l.sim.emit(fact({ kind: 'met', at: now(l), where: home, by: LEADER, who: [child], data: { evening: true }, seenBy: [child, LEADER] }));
  }
}

// ------------------------------------------------------------------ the reader

const risk = (m: number): number => (m < 0 ? 8 : m < 1 ? 4 : m < 2 ? 1.5 : m < 3 ? 0.5 : 0);
/** What a margin would be if this tie were there, for one person. */
const loud = (l: Lab, who: PersonId, kind: TieKind, firm: Int): Int => { const w = l.own.minds[who]!.tie[kind]; return w >= 3 ? 2 * firm : w <= 0 ? Math.max(0, firm - 1) : firm; };
/** `rest` is what would be left of the margin if the ruler died, and with them their word and their name. */
interface Eye { who: PersonId; m: Int; ties: Tie[]; top: Int; rest: Int }
function look(l: Lab, who: PersonId, p: Place): Eye {
  const h = l.sim.land.reckon({ s: l.sim.s, mine: l.sim.s.slices.land } as never, who, p, null);
  const ties = h?.ties ?? [], ends = ties.reduce((sum, t) => sum + (t.kind === 'word' || t.kind === 'name' ? loud(l, who, t.kind, t.firm) : 0), 0);
  return { who, m: h?.margin ?? 9, ties, top: Math.max(0, ...ties.map((t) => loud(l, who, t.kind, t.firm))), rest: (h?.margin ?? 9) - ends };
}
type Stand = Pick<Eye, 'm' | 'top' | 'rest'>;
/** They count a place as safe only if it would stay after its best tie has gone, and the older they are, only if it would stay after them. */
const danger = (a: Stand[], old: number): number => {
  const at = (worth: (e: Stand) => number): number => { const ms = a.map(worth); return risk(Math.max(...ms)) + 0.4 * risk(Math.min(...ms)); };
  return at((e) => e.m) + 0.5 * at((e) => e.m - e.top) + old * at((e) => e.rest);
};
function read(l: Lab): Job | null {
  if (l.own.turn++ % 6 === 0) guards(l);
  const has = mine(l), watched = new Map<PlaceId, Int>(), old = Math.min(1, Math.max(0, now(l) / YEAR - 6) / 6);
  for (const p of has) for (const id of watches(l.sim.s, p.id, 4)) watched.set(id, (watched.get(id) ?? 0) + 1);
  let best: Job | null = null, most = 0.3;
  for (const p of has) {
    const eyes = both(p).filter((who) => who !== LEADER).map((who) => look(l, who, p)), weigh = (p.households + 150 * (watched.get(p.id) ?? 0)) / 400;
    if (eyes.length === 0) continue;
    const before = danger(eyes, old);
    if (before === 0) continue;
    const plans: { what: string; silver: Int; then: Stand[] }[] = [];
    const with_ = (kind: TieKind, firm: Int, who: (e: Eye) => boolean = () => true, later = 1): Stand[] => eyes.map((e) => {
      const gain = who(e) ? Math.max(0, loud(l, e.who, kind, firm) - loud(l, e.who, kind, e.ties.find((t) => t.kind === kind)?.firm ?? 0)) * later : 0;
      const mended = hurts(l, e.who) > 0 ? 1.2 : 0;
      return { m: e.m + gain + mended, top: Math.max(e.top, gain), rest: e.rest + mended + (kind === 'office' ? gain : 0) };
    });
    if (eyes.some((e) => hurts(l, e.who) > 0)) plans.push({ what: 'heal', silver: 0, then: with_('word', 0) });
    const open = eyes.filter((e) => canServe(l, e.who) && !hasOath(l, e.who)).length;
    if (open > 0) {
      const firm = eyes.map((e) => with_('word', canServe(l, e.who) && firmly(nextWord(l, e.who)!) ? 2 : 1, (o) => o === e && canServe(l, e.who) && !hasOath(l, e.who)).find((_, i) => eyes[i] === e)!);
      plans.push({ what: 'oath', silver: 15 * open, then: firm });
    }
    if (lacks(l, 'office', p)) plans.push({ what: 'posts', silver: 60, then: with_('office', 1, undefined, 0.6) });
    if (purse(l, 'name') >= 80 && recentDeeds(l, p.id, 2.7) < 2) plans.push({ what: 'gift', silver: 80, then: with_('name', recentDeeds(l, p.id, 2.7) + 1) });
    const single = plans.filter((x) => x.what !== 'heal');
    for (const a of single) for (const b of single) if (a.what < b.what)
      plans.push({ what: `${a.what} ${b.what}`, silver: a.silver + b.silver, then: eyes.map((e, i) => {
        const [x, y] = [a.then[i]!, b.then[i]!], twice = hurts(l, e.who) > 0 ? 1.2 : 0;
        return { m: x.m + y.m - e.m - twice, top: Math.max(x.top, y.top), rest: x.rest + y.rest - e.rest - twice };
      }) });
    for (const plan of plans) {
      const took = evenings(l, p, plan.what);
      const good = ((before - danger(plan.then, old)) * weigh) / (1 + (rideTime(l, p.id) / DAY + took * GIVEN.eveningDays) / 4 + plan.silver / 40);
      if (good > most) { most = good; best = { to: p.id, evenings: took, what: plan.what }; }
    }
  }
  return best;
}
/** Bad news has reached the ruler. The reader rides to where being there saves most. */
export function alarm(l: Lab): void {
  if (!l.reader || !l.own.ruling) return;
  const s = l.sim.s, has = mine(l).filter((p) => p.id !== seat(l)), low = new Map(has.map((p) => [p.id, both(p).map((who) => look(l, who, p).m)]));
  const goes = (ms: Int[], plus: Int): boolean => Math.min(...ms) + plus < 0 && Math.max(...ms) + plus < 1;
  let best: PlaceId | null = null, most = 0;
  for (const p of has) {
    const ms = low.get(p.id)!, ride = rideTime(l, p.id) / DAY;
    let good = goes(ms, 0) && !goes(ms, 2) ? p.households : 0;
    for (const q of has) if (q.id !== p.id && watches(s, q.id, 4).includes(p.id) && good > 0) good += goes(low.get(q.id)!, 0) || goes(low.get(q.id)!, -1) ? q.households / 2 : 0;
    good /= 1 + ride / 4;
    if (good > most) { most = good; best = p.id; }
  }
  if (best && !l.own.busy) {
    l.own.busy = true;
    const time = rideTime(l, best);
    l.sim.later(now(l) + Math.max(60, time), 'arrive', { to: best, evenings: 0, what: 'stand gift', time });
  }
}
