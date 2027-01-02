import type { Act, Ctx, Demand, Emits, Fact, FactId, FactKind, Form, Heard, Make, NewFact, Outcome, PersonId, PlaceId, Standing, Visit } from '@holds/contracts';
import { inside } from './camp.ts';
import { act, base, byId, DAY, due, form, line, nothing, placeOf, present, seatOf, under, type S } from './common.ts';

type C = Ctx<'affairs'>;
type Made = NewFact<Emits['affairs']>;
const EVERY = 30 * DAY, STAYS = 3 * DAY, PATIENCE = 4;
/** The doorkeeper lets these go by. Everything else that comes to the door stops the clock. */
const QUIET: readonly FactKind[] = ['wake', 'told', 'met', 'waited', 'cannot', 'sign', 'stock.drawn'], LEAVES: readonly FactKind[] = ['set-out', 'band.left'];

/** One demand every thirty days, and everything stops the clock. */
export const affairs: Make<'affairs'> = () => ({
  system: {
    owns: 'affairs',
    begin(_setup, c) {
      const seat = seatOf(c.s.slices.court.leader, c.s);
      for (const spot of ['gate', 'granary'] as const) c.mine.spots[`${seat}/${spot}`] = { is: 'shut', by: c.s.slices.court.doorkeeper ?? c.s.slices.court.leader, since: 0 };
      return { ...nothing(c), dues: [due('affairs', 'first-night', c.s.slices.time.now), due('affairs', 'demand', EVERY)] };
    },

    due(d, c) {
      const { now } = c.s.slices.time, me = c.s.slices.court.leader, door = c.s.slices.court.doorkeeper;
      if (c.s.slices.chronicle.end) return nothing(c);
      if (d.what === 'first-night') {
        // Somebody of your own house stands in the yard and will not wait until the morning is over.
        const who = present(seatOf(me, c.s), c.s).find((p) => p !== me && p !== door), at = seatOf(me, c.s);
        return who && door ? { ...nothing(c), facts: [{ ...plain(c.s, at, who, [], [door]), kind: 'sign', data: { line: 'sign.first-night' } }] } : nothing(c);
      }
      if (d.what === 'demand') {
        // Whoever heads a house of their own sends somebody. They do not leave it to stand at a gate.
        const seat = seatOf(me, c.s), heads = Object.values(c.s.slices.rivals.powers).map((w) => w.head);
        const far = Object.values(c.s.slices.land.places).filter((p) => p.holder && !heads.includes(p.holder) && !busy(p.holder, c)).sort(byId).map((p) => p.holder!);
        const who = far.length > 0 ? c.dice.pick(far, 'demand', String(now)) : null, next = due('affairs', 'demand', now + EVERY);
        if (!who) return { ...nothing(c), dues: [next] };
        c.mine.open[`a:${who.slice(2)}`] = { id: `a:${who.slice(2)}`, kind: 'comes', of: who, inCharge: null, wish: { that: 'is-asked', who, what: me }, next: null, notBefore: now, needs: [], signs: [], since: null, moved: now, tried: [] };
        return { ...nothing(c), dues: [next], acts: [act({ by: who, verb: 'go', venue: 'road', at: seat, want: [{ that: 'is-asked', who, what: me }], cause: [] })] };
      }
      if (d.what === 'close') {
        const x = c.mine.demands.find((y) => y.id === d.data);
        if (!x || x.state !== 'open') return nothing(c);
        x.state = 'past';
        // Nobody keeps a dead ruler's guests waiting. They go home.
        if (c.s.slices.court.people[me]?.dead !== null) return { ...nothing(c), acts: leaves(x.who, c) };
        const facts: Made[] = [{ ...plain(c.s, x.at, me, [x.id], [x.who, door]), kind: 'unattended', who: x.who ? [x.who] : [], data: { demand: x.id, waited: now - x.opens, sent: null, word: null, toldWhy: null } }];
        return { ...nothing(c), facts, acts: leaves(x.who, c) };
      }
      if (d.what === 'door.close' && c.mine.meeting) return ends(c);
      if (d.what === 'door.rider') return { ...nothing(c), facts: [wake(c, d.data as FactId[], null)] };
      return nothing(c);
    },

    hear(f, c) {
      const me = c.s.slices.court.leader, { now } = c.s.slices.time;
      if (c.s.slices.chronicle.end) return nothing(c);
      const visit = f.by ? c.mine.open[`a:${f.by.slice(2)}`] : undefined, seat = seatOf(me, c.s);
      if (f.kind === 'sign' && f.data.line === 'sign.first-night' && f.by) return opens(c, f, f.by, now - (now % DAY) + DAY + 600);
      if (f.kind === 'came' && f.by && visit && f.where === seat) return opens(c, f, f.by, now + STAYS);
      if (f.kind === 'person.died') for (const who of f.who) {
        c.mine.waiting = c.mine.waiting.filter((x) => x.who !== who);
        delete c.mine.open[`a:${who.slice(2)}`];
        const talk = c.mine.meeting;
        if (talk) talk.who = talk.who.filter((x) => x !== who);
        if (talk?.who.length === 0) c.mine.meeting = null;
      }
      // Each thing said is a breath, and uses up some of everybody's patience, twice as much if it is said to somebody else.
      const talk = c.mine.meeting;
      if (talk && f.act?.by === me && f.by === me && f.act.venue !== 'letter' && f.kind !== 'met' && f.at === now) {
        talk.breath += 1;
        talk.said.push(f.id);
        for (const p of talk.who) talk.patience[p] = (talk.patience[p] ?? 1) - (f.act.to.some((x) => talk.who.includes(x)) ? 1 : 2);
        const gone = talk.who.filter((p) => (talk.patience[p] ?? 1) <= 0), acts = gone.flatMap((p) => leaves(p, c));
        talk.who = talk.who.filter((p) => !gone.includes(p));
        if (talk.who.length === 0) c.mine.meeting = null;
        return { ...nothing(c), acts };
      }
      return nothing(c);
    },

    /** Whatever the doorkeeper hears, the leader hears in the same minute, or as soon as a rider is there. */
    news(who, h, c) {
      const f = c.s.facts[h.fact], me = c.s.slices.court.leader, door = c.s.slices.court.doorkeeper;
      if (who === me) for (const d of c.mine.demands) if (d.id === h.fact) d.told = d.closes;
      if (!f || who !== door || (QUIET.includes(f.kind) && !(f.kind === 'sign' && c.mine.demands.some((d) => d.id === f.id))) || c.ask.court.knows(me, f.id, c.s)) return nothing(c);
      if (f.kind === 'came' && c.s.slices.court.people[f.by ?? 'p:']?.home === seatOf(me, c.s)) return nothing(c);
      // That your own letter was read, or that somebody has left, is no reason to stop.
      if (f.by === me || LEAVES.includes(f.kind)) return placeOf(me, c.s) === seatOf(me, c.s) ? { ...nothing(c), facts: [wake(c, [f.id], h, 'told')] } : nothing(c);
      const here = placeOf(me, c.s), seat = seatOf(me, c.s), { now } = c.s.slices.time;
      if (here === seat) return { ...nothing(c), facts: [wake(c, [f.id], h)] };
      const at = c.s.slices.time.bodies[me]?.at, goal = here ?? (at && typeof at !== 'string' ? at.road[1] : seat), way = c.ask.land.travel(seat, goal, 'rider', now, c.s);
      return { ...nothing(c), dues: [due('affairs', 'door.rider', now + (way?.minutes ?? DAY), [f.id])] };
    },

    act: {
      /** You sit down with whoever is there. If nobody was named, the door stands open and whoever waits comes in. */
      see(a, c) {
        const me = c.s.slices.court.leader;
        if (a.by !== me) return nothing(c);
        const wanted = a.to.length > 0 ? a.to : c.mine.waiting.map((x) => x.who), here = wanted.filter((p) => placeOf(p, c.s) === base(a.at)), talk = c.mine.meeting;
        if (here.length === 0) return { ...nothing(c), facts: [{ ...plain(c.s, base(a.at), me, a.cause ?? [], []), kind: 'waited', act: a, data: null }] };
        for (const p of here) if (talk && !talk.who.includes(p)) { talk.who.push(p); talk.patience[p] = PATIENCE; }
        if (!talk) c.mine.meeting = { venue: a.venue === 'letter' ? 'hall' : a.venue, at: a.at, who: here, breath: 0, patience: Object.fromEntries(here.map((p) => [p, PATIENCE])), said: [], opened: true };
        const came = c.mine.demands.filter((d) => d.state === 'open' && ((d.who !== null && here.includes(d.who)) || d.id === a.about));
        for (const d of came) d.state = 'went';
        c.mine.waiting = c.mine.waiting.filter((x) => !here.includes(x.who));
        return { ...nothing(c), facts: [{ ...plain(c.s, base(a.at), me, came.map((d) => d.id), here), kind: 'met', who: here, act: a, charges: c.ask.mind.charge(a, c.s), data: { evening: c.s.slices.time.bodies[me]?.doing?.evening === true } }] };
      },
    },
    aim: {
      open: (a, c) => spot(a, c, 'open'), hold: (a, c) => spot(a, c, 'shut'), guard: (a, c) => spot(a, c, 'watched'),
      'wake-me': (a, c) => standing(a, c, 'wake'), 'keep-from-me': (a, c) => standing(a, c, 'hold'),
    },

    see(who, c) {
      const me = c.s.slices.court.leader, { now } = c.s.slices.time, door = c.s.slices.court.doorkeeper;
      if (who !== me) return {};
      const open = c.mine.demands.filter((d) => d.state === 'open' && d.told !== null).sort((a, b) => a.closes - b.closes || byId(a, b)), talk = c.mine.meeting;
      const last = (c.s.about[me] ?? []).slice(-6).map((id) => c.s.facts[id]).filter((f) => f?.kind === 'wake' && f.at === now).at(-1), news = last?.cause.map((id) => c.s.facts[id]).find((f) => f);
      return {
        ...(talk ? { scene: { kind: 'meeting' as const, venue: talk.venue, who: talk.who, leaving: talk.who.some((p) => talk.patience[p] === 1), said: talk.said.slice(-6).map((id) => line(c, `tell.${c.s.facts[id]?.kind ?? 'old'}`, { fact: id, who: c.s.facts[id]?.by ?? null })), ...visit(talk.at, c) } } : {}),
        door: c.mine.waiting.filter((x) => placeOf(x.who, c.s) === seatOf(me, c.s)).map((x) => ({ who: c.ask.court.face(x.who, me, 'hall', c.s), since: x.since })),
        matters: open.slice(0, 5).map((d) => ({ about: d.id, at: d.at, line: line(c, d.say ?? 'demand', { who: door, fact: d.id, at: d.opens }), due: { value: d.closes, saidBy: door, asOf: d.opens, how: 'told' as const }, nearest: d.nearest })),
        strip: open.map((d) => ({ at: d.closes, label: line(c, d.say ?? 'demand', { who: door, fact: d.id }), sure: 'told' as const })),
        begun: [],
        standing: c.mine.standing.map((x) => line(c, `standing.${x.does}`)),
        woken: last && news ? { by: last.by, news: line(c, `tell.${news.kind}`, { who: news.by, fact: news.id }), came: news.at } : null,
      };
    },
    can(who, c) {
      const me = c.s.slices.court.leader, here = placeOf(who, c.s), talk = c.mine.meeting;
      if (who !== me || here === null || c.s.slices.chronicle.end) return [];
      const waits = c.mine.waiting.map((x) => x.who).filter((p) => placeOf(p, c.s) === here && !talk?.who.includes(p));
      if (talk) return waits.length > 0 ? [form({ verb: 'see', at: talk.at, venue: talk.venue, to: waits, upTo: 6 })] : [];
      const about = c.mine.demands.filter((d) => d.state === 'open' && d.told !== null && c.ask.court.knows(me, d.id, c.s)).map((d) => d.id), room = present(here, c.s).filter((p) => p !== me), list: Form[] = [];
      if (waits.length > 0) list.push(form({ verb: 'see', at: here, venue: 'hall', to: waits, upTo: 6, about }));
      if (room.length > waits.length) list.push(form({ verb: 'see', at: here, venue: 'table', to: room.filter((p) => !waits.includes(p)), upTo: 6 }));
      list.push(form({ verb: 'see', at: here, venue: 'hall' }));
      const { crafts, quarters } = c.s.slices.land.city ?? { crafts: {}, quarters: {} }, home = room.filter((p) => !waits.includes(p));
      for (const x of [...Object.values(crafts), ...Object.values(quarters)].sort(byId)) if (x.at === here && home.length > 0) list.push(form({ verb: 'see', at: x.spot, venue: 'table', to: home, upTo: 3 }));
      for (const p of Object.values(c.s.slices.land.places).sort(byId)) if (p.id !== here && p.holder && p.holder !== me) list.push(form({ verb: 'see', at: p.id, venue: 'hall', to: [p.holder] }));
      return list;
    },
  },
});

const plain = (s: S, where: PlaceId, by: PersonId | null, cause: (FactId | number)[], saw: (PersonId | null)[]) =>
  ({ at: s.slices.time.now, where, by, who: [] as PersonId[], act: null, charges: [], cause, seenBy: [...new Set([by, ...saw])].filter((x): x is PersonId => x !== null) });
/** What can be seen where you sit, if it is a craft or a quarter. Each sign can be asked about. */
function visit(at: PlaceId, c: C): { visit?: Visit } {
  const what = inside(at, c.s.slices.land), me = c.s.slices.court.leader;
  if (what === null) return {};
  return { visit: { what, signs: (c.ask.land.signs?.(what, me, c.s) ?? []).map((x) => ({ what: x.what, who: x.who, line: line(c, x.key, { fact: x.fact, who: x.who }) })), matters: [] } };
}
const busy = (who: PersonId, c: C): boolean => c.mine.open[`a:${who.slice(2)}`] !== undefined || placeOf(who, c.s) === null || c.s.slices.court.people[who]?.dead !== null;

function opens(c: C, f: Fact, who: PersonId, closes: number): Outcome<'affairs'> {
  const at = seatOf(c.s.slices.court.leader, c.s), nearest = present(at, c.s).find((p) => p !== c.s.slices.court.leader && p !== who) ?? null;
  const d: Demand = { id: f.id, from: null, who, at, about: who, hurts: 'person', opens: f.at, closes, told: null, nearest, state: 'open', say: `demand.${f.kind === 'came' ? 'visitor' : 'first-night'}` };
  c.mine.demands = [...c.mine.demands.filter((x) => x.state === 'open' || x.closes > f.at - 30 * DAY), d];
  c.mine.waiting.push({ who, since: f.at, about: who });
  return { ...nothing(c), dues: [due('affairs', 'close', closes, d.id)] };
}
/** Whoever has come from elsewhere goes home again. */
function leaves(who: PersonId | null, c: C): Act[] {
  if (!who) return [];
  delete c.mine.open[`a:${who.slice(2)}`];
  c.mine.waiting = c.mine.waiting.filter((x) => x.who !== who);
  const home = c.s.slices.court.people[who]?.home;
  return home && placeOf(who, c.s) === seatOf(c.s.slices.court.leader, c.s) && home !== placeOf(who, c.s) ? [act({ by: who, verb: 'go', venue: 'road', at: home, cause: [] })] : [];
}
function ends(c: C): Outcome<'affairs'> {
  const who = c.mine.meeting?.who ?? [];
  c.mine.meeting = null;
  return { ...nothing(c), acts: who.flatMap((p) => leaves(p, c)) };
}
function wake(c: C, about: FactId[], h: Heard | null, kind: 'wake' | 'told' = 'wake'): Made {
  const me = c.s.slices.court.leader, door = c.s.slices.court.doorkeeper, f = c.s.facts[about[0]!];
  const because = door ? c.ask.mind.wake(door, h ?? { fact: about[0]!, as: f?.data ?? null, from: null, at: c.s.slices.time.now, how: 'told' }, c.mine.standing as Standing[], c.s).because : undefined;
  return { ...plain(c.s, placeOf(me, c.s) ?? seatOf(me, c.s), door, about, [me]), kind, who: [me], data: null, ...(because ? { because } : {}) };
}
function spot(a: Act, c: C, is: 'open' | 'shut' | 'watched'): Outcome<'affairs'> {
  const mine = under(a.by, c.s) === c.s.slices.land.places[base(a.at)]?.answersTo;
  if (mine && a.at.includes('/')) c.mine.spots[a.at] = { is, by: a.by, since: c.s.slices.time.now };
  return done(a, c);
}
function standing(a: Act, c: C, does: Standing['does']): Outcome<'affairs'> {
  const about = a.say?.about;
  if (about) c.mine.standing = [...c.mine.standing.filter((x) => x.about !== about), { does, about, kind: null }].slice(-3);
  return done(a, c);
}
function done(a: Act, c: C): Outcome<'affairs'> {
  return { ...nothing(c), facts: [{ ...plain(c.s, placeOf(a.by, c.s) ?? base(a.at), a.by, a.cause ?? [], []), kind: 'order.done', act: a, data: { aim: a.say!.aim } } as Made] };
}
