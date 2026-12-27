/**
 * The clock. Whatever is next on the calendar happens, everybody hears of it, and what that sets off begins, all in one minute.
 * Control returns to the leader only between two minutes. The rules stand in time-and-trouble.md, section 2.
 */
import type {
  Act, Body, Due, Fact, FactId, Heard, LineKey, Minute, NewFact, Outcome, PersonId, PlaceId, Played, Queued, Ref, SliceName, State, View,
} from '@holds/contracts';
import {
  clockOf, DAWN, DAY, dayOf, FIRST_DAY_OVER, FIELD_BREATH, isMidwinter, isNight, morning, nextWatch, WATCH, WEEK, YEAR,
} from './calendar.ts';
import { diceOf } from './dice.ts';
import { asSaid, find } from './forms.ts';
import { forget } from './forget.ts';
import { isSo } from './goals.ts';
import { alive, base, headOf, isBriefing, isOver, leaderOf, mayWhenTaken, meetingOf, openDemands, thereIn } from './look.ts';
import { same } from './plain.ts';
import { arrival, askedBy, needsWalk, paceOf, price, priceHere, work, type Price } from './prices.ts';
import type { Rules } from './rules.ts';
import { bodyAt, isBedtime } from './time.ts';
import { viewOf } from './view.ts';

/** So many facts in one minute can only be two systems answering each other for ever. */
const TOO_MANY = 20000;

/** Before what comes later in the same minute: the lane, who began earlier, the dice, the order in which they were written down. */
export const before = (a: Queued, b: Queued): number => a.at - b.at || a.lane - b.lane || a.began - b.began || a.tie - b.tie || a.seq - b.seq;

export function machine(r: Rules, s: State) {
  const t = s.slices.time, c = r.ctxOf(s), dice = diceOf(s.seed);
  const facts: Fact[] = [], news: { who: PersonId; news: Heard }[] = [], letters: Act[] = [], later: Act[] = [], freed = new Set<PersonId>();
  /** What the leader saw or was told since the commit, and whether somebody has called for them in this minute. */
  const happened: FactId[] = [];
  let woke = false, frees: Partial<Record<PersonId, number>> = {}, thisMinute = t.now, made = 0;

  // ---------------------------------------------------------------- the calendar

  function queue(at: Minute, lane: Queued['lane'], what: Queued['what'], who: PersonId | null): void {
    const tie = who ? dice.int(0, 999999, 'tie', String(at), who) : 0;
    const item: Queued = { at: Math.max(at, t.now), lane, began: t.now, tie, seq: t.seq++, what };
    let low = 0, high = t.queue.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (before(t.queue[mid]!, item) <= 0) low = mid + 1; else high = mid;
    }
    t.queue.splice(low, 0, item);
  }
  function queueDue(due: Due): void {
    const { what } = due;
    const lane = what.startsWith('sky.') || what.startsWith('body.') ? 0 : what.startsWith('arrive.') ? 1 : what.startsWith('door.') ? 4 : 3;
    queue(due.at, lane, { due }, due.act?.by ?? null);
  }
  const queueEnd = (at: Minute, act: Act): void => queue(at, act.verb === 'go' ? 1 : 2, { ends: act }, act.by);
  const own = (at: Minute, what: string, act?: Act): void => queueDue({ at, to: 'time', what, data: null, ...(act ? { act } : {}) });
  /** Everybody knows when a watch changes. Without these the calendar could run empty. */
  const mark = (): void => own(nextWatch(t.now), 'sky.watch');

  // ---------------------------------------------------------------- facts and news

  function keep<K extends SliceName>(name: K, o: Outcome<K> | null): void {
    if (!o) return;
    if (o.mine !== s.slices[name]) s.slices[name] = o.mine;
    for (const d of o.dues) queueDue(d);
    add(o.facts);
    if (o.told) news.push(...o.told);
    if (o.carried) letters.push(...o.carried);
    later.push(...o.acts);
  }
  /** Facts get their ids in the order in which they were made. A number among the causes is the place of another fact in the same answer. */
  function add(list: readonly NewFact[]): Fact[] {
    if (list.length === 0) return [];
    const ids = list.map((): FactId => `f:${t.seq++}`);
    const whole = list.map((n, i) => ({ ...n, id: ids[i]!, cause: n.cause.map((x) => (typeof x === 'string' ? x : ids[x]!)) }) as Fact);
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
      } else {
        facts.length = 0;
        news.length = 0;
        i = 0;
        n = 0;
        if (letters.length > 0) for (const a of letters.splice(0)) answer(a, true);
        else if (later.length > 0) for (const a of later.splice(0)) begin(a);
        else {
          const next = [...freed].filter((who) => { const b = t.bodies[who]; return b && !b.doing && b.then.length > 0; });
          freed.clear();
          for (const who of next) begin(t.bodies[who]!.then.shift()!);
          if (next.length === 0) return;
        }
      }
    }
  }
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
  function begin(a: Act, paid: Price | null = null): boolean {
    const who = a.by, leader = who === leaderOf(s);
    if (!s.slices.court.people[who] || (!alive(who, s) && !(leader && isOver(s)))) return cannot(a, 'cannot.dead');
    const body = (t.bodies[who] ??= bodyAt(s.slices.court.people[who]!.home));
    if (s.slices.war.taken[who] && !mayWhenTaken(a.verb)) return cannot(a, 'cannot.taken');
    if (!leader && headOf(who, s)) {
      const found = find(r, s, a);
      if ('why' in found) return cannot(a, found.why);
    }
    const q = askedBy(a), walks = needsWalk(q, body.at), costs = paid ?? price(q, t.now, r.ask, s);
    if (!costs) return cannot(a, walks ? 'cannot.no-way' : 'cannot.not-here');

    if (!leader) {
      if (costs.minutes === 0) {
        frees[who] = (frees[who] ?? 0) + 1;
        if (frees[who] > 3) { own(t.now + 1, 'act.begin', a); return true; }
      } else if (costs.minutes >= WATCH && isNight(t.now) && t.now >= DAWN && !DAY_AND_NIGHT.includes(a.say?.aim ?? '')) {
        own(morning(t.now), 'act.begin', a);
        return true;
      }
    }
    if (costs.minutes === 0 && a.verb !== 'wait' && !walks) {
      if (a.verb === 'go' && typeof body.at === 'string') body.at = a.at;
      queueEnd(t.now, a);
      return true;
    }
    if (body.doing) {
      if (answersOrder(a)) {
        body.then = [];
        if (body.doing.act.verb === 'wait' || typeof body.at !== 'string') stop(body);
      }
      if (body.doing) {
        if (body.then.length >= 3) return cannot(a, 'cannot.too-much');
        body.then.push(a);
        return true;
      }
    }
    for (const p of a.verb === 'go' ? (a.say?.means.people ?? []) : []) if (p !== who && walks) later.push(along(p, a));
    return walks ? walk(a, body) : settleTo(a, body, paid);
  }
  const answersOrder = (a: Act): boolean => (a.cause ?? []).some((id) => { const f = s.facts[id]; return f?.kind === 'order.given' && f.at === t.now; });
  const along = (who: PersonId, a: Act): Act => ({ ...a, by: who, to: [], say: null, give: [], want: [] });
  function stop(body: Body): void {
    const act = body.doing?.act;
    body.doing = null;
    if (act) t.queue = t.queue.filter((q) => !same('ends' in q.what ? q.what.ends : q.what.due.to === 'time' ? q.what.due.act : null, act));
  }

  /** One link of the way at a time, so somebody on a journey is seen at every place they pass. */
  function walk(a: Act, body: Body): boolean {
    const goal = body.doing?.turned && body.doing.back ? body.doing.back : base(a.at);
    const from = body.at, q = askedBy(a), pace = body.doing?.turned && a.say?.about?.startsWith('s:') ? 'cart' : paceOf(q);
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
    body.doing = { ...(body.doing ?? {}), act: a, began, ends };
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
      for (const p of a.say.means.people) if (p !== a.by) later.push({ ...along(p, a), at: body.doing.back });
      walk(a, body);
      return;
    }
    settleTo(a, body);
  }
  /** Everybody there sees somebody come and go. Only the leader, at home, is told of it at the door. */
  function whoSees(here: PlaceId, a: Act): PersonId[] {
    const me = leaderOf(s), home = headOf(me, s)?.seat === here && a.by !== me && !a.say?.means.people.includes(me);
    const list = thereIn(here, s).filter((p) => !(home && p === me));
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
    const costs = paid ?? priceHere(q, now, r.ask, s);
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
    if (week) { /* It goes by like any other week, nights and all. */ }
    else if (leader && costs.takesWatch && !meeting) works(now + costs.minutes);
    if (a.verb === 'see' && !meeting) {
      doing(costs.minutes);
      if (evening) body.doing!.evening = true;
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
    } else if (item.what.due.to === 'time') mine(item.what.due);
    else {
      const { due } = item.what, part = r.each.find((p) => p.name === due.to)!;
      keep(part.name, part.due(due, c));
    }
    settle();
  }
  /** Whatever is due in this minute. */
  function thisVeryMinute(): void { while (t.queue[0] && t.queue[0].at <= t.now) handle(t.queue.shift()!); }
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
    if (d.what === 'act.begin' && a) begin(a);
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

  /** Between two minutes. What was interrupted keeps the time it had left. */
  function pass(to: Minute): void {
    const step = to - t.now, body = t.bodies[leaderOf(s)];
    if (body?.paused && step > 0) {
      if (body.paused.act.verb === 'see') body.paused.left = Math.max(0, body.paused.left - step);
    }
    // Somebody who stands still on the road gets no nearer to where they were going.
    if (body && typeof body.at !== 'string' && body.doing?.act.verb !== 'go') body.at = { road: body.at.road, left: body.at.left + step, due: body.at.due + step };
    t.now = to;
    if (thisMinute !== to) { thisMinute = to; frees = {}; made = 0; }
  }
  function pause(body: Body): void {
    if (!body.doing) return;
    const { act, ends } = body.doing;
    stop(body);
    body.paused = { act, left: Math.max(0, ends - t.now) };
    if (act.verb !== 'see' || !meetingOf(act.by, s)) breaksOff();
  }
  function goOn(body: Body): void {
    const { act, left } = body.paused!;
    body.paused = null;
    body.doing = { act, began: t.now, ends: t.now + left };
    if (act.verb !== 'wait' && left < 2 * WATCH) works(t.now + left);
    if (act.verb === 'wait' || (act.verb === 'see' && typeof body.at === 'string')) return;
    if (typeof body.at !== 'string') own(body.at.due, 'arrive.link', act);
    else queueEnd(t.now + left, act);
  }
  /** A wait is over when its minute has come, when what was waited for is known, on the morning of a day that has a date in it, and at midwinter. */
  function isDone(a: Act, began: Minute): boolean {
    if (typeof a.until === 'number' && t.now >= a.until) return true;
    if (a.until !== null && typeof a.until !== 'number' && isSo(a.until, leaderOf(s), s)) return true;
    if (clockOf(t.now) !== 360 || t.now <= began || isOver(s)) return false;
    if (isMidwinter(t.now) || openDemands(s).some((d) => isLastMorning(d.told ?? d.closes, d.at))) return true;
    const { vows, people } = s.slices.court, me = leaderOf(s);
    for (const id in vows) {
      const v = vows[id as keyof typeof vows]!, { about } = v.words;
      if (v.state !== 'open' || v.by !== me || v.due === null) continue;
      if (isLastMorning(v.due, about?.startsWith('l:') ? (about as PlaceId) : people[v.to[0] ?? me]?.home ?? null)) return true;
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
    const who = leaderOf(s), body = t.bodies[who];
    if (!body) throw new Error('The leader has no body. Court makes the leader in the deal.');
    const over = (act: Act): Played => ({ state: s, happened, act });
    let act: Act = { ...wish, by: who };
    // Who hears it and what was left open are written into an act by its form. So the same words are the same act, with or without them.
    const old = body.paused?.act, resumed = old !== undefined && same(bare(old), bare(act));
    let paid: Price | null = null;
    if (resumed) act = old;
    else {
      const found = find(r, s, act);
      if ('why' in found) { cannot(act, found.why); settle(); return over(act); }
      act = asSaid(found.form, act);
      paid = found.paid(isBriefing(act));
    }
    const talk = meetingOf(who, s);
    let visit = talk?.opened === true;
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

    for (;;) {
      const doing = body.doing, end = doing && (doing.act.verb === 'wait' || doing.act.verb === 'see') ? doing.ends : null;
      const first = t.queue[0]?.at ?? t.now + DAY, next = end === null ? first : Math.min(first, end);
      if (next > t.now) {
        if (woke && !inBreath(body) && !isOver(s)) break;
        woke = false;
        pass(next);
      }
      t.gear = gearNow(s, dates);
      const quiet = t.queue.every((q, n) => q.at > t.now || (n === 0 && 'due' in q.what && q.what.due.what === 'sky.watch'));
      thisVeryMinute();
      if (!quiet) dates = datesOf(s);
      t.gear = gearNow(s, dates);

      const meeting = meetingOf(who, s);
      visit ||= meeting?.opened === true;
      if (body.doing?.act.verb === 'see' && !meeting && body.doing.ends <= t.now) finish(who, body);
      if (body.doing?.act.verb === 'wait' && (body.doing.ends <= t.now || isDone(body.doing.act, body.doing.began))) finish(who, body);
      // When they have gone, the rest of the watch belongs to that visit.
      if (visit && !body.doing && !meeting && body.paused?.act.verb === 'see') {
        visit = false;
        if (body.paused.left > 0) goOn(body); else body.paused = null;
      }
      if (!alive(who, s) && !isOver(s)) break;
      if (body.doing?.act.verb === 'see' && meeting) break;
      if (woke && !inBreath(body) && !isOver(s)) break;
      if (!body.doing) {
        const owes = t.night?.owes ?? 0;
        if (owes === 0 || !isBedtime(t.now) || meeting || woke || isOver(s) || !alive(who, s)) break;
        const until = Math.min(t.now + owes, t.now - clockOf(t.now) + 1080);
        body.doing = { act: { ...rest(who), until }, began: t.now, ends: until };
      }
      if (clockOf(t.now) === 360 && (!isOver(s) || dayOf(t.now) % 90 === 0) && (yield watched ? viewOf(r, s, who) : null) && act.verb === 'wait') {
        body.doing = null;
        return over({ ...act, until: t.now });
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
const inBreath = (body: Body): boolean => !!body.doing && body.doing.ends - body.doing.began <= FIELD_BREATH;

/** The places, people and powers a fact names. */
function namesIn(f: Fact): Set<Ref> {
  const found = new Set<Ref>();
  const take = (x: unknown): void => {
    if (typeof x !== 'string' || !/^[plw]:/.test(x)) return;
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
    if (v.state === 'open' && v.due !== null && v.by !== me && v.asked === undefined && v.to.includes(me) && people[v.by]?.home !== home) dates.push(v.due);
  }
  return dates;
}
/** How fast time may go. It follows from the state alone, so nobody has to remember it. `dates` saves work if they are known already. */
export function gearNow(s: State, dates = datesOf(s)): State['slices']['time']['gear'] {
  const { now, bodies } = s.slices.time, { war } = s.slices, me = leaderOf(s), body = bodies[me];
  if (s.slices.affairs.meeting || war.field?.standards.some((x) => x.who === me)) return 'breath';
  if (now < FIRST_DAY_OVER || s.slices.affairs.waiting.some((x) => x.since > now - WATCH)) return 'watch';
  if (body && typeof body.at !== 'string' && (body.doing?.act.say?.means.bands.length ?? 0) > 0) return 'watch';
  if (dates.filter((x) => x >= now && x <= now + 3 * DAY).length > 1) return 'watch';
  const here = typeof body?.at === 'string' ? base(body.at) : null;
  if (war.sieges.some((x) => x.at === here)) return 'watch';
  const heard = s.slices.court.heard[me] ?? [], power = headOf(me, s)?.id ?? null;
  for (let n = heard.length - 1; n >= 0 && heard[n]!.at > now - 3 * DAY; n--) {
    const h = heard[n]!, f = s.facts[h.fact];
    if (f?.kind === 'place.left' && f.data.from !== null && f.data.from === power) return 'watch';
    // Whoever stood in sight of this place yesterday and has not been seen since is no longer in sight.
    if (f?.kind === 'enemy-in-sight' && f.where !== null && base(f.where) === here && h.at > now - DAY) return 'watch';
  }
  return 'run';
}
