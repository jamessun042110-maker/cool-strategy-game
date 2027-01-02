/**
 * The clock. Whatever is next on the calendar happens, everybody hears of it, and what that sets off begins, all in one minute.
 * Control returns to the leader only between two minutes. The rules stand in time-and-trouble.md, section 2.
 */
import type {
  Act, Body, Due, Fact, FactId, Heard, LineKey, Minute, NewFact, Outcome, PersonId, PlaceId, Played, Queued, Ref, SliceName, State, Underway, View,
} from '@holds/contracts';
import {
  clockOf, DAY, dayOf, FIELD_BREATH, firstDayOver, firstMorning, isMidwinter, isNight, morning, nextWatch, WATCH, WEEK, YEAR,
} from './calendar.ts';
import { diceOf } from './dice.ts';
import { asSaid, find } from './forms.ts';
import { forget } from './forget.ts';
import { isSo } from './goals.ts';
import { alive, base, headOf, homeOf, inBattle, inField, isOver, leaderOf, mayWhenTaken, meetingOf, openDemands, openedAt, thereIn } from './look.ts';
import { copy, same } from './plain.ts';
import { arrival, askedBy, needsWalk, onArrival, paceOf, price, work, type Pace, type Price } from './prices.ts';
import type { Rules } from './rules.ts';
import { bodyAt, isBedtime } from './time.ts';
import { viewOf } from './view.ts';

/** So many facts, or things on the calendar, in one minute can only be two systems answering each other for ever. */
const TOO_MANY = 20000;

/** Before what comes later in the same minute: the lane, who began earlier, the dice, the order in which they were written down. */
export const before = (a: Queued, b: Queued): number => a.at - b.at || a.lane - b.lane || a.began - b.began || a.tie - b.tie || a.seq - b.seq;

export function machine(r: Rules, s: State) {
  const t = s.slices.time, c = r.ctxOf(s), dice = diceOf(s.seed);
  const facts: Fact[] = [], news: { who: PersonId; news: Heard }[] = [], letters: Act[] = [], later: { act: Act; planned: boolean }[] = [], freed = new Set<PersonId>();
  /** What the leader saw or was told since the commit, and whether somebody has called for them in this minute. */
  const happened: FactId[] = [];
  let woke = false, frees: Partial<Record<PersonId, number>> = {}, thisMinute = t.now, made = 0, handled = 0;
  /** Whoever goes along with somebody leaves when they do, by night too. */
  const led = new Map<Act, Pace>(), hauled = new Set<Act>();

  // ---------------------------------------------------------------- the calendar

  function queue(at: Minute, lane: Queued['lane'], what: Queued['what'], who: PersonId | null, began = t.now): void {
    const tie = who ? dice.int(0, 999999, 'tie', String(at), who) : 0;
    const item: Queued = { at: Math.max(at, t.now), lane, began, tie, seq: t.seq++, what };
    let low = 0, high = t.queue.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (before(t.queue[mid]!, item) <= 0) low = mid + 1; else high = mid;
    }
    t.queue.splice(low, 0, item);
  }
  function queueDue(due: Due): void {
    const { what, act } = due;
    const lane = what.startsWith('sky.') || what.startsWith('body.') ? 0 : what.startsWith('arrive.') ? 1 : what.startsWith('door.') ? 4 : 3;
    // Every link of a journey counts from the minute in which it began.
    queue(due.at, lane, { due }, act?.by ?? null, (what === 'arrive.link' && act && t.bodies[act.by]?.doing?.began) || t.now);
  }
  const queueEnd = (at: Minute, act: Act): void => queue(at, act.verb === 'go' ? 1 : 2, { ends: act }, act.by);
  const own = (at: Minute, what: string, act?: Act): void => queueDue({ at, to: 'time', what, data: null, ...(act ? { act } : {}) });
  /** Everybody knows when a watch changes. Without these the calendar could run empty. */
  const mark = (): void => own(nextWatch(t.now), 'sky.watch');

  // ---------------------------------------------------------------- facts and news

  function keep<K extends SliceName>(name: K, o: Outcome<K> | null): void {
    if (!o) return;
    if (o.mine !== s.slices[name]) s.slices[name] = o.mine;
    for (const d of o.dues) queueDue(copy(d));
    add(o.facts);
    if (o.told) news.push(...o.told);
    if (o.carried) letters.push(...copy(o.carried));
    if (o.cast && o.cast.length > 0) {
      if (!r.sys.court.cast) throw new Error(`${name} asks for people, and nobody makes them.`);
      keep('court', r.sys.court.cast(copy(o.cast), c.court));
      for (const { id } of o.cast) { const p = s.slices.court.people[id]; if (p && p.dead === null) t.bodies[id] ??= bodyAt(p.home); }
    }
    for (const act of o.acts) later.push({ act: copy(act), planned: name === 'rivals' });
  }
  /**
   * Facts get their ids in the order in which they were made. A number among the causes is the place of another fact in the same answer. They are
   * copies, so what a system still holds in its hands never changes something that has happened.
   */
  function add(list: readonly NewFact[]): Fact[] {
    if (list.length === 0) return [];
    const ids = list.map((): FactId => `f:${t.seq++}`);
    const whole = list.map((n, i) => {
      const cause = n.cause.map((x) => (typeof x === 'string' ? x : ids[x]));
      if (cause.includes(undefined)) throw new Error(`"${n.kind}" names a cause that is not in its answer.`);
      return copy({ ...n, id: ids[i]!, cause }) as Fact;
    });
    facts.push(...whole);
    made += whole.length;
    if (made > TOO_MANY) throw new Error(`Minute ${t.now} never ends. The last fact was "${whole.at(-1)!.kind}".`);
    return whole;
  }
  function store(f: Fact): void {
    s.facts[f.id] = f;
    for (const ref of namesIn(f)) (s.about[ref] ??= []).push(f.id);
    if (f.kind === 'wake') woke = true;
  }

  /** Facts are finished before the news of them, and both before anybody acts on them. */
  function settle(): void {
    for (let i = 0, n = 0; ;) {
      if (i < facts.length) {
        const f = facts[i++]!;
        store(f);
        for (const part of r.each) keep(part.name, part.hear(f, c));
      } else if (n < news.length) {
        const { who, news: h } = news[n++]!;
        if (who === leaderOf(s) && !happened.includes(h.fact)) happened.push(h.fact);
        for (const part of r.each) keep(part.name, part.news(who, h, c));
        if (n > TOO_MANY) throw new Error(`Minute ${t.now} never ends. The last news was "${s.facts[h.fact]?.kind}", for ${who}.`);
      } else {
        facts.length = 0;
        news.length = 0;
        i = 0;
        n = 0;
        if (letters.length > 0) for (const a of letters.splice(0)) answer(a, true);
        else if (later.length > 0) for (const { act, planned } of later.splice(0)) begin(act, null, planned);
        else {
          // Whoever has put something off does that first.
          const next = [...freed].filter((who) => { const b = t.bodies[who]; return b && !b.doing && b.then.length > 0 && !t.queue.some((q) => putOff(q)?.by === who); });
          freed.clear();
          for (const who of next) if (!begin(t.bodies[who]!.then.shift()!, null, false, true)) freed.add(who);
          if (next.length === 0) return;
        }
      }
    }
  }
  const putOff = (q: Queued): Act | null => ('due' in q.what && (q.what.due.what === 'act.begin' || q.what.due.what === 'act.morning') && q.what.due.act) || null;
  /** Something could not be done, and here is why. Whoever wanted it knows it at once. */
  function cannot(a: Act, line: LineKey): false {
    add([{
      kind: 'cannot', at: t.now, where: placeNow(a.by), by: a.by, who: a.to, act: a, data: null, charges: [],
      because: [{ kind: 'cannot', weight: 0, fact: null, fn: null, line }], cause: a.cause ?? [], seenBy: [a.by],
    }]);
    return false;
  }
  const placeNow = (who: PersonId): PlaceId | null => { const at = t.bodies[who]?.at; return typeof at === 'string' ? at : null; };

  // ---------------------------------------------------------------- beginning, going, working

  /** False if it could not be begun. `paid` is the price in the form, which the leader has seen. Everybody else pays by the same table. */
  function begin(a: Act, paid: Price | null = null, planned = false, next = false): boolean {
    const who = a.by, leader = who === leaderOf(s), past = leader && isOver(s), pace = led.get(a), alongside = led.delete(a);
    if (!s.slices.court.people[who] || (!alive(who, s) && !past)) return cannot(a, 'cannot.dead');
    const body = (t.bodies[who] ??= bodyAt(s.slices.court.people[who]!.home));
    const dragged = hauled.delete(a);
    if (s.slices.war.taken[who] && !past && !mayWhenTaken(a.verb) && !dragged) return cannot(a, 'cannot.taken');
    // What a ruler plans has to be open to them, as it would be to the player. What an affair or an order makes of them is like the act of anybody else.
    if (planned && !leader && headOf(who, s)) {
      const found = find(r, s, a.verb === 'go' ? deedOf(a) : a);
      if ('why' in found) return cannot(a, found.why);
    }
    const q = askedBy(a), walks = !past && needsWalk(q, body.at), costs = paid ?? price(q, t.now, r.ask, s);
    if (!costs) return cannot(a, walks ? 'cannot.no-way' : 'cannot.not-here');

    if (!leader) {
      if (a.verb === 'go' && (walks || costs.minutes > 0 || a.say?.aim === 'come-back') && answersOrder(a)) obey(a, body);
      if (costs.minutes === 0) {
        frees[who] = (frees[who] ?? 0) + 1;
        if (frees[who] > 3) { own(t.now + 1, 'act.begin', a); return true; }
      } else if (costs.minutes >= WATCH && isNight(t.now) && t.now >= firstMorning(openedAt(s)) && !alongside && typeof body.at === 'string' && !DAY_AND_NIGHT.includes(a.say?.aim ?? '')) {
        own(morning(t.now), 'act.morning', a);
        return true;
      }
    }
    if (costs.minutes === 0 && !costs.takesWatch && a.verb !== 'wait' && !walks) {
      if (a.verb === 'go' && typeof body.at === 'string') body.at = a.at;
      queueEnd(t.now, a);
      return true;
    }
    // Whoever is led away waits no longer, and whoever goes along does not sit their wait out first.
    if (dragged) body.then = [];
    if (dragged || (alongside && body.doing?.act.verb === 'wait')) stop(body);
    // What somebody has put off comes before anything new.
    if (body.doing || (!next && !leader && body.then.length > 0)) {
      if (body.then.length >= 3) return cannot(a, 'cannot.too-much');
      body.then.push(a);
      if (!body.doing) freed.add(who);
      return true;
    }
    for (const p of a.verb === 'go' ? (a.say?.means.people ?? []) : []) if (p !== who && walks) {
      // Whoever goes along leaves together with the one who leads, or stays at their work.
      const act = along(p, a, paceOf(q)), other = t.bodies[p];
      if (typeof body.at === 'string' && other && typeof other.at === 'string' && base(other.at) === base(body.at) && ((other.doing && other.doing.act.verb !== 'wait') || other.then.length > 0)) cannot(act, 'cannot.too-much');
      else later.push({ act, planned: false });
    }
    if (!walks) return settleTo(a, body, costs);
    return walk(a, body, { ...(costs.week ? { week: true } : {}), ...(costs.evening ? { evening: true } : {}), ...(pace && pace !== 'rider' ? { pace } : {}) });
  }
  /** A new order: the last one counts. What an older one has put off or still plans is over, and so is a journey, but not the work somebody is at. */
  function obey(a: Act, body: Body): void {
    const older = (x: Act): boolean => !(a.cause ?? []).some((id) => s.facts[id]?.kind === 'order.given' && (x.cause ?? []).includes(id));
    if (t.queue.some((q) => putOff(q)?.by === a.by)) t.queue = t.queue.filter((q) => { const x = putOff(q); return !(x?.by === a.by && x.verb === 'go' && older(x)); });
    body.then = body.then.filter((x) => !older(x));
    const now = body.doing?.act;
    if (!now || !older(now) || !(now.verb === 'wait' || typeof body.at !== 'string' || a.say?.aim === 'come-back')) return;
    stop(body);
    // Those who ride along turn round too.
    for (const p of now.verb === 'go' ? (now.say?.means.people ?? []) : []) {
      const other = t.bodies[p], act = other?.doing?.act;
      if (p === a.by || !other || act?.verb !== 'go' || act.say !== null || act.at !== now.at || !same(act.cause ?? null, now.cause ?? null)) continue;
      stop(other);
      later.push({ act: along(p, a, 'rider'), planned: false });
    }
  }
  const answersOrder = (a: Act): boolean => (a.cause ?? []).some((id) => { const f = s.facts[id]; return f?.kind === 'order.given' && f.at === t.now; });
  function along(who: PersonId, a: Act, pace: Pace, at = a.at): Act {
    const act: Act = { ...a, by: who, to: [], say: null, give: [], want: [], at }, held = s.slices.war.taken[who]?.by;
    led.set(act, pace);
    // Whoever is held goes where their guards take them.
    if (held && (headOf(a.by, s)?.id === held || a.say?.means.bands.some((b) => s.slices.war.bands[b]?.of === held))) hauled.add(act);
    return act;
  }
  function stop(body: Body): void {
    const act = body.doing?.act;
    body.doing = null;
    if (act) t.queue = t.queue.filter((q) => !same('ends' in q.what ? q.what.ends : q.what.due.to === 'time' ? q.what.due.act : null, act));
  }

  /** One link of the way at a time, so somebody on a journey is seen at every place they pass. */
  function walk(a: Act, body: Body, settled: Underway = {}): boolean {
    const goal = body.doing?.turned && body.doing.back ? body.doing.back : base(a.at);
    const from = body.at, q = askedBy(a), pace = body.doing?.pace ?? settled.pace ?? (body.doing?.turned && a.say?.about?.startsWith('s:') ? 'cart' : paceOf(q));
    const way = r.ask.land.travel(from, goal, pace, t.now, s);
    if (!way) {
      body.doing = null;
      if (typeof from !== 'string') body.at = from.road[0];
      return cannot(a, 'cannot.no-way');
    }
    const began = body.doing?.began ?? t.now, ends = arrival(began, t.now + way.minutes), next = way.via[0] ?? goal;
    const here = typeof from === 'string' ? base(from) : from.road[0] === next ? from.road[1] : from.road[0];
    const link = next === goal ? ends - t.now : r.ask.land.travel(from, next, pace, t.now, s)?.minutes ?? way.minutes;
    const whole = typeof from === 'string' ? link : (r.ask.land.travel(here, next, pace, t.now, s)?.minutes ?? link);
    body.at = { road: [here, next], left: t.now + link - Math.max(whole, link), due: t.now + link };
    body.doing = { ...settled, ...body.doing, act: a, began, ends };
    if (a.by === leaderOf(s) && ends - began <= 480) works(ends);
    if (a.say?.aim === 'bring' && !body.doing.back && typeof from === 'string') body.doing.back = base(from);
    add([{
      kind: 'set-out', at: t.now, where: typeof from === 'string' ? here : null, by: a.by, who: a.say?.means.people ?? [], act: a, data: { to: goal, due: ends },
      charges: [], cause: a.cause ?? [], seenBy: typeof from === 'string' ? whoSees(here, a) : [a.by],
    }]);
    own(t.now + link, 'arrive.link', a);
    return true;
  }
  function arrive(a: Act): void {
    const body = t.bodies[a.by];
    if (!body?.doing || typeof body.at === 'string') return;
    const from = body.at.road[0], here = body.at.road[1], goal = body.doing.turned && body.doing.back ? body.doing.back : base(a.at);
    body.at = here === base(a.at) && !body.doing.turned ? a.at : here;
    add([{
      kind: 'came', at: t.now, where: here, by: a.by, who: [], act: a, data: { from }, charges: [], cause: lastSetOut(a.by), seenBy: whoSees(here, a),
    }]);
    if (here !== goal) { walk(a, body); return; }
    // Whoever is to bring something has only fetched it by now. The work is the way home.
    if (a.say?.aim === 'bring' && !body.doing.turned && body.doing.back && body.doing.back !== here) {
      body.doing.turned = true;
      for (const p of a.say.means.people) if (p !== a.by) later.push({ act: along(p, a, a.say.about?.startsWith('s:') ? 'cart' : paceOf(askedBy(a)), body.doing.back), planned: false });
      walk(a, body);
      return;
    }
    settleTo(a, body);
  }
  /** Everybody there sees somebody come and go. Only the leader, at home, is told of it at the door. */
  function whoSees(here: PlaceId, a: Act): PersonId[] {
    const me = leaderOf(s), home = headOf(me, s)?.seat === here && s.slices.court.doorkeeper !== null && a.by !== me && !a.say?.means.people.includes(me);
    const there = thereIn(here, s), list = there.filter((p) => !(home && p === me && there.includes(s.slices.court.doorkeeper!)));
    return list.includes(a.by) ? list : [...list, a.by];
  }
  function lastSetOut(who: PersonId): FactId[] {
    const list = s.about[who] ?? [];
    for (let i = list.length - 1; i >= 0; i--) { const f = s.facts[list[i]!]; if (f?.kind === 'set-out' && f.by === who) return [f.id]; }
    return [];
  }

  /** Somebody is where the act happens, and does it. */
  function settleTo(a: Act, body: Body, paid: Price | null = null): boolean {
    const now = t.now, leader = a.by === leaderOf(s), q = askedBy(a);
    const costs = paid ?? onArrival(q, now, r.ask, s, body.doing);
    if (!costs) { body.doing = null; freed.add(a.by); return cannot(a, 'cannot.not-here'); }
    if (typeof body.at === 'string' && a.verb !== 'wait' && a.venue !== 'letter' && base(a.at) === base(body.at)) body.at = a.at;
    const doing = (minutes: Minute, act = a): void => { body.doing = { act, began: now, ends: now + minutes }; };
    if (a.verb === 'wait') {
      doing(typeof a.until === 'number' ? Math.max(0, a.until - now) : leader ? YEAR : WATCH);
      if (!leader) own(body.doing!.ends, 'body.free', a);
      return true;
    }
    const meeting = meetingOf(a.by, s);
    const { week, evening } = costs;
    if (week || evening) t.evening = now + WEEK;
    // A week goes by like any other, nights and all. By day even a few words keep the leader awake.
    if (leader && costs.takesWatch && !meeting?.opened && !week) works(now + costs.minutes);
    else if (leader && !costs.takesWatch && !isNight(now)) works(Math.min(now + costs.minutes, now - clockOf(now) + 1320));
    if (a.verb === 'see' && !meeting) {
      doing(costs.minutes);
      if (evening) body.doing!.evening = true;
      if (week) body.doing!.week = true;
      queueEnd(now, a);
      if (!leader) own(body.doing!.ends, 'body.free', a);
    } else if (leader && costs.takesWatch && meeting?.opened) {
      // The meeting has paid for it, and ends with it.
      body.doing = null;
      queueEnd(now, a);
      closeDoor();
    } else if (week) {
      // It is done this evening. The week goes to the ordinary work of the post, like any other week.
      queueEnd(now, a);
      doing(WEEK, { ...rest(a.by), at: a.at, until: now + WEEK });
    } else {
      const beside = a.say?.means.people.find((p) => p !== a.by) ?? null;
      doing(beside && a.verb === 'go' ? work(q, now, r.ask, s, beside) : costs.minutes);
      queueEnd(body.doing!.ends, a);
    }
    return true;
  }
  const rest = (who: PersonId): Act =>
    ({ by: who, verb: 'wait', to: [], venue: 'hall', at: placeNow(who) ?? 'l:nowhere', before: [], about: null, say: null, give: [], want: [], until: null });
  const closeDoor = (): void => queueDue({ at: t.now, to: 'affairs', what: 'door.close', data: null });

  // ---------------------------------------------------------------- one thing on the calendar

  function handle(item: Queued): void {
    if ('ends' in item.what) {
      const a = item.what.ends, body = t.bodies[a.by];
      if (body?.doing && body.doing.ends <= t.now && same(body.doing.act, a)) finish(a.by, body);
      if (alive(a.by, s) || (a.by === leaderOf(s) && isOver(s))) answer(a);
      if (body && !body.doing) freed.add(a.by);
    } else if (item.what.due.to === 'time') mine(item.what.due);
    else {
      const { due } = item.what, part = r.each.find((p) => p.name === due.to)!;
      keep(part.name, part.due(due, c));
    }
    settle();
  }
  /** Whatever is due in this minute. */
  function thisVeryMinute(): void {
    while (t.queue[0] && t.queue[0].at <= t.now) {
      const item = t.queue.shift()!, { what } = item;
      if (++handled > TOO_MANY) throw new Error(`Minute ${t.now} never ends. The last thing on the calendar was "${'due' in what ? `${what.due.what}" for ${what.due.to}` : `${what.ends.verb}" of ${what.ends.by}`}.`);
      handle(item);
    }
  }
  /** Exactly one system answers. A `go` with an aim is a sentence that has been carried out. A letter is Court's until it is `there`. */
  function answer(a: Act, there = false): void {
    const table = a.verb === 'go' && a.say ? 'aim' : 'act', court = r.each.find((p) => p.name === 'court')!;
    if (a.venue === 'letter' && !there && !r.sys.court.act?.[a.verb as keyof NonNullable<typeof r.sys.court.act>]) {
      const o = court.letter(a, c);
      if (o) { keep('court', o); return; }
    }
    for (const part of r.each) {
      const o = part[table](a, c);
      if (o) { keep(part.name, o); return; }
    }
    if (a.verb !== 'go' && a.verb !== 'wait') cannot(a, 'cannot.nobody-answers');
  }
  function mine(d: Due): void {
    const a = d.act, body = a && t.bodies[a.by];
    if (d.what === 'sky.watch') { mark(); watchChanges(); }
    if ((d.what === 'act.begin' || d.what === 'act.morning') && a && !begin(a, null, false, true)) freed.add(a.by);
    if (d.what === 'arrive.link' && a && body?.doing && same(body.doing.act, a)) arrive(a);
    if (d.what === 'body.free' && a && body?.doing && same(body.doing.act, a) && body.doing.ends <= t.now) finish(a.by, body);
  }
  function finish(who: PersonId, body: Body): void {
    body.doing = null;
    freed.add(who);
  }
  const nights = (): NonNullable<State['slices']['time']['night']> => (t.night ??= { worked: false, slept: 0, owes: 0, busy: 0 });
  /** The leader is at work until then, if nothing comes between. */
  const works = (until: Minute): void => { nights().busy = Math.max(nights().busy, until); };
  const breaksOff = (): void => { nights().busy = Math.min(nights().busy, t.now); };

  /** Nights, the first of them included, and midwinter. Only the leader works nights. */
  function watchChanges(): void {
    const night = nights(), clock = clockOf(t.now), worked = night.busy > t.now - WATCH;
    if (clock === 120) night.worked = worked;
    if (clock === 360) {
      if (worked || night.worked) { t.nightsAwake += 1; night.slept = 0; }
      else if (++night.slept >= 2) { t.nightsAwake = Math.max(0, t.nightsAwake - 1); night.slept = 0; }
      if (worked) night.owes = WATCH;
      if (t.nightsAwake >= 2) { night.owes = 3 * WATCH; t.nightsAwake = 0; }
      night.worked = false;
    }
    if (clock >= 600 && clock <= 1080 && !worked) night.owes = Math.max(0, night.owes - WATCH);
    if (clock === 1320) night.owes = 0;
    if (isMidwinter(t.now)) forget(s);
  }

  // ---------------------------------------------------------------- the leader's turn

  /** Between two minutes. */
  function pass(to: Minute): void {
    const step = to - t.now, body = t.bodies[leaderOf(s)];
    // A visit ends when it was going to, however long people talk.
    if (body?.paused?.act.verb === 'see' && typeof body.at === 'string') body.paused.left = Math.max(0, body.paused.left - step);
    // Somebody who stands still on the road gets no nearer to where they were going.
    if (body && typeof body.at !== 'string' && !(body.doing && needsWalk(askedBy(body.doing.act), body.at))) body.at = { road: body.at.road, left: body.at.left + step, due: body.at.due + step };
    t.now = to;
    if (thisMinute !== to) { thisMinute = to; frees = {}; made = 0; handled = 0; }
  }
  /** What is interrupted keeps the time it had left, and what was settled when it began. */
  function pause(body: Body): void {
    if (!body.doing) return;
    const { act, began, ends, ...settled } = body.doing;
    stop(body);
    body.paused = { act, left: Math.max(0, ends - t.now), gone: t.now - began, ...settled };
    if (act.verb !== 'see' || !meetingOf(act.by, s)) breaksOff();
  }
  function goOn(body: Body): void {
    const { act, left, gone = 0, ...settled } = body.paused!, waits = act.verb === 'wait';
    const ends = waits && typeof act.until === 'number' ? Math.max(t.now, act.until) : t.now + left;
    body.paused = null;
    // The minutes that have gone into it count, and those in which it stood still do not.
    body.doing = { ...settled, act, began: waits ? t.now : t.now - gone, ends };
    if (waits) return;
    if (gone + left <= 2 * WATCH) works(ends);
    if (typeof body.at !== 'string') own(body.at.due, 'arrive.link', act);
    else if (act.verb !== 'see') queueEnd(ends, act);
    // They have gone. What is left of a quiet week passes like any other, and a date ends it.
    else if (settled.week) body.doing = { act: { ...rest(act.by), at: act.at, until: ends }, began: t.now, ends };
  }
  /** A wait is over when its minute has come, when what was waited for is known, on the morning of a day that has a date in it, and at midwinter. */
  function isDone(a: Act, began: Minute): boolean {
    if (typeof a.until === 'number' && t.now >= a.until) return true;
    if (a.until !== null && typeof a.until !== 'number' && isSo(a.until, leaderOf(s), s)) return true;
    if (clockOf(t.now) !== 360 || t.now <= began || isOver(s)) return false;
    if (isMidwinter(t.now) || openDemands(s).some((d) => isLastMorning(d.told ?? d.closes, d.at))) return true;
    const { vows, people } = s.slices.court, me = leaderOf(s);
    for (const id in vows) {
      const v = vows[id as keyof typeof vows]!, { about, give, say } = v.words;
      if (v.state !== 'open' || v.by !== me || v.due === null || v.kind === 'forecast') continue;
      // Where they said they would come, then what it is about, then where whoever heard it lives.
      const goal = give.find((g) => g.that === 'comes' && g.who === me)?.what ?? null, place = [goal, about, say?.about ?? null].find((x) => x?.startsWith('l:'));
      if (isLastMorning(v.due, (place as PlaceId | undefined) ?? people[(goal?.startsWith('p:') ? (goal as PersonId) : v.to[0]) ?? me]?.home ?? null)) return true;
    }
    return false;
  }
  /** From here the leader can be there a watch before that minute, and tomorrow morning it is too late. */
  function isLastMorning(due: Minute, where: PlaceId | null): boolean {
    if (due < t.now + WATCH || due > t.now + YEAR) return false;
    const at = t.bodies[leaderOf(s)]!.at, near = where === null || (typeof at === 'string' && base(at) === base(where));
    const takes = (from: Minute): Minute | null => {
      if (near) return WATCH;
      const way = r.ask.land.travel(at, base(where), 'rider', from, s);
      return way && arrival(from, from + way.minutes) - from + WATCH;
    };
    const today = takes(t.now), tomorrow = takes(t.now + DAY);
    // Without a way there it ends on the day itself.
    if (today === null || tomorrow === null) return dayOf(due) === dayOf(t.now);
    return t.now + today <= due && t.now + DAY + tomorrow > due;
  }

  /** One act of the leader, and the world until it is done or somebody interrupts. */
  function* turn(wish: Act, watched: boolean): Generator<View | null, Played, boolean> {
    const who = leaderOf(s), body = t.bodies[who], from = t.now, talk = meetingOf(who, s);
    if (!body) throw new Error('The leader has no body. Court makes the leader in the deal.');
    // At midwinter, and in the years after the reign, some of what happened is forgotten again.
    const over = (act: Act): Played => ({ state: s, happened: happened.filter((id) => s.facts[id]), act });
    // What is played is what a save would hold.
    let act: Act = { ...copy(wish), by: who }, paid: Price | null = null;
    // Who hears it and what was left open are written into an act by its form. So the same words are the same act, with or without them.
    const old = talk ? undefined : body.paused?.act, resumed = old !== undefined && same(bare(old), bare(act));
    if (resumed) act = old;
    else {
      const found = find(r, s, act);
      if ('why' in found) { cannot(act, found.why); settle(); return over(act); }
      act = asSaid(found.form, act);
      paid = found.paid;
    }
    let visit = talk?.opened === true, asleep = false, shown = t.now;
    if (act.verb === 'wait' && talk) closeDoor();
    else if (resumed) goOn(body);
    else {
      if (!visit && body.paused && (act.verb === 'go' || act.verb === 'wait' || paid?.takesWatch)) { body.paused = null; breaksOff(); }
      const ok = begin(act, paid);
      settle();
      if (!ok) return over(act);
    }
    let dates = datesOf(s);
    t.gear = gearNow(s, dates);
    /** Whoever has worked the night lies down in the morning. Not in the minute in which they said something, and not over the accounts of midwinter. */
    const liesDown = (): boolean => {
      const owes = t.night?.owes ?? 0;
      if (owes === 0 || t.now === from || inField(who, s) || !isBedtime(t.now) || isMidwinter(t.now) || meetingOf(who, s) || woke || isOver(s) || !alive(who, s)) return false;
      const until = Math.min(t.now + owes, t.now - clockOf(t.now) + 1080);
      body.doing = { act: { ...rest(who), until }, began: t.now, ends: until };
      return (asleep = true);
    };

    const breathOf = (): string | null => (inField(who, s) ? `${s.slices.war.field!.breath} ${inBattle(who, s)}` : null);
    for (;;) {
      const doing = body.doing, end = doing && (doing.act.verb === 'wait' || doing.act.verb === 'see') ? doing.ends : null;
      const first = t.queue[0]?.at ?? t.now + DAY, next = end === null ? first : Math.min(first, end);
      if (next > t.now) {
        if (woke && !inBreath(body) && !isOver(s)) break;
        pass(next);
      }
      t.gear = gearNow(s, dates);
      const quiet = t.queue.every((q, n) => q.at > t.now || (n === 0 && 'due' in q.what && q.what.due.what === 'sky.watch'));
      const before = breathOf();
      thisVeryMinute();
      // In a field one breath passes at a time: whoever waits is asked again after each, and before the first.
      if (body.doing?.act.verb === 'wait' && breathOf() !== before && breathOf() !== null) finish(who, body);
      if (!quiet) dates = datesOf(s);
      t.gear = gearNow(s, dates);

      const meeting = meetingOf(who, s);
      visit ||= meeting?.opened === true;
      if (body.doing?.act.verb === 'see' && !meeting && body.doing.ends <= t.now) finish(who, body);
      if (body.doing?.act.verb === 'wait' && (body.doing.ends <= t.now || isDone(body.doing.act, body.doing.began))) finish(who, body);
      // When they have gone, the rest of the watch belongs to that visit. The rest of a week can be left like any wait.
      if (visit && !body.doing && !meeting && body.paused?.act.verb === 'see') {
        visit = false;
        if (body.paused.left > 0) goOn(body); else body.paused = null;
        const left = body.doing as Body['doing'];
        if (left?.act.verb === 'wait' && act.verb === 'wait' && typeof act.until === 'number') left.ends = Math.min(left.ends, Math.max(t.now, act.until));
      }
      if (!alive(who, s) && !isOver(s)) break;
      // Somebody sits down with the leader. To let one more in is a breath of the meeting that is open.
      if (body.doing?.act.verb === 'see' && meeting && !(talk && body.doing.act === act)) break;
      if (woke && !inBreath(body) && !isOver(s)) break;
      if (!body.doing && !liesDown()) break;
      if (clockOf(t.now) !== 360 || t.now === shown || (isOver(s) && dayOf(t.now) % 90 !== 0)) continue;
      shown = t.now;
      if ((yield watched ? copy(viewOf(r, s, who)) : null) && act.verb === 'wait' && !asleep && body.doing?.act.verb === 'wait') {
        // From here on it is the wait that named this minute, and everything goes as it would in a replay.
        act = { ...act, until: t.now };
        finish(who, body);
        if (!liesDown()) break;
      }
    }
    pause(body);
    settle();
    return over(act);
  }

  return { turn, store, add, facts, queueDue, own, mark, thisVeryMinute };
}

/** Guarding, chasing, fleeing and carrying word do not wait for the morning. */
const DAY_AND_NIGHT: readonly string[] = ['guard', 'chase', 'leave', 'send-word', 'come-back'];
const bare = (a: Act): Act => ({ ...a, before: [], say: a.say && { ...a.say, about: a.say.about ?? a.about, left: [] } });
/** Whoever is speaking finishes the sentence. Riding and waiting stop at once. */
const inBreath = ({ at, doing }: Body): boolean =>
  !!doing && doing.act.verb !== 'wait' && doing.act.verb !== 'go' && !(doing.act.verb === 'see' && typeof at !== 'string') && doing.ends - doing.began <= FIELD_BREATH;
/** What makes a journey possible: who, where to, what for, with which bands. The rest of the sentence comes from whoever asked for it. */
const deedOf = (a: Act): Act => ({
  ...a, about: null, give: [], want: [], until: null, say: a.say && {
    ...a.say, about: null, at: null, by: null, doNot: null, ifThen: null, tellMe: null, why: null, means: { stock: {}, bands: a.say.means.bands, people: [] },
  },
});

/** The places, people and powers a fact names. */
function namesIn(f: Fact): Set<Ref> {
  const found = new Set<Ref>();
  const take = (x: unknown): void => {
    if (typeof x !== 'string' || !/^[plwqcik]:/.test(x)) return;
    found.add(x as Ref);
    if (x.startsWith('l:') && x.includes('/')) found.add(base(x as PlaceId));
  };
  take(f.where);
  take(f.by);
  f.who.forEach(take);
  if (f.act) { take(f.act.by); f.act.to.forEach(take); take(f.act.about); take(f.act.say?.about); take(f.act.at); }
  if (f.data) for (const x of Object.values(f.data)) if (Array.isArray(x)) x.forEach(take); else take(x);
  return found;
}

/** Dates that others have set: what closes a demand, and what somebody outside the household gave their word for without being asked. */
function datesOf(s: State): Minute[] {
  const me = leaderOf(s), { people, vows } = s.slices.court, home = people[me]?.home, dates = openDemands(s).map((d) => d.told ?? d.closes);
  for (const id in vows) {
    const v = vows[id as keyof typeof vows]!;
    if (v.state === 'open' && v.due !== null && v.kind !== 'forecast' && v.by !== me && v.asked === undefined && v.to.includes(me) && people[v.by]?.home !== home) dates.push(v.due);
  }
  return dates;
}
/** How fast time may go. It follows from the state alone, so nobody has to remember it. `dates` saves work if they are known already. */
export function gearNow(s: State, dates = datesOf(s)): State['slices']['time']['gear'] {
  const { now, bodies } = s.slices.time, { war } = s.slices, me = leaderOf(s), body = bodies[me];
  if (s.slices.affairs.meeting || war.field?.standards.some((x) => x.who === me)) return 'breath';
  const here = typeof body?.at === 'string' ? base(body.at) : null;
  // Somebody who came to your door slows the clock, if you are there to hear of it.
  if (now < firstDayOver(openedAt(s)) || (here === homeOf(me, s) && s.slices.affairs.waiting.some((x) => x.since > now - WATCH))) return 'watch';
  if (body && typeof body.at !== 'string' && (body.doing?.act.say?.means.bands.length ?? 0) > 0) return 'watch';
  if (dates.filter((x) => x >= now && x <= now + 3 * DAY).length > 1) return 'watch';
  if (war.sieges.some((x) => x.at === here)) return 'watch';
  const heard = s.slices.court.heard[me] ?? [], power = headOf(me, s)?.id ?? null, ahead = body && typeof body.at !== 'string' ? body.at.road[1] : here;
  for (let n = heard.length - 1; n >= 0 && heard[n]!.at > now - 3 * DAY; n--) {
    const h = heard[n]!, f = s.facts[h.fact];
    if (f?.kind === 'place.left' && f.data.from !== null && f.data.from === power) return 'watch';
    // Whoever stood in sight of this place yesterday and has not been seen since is no longer in sight.
    if (f?.kind === 'enemy-in-sight' && f.where !== null && base(f.where) === ahead && h.at > now - DAY) return 'watch';
  }
  return 'run';
}
