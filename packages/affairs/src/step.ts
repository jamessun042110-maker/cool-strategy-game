/** The next thing somebody tries, when, and what became of it (time-and-trouble.md, section 6, "The next act" and "Waiting until you are busy"). */
import type { Act, Affair, Fact, FactId, Goal, LineKey, PersonId, Ref, Way } from '@holds/contracts';
import { isDeed, isHostile, prepares, toAct } from './act.ts';
import { birth, born, end, type How, kindOf } from './birth.ts';
import { isTrue } from './goals.ts';
import { alive, base, type C, clockOf, DAY, isGathering, isPerson, isPlace, lately, near, nextGathering, onRoad, powerOf, seatOf, sort, whereIs } from './look.ts';
import { due, fact, type Out } from './out.ts';
import { ownWays } from './own.ts';
import { put, putGoal, type Roles } from './roles.ts';
import { asksFirst, costs, isBuilding, ways as undertaken, withMeans } from './undertaking.ts';

export type Try = Way & { needs: Goal[]; sign: LineKey };
export const carrier = (a: Affair): PersonId => a.inCharge ?? a.of;
export function waysOf(a: Affair, c: C): Try[] {
  if (a.kind === 'undertaking') return undertaken(a, c);
  const kind = kindOf(a, c);
  return !kind ? [] : kind.wish === null ? ownWays(kind, a.wish) : kind.ways;
}
/** It is under way, and what will come of it is not known yet. */
export const begun = (a: Affair): boolean => a.next !== null && a.moved >= a.notBefore;
const sameAct = (a: Act | null, b: Act | null): boolean => !!a && !!b && a.by === b.by && a.verb === b.verb && (a.say?.aim ?? null) === (b.say?.aim ?? null) && a.about === b.about;
export const isStep = (a: Affair, act: Act | null): boolean => begun(a) && sameAct(a.next, act);

/** One of its attempts, or what came of it. */
export const isOf = (a: Affair, f: Fact, c: C): boolean => a.tried.includes(f.id) || isStep(a, f.act) || a.tried.some((id) => sameAct(c.s.facts[id]?.act ?? null, f.act));
/** They have done what they set out to do. It rests until everybody has heard of it, and then they are content. */
export function isCarriedOut(a: Affair, c: C): boolean {
  if (a.next || a.kind === 'undertaking') return false;
  const last = c.s.facts[a.tried.at(-1) as FactId];
  if (!last?.act || !isDeed(last.act) || prepares(last.act)) return false;
  for (const f of lately(last.act.by, { s: c.s, since: last.at })) if (f.kind === 'order.done' && sameAct(f.act, last.act)) return true;
  return false;
}
const failures = (a: Affair, w: Way, c: C): number =>
  a.tried.filter((id) => { const x = c.s.facts[id]?.act; return x && x.verb === w.verb && (x.say?.aim ?? null) === w.aim; }).length;

/** What this deed would do to them or theirs, against what they will not do. */
function crosses(line: Goal, a: Act, c: C): boolean {
  const target = [a.about, ...a.to, a.at].filter((x): x is Ref => !!x), hostile = isHostile(a);
  if (line.not) return false;
  switch (line.that) {
    case 'dies': return hostile && ['raid', 'burn', 'take', 'chase'].includes(a.say?.aim ?? '') && target.includes(line.who);
    case 'loses': case 'moves': return hostile && (target.includes(line.who) || (line.what !== null && target.includes(line.what)));
    case 'is-shamed': return ['name', 'refuse', 'threaten', 'show'].includes(a.verb) && a.to.some((x) => x === line.who);
    case 'breaks': {
      const vow = line.what && sort(line.what) === 'v' ? c.s.slices.court.vows[line.what as `v:${string}`] : null;
      return hostile && !!vow && vow.to.some((x) => target.includes(x) || c.s.slices.land.places[base(a.at)]?.holder === x);
    }
    default: return false;
  }
}

const needsAway = (g: Goal): boolean => g.that === 'is-away' && isPerson(g.who) && g.what === null && !g.not;
/** Away or busy: on the road, elsewhere, two people at the door, an army called, a sickbed. As far as this person has heard is asked in `heardBusy`. */
export function isBusy(who: PersonId, c: C): boolean {
  const seat = seatOf(who, c.s) ?? c.s.slices.court.people[who]?.home ?? null, body = c.s.slices.time.bodies[who];
  if (onRoad(who, c.s) || (seat && whereIs(who, c.s) !== base(seat))) return true;
  if (c.s.slices.war.field?.standards.some((x) => x.who === who) || c.s.slices.war.taken[who]) return true;
  if (who === c.s.slices.court.leader && c.mine.waiting.length >= 2) return true;
  if (feast(who, c)) return true;
  return !body && !alive(who, c.s);
}
/** Today everybody is in their hall. */
const feast = (who: PersonId, c: C): boolean => { const seat = seatOf(who, c.s); return seat !== null && isGathering(seat, c.s.slices.time.now, c.dice); };
const holds = (g: Goal, a: Affair, c: C): boolean => { const so = putGoal(g, (a.roles ?? {}) as Roles); return so !== null && isTrue(so, { s: c.s, ask: c.ask, since: born(a) }); };

/**
 * Chooses the next way and its day. The way that needs somebody away is planned although they are at home: whoever wants it waits for that, up to
 * `affairs.patience` days, and hears of it like anybody else.
 */
export function plan(a: Affair, c: C, o: Out, how: How = {}): void {
  const { now } = c.s.slices.time, by = carrier(a), life = c.s.slices.mind.cards[by];
  if (isCarriedOut(a, c)) { end(a, c); return; }
  const mine = a.kind === 'undertaking';
  a.next = null; a.needs = []; a.moved = now;
  delete a.way; delete a.signed; delete a.patientUntil; delete a.shifted;
  if (mine && !a.inCharge) return;
  if (mine && isBuilding(a, c)) { due(o, now + 30 * DAY, 'affair.think', { id: a.id, at: now }); return; }
  const open: { act: Act; way: Try; n: number; patient: boolean; failed: number }[] = [];
  let spent = 0;
  const all = waysOf(a, c);
  for (const [n, way] of all.entries()) {
    const failed = failures(a, way, c);
    if (failed >= c.tune(mine ? 'undertaking.tries' : 'affairs.tries')) { spent++; continue; }
    const patient = way.needs.some(needsAway);
    if (!way.needs.every((g) => holds(g, a, c) || needsAway(g))) continue;
    const act = toAct(a, way, by, c);
    if (act && !(life && crosses(life.line, act, c))) open.push({ act, way, n, patient, failed });
  }
  if (all.length > 0 && spent === all.length) { giveUp(a, c, o); return; }
  // What has not been tried yet comes first, otherwise the order of the file. Then it is between doing it and talking about it, and that is a question
  // of who they are. Whoever has been told no does not ask a second person the same week if there is something they can do.
  open.sort((x, y) => x.failed - y.failed || x.n - y.n);
  const deed = open.find((x) => isDeed(x.act)), word = open.find((x) => !isDeed(x.act)), said = a.tried.some((id) => { const x = c.s.facts[id]?.act; return !!x && !isDeed(x); });
  const could = [deed, said && deed ? undefined : word].filter((x) => x !== undefined);
  // If neither is like them, they look at every other way there is. Whoever finds none leaves it.
  const own = (could.length > 0 ? c.ask.mind.own(by, c.s, could.map((x) => x.act)) : null) ?? (open.length > could.length ? c.ask.mind.own(by, c.s, open.map((x) => x.act)) : null);
  const drawn = own && (open.find((x) => x.act === own.does) ?? open.find((x) => sameAct(x.act, own.does)));
  if (!drawn) { due(o, now + 30 * DAY, 'affair.think', { id: a.id, at: now }); return; }
  const key = [a.id, String(now)];
  const wait = how.dealt !== undefined ? c.dice.int(3, 75, 'deal', a.id, String(how.dealt))
    : how.soon ? c.dice.int(1, c.tune('affairs.soon-most'), 'soon', ...key)
      : mine ? (a.tried.length === 0 ? c.dice.int(3, 20, 'first', ...key) : c.tune('undertaking.step') + c.dice.int(0, 15, 'season', ...key))
      : c.dice.int(c.tune('affairs.prepare-least'), c.tune('affairs.prepare-most'), 'prepares', ...key);
  a.next = drawn.act; a.way = drawn.n; a.signs = [drawn.way.sign];
  a.needs = drawn.way.needs.map((g) => putGoal(g, (a.roles ?? {}) as Roles)).filter((g): g is Goal => g !== null);
  a.notBefore = byDay(now + wait * DAY + c.dice.int(0, 8, 'hour', ...key) * 60);
  if (mine) costs(a);
  const seat = how.soon || mine || a.next.verb === 'go' || a.next.venue === 'letter' ? null : seatOf(a.next.to[0] as PersonId, c.s);
  if (seat && whereIs(by, c.s) !== base(seat)) {
    const all = nextGathering(seat, a.notBefore, c.dice);
    // A day or two late is no shame, and nobody travels at midnight.
    if (all - a.notBefore <= c.tune('affairs.gathers') * DAY) a.notBefore = byDay(Math.max(a.notBefore, all - DAY) + c.dice.int(0, 30, 'comes', ...key) * 60);
  }
  // In the deal nobody waits for a better day: everybody knows that the leader has just arrived.
  if (drawn.patient && how.dealt === undefined) a.patientUntil = a.notBefore + c.tune('affairs.patience') * DAY;
  if (how.dealt === undefined) set(a, c, o);
}
/** Nobody begins anything between ten at night and six in the morning. */
const byDay = (at: number): number => { const t = clockOf(at); return t < 6 * 60 ? at - t + 7 * 60 : t >= 22 * 60 ? at - t + DAY + 7 * 60 : at; };
/** Puts the sign and the step on the calendar. Called again when shaping has moved the step: what was there before names another day and is ignored. */
export function set(a: Affair, c: C, o: Out): void {
  const { now } = c.s.slices.time, days = Math.floor((a.notBefore - now) / DAY);
  if (!a.signed) due(o, Math.max(now + 60, a.notBefore - c.dice.int(1, Math.max(1, Math.min(10, days)), 'sign', a.id, String(a.moved)) * DAY), 'affair.sign', { id: a.id, at: a.notBefore });
  due(o, a.notBefore, 'affair.step', { id: a.id, at: a.notBefore });
  if (!a.patientUntil) return;
  due(o, a.patientUntil, 'affair.step', { id: a.id, at: a.notBefore });
  // On one day everybody knows beforehand where the leader will be.
  const seat = a.needs.filter(needsAway).map((g) => seatOf(g.who as PersonId, c.s)).find((x) => x), day = seat ? nextGathering(seat, a.notBefore, c.dice) + c.dice.int(6, 30, 'feast', a.id) * 60 : null;
  if (day !== null && day >= a.notBefore && day < a.patientUntil) due(o, day, 'affair.step', { id: a.id, at: a.notBefore });
}

/** Something anybody there could notice. */
export function showSign(a: Affair, c: C, o: Out): void {
  const line = a.signs[0], here = whereIs(carrier(a), c.s);
  if (!line || a.signed || !a.next || begun(a)) return;
  a.signed = true;
  fact(o, c, 'sign', { where: here, data: { line }, who: [carrier(a)], cause: a.since ? [a.since] : a.tried.slice(-1), seenBy: here ? present(here, c) : [] });
}
/** Whoever stands in this place now. */
export function present(at: Ref, c: C): PersonId[] {
  const here = isPlace(at) ? base(at) : null, found: PersonId[] = [];
  if (here) for (const [who, b] of Object.entries(c.s.slices.time.bodies)) if (typeof b.at === 'string' && base(b.at) === here && alive(who as PersonId, c.s)) found.push(who as PersonId);
  return found.sort();
}

/** The day has come, or the news they were waiting for. */
export function take(a: Affair, c: C, o: Out): void {
  const { now } = c.s.slices.time, by = carrier(a);
  if (!a.next || begun(a) || now < a.notBefore) return;
  if (!alive(by, c.s) || c.s.slices.war.taken[by]) { a.moved = now; due(o, now + 30 * DAY, 'affair.think', { id: a.id, at: now }); a.next = null; return; }
  // Nobody comes out through a ring of tents.
  if (c.s.slices.war.sieges.some((x) => base(x.at) === whereIs(by, c.s) && x.by !== powerOf(by, { s: c.s, ask: c.ask }))) { due(o, now + 5 * DAY, 'affair.step', { id: a.id, at: a.notBefore }); return; }
  if (a.kind === 'undertaking' && asksFirst(a, c, o)) return;
  const away = a.needs.filter(needsAway), other = a.needs.filter((g) => !needsAway(g));
  if (!other.every((g) => isTrue(g, { s: c.s, ask: c.ask, since: born(a) }))) { plan(a, c, o); return; }
  if (a.patientUntil && now < a.patientUntil && !away.every((g) => heardBusy(by, g.who as PersonId, c))) return;
  const way = a.way === undefined ? undefined : waysOf(a, c)[a.way];
  const made = way ? toAct(a, way, by, c) : a.next, act = made && a.kind === 'undertaking' ? withMeans(a, made) : made;
  if (!act) { plan(a, c, o); return; }
  a.next = act; a.moved = now;
  if (!a.signed) showSignNow(a, c, o);
  o.acts.push(act);
  due(o, now + c.tune('affairs.look') * DAY, 'affair.look', { id: a.id, at: now });
}
/** Whoever goes at once because the road is open had no time to be careful: the sign falls on the same day. */
function showSignNow(a: Affair, c: C, o: Out): void { const moved = a.moved; a.moved = a.notBefore - 1; showSign(a, c, o); a.moved = moved; }

/** Has this person heard that they are away, and is it still so as far as they know? */
export function heardBusy(me: PersonId, who: PersonId, c: C): boolean {
  if (!isBusy(who, c)) return false;
  if (whereIs(me, c.s) === whereIs(who, c.s) || feast(who, c)) return true;
  const ids = c.s.about[who] ?? [];
  for (let i = ids.length - 1, looked = 0; i >= 0 && looked < 25; i--, looked++) {
    const f = c.s.facts[ids[i] as FactId];
    if (f && f.at < c.s.slices.time.now - 60 * DAY) return false;
    if (f && isBusyNews(f, who, c) && c.ask.court.knows(me, f.id, c.s)) return true;
  }
  return false;
}
export const isBusyNews = (f: Fact, who: PersonId, c: C): boolean => (f.kind === 'set-out' && f.by === who && isFar(f, c)) || (['war.called', 'mustered', 'siege.set'].includes(f.kind) && f.who.concat(f.by ?? []).includes(who))
  || (f.kind.startsWith('body.') && f.who.includes(who)) || (f.kind === 'person.died' && f.seenBy.includes(who)) || (f.kind === 'person.taken' && f.who.includes(who));

/** Two days off on foot, or farther. */
const isFar = (f: Fact, c: C): boolean => isPlace(f.where) && !!f.act && base(f.act.at) !== base(f.where) && !near(f.where, 1, c.s).includes(base(f.act.at));

/** What became of a step: `done` if it was carried out, `no` if it was refused, could not be done or was left unanswered. */
export function result(a: Affair, how: 'done' | 'no' | 'wait', f: Fact | null, c: C, o: Out): void {
  // One fact for each attempt, the first that shows it: after `affairs.tries` of them the way is closed.
  if (f?.act && !a.tried.some((id) => { const x = c.s.facts[id]; return !!x && x.at >= a.moved && sameAct(x.act, f.act); })) a.tried.push(f.id);
  if (how === 'wait' || check(a, c, o)) return;
  a.next = null; a.moved = c.s.slices.time.now;
  due(o, a.moved + c.dice.int(c.tune('affairs.rest-least'), c.tune('affairs.rest-most'), 'rest', a.id, String(a.moved)) * DAY, 'affair.think', { id: a.id, at: a.moved });
}

/** Whether it has ended: the wish is so, or it cannot be so any more. Looked at every morning. */
export function check(a: Affair, c: C, o: Out): boolean {
  const { now } = c.s.slices.time, dead = (r: Ref | null) => isPerson(r) && !alive(r, c.s);
  if (!alive(a.of, c.s)) { end(a, c); return true; }
  if (isTrue(a.wish, { s: c.s, ask: c.ask, since: born(a) })) { end(a, c); return true; }
  if (a.wish.that !== 'dies' && (dead(a.wish.who) || dead(a.wish.what))) { end(a, c); return true; }
  const last = a.tried.length > 0 ? (c.s.facts[a.tried.at(-1) as FactId]?.at ?? born(a)) : born(a);
  if (a.kind !== 'undertaking' && !a.next && now - Math.max(last, born(a)) > c.tune('affairs.barren') * DAY) { giveUp(a, c, o); return true; }
  return false;
}
/** Everything has been tried. Some then begin what they would settle for. */
export function giveUp(a: Affair, c: C, o: Out): void {
  end(a, c);
  const life = c.s.slices.mind.cards[a.of];
  if (life && a.kind !== 'undertaking') birth(a.of, c, o, { only: life.settlesFor, ...(a.tried.length > 0 ? { since: a.tried.at(-1) as FactId } : {}) });
}
