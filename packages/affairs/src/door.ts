/**
 * What reaches the leader, when, and through whom (time-and-trouble.md, section 8). Everything that arrives at the seat is told to the doorkeeper,
 * and this file is the only place that makes the fact `wake`, which stops the clock. Court then tells the leader what stands in its `cause`.
 */
import type { Demand, Fact, FactId, FactKind, Heard, Held, PersonId, PlaceId, Standing } from '@holds/contracts';
import { boss, isOpen, knows, open, putOff, theirs } from './demand.ts';
import { alive, base, type C, clockOf, DAY, headed, isGathering, lately, near, onRoad, rollOf, whereIs } from './look.ts';
import { due, fact, type Out, seatOfLeader } from './out.ts';
import { enter, openWatch } from './meeting.ts';
import { isNight } from './night.ts';

/** Without a named one, or while that one is out, whoever has lived there longest keeps the door. */
export function keeper(c: C): PersonId | null {
  const { doorkeeper } = c.s.slices.court, seat = seatOfLeader(c), leader = boss(c);
  if (doorkeeper && alive(doorkeeper, c.s) && !onRoad(doorkeeper, c.s) && whereIs(doorkeeper, c.s) === seat) return doorkeeper;
  return c.ask.court.under(seat, c.s).find((x) => x !== leader && alive(x, c.s) && whereIs(x, c.s) === seat) ?? doorkeeper;
}
/** Everybody is out. Then whoever comes stands before the leader, and nobody can keep anything from them. */
const nobody = (c: C): boolean => { const by = keeper(c), seat = seatOfLeader(c); return !by || !alive(by, c.s) || onRoad(by, c.s) || whereIs(by, c.s) !== seat; };
export const atHome = (c: C): boolean => !onRoad(boss(c), c.s) && whereIs(boss(c), c.s) === seatOfLeader(c);
const asleep = (c: C): boolean => { const t = clockOf(c.s.slices.time.now), verb = c.s.slices.time.bodies[boss(c)]?.doing?.act.verb; return (t >= 22 * 60 || t < 6 * 60) && (!verb || verb === 'wait'); };

const mustered = (at: PlaceId, c: C): boolean => Object.values(c.s.slices.war.bands).some((b) => theirs(b.id, c) && typeof b.at === 'string' && base(b.at) === at);
/** The four kinds that nobody may hold back, and a siege around you. An enemy counts within one marching day of you, your men or a place of yours. */
export function alarm(f: Fact, c: C): boolean {
  const leader = boss(c), here = whereIs(leader, c.s), at = f.where && base(f.where);
  switch (f.kind) {
    case 'enemy-in-sight': case 'siege.set': return at !== null && [at, ...near(at, 1, c.s)].some((x) => x === here || theirs(x, c) || mustered(x, c));
    case 'fire': return at !== null && at === here;
    case 'person.died': return f.who.some((x) => x !== leader && (c.s.slices.court.people[leader]?.kin.some((k) => k.who === x) || (c.s.slices.court.people[x] !== undefined && base((c.s.slices.court.people[x] as { home: PlaceId }).home) === seatOfLeader(c))));
    case 'office': return f.who.includes(leader) || (f.act !== null && f.act.about !== null && (f.act.about === headed(leader, c.s) || c.ask.court.post(leader, c.s).some((j) => j.id === f.act?.about)));
    // Somebody stands there with bad news and is waiting to be asked to sit down.
    case 'sign': return (f.data.line.startsWith('sign.siege') || f.data.line === 'custom.bearers-bowl.told') && at === here;
    default: return false;
  }
}
/** Already told, or being told in this minute. */
const said = (id: FactId, c: C): boolean => {
  if (knows(boss(c), id, c)) return true;
  for (const f of lately(boss(c), { s: c.s, since: c.s.slices.time.now })) if (['wake', 'told', 'told-late', 'met'].includes(f.kind) && f.cause.includes(id)) return true;
  return false;
};

/** The clock stops, and this is why. */
export function wake(news: readonly FactId[], by: PersonId | null, because: Held['because'] | undefined, c: C, o: Out, also: number[] = []): void {
  const leader = boss(c);
  if (!alive(leader, c.s) || (news.length === 0 && also.length === 0)) return;
  fact(o, c, 'wake', { where: whereIs(leader, c.s), by, who: [leader], data: null, cause: [...also, ...news], seenBy: [leader, ...(by && whereIs(by, c.s) === whereIs(leader, c.s) ? [by] : [])], ...(because ? { because } : {}) });
}

/** News at the seat that needs nobody. It is passed on without stopping anything, all of one minute at once. */
const QUIET = new Set<FactKind>(['sign', 'set-out', 'came', 'cannot', 'said', 'asked', 'answered', 'shown', 'wake', 'held', 'told', 'told-late', 'met', 'waited', 'unattended', 'seat.moved', 'field.breath', 'nerve.lost', 'person.changed']);
function ordinary(f: Fact, by: PersonId, c: C): boolean {
  if ((c.s.slices.mind.silences[by] ?? []).some((x) => x.fact === f.id)) return false;
  return !QUIET.has(f.kind) || f.act?.to.includes(boss(c)) === true;
}
/** What the doorkeeper has heard and the leader has not, and no reason to stop anything for. Told when there is a quiet moment, all at once. */
export function pass(c: C, o: Out): void {
  if (!atHome(c) || c.mine.meeting || asleep(c)) return;
  const by = keeper(c), heard = by ? (c.s.slices.court.heard[by] ?? []) : [], news: FactId[] = [];
  if (!by) return;
  for (let i = heard.length - 1; i >= 0 && heard.length - i < 60; i--) {
    const h = heard[i] as Heard, f = c.s.facts[h.fact];
    if (h.at < c.s.slices.time.now - 30 * DAY) break;
    if (f && ordinary(f, by, c) && !said(f.id, c) && !c.mine.demands.some((d) => d.id === f.id) && !c.mine.held.some((x) => x.news === f.id)) news.unshift(f.id);
  }
  if (news.length > 0) fact(o, c, 'told', { where: seatOfLeader(c), by, who: [boss(c)], data: null, cause: news, seenBy: [boss(c), by] });
}

const names = (f: Fact, w: Standing): boolean => (w.kind === null || w.kind === f.kind) && (w.about === null || [f.by, f.where && base(f.where), f.act?.about, ...f.who].includes(w.about));

/** Something has reached somebody. The leader hears it with their own ears, or whoever keeps the door has to decide. */
export function arrives(who: PersonId, h: Heard, c: C, o: Out): void {
  const f = c.s.facts[h.fact], leader = boss(c), { now } = c.s.slices.time;
  // What was said or kept back at the door is no news for the door, also if somebody left a word about whoever keeps it.
  if (!f || !alive(leader, c.s) || f.by === leader || ['wake', 'told', 'told-late', 'held'].includes(f.kind)) return;
  const by = keeper(c);
  if (who === leader) {
    const said1 = lastly(f, c), fresh = !said1 && alarm(f, c);
    if (c.mine.meeting && f.by && c.mine.meeting.who.includes(f.by)) return;
    const d = open(f, c, o);
    if (!said1 && (fresh || d)) wake([f.id], f.by, h.how === 'told' ? undefined : f.because, c, o);
    return;
  }
  // Whoever stands beside the leader speaks at once.
  if (alarm(f, c) && !said(f.id, c) && whereIs(who, c.s) === whereIs(leader, c.s) && !onRoad(leader, c.s)) { open(f, c, o); wake([f.id], who, undefined, c, o); return; }
  if (who !== by || said(f.id, c) || c.mine.held.some((x) => x.news === f.id)) return;
  const d = open(f, c, o), word = c.mine.standing.some((w) => names(f, w));
  if (alarm(f, c)) { ride(f.id, c, o); return; }
  if (!d && !word) { if (ordinary(f, by, c) && atHome(c)) due(o, now, 'door.pass', null); return; }
  decide(f, h, by, d, c, o);
}
/** A wake, a telling or a meeting has already brought this. */
const lastly = (f: Fact, c: C): boolean => {
  for (const x of lately(boss(c), { s: c.s, since: c.s.slices.time.now })) if (['wake', 'told', 'told-late', 'met'].includes(x.kind) && x.cause.includes(f.id)) return true;
  return false;
};

const livesHere = (who: PersonId, c: C): boolean => { const x = c.s.slices.court.people[who]; return !!x && base(x.home) === seatOfLeader(c) && whereIs(who, c.s) === seatOfLeader(c); };
/**
 * A good doorkeeper gathers: what can wait is kept for a second one, two days at most with one who decides fast, five with one who is patient, and
 * never so long that less than two days are left. A word at the door ends that for what it names. The day follows from when it came, so nobody
 * needs to remember it.
 */
function keptUntil(d: Demand, by: PersonId, c: C): number {
  const f = c.s.facts[d.id], { letter } = c.ask.mind.manner(by, 'hall', c.s);
  if (!f || c.mine.standing.some((w) => w.does === 'wake' && names(f, w))) return 0;
  const at = Math.min(d.opens + c.tune(letter === 'D' ? 'door.gathers-fast' : letter === 'C' ? 'door.gathers' : 'door.gathers-slow') * DAY, d.closes - 2 * DAY), t = clockOf(at);
  // Nobody is woken for it, so it is told the evening before.
  return t < 6 * 60 ? at - t - 3 * 60 : t >= 22 * 60 ? at - t + 21 * 60 : at;
}
/** Somebody who still stands there is seen by whoever keeps the door now, also if they came to somebody else. */
const aware = (by: PersonId | null, d: Demand, c: C): Heard | null => (by && c.ask.court.knows(by, d.id, c.s)) || (d.who && stillThere(d, c) ? c.ask.court.knows(d.who, d.id, c.s) : null);
/** What stands behind the door without being held back: whoever keeps it would let it in, only not alone. */
const kept = (c: C): Demand[] => c.mine.demands.filter((d) => isOpen(d) && d.closes > c.s.slices.time.now && !c.mine.held.some((x) => x.news === d.id) && !said(d.id, c) && aware(keeper(c), d, c) !== null);
/** They stand where the leader can see them. `waiting` holds nobody else, because the clock and the screens go by it. */
const stand = (all: readonly Demand[], c: C): void => { for (const d of all) if (stillThere(d, c) && !c.mine.waiting.some((x) => x.about === d.id)) c.mine.waiting.push({ who: d.who as PersonId, since: d.opens, about: d.id }); };
/** The door is open, so nobody waits for company any more. */
export const comeForward = (c: C): void => stand(kept(c), c);
/** Whoever has come in, and whatever has waited for company, is told in the same minute. */
function letIn(f: Fact, by: PersonId | null, because: Held['because'] | undefined, c: C, o: Out): void {
  const all = atHome(c) ? kept(c).filter((d) => d.id !== f.id) : [];
  stand([...all, ...c.mine.demands.filter((x) => x.id === f.id)], c);
  // Once they have to come in anyway, they also say what they did not want to come for. What the leader hears now is not said twice.
  const old = atHome(c) && by === keeper(c) ? c.mine.held.filter((x) => x.by === by && (x.news === f.id || c.s.slices.time.now - x.since >= c.tune('door.held-least') * DAY)) : [];
  const late = old.map((x) => tells(x, c, o));
  wake([...old.map((x) => x.news).filter((id) => id !== f.id), ...all.map((d) => d.id), f.id], by, because, c, o, late);
}

/** Now, or not now. */
export function decide(f: Fact, h: Heard, by: PersonId, d: Demand | null, c: C, o: Out): void {
  const inside = d && stillThere(d, c) ? d.who : null, { now, gear } = c.s.slices.time;
  if (atHome(c)) {
    if (c.mine.meeting) return;
    if (inside && openWatch(c)) { enter([inside], openWatch(c) === 'see', c, o); letIn(f, by, undefined, c, o); return; }
    // While the clock goes slowly, and on the days when the hall is open, nobody is turned away and nobody waits for company.
    if ((gear !== 'run' && !asleep(c)) || isGathering(seatOfLeader(c), now, c.dice)) { letIn(f, by, undefined, c, o); return; }
  }
  // Whoever lives under the same roof needs nobody to let them in. They come to breakfast with it.
  const own = atHome(c) && f.by && f.act?.to.includes(boss(c)) && livesHere(f.by, c) ? f.by : null;
  const until = d && atHome(c) ? keptUntil(d, by, c) : 0;
  if (own && asleep(c)) { if (now < until) due(o, until, 'door.both', f.id); return; }
  const answer = own ? null : c.ask.mind.wake(by, h, c.mine.standing, c.s);
  if (answer && !answer.wake && c.tune('door.decides') !== 0) { hold(f, by, answer.tellBy, answer.because, c, o); return; }
  if (!atHome(c)) { ride(f.id, c, o); return; }
  if (d && now < until && kept(c).every((x) => x.id === d.id)) { due(o, until, 'door.both', f.id); return; }
  letIn(f, own ?? by, own ? f.because : answer?.because, c, o);
}
/** Nobody else has come. */
export function alone(id: FactId, c: C, o: Out): void {
  const f = c.s.facts[id], by = keeper(c), d = c.mine.demands.find((x) => x.id === id), h = d ? aware(by, d, c) : null;
  if (f && by && h && d && isOpen(d) && !said(id, c) && !c.mine.held.some((x) => x.news === id)) decide(f, h, by, d, c, o);
}
/** A rider leaves within a watch, and this never waits until one is at home. */
function ride(id: FactId, c: C, o: Out): void {
  const { now, bodies } = c.s.slices.time, at = bodies[boss(c)]?.at ?? seatOfLeader(c);
  const way = typeof at === 'string' ? c.ask.land.travel(seatOfLeader(c), base(at), 'rider', now, c.s) : c.ask.land.travel(at, seatOfLeader(c), 'rider', now, c.s);
  due(o, now + (way?.minutes ?? DAY), 'arrive.door', id);
}
/** The rider has found the leader. */
export function found(id: FactId, c: C, o: Out): void { if (c.s.facts[id] && !said(id, c)) wake([id], keeper(c), undefined, c, o); }

function hold(f: Fact, by: PersonId, tellBy: number, because: Held['because'], c: C, o: Out): void {
  const { now } = c.s.slices.time, key = (n: string) => ['held', rollOf(f), n] as const;
  const held: Held = { news: f.id, by, since: now, tellBy: Math.max(now + c.tune('door.held-least') * DAY, Math.min(tellBy, now + 30 * DAY)), signs: [], because };
  c.mine.held.push(held);
  putOff(f.id, held.tellBy, c, o);
  fact(o, c, 'held', { where: seatOfLeader(c), by, who: [by], data: { news: f.id }, because, cause: [f.id], seenBy: [by] });
  due(o, now + c.dice.int(4, 14, ...key('1')) * 60, 'door.sign', { news: f.id, n: 1 });
  due(o, now + c.dice.int(20, 40, ...key('2')) * 60, 'door.sign', { news: f.id, n: 2 });
  due(o, now + c.dice.int(3, 46, ...key('0')) * 60, 'door.sign', { news: f.id, n: 0 });
  due(o, held.tellBy, 'door.tell', { news: f.id, since: now });
}
/** 1 and 2 are caused by what is held. 0 looks the same and is innocent. */
export function doorSign(news: FactId, n: number, c: C, o: Out): void {
  const f = c.s.facts[news], leader = boss(c);
  if (!f || !alive(leader, c.s) || (n > 0 && !c.mine.held.some((x) => x.news === news && x.signs.length < n))) return;
  const cause = n > 0 ? news : innocent(news, c);
  if (!cause) return;
  const sort = !atHome(c) ? 'away' : f.act?.venue === 'letter' ? 'letter' : f.act ? 'visitor' : 'news';
  fact(o, c, 'sign', { where: whereIs(leader, c.s), who: [], data: { line: `sign.held.${sort}` }, cause: [cause], seenBy: [leader] });
}
/** Some ordinary thing at home that the leader knows of, or that nobody keeps from them. */
function innocent(news: FactId, c: C): FactId | null {
  const about = c.s.about[seatOfLeader(c)] ?? [], held = new Set<FactId>([news, ...c.mine.held.map((x) => x.news)]);
  for (let i = about.length - 1; i >= 0; i--) {
    const f = c.s.facts[about[i] as FactId];
    if (f && !held.has(f.id) && !['sign', 'held', 'told', 'told-late', 'wake'].includes(f.kind) && !f.cause.some((x) => held.has(x))) return f.id;
  }
  return null;
}
/** Whoever brought it was sent away and has not gone. */
/** In the first night they are somewhere in the town and not at the door. */
export const stillThere = (d: Demand, c: C): boolean => !!d.who && isOpen(d) && !isNight(d) && c.s.facts[d.id]?.act?.venue !== 'letter' && !onRoad(d.who, c.s) && whereIs(d.who, c.s) === seatOfLeader(c);
/** The doorkeeper says it at last. Both signs have been there before, even if the telling comes early. The number is that of the fact in this outcome. */
function tells(x: Held, c: C, o: Out): number {
  const { news } = x, d = c.mine.demands.find((y) => y.id === news), leader = boss(c), { now } = c.s.slices.time;
  for (let n = x.signs.length; n < 2; n++) doorSign(news, n + 1, { ...c, mine: { ...c.mine, held: [{ ...x, signs: [] }] } }, o);
  c.mine.held = c.mine.held.filter((h) => h !== x);
  if (d) stand([d], c);
  return fact(o, c, 'told-late', { where: whereIs(leader, c.s), by: x.by, who: [leader], data: { news, heldFor: now - x.since }, because: x.because, cause: [news, ...x.signs], seenBy: [leader, x.by] });
}
export function tell(news: FactId, c: C, o: Out, inPerson = false): void {
  const x = c.mine.held.find((h) => h.news === news), f = c.s.facts[news];
  if (!x || !alive(boss(c), c.s)) return;
  // Whoever has to go in with it on that day takes along whoever waits for company.
  if (inPerson && f && atHome(c) && !c.mine.meeting && x.by === keeper(c)) letIn(f, x.by, x.because, c, o);
  else wake([news], x.by, x.because, c, o, [tells(x, c, o)]);
}
/** Asked face to face and alone, whoever keeps the door says everything they hold. */
export function askedAlone(f: Fact, c: C, o: Out): void {
  if (f.kind !== 'asked' || f.by !== boss(c) || !f.act || f.act.venue === 'letter' || f.act.venue === 'hall') return;
  if (f.seenBy.some((x) => x !== f.by && !f.act?.to.includes(x))) return;
  for (const x of [...c.mine.held]) if (f.act.to.includes(x.by)) tell(x.news, c, o);
}
/** Somebody else keeps the door now, and takes over what was held. They would perhaps not have held it. */
export function handOver(c: C, o: Out): void {
  const by = keeper(c);
  if (!by) return;
  for (const x of [...c.mine.held]) {
    if (x.by === by || whereIs(x.by, c.s) === seatOfLeader(c) && c.s.slices.court.doorkeeper === x.by && alive(x.by, c.s)) continue;
    x.by = by;
    const h = c.ask.court.knows(by, x.news, c.s);
    if (h && c.ask.mind.wake(by, h, c.mine.standing, c.s).wake) tell(x.news, c, o);
  }
}
/** The leader is free again, or back at home: everything that came meanwhile is thought about once more. */
export function again(c: C, o: Out): void {
  const by = keeper(c), { now } = c.s.slices.time;
  if (!atHome(c)) return;
  if (nobody(c)) { const [first] = kept(c); if (first) letIn(c.s.facts[first.id] as Fact, null, undefined, c, o); }
  if (!by) return;
  for (const d of c.mine.demands.filter((x) => isOpen(x) && x.closes > now)) {
    const f = c.s.facts[d.id], h = aware(by, d, c);
    if (!f || !h || said(f.id, c) || c.mine.held.some((y) => y.news === f.id) || (c.s.slices.time.gear === 'run' && now < keptUntil(d, by, c) && kept(c).length === 1)) continue;
    decide(f, h, by, d, c, o);
    if (c.mine.meeting) return;
  }
  pass(c, o);
}
