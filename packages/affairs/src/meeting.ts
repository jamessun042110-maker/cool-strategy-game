/** Who sits before the leader, for how long, and how much patience they have left (time-and-trouble.md, sections 3 and 4). */
import type { Act, Fact, FactId, PersonId, PostId, Ref, Venue } from '@holds/contracts';
import { boss, isOpen, went } from './demand.ts';
import { again, atHome, comeForward, stillThere, tell } from './door.ts';
import { alive, base, type C, DAY, isPlace, onRoad, sort, whereIs } from './look.ts';
import { isNight, knocking, opensDoor, speaksUp } from './night.ts';
import { campCloses, campSees } from './camp/talk.ts';
import { jobsClose, jobsSee } from './night/jobs.ts';
import { nightOf, over } from './night/keep.ts';
import { next as comesNext, sees } from './night/shot.ts';
import { due, fact, type Out } from './out.ts';
import { present } from './step.ts';

/** `see`: a watch is kept open for whoever comes. `wait`: the leader waits in watches, and callers come in as well. */
export function openWatch(c: C): 'see' | 'wait' | null {
  const body = c.s.slices.time.bodies[boss(c)], a = body?.doing?.act ?? null, before = body?.paused?.act ?? null;
  if (c.mine.meeting || !atHome(c)) return null;
  if ((a?.verb === 'see' && a.to.length === 0) || (!a && before?.verb === 'see' && before.to.length === 0)) return callers(c) < 3 ? 'see' : null;
  const t = c.s.slices.time.now % DAY;
  return a?.verb === 'wait' && c.s.slices.time.gear === 'watch' && t >= 6 * 60 && t < 22 * 60 ? 'wait' : null;
}
/** How many have been let in since the watch was opened. */
function callers(c: C): number {
  const body = c.s.slices.time.bodies[boss(c)], since = body?.doing?.began ?? c.s.slices.time.now - 240;
  let n = 0;
  const ids = c.s.about[boss(c)] ?? [];
  for (let i = ids.length - 1; i >= 0; i--) { const f = c.s.facts[ids[i] as FactId]; if (!f || f.at < since) break; if (f.kind === 'met' && !f.act) n++; }
  return n;
}

/** Three breaths, more or fewer by what they came for, what they owe, how they carry themselves and how tired they are. */
export function patience(who: PersonId, venue: Venue, c: C, asked = false): number {
  const leader = boss(c), demand = c.mine.demands.some((d) => d.who === who && isOpen(d)), wait = c.mine.waiting.find((x) => x.who === who);
  const { letter } = c.ask.mind.manner(who, venue, c.s), owes = (c.s.slices.mind.stances[who] ?? []).some((x) => x.about === leader && x.owes.length > 0);
  const n = 3 + (demand || asked ? 1 : 0) + (owes ? 1 : 0) + (letter === 'N' ? 1 : 0) - (letter === 'D' ? 1 : 0)
    - (wait && c.s.slices.time.now - wait.since > DAY ? 1 : 0) - ((c.s.slices.mind.inner[who]?.load ?? 0) >= 4 ? 1 : 0);
  return Math.max(c.s.slices.time.now < DAY + 6 * 60 ? 4 : 2, Math.min(5, n));
}
/** Somebody here wants a post that nobody has. Then all of them stay long enough for a question each and the naming. */
const forPost = (who: PersonId[], c: C): boolean => who.some((x) => {
  const post = (r: Ref | null | undefined) => !!r && sort(r) === 'j' && c.s.slices.court.posts[r as PostId]?.who === null;
  return c.mine.demands.some((d) => d.who === x && isOpen(d) && post(d.about)) || Object.values(c.mine.open).some((a) => a.of === x && post(a.wish.what));
});

/** They come in. Whoever they are, what they came for is known from now on. */
export function enter(who: PersonId[], opened: boolean, c: C, o: Out, a: Act | null = null): void {
  const leader = boss(c), at = a?.at ?? c.s.slices.time.bodies[leader]?.at, venue: Venue = a?.venue ?? 'hall', { now } = c.s.slices.time;
  const here = who.filter((x) => x !== leader && alive(x, c.s));
  if (typeof at !== 'string' || here.length === 0) return;
  const m = c.mine.meeting;
  const room = [...new Set([...(m?.who ?? []), ...here])], least = forPost(room, c) ? 4 : 0;
  const left = Object.fromEntries(here.map((x) => [x, Math.max(least, patience(x, venue, c, a !== null && venue === 'table'))]));
  // Taken aside, out of sight of everybody who stood behind them.
  if (m && a?.venue === 'table' && m.venue === 'hall') { m.venue = 'table'; m.who = here; m.patience = left; delete m.behind; }
  else if (m) { m.who = room; for (const x of room) m.patience[x] = Math.max(least, left[x] ?? m.patience[x] ?? 2); }
  else c.mine.meeting = { venue, at, who: here, breath: 0, patience: left, said: [], opened };
  const news = c.mine.demands.filter((d) => isOpen(d) && ((d.who && here.includes(d.who) && whereIs(d.who, c.s) === base(at)) || d.at === at));
  c.mine.waiting = c.mine.waiting.filter((x) => !here.includes(x.who));
  fact(o, c, 'met', { where: at, by: leader, who: here, act: a, data: { evening: a !== null && c.s.slices.time.bodies[leader]?.doing?.evening === true }, charges: a ? c.ask.mind.charge(a, c.s) : [], cause: news.map((d) => d.id), seenBy: venue === 'hall' ? [leader, ...present(at, c), ...here] : [leader, ...here] });
  for (const d of news) { if (isNight(d) && isOpen(d) && a) speaksUp(d, c, o); went(d, c, o); }
  const ends = c.s.slices.time.bodies[leader]?.doing?.ends;
  if (!m && opened && a && ends && ends > now) due(o, ends, 'door.close', { since: now });
}

/** The verb `see`, for anybody. */
export function see(a: Act, c: C, o: Out): void {
  const leader = boss(c);
  if (a.by !== leader) {
    fact(o, c, 'met', { where: a.at, by: a.by, who: a.to, act: a, data: { evening: false }, charges: c.ask.mind.charge(a, c.s), cause: a.cause ?? [], seenBy: [a.by, ...a.to] });
    return;
  }
  const night = nightOf(c);
  if ((night && !over(night) && sees(a, night, o)) || jobsSee(a, c, o) || campSees(a, c, o)) return;
  if (knocking(c) && c.mine.meeting?.who.some((x) => a.to.includes(x))) { opensDoor(a, c, o); return; }
  if (a.to.length > 0) { enter(a.to, true, c, o, a); return; }
  fact(o, c, 'waited', { where: a.at, by: leader, act: a, data: null, cause: [], seenBy: [leader, ...present(a.at, c)] });
  // Whoever was turned away and still stands there says now what the doorkeeper did not.
  for (const x of [...c.mine.held]) if (c.mine.demands.some((d) => d.id === x.news && stillThere(d, c))) tell(x.news, c, o);
  comeForward(c);
  next(c, o);
}
/** The next caller, in order of arrival. */
function next(c: C, o: Out): void {
  if (openWatch(c) !== 'see' && !(c.s.slices.time.bodies[boss(c)]?.doing?.act.verb === 'see' && !c.mine.meeting)) return;
  const first = c.mine.waiting.find((x) => c.mine.demands.some((d) => d.id === x.about && d.who === x.who) && !onRoad(x.who, c.s));
  if (first && callers(c) < 3) enter([first.who], true, c, o);
}

/** It is over: they went, the watch is, or the leader has nothing more to say. */
export function close(c: C, o: Out, since?: number): void {
  const m = c.mine.meeting;
  if (!m || (since !== undefined && (c.s.facts[m.said[0] as FactId]?.at ?? since) !== since)) return;
  c.mine.meeting = null;
  campCloses(c); jobsClose(c);
  if (comesNext(m, c, o)) return;
  next(c, o);
  if (!c.mine.meeting) again(c, o);
}

const SPOKEN = new Set(['ask', 'tell', 'show', 'order', 'offer', 'promise', 'swear', 'threaten', 'refuse', 'appoint', 'dismiss', 'judge', 'name', 'share', 'call', 'yield', 'seat', 'see']);
const STRAIGHT = new Set(['promise', 'refuse', 'offer', 'swear', 'share', 'appoint', 'judge']);
/** Every breath the leader spends counts for everybody who sits there. */
export function breath(f: Fact, c: C, o: Out): void {
  const m = c.mine.meeting, leader = boss(c);
  if (!m) return;
  if (f.kind === 'met' && f.by === leader && m.said.length === 0) { m.said.push(f.id); return; }
  const inside = isPlace(f.where) && base(f.where) === base(m.at) && f.by !== null && (f.by === leader || m.who.includes(f.by));
  if (!inside || !f.act || !SPOKEN.has(f.act.verb) || f.act.venue === 'letter') return;
  const last = m.said.at(-1);
  m.said.push(f.id);
  if (f.by !== leader || f.act.by !== leader || f.kind === 'answered' || (last && m.said.length > 2 && c.s.facts[last]?.at === f.at && c.s.facts[last]?.by === leader)) return;
  m.breath++;
  // Whoever is spoken to, everybody in the room waits. Turning to somebody who is not part of it costs them double, and they have all seen it.
  const aside = f.act.to.length > 0 && !f.act.to.some((x) => m.who.includes(x));
  for (const who of m.who) {
    const to = f.act.to.includes(who), first = to && STRAIGHT.has(f.act.verb) && c.mine.demands.some((d) => d.who === who && !m.said.slice(0, -1).some((id) => { const x = c.s.facts[id]; return x?.by === leader && !!x.act?.to.includes(who) && STRAIGHT.has(x.act.verb); }));
    m.patience[who] = Math.max(0, (m.patience[who] ?? 2) - (first ? 0 : aside ? 2 : 1));
  }
  const gone = m.who.filter((x) => m.patience[x] === 0);
  if (gone.length === 0) return;
  m.who = m.who.filter((x) => !gone.includes(x));
  for (const x of gone) if (c.s.slices.court.people[x] && !c.ask.court.under(base(m.at), c.s).includes(x)) homeward(x, c, o);
  if (m.who.length === 0) due(o, c.s.slices.time.now, 'door.close', null);
}
function homeward(who: PersonId, c: C, o: Out): void {
  const home = c.s.slices.court.people[who]?.home;
  if (!home || whereIs(who, c.s) === base(home) || c.s.slices.time.bodies[who]?.doing) return;
  o.acts.push({ by: who, verb: 'go', to: [], venue: 'road', at: base(home), before: [], about: base(home), say: null, give: [], want: [], until: null, cause: c.mine.demands.filter((d) => d.who === who).slice(-1).map((d) => d.id) });
}
