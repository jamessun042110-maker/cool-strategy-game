/** The kernel's own system: where bodies are, going and waiting. The clock itself stands in run.ts. */
import type { Act, Aim, Body, Ctx, Form, NewFact, Outcome, PersonId, PlaceId, Slices, System, View } from '@holds/contracts';
import { clockOf, DAY, dateOf, isMidwinter, isWatchStart, morning, nextWatch, YEAR } from './calendar.ts';
import { alive, base, headOf, isOver, leaderOf, LOOKS, meetingOf, openDemands, openedAt, placeOf } from './look.ts';
import { byWork } from './prices.ts';

type C = Ctx<'time'>;
const nothing = (c: C): Outcome<'time'> => ({ mine: c.mine, facts: [], dues: [], acts: [] });
const GROUNDS = ['ox-red', 'woad', 'alder', 'plum'] as const;
/** What somebody who heads a power can go and do in person. The leader sees the first two everywhere, the others only at the head of a band. */
const WITH_A_BAND: readonly Aim[] = ['take', 'raid', 'burn', 'chase', 'escort', 'cross', 'hold', 'guard'];
const IN_PERSON: readonly Aim[] = [
  ...LOOKS, 'open', 'bring', 'win-over', 'feed', 'build', 'collect', 'settle', 'govern', 'marry', 'leave', 'spend', 'promise', 'come-back', 'send-word',
  ...WITH_A_BAND,
];

export const bodyAt = (at: PlaceId): Body => ({ at, doing: null, paused: null, then: [] });

export const time = (): System<'time'> => ({
  owns: 'time',
  /** The last of the deal. Everybody Court has made is at home. */
  begin(_setup, c) {
    for (const [id, p] of Object.entries(c.s.slices.court.people)) if (p.dead === null) c.mine.bodies[id as PersonId] ??= bodyAt(p.home);
    return nothing(c);
  },
  due: (_d, c) => nothing(c),
  act: { go: (_a, c) => nothing(c), wait: (_a, c) => nothing(c) },
  aim: { 'come-back': (a, c) => done(a, 'come-back', c), leave: (a, c) => done(a, 'leave', c) },
  hear(f, c) {
    if (f.kind === 'person.born') for (const who of f.who) {
      const p = c.s.slices.court.people[who];
      if (p && !c.mine.bodies[who]) c.mine.bodies[who] = bodyAt(p.home);
    }
    // Somebody dies who sits with the leader. The rest of the watch is given back.
    const me = leaderOf(c.s), host = c.mine.bodies[me], meeting = meetingOf(me, c.s);
    if (f.kind === 'person.died' && host && alive(me, c.s) && meeting?.opened && f.who.some((p) => meeting.who.includes(p))) {
      if (host.paused?.act.verb === 'see') host.paused = null;
      if (host.doing?.act.verb === 'see') host.doing = null;
      if (c.mine.night) c.mine.night.busy = Math.min(c.mine.night.busy, c.mine.now);
    }
    if (f.kind === 'person.died' || f.kind === 'person.taken') for (const who of f.who) {
      const body = c.mine.bodies[who];
      if (!body) continue;
      Object.assign(body, { doing: null, paused: null, then: [] });
      if (typeof body.at !== 'string') body.at = f.where ?? body.at.road[0];
      dropAll(c.mine, who);
      if (f.kind === 'person.died' && who !== leaderOf(c.s)) delete c.mine.bodies[who];
    }
    return nothing(c);
  },
  see(who, c): Partial<View> {
    const { now, gear, bodies } = c.mine;
    return {
      now, gear, opened: openedAt(c.s), ...(who === leaderOf(c.s) ? { evening: c.mine.evening } : {}), at: bodies[who]?.at ?? c.s.slices.court.people[who]?.home ?? 'l:nowhere', date: dateOf(now, c.content.sheets?.find((x) => x.begins)?.begins),
      look: { ground: c.dice.pick(GROUNDS, 'look'), scale: c.dice.int(0, 2, 'look-scale'), root: c.dice.int(0, 359, 'look-root') },
      pause: isMidwinter(now) ? 'midwinter' : null,
    };
  },
  can(who, c) {
    // While the visitors come, Chronicle says how long each of them stays. Then thirty years pass, and after that there is nothing left to do.
    const { end } = c.s.slices.chronicle;
    if (end && end.stage !== 'years-after') return [];
    const { now } = c.mine, here = placeOf(who, c.s), leader = who === leaderOf(c.s), at = c.mine.bodies[who]?.at;
    if (!at) return [];
    const wait: Form = { ...blank, verb: 'wait', at: here ?? (at as { road: [PlaceId, PlaceId] }).road[1], venue: here ? 'hall' : 'road', untils: untils(who, c) };
    if (meetingOf(who, c.s)) return [wait];
    const list: Form[] = [];
    const bands = here === null ? [] : bandsHere(who, here, c), store = here === null ? undefined : c.s.slices.land.places[here];
    // What a band can take along is what lies in a store of theirs.
    const bread = store && store.answersTo !== null && store.answersTo === headOf(who, c.s)?.id ? store.stock.grain : 0;
    const go = (at: PlaceId, aims: readonly Aim[], more: Partial<Form> = {}): Form => ({ ...blank, verb: 'go', at, venue: 'road', about: [at], aims: [...aims], parts: ['aim', 'about'], ...more });
    for (const { id } of Object.values(c.s.slices.land.places)) {
      if (id === here) continue;
      list.push({ ...blank, verb: 'go', at: id, venue: 'road' }, go(id, leader ? LOOKS : IN_PERSON));
      if (bands.length > 0) for (const aims of byWork(WITH_A_BAND)) list.push(go(id, aims, { parts: ['aim', 'about', 'by', 'means'], means: { stock: bread > 0 ? { grain: bread } : {}, bands, people: [] } }));
    }
    if (here) list.push(go(here, leader ? LOOKS : IN_PERSON, { about: [here, ...spots(here, c)] }));
    return [...list, wait];
  },
});

const blank: Pick<Form, 'to' | 'about' | 'aims' | 'parts' | 'costs' | 'full' | 'seenBy'> = { to: [], about: [], aims: [], parts: [], costs: 0, full: null, seenBy: [] };

function bandsHere(who: PersonId, here: PlaceId, c: C): NonNullable<Form['means']>['bands'] {
  const power = headOf(who, c.s);
  return Object.values(c.s.slices.war.bands).filter((b) => (b.of === power?.id || b.captain === who) && typeof b.at === 'string' && base(b.at) === here).map((b) => b.id);
}
const spots = (here: PlaceId, c: C): PlaceId[] => (Object.keys(c.s.slices.affairs.spots) as PlaceId[]).filter((x) => x !== here && base(x) === here).sort();

/** The dates somebody can wait for: the next change of watch, the next morning, what closes soon, some days, or whatever comes. */
function untils(who: PersonId, c: C): NonNullable<Form['untils']> {
  const { now } = c.mine;
  if (isOver(c.s)) return [now + 30 * YEAR];
  const dates = [nextWatch(now), morning(now + 1), ...(who === leaderOf(c.s) ? openDemands(c.s).map((d) => d.closes) : []), ...[3, 10, 30].map((n) => now + n * DAY)];
  return [...new Set(dates.filter((x) => x > now))].sort((a, b) => a - b);
}

export function dropAll(t: Slices['time'], who: PersonId): void {
  t.queue = t.queue.filter((q) => !('ends' in q.what ? q.what.ends.by === who : q.what.due.to === 'time' && q.what.due.act?.by === who));
}

function done(a: Act, aim: Aim, c: C): Outcome<'time'> {
  const { now } = c.mine;
  const fact: NewFact<'order.done'> = {
    kind: 'order.done', at: now, where: placeOf(a.by, c.s), by: a.by, who: [], act: a, data: { aim }, charges: [], cause: a.cause ?? [], seenBy: [a.by],
  };
  return { ...nothing(c), facts: [fact] };
}

/** At a change of watch in the morning, and never at night: this is when somebody who worked the night lies down. */
export const isBedtime = (now: number): boolean => isWatchStart(now) && [360, 600, 840].includes(clockOf(now));
