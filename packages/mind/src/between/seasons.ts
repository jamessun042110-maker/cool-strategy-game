/** What time does to people: the company they keep, what a post and a season cost them, who falls out with whom, and what the years do to a manner. */
import type { Fact, FactId, FactOf, Int, Kit, PersonId, PlaceId, Post, Ref, State } from '@holds/contracts';
import { drift as drifts, fit, movesFirst, type Psyche, rest, type Roll, season, temper, wayOut } from '../shs/rules.ts';
import type { Shock } from '../shs/table.ts';
import {
  bandsOf, between, codeOf, DAY, holds, homeOf, innerOf, isKin, leaderOf, monthsOf, openInjury, placeIn, postsOf, QUARTER, type S, whereIs, YEAR,
} from '../who.ts';
import { contact, jobOf, wear } from './contact.ts';

export const WEEK = 7 * DAY;
const aliveNow = (who: PersonId | null | undefined, s: S): who is PersonId => !!who && who !== leaderOf(s) && s.slices.court.people[who]?.dead === null && !!codeOf(who, s);
/** Whoever sits on the next stool. An empty one separates. */
export function beside(who: PersonId, s: S): PersonId[] {
  const { seats } = s.slices.court, i = seats.indexOf(who);
  return i < 0 ? [] : [seats[i - 1], seats[i + 1]].filter((x): x is PersonId => aliveNow(x, s));
}
const numbered = (id: Ref | null | undefined): Int => (id?.startsWith('j:seat-') ? Number(id.slice(7)) - 1 : -1);
/** The stool they came from. Whoever had none sat nowhere. A move that does not say it goes back to where the one before it went, or else they are taken to have sat there all along. */
function stool(who: PersonId, f: FactOf<'seat.moved'>, s: S): Int {
  if (f.data) return numbered(f.data.from);
  const before = (s.about[who] ?? []).findLast((id) => { const x = s.facts[id]; return x?.kind === 'seat.moved' && x.at < f.at && x.who.includes(who); });
  return numbered((before ? s.facts[before] : f)?.act?.about);
}
/** When they changed stools since then, the last time first. */
function moved(who: PersonId, since: Int, s: S): FactOf<'seat.moved'>[] {
  const list = s.about[who] ?? [], out: FactOf<'seat.moved'>[] = [];
  for (let i = list.length - 1; i >= 0; i--) { const f = s.facts[list[i]!]; if (!f || f.at < since) break; if (f.kind === 'seat.moved' && f.who.includes(who) && f.at > (s.slices.time.opened ?? 0)) out.push(f); }
  return out;
}
/** Who has sat beside them on most days of the season, worked out backwards from how they sit now. Whoever changes stools near its end has been where they were. */
function neighbours(who: PersonId, s: S): PersonId[] {
  const now = s.slices.time.now, since = now - QUARTER, days = new Map<PersonId, Int>(), moves: { at: Int; who: PersonId; from: Int }[] = [];
  for (const x of s.slices.court.seats) if (x) for (const f of moved(x, since, s)) moves.push({ at: f.at, who: x, from: stool(x, f, s) });
  const seats = [...s.slices.court.seats];
  let end = now;
  const count = (from: Int): void => {
    const i = seats.indexOf(who);
    if (i >= 0) for (const x of [seats[i - 1], seats[i + 1]]) if (x) days.set(x, (days.get(x) ?? 0) + end - from);
    end = from;
  };
  for (const m of moves.sort((a, b) => b.at - a.at)) {
    count(m.at);
    const i = seats.indexOf(m.who);
    if (i >= 0) seats[i] = null;
    if (m.from >= 0 && seats[m.from] === null) seats[m.from] = m.who;
  }
  count(since);
  return [...days].filter(([x, n]) => 2 * n > QUARTER && aliveNow(x, s)).map(([x]) => x);
}
/** Whoever works in the same place, day after day. */
export function colleagues(who: PersonId, s: S): PersonId[] {
  const { posts } = s.slices.court, home = homeOf(who, s), mine = postsOf(who, s), out = new Set<PersonId>();
  for (const id in posts) { const p = posts[id as `j:${string}`]!; if (p.who !== who && aliveNow(p.who, s) && mine.some((m) => m.of === p.of && m.at.some((x) => p.at.includes(x)))) out.add(p.who); }
  for (const p of Object.values(s.slices.land.places)) if (p.holder === who || p.voice === who) for (const x of [p.holder, p.voice]) if (x !== who && aliveNow(x, s)) out.add(x);
  return [...out];
}
/** Whom somebody has beside them every day. Two who both have a stool meet at the table, and there only the next one counts. */
export function daily(who: PersonId, s: S): PersonId[] {
  const { seats } = s.slices.court, seated = seats.includes(who);
  return [...new Set([...beside(who, s), ...colleagues(who, s).filter((x) => !seated || !seats.includes(x))])];
}
/** Whose nature tells on them: at the table their neighbours and whoever they are married to, and for everybody else those they work with. Three at most, the strongest first. */
export function company(k: Kit, who: PersonId, s: S, most: Int = 3): PersonId[] {
  const seated = s.slices.court.seats.includes(who), wed = s.slices.court.people[who]?.kin.find((x) => x.as === 'spouse')?.who;
  const out = new Set(seated ? [...neighbours(who, s), ...(aliveNow(wed, s) ? [wed] : [])] : colleagues(who, s));
  const strength = (x: PersonId): Int => Math.abs(contact(k, who, x, s));
  return [...out].sort((a, b) => strength(b) - strength(a) || (a < b ? -1 : 1)).slice(0, most);
}
/** They could not go on, less than so long ago. */
export const spent = (who: PersonId, s: S, ago: Int = QUARTER): boolean => {
  const mine = s.about[who] ?? [], since = s.slices.time.now - ago;
  for (let i = mine.length - 1; i >= 0; i--) { const f = s.facts[mine[i]!]; if (!f || f.at <= since) return false; if (f.kind === 'broke-down' && f.by === who) return true; }
  return false;
};
/** What they do all day, as the study calls it. To hold a place or a band is work too. Whoever has broken down does nothing for a season. */
export function works(who: PersonId, s: S): string[] {
  if (spent(who, s) || s.slices.war.taken[who]) return [];
  const out = postsOf(who, s).map((p) => p.job);
  if (holds(who, s).length > 0) out.push('governor');
  if (bandsOf(who, s).length > 0 && !out.some((x) => x === 'side_captain' || x === 'watch_captain')) out.push('side_captain');
  return out;
}

/** A week of ordinary life. */
export function weekOf(who: PersonId, s: S): ReturnType<typeof rest> {
  const c = codeOf(who, s)!, now = s.slices.time.now, at = innerOf(who, s), jobs = works(who, s), away = whereIs(who, s) === null || !!s.slices.time.bodies[who]?.doing?.act.say;
  const cost = Math.max(0, ...jobs.map((x) => fit(c, jobOf(x)).loadPerSeason));
  const after = rest(c, at, 1, { atWork: jobs.length > 0 || away, causeGone: cost < 2, from: Math.floor(now / WEEK) });
  // After a week without an answer to anybody they come back, and there is not much left of them.
  return at.load >= 10 ? { ...after, load: spent(who, s, WEEK) ? 10 : 7 } : after;
}
/** What a season has cost somebody who was here for all of it. */
export function seasonOf(k: Kit, who: PersonId, s: S, most: Int): ReturnType<typeof season> {
  const c = codeOf(who, s)!, now = s.slices.time.now, [first, ...more] = works(who, s), stances = s.slices.mind.stances[who] ?? [];
  let extra = more.reduce((n, job) => n + fit(c, jobOf(job)).loadPerSeason + 1, 0);
  for (const x of company(k, who, s, most)) extra += wear(k, who, x, s);
  if (stances.some((x) => openInjury(x) !== null)) extra += 1;
  if (troubleAtHome(who, s)) extra += 1;
  const helped = stances.some((x) => (x.pleased[wayOut(c)] ?? -YEAR) > now - QUARTER);
  return season(c, innerOf(who, s), { job: first ? jobOf(first) : null, helped, extra });
}
const troubleAtHome = (who: PersonId, s: S): boolean => {
  const heard = s.slices.court.heard[who] ?? [], since = s.slices.time.now - QUARTER;
  for (let i = heard.length - 1; i >= 0 && heard[i]!.at >= since; i--) {
    const f = s.facts[heard[i]!.fact];
    if (f && f.who.some((x) => x !== who && isKin(who, x, s)) && (f.kind === 'person.died' || f.kind === 'person.taken' || f.charges.some((c) => c.harm))) return true;
  }
  return false;
};

/** Most of a season beside each other, and most of a season at the work they share. What was so on the first day had been so for long. */
function longBeside(k: Kit, a: PersonId, b: PersonId, s: S): boolean {
  const { seats } = s.slices.court, { now } = s.slices.time, first = s.slices.time.opened ?? 0, old = (at: Int): boolean => at <= first || now - at > QUARTER / 2;
  if (seats.includes(a) && seats.includes(b)) { if (!neighbours(a, s).includes(b)) return false; }
  // Whoever has lost their stool is beside the other at work from that day on, and not before.
  else if ([a, b].some((x) => !seats.includes(x) && moved(x, now - QUARTER, s).some((f) => stool(x, f, s) >= 0 && !old(f.at)))) return false;
  const aims = (p: Post): readonly string[] => k.content.posts.find((x) => x.id === p.job)?.aims ?? [], theirs = postsOf(b, s);
  const both = postsOf(a, s).flatMap((p) => theirs.filter((q) => aims(p).some((x) => aims(q).includes(x))).map((q) => Math.max(p.since, q.since)));
  return both.length === 0 || both.some(old);
}
/** Four things have to come together: they are near, in one place, at the same work, and have been for most of a season. */
export function rubs(k: Kit, a: PersonId, b: PersonId, s: S): boolean {
  if (monthsOf(a, b, s) < 3 || !daily(a, s).includes(b) || !longBeside(k, a, b, s)) return false;
  const here = whereIs(a, s), there = whereIs(b, s);
  return !!here && !!there && placeIn(here) === placeIn(there) && sameWork(k, a, b, s);
}
/** And then they cannot bear each other. */
export function quarrels(k: Kit, a: PersonId, b: PersonId, s: S): boolean {
  const c = codeOf(a, s), d = codeOf(b, s);
  if (!c || !d || !rubs(k, a, b, s)) return false;
  return (c.order[0] === 'D' && d.order[0] === 'D') || Math.min(contact(k, a, b, s), contact(k, b, a, s)) <= -5;
}
const sameWork = (k: Kit, a: PersonId, b: PersonId, s: S): boolean => {
  const aims = (x: PersonId): string[] => works(x, s).flatMap((job) => k.content.posts.find((p) => p.id === job)?.aims ?? []), mine = aims(a), theirs = aims(b);
  const p = s.slices.land.places[placeIn(whereIs(a, s) ?? 'l:nowhere')], able = [a, b].every((x) => !spent(x, s) && !s.slices.war.taken[x]);
  return mine.some((x) => theirs.includes(x)) || (!!p && able && [p.holder, p.voice].includes(a) && [p.holder, p.voice].includes(b));
};
/** Whoever moves first begins it. */
export const starts = (a: PersonId, b: PersonId, s: S): [PersonId, PersonId] => {
  const x = movesFirst(codeOf(a, s)!), y = movesFirst(codeOf(b, s)!);
  return x > y || (x === y && a < b) ? [a, b] : [b, a];
};
/** What lies behind something that came of itself: the last thing between two people, or else the last thing that reached the first of them. */
export function behind(who: PersonId, other: PersonId | null, s: S): FactId[] {
  if (other) for (const f of between(who, other, s)) return [f.id];
  const landed = s.slices.mind.landed[who]?.fact;
  const last = landed && s.facts[landed] ? landed : (s.about[who] ?? []).at(-1);
  return last ? [last] : [];
}

/** In some people an injury is gone after a while if the same person adds no other and they do not fall out again. In some only if a reason came with it, and it was true. */
export function fades(who: PersonId, s: State | S): FactId[] {
  const c = codeOf(who, s), t = c && temper(c);
  if (!t || (t.injury !== 'fades' && t.injury !== 'fades_if_reason_true') || t.injuryWeeks === null) return [];
  const before = s.slices.time.now - t.injuryWeeks * WEEK, at = (id: FactId): Int => s.facts[id]?.at ?? 0;
  const again = (x: PersonId): boolean => { for (const f of between(who, x, s)) { if (f.at <= before) return false; if (f.kind === 'quarrel') return true; } return false; };
  return (s.slices.mind.stances[who] ?? []).flatMap((x) => (x.injuries.some((i) => at(i.fact) > before) || (x.injuries.length > 0 && again(x.about)) ? []
    : x.injuries.filter((i) => !i.repairedBy && (t.injury === 'fades' || reasoned(who, s.facts[i.fact], s))).map((i) => i.fact)));
}
/** A reason came with it, and nothing has come to light since that makes it a lie. */
function reasoned(who: PersonId, f: Fact | undefined, s: S): boolean {
  if (!f?.by) return false;
  const why = f.act?.say?.why ?? f.act?.claims ?? null;
  if (why === null) return f.kind === 'unattended' && f.data.toldWhy !== null;
  if (typeof why === 'string') return true;
  for (const g of between(who, f.by, s)) {
    if (g.at < f.at) break;
    const vow = g.kind === 'vow.broken' && g.by === f.by ? s.slices.court.vows[g.data.vow] : undefined, said = vow?.words.claims;
    if (said && said.that === why.that && said.who === why.who && said.what === why.what) return false;
  }
  return true;
}

const SHOCK: Partial<Record<Fact['kind'], Shock>> = {
  'person.married': 'household', 'post.taken': 'disgrace', 'siege.set': 'siege', 'raid.done': 'ruin', 'place.burned': 'ruin', 'field.won': 'triumph', 'nerve.lost': 'disgrace', 'person.taken': 'exile',
};
/** What a year has done to somebody. */
export function yearOf(who: PersonId, s: S, roll: Roll): Psyche {
  const c = codeOf(who, s)!, now = s.slices.time.now, shocks = new Set<Shock>(), born = s.slices.court.people[who]!.born;
  for (const id of [...(s.about[who] ?? [])].reverse()) {
    const f = s.facts[id];
    if (!f || f.at < now - YEAR) break;
    if (f.kind === 'post.given' && f.who.includes(who) && /watch_captain|side_captain/.test(f.data.post)) shocks.add('command');
    else if (f.who.includes(who) && SHOCK[f.kind]) shocks.add(SHOCK[f.kind]!);
  }
  if ((s.slices.court.heard[who] ?? []).some((h) => { const f = s.facts[h.fact]; return h.at >= now - YEAR && f?.kind === 'person.died' && f.who.some((x) => isKin(who, x, s)); })) shocks.add('bereavement');
  return drifts(c, Math.floor((now - born) / YEAR), [...shocks], roll);
}
export const present = (at: PlaceId | null, s: S): PersonId[] =>
  (at ? (Object.keys(s.slices.time.bodies) as PersonId[]).filter((x) => { const w = s.slices.time.bodies[x]!.at; return typeof w === 'string' && placeIn(w) === placeIn(at) && s.slices.court.people[x]?.dead === null; }) : []);
