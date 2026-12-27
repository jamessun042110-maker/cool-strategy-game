/**
 * How Land checks Tempo: what the words of docs/plan/time-and-trouble.md mean, four small authors, and one campaign played and watched.
 * Written from the document before anybody saw a result. README.md lists what the document leaves open.
 */
import { it } from 'vitest';
import type {
  Act, Affair, AffairId, Aim, Content, Demand, Fact, FactId, Form, Int, Kernel, Matter, Minute, PartName, Peg, PersonId, PlaceId, Ref, Sentence, Setup,
  State, Verb, View,
} from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { whole } from '@holds/whole';

export const DAY = 1440, YEAR = 518400, MORNING = 360;

/** True when Tempo says that it is finished. Until then nothing that plays may run, because one red test refuses everybody's work. */
const TEMPO_IS_DONE: boolean = false;
/** HOLDS_WORLDS=200 plays the experiment of section 11, twelve years a world. The gate plays two worlds for a year. */
const ASKED = Number(process.env.HOLDS_WORLDS ?? 0);
export const YEARS = ASKED > 0 ? 12 : 1;
export const SEEDS: readonly Int[] = Array.from({ length: ASKED > 0 ? ASKED : 2 }, (_, i) => 1 + i * 7919);
/** A test that plays, and one whose answer shows only after years and is asked in the large run alone. */
export const played: typeof it.skip = TEMPO_IS_DONE ? it : it.skip;
export const long: typeof it.skip = TEMPO_IS_DONE && ASKED > 0 ? it : it.skip;
export const TIMEOUT = ASKED > 0 ? 12 * 3600_000 : 120_000;

/** Per cent. A share of nothing is no number, and no test may take that for a pass. */
export const share = <T>(all: readonly T[], test: (x: T) => boolean): number => (100 * all.filter(test).length) / all.length;

// ------------------------------------------------------------------ sections 6, 7 and 11, the words

/** A demand (section 6). `known`: when `View.matters` first named it. `kind`: its AffairKind, null without an affair. `own`: a step of an undertaking. */
export interface Seen {
  id: FactId; known: Minute | null; opens: Minute; closes: Minute; hurts: Demand['hurts']; kind: string | null; own: boolean; done: boolean;
}
const PUT_TO_YOU: readonly Verb[] = ['ask', 'offer', 'see', 'show', 'tell'];
/** Section 11, "somebody has done something and not only asks": all but words put to the leader that leave everything as it was until the answer. */
export const hasBeenDone = (f: Pick<Fact, 'kind' | 'act'>, leader: PersonId): boolean =>
  f.act ? !(PUT_TO_YOU.includes(f.act.verb) && f.act.to.includes(leader)) : f.kind !== 'asked';

const WINDOW = 4 * DAY, QUIET = 2 * DAY, STRETCH = 45 * DAY;
export interface Knot { from: Minute; to: Minute; has: Seen[] }
/**
 * Section 7: "a window of four days with at least four demands you know of, two of which close inside it. It ends after two days without one."
 * A demand is in the window if it is known before its end and closes after its start. "Without one" means that none becomes known. So a knot is
 * longer than six days, four and two, when its demands do not all come inside one window. Your undertakings are "on top" and do not count.
 */
export function knots(demands: readonly Seen[]): Knot[] {
  const all = demands.flatMap((d) => (d.known !== null && !d.own && d.closes > d.known ? [{ d, known: d.known, closes: d.closes }] : [])).sort((a, b) => a.known - b.known);
  const inside = (from: Minute, to: Minute) => all.filter((x) => x.known < to && x.closes > from);
  const isKnot = (from: Minute, has = inside(from, from + WINDOW)) => has.length >= 4 && has.filter((x) => x.closes <= from + WINDOW).length >= 2;
  // Every window that qualifies can slide left until its end meets a demand that comes or closes, and still qualifies there.
  const starts = all.flatMap((x) => [x.known + 1 - WINDOW, x.closes - WINDOW]).sort((a, b) => a - b);
  const next = (after: Minute) => [after, ...starts.filter((t) => t > after)].find((t) => isKnot(t));
  const found: Knot[] = [];
  for (let at = next(-YEAR); at !== undefined; at = next(found.at(-1)!.to)) {
    const from = Math.max(at, Math.min(...inside(at, at + WINDOW).map((x) => x.known)));
    let to = from + WINDOW;
    for (const x of all) if (x.known >= from && x.known < to) to = Math.max(to, x.known + QUIET);
    found.push({ from, to, has: inside(from, to).map((x) => x.d) });
  }
  return found;
}
/** Section 11: "A stretch is 45 days, dull if no demand opened." How many dull ones follow each other at most. The unfinished last one does not count. */
export function dullRunning(opens: readonly Minute[], end: Minute): Int {
  let run = 0, most = 0;
  for (let from = 0; from + STRETCH <= end; from += STRETCH) {
    run = opens.some((at) => at >= from && at < from + STRETCH) ? 0 : run + 1;
    most = Math.max(most, run);
  }
  return most;
}

export interface Move { affair: AffairId; at: Minute; by: Minute; times: Int; fixed: boolean }
/** Section 6: a step has moved if the same `next` after as many tries has another `notBefore`. It was `fixed` if it was on the strip or had shown its sign. */
/** A peg has moved if one voice dropped a date to come and has another. */
export function watchDates() {
  const steps = new Map<AffairId, { step: string; on: Minute; times: Int; signed: boolean }>(), moves: Move[] = [], pegsMoved: Peg[] = [];
  let before: Peg[] = [];
  const has = (pegs: readonly Peg[], p: Peg) => pegs.some((q) => q.what === p.what && q.saidBy === p.saidBy && q.at === p.at);
  const look = (now: Minute, open: Record<AffairId, Affair>, pegs: readonly Peg[]): void => {
    for (const a of Object.values(open)) {
      const n = a.next, step = `${a.tried.length} ${n?.verb} ${n?.to.join()} ${n?.at} ${n?.say?.aim}`, was = steps.get(a.id);
      const same = n !== null && was?.step === step, times = same ? was.times + (was.on === a.notBefore ? 0 : 1) : 0;
      if (same && was.on !== a.notBefore) moves.push({ affair: a.id, at: now, by: a.notBefore - was.on, times, fixed: was.signed || before.some((p) => p.what === a.id) });
      steps.set(a.id, { step, on: a.notBefore, times, signed: a.signed === true });
    }
    for (const p of before) if (p.at > now && !has(pegs, p) && pegs.some((q) => q.what === p.what && q.saidBy === p.saidBy && !has(before, q))) pegsMoved.push(p);
    before = pegs.map((p) => ({ ...p }));
  };
  return { moves, pegsMoved, look };
}

// ------------------------------------------------------------------ section 11, the four authors

export interface Small { name: string; choose(v: View): Act }
export const open = (v: View, ...verbs: Verb[]): Form[] => verbs.flatMap((verb) => v.can.filter((f) => f.verb === verb && !f.blocked));
/** Section 6: an undertaking begins as an `order` with the wish in `want` and somebody who hears it. */
export const begins = (f: Form): boolean => f.verb === 'order' && (f.goals?.want?.length ?? 0) > 0 && f.seenBy.length > 0;
/** The aims of an order that send somebody to do something. The others are words to the doorkeeper, a recall, or left to them. */
export const errands = (f: Form): Aim[] => f.aims.filter((a) => !['wake-me', 'keep-from-me', 'decide-yourself', 'leave', 'come-back'].includes(a));
export const nextMorning = (now: Minute): Minute => (Math.floor((now - MORNING) / DAY) + 1) * DAY + MORNING;

/** The act a form stands for, with its first choice wherever `more` names none. */
export function actOf(v: View, f: Form, more: Partial<Act> = {}, as?: Aim, at: PlaceId | null = null): Act {
  const to = more.to ?? f.to.slice(0, 1), about: Ref | null = more.about ?? f.about[0] ?? null, aim = as ?? f.aims[0];
  const left = f.parts.filter((p) => p !== 'aim' && !(p === 'about' && about) && !(p === 'at' && at)) as Sentence['left'];
  const say = aim ? { aim, about, at, by: null, means: { stock: {}, bands: [], people: [] }, doNot: null, ifThen: null, tellMe: null, why: null, left } : null;
  return {
    ...(f.goals?.claim?.[0] ? { claims: f.goals.claim[0] } : {}), by: v.me.id, verb: f.verb, venue: f.venue, at: f.at, before: f.seenBy.filter((p) => !to.includes(p)), say,
    give: f.goals?.give?.slice(0, 1) ?? [], want: [], until: null, ...more, to, about,
  };
}
export function wait(v: View, until: Minute | null = null): Act {
  const [f] = open(v, 'wait');
  if (f) return actOf(v, f, { to: [], until });
  const other = v.can.find((x) => !x.blocked);
  if (!other) throw new Error(`Nothing can be done at minute ${v.now}, not even waiting.`);
  return actOf(v, other);
}
/** In a meeting: one straight answer, and then it is over. Null on the map. */
function talking() {
  let said = false;
  return (v: View): Act | null => {
    if (v.scene.kind !== 'meeting') { said = false; return null; }
    const who = v.scene.who, f = said ? undefined : open(v, 'promise', 'offer', 'tell', 'ask').find((x) => x.to.some((p) => who.includes(p)));
    said = true;
    return f ? actOf(v, f) : wait(v);
  };
}
const byDate = (v: View): Matter[] => [...v.matters].sort((a, b) => (a.due?.value ?? 99 * YEAR) - (b.due?.value ?? 99 * YEAR));
function goes(): Small {
  const talk = talking(), been = new Set<FactId>();
  return { name: 'goes', choose(v) {
    for (const m of v.scene.kind === 'map' ? byDate(v).filter((x) => !been.has(x.about)) : []) {
      const f = open(v, 'see').find((x) => x.at === m.at && x.to.length > 0) ?? open(v, 'go').find((x) => x.at === m.at) ?? open(v, 'see', 'tell', 'ask').find((x) => x.about.includes(m.about));
      if (!f) continue;
      if (f.verb !== 'go') been.add(m.about);
      return actOf(v, f, f.about.includes(m.about) ? { about: m.about } : {});
    }
    return talk(v) ?? wait(v);
  } };
}
function sends(): Small {
  const talk = talking(), sent = new Set<FactId>();
  return { name: 'sends', choose(v) {
    for (const m of v.scene.kind === 'map' ? byDate(v).filter((x) => !sent.has(x.about)) : []) {
      const aim = (x: Form) => (x.aims.includes('decide-yourself') ? 'decide-yourself' : errands(x)[0]);
      const forms = open(v, 'order').filter((x) => !begins(x) && x.to.length > 0 && aim(x)), f = forms.find((x) => m.nearest && x.to.includes(m.nearest)) ?? forms[0];
      if (!f) continue;
      sent.add(m.about);
      const about = [m.about, m.at].find((r) => r && f.about.includes(r)), to = m.nearest && f.to.includes(m.nearest) ? [m.nearest] : f.to.slice(0, 1);
      return actOf(v, f, about ? { to, about } : { to }, aim(f), m.at);
    }
    return talk(v) ?? wait(v);
  } };
}
/** Goes to what needs it, and otherwise sees whoever it has not seen for longest. It sleeps at night, and waits only while every evening of the week is spent. */
function fills(): Small {
  const first = goes(), last = new Map<PersonId, Minute>();
  return { name: 'fills', choose(v) {
    const act = first.choose(v), hour = v.now % DAY;
    if (act.verb !== 'wait' || v.scene.kind !== 'map') return act;
    const seen = (p: PersonId) => last.get(p) ?? -YEAR, [whom] = open(v, 'see').flatMap((f) => f.to.map((p) => ({ f, p }))).sort((a, b) => seen(a.p) - seen(b.p));
    if (!whom || hour < MORNING || hour >= 1320) return wait(v, nextMorning(v.now));
    last.set(whom.p, v.now);
    return actOf(v, whom.f, { to: [whom.p] });
  } };
}
export const AUTHORS: Record<'waits' | 'goes' | 'sends' | 'fills', () => Small> = { waits: () => ({ name: 'waits', choose: (v) => wait(v) }), goes, sends, fills };
/** The same author, who also begins every undertaking that is offered, each once. */
export function starting(who: Small): Small {
  const tried = new Set<string>();
  return { name: who.name, choose(v) {
    if (v.scene.kind === 'map' && v.begun.length < 3) for (const f of open(v, 'order').filter(begins)) for (const wish of f.goals?.want ?? []) {
      const key = JSON.stringify(wish);
      if (tried.has(key)) continue;
      tried.add(key);
      return actOf(v, f, { want: [wish] });
    }
    return who.choose(v);
  } };
}

// ------------------------------------------------------------------ a campaign

/** Land is real, because the stub of the country has five people and 45 affairs need more. The rest are stubs, so nobody else's work moves these numbers. */
export const STUBBED: readonly PartName[] = ['court', 'mind', 'rivals', 'war', 'chronicle', 'voice'];
/** The content with some knobs set for one experiment. */
export function withKnobs(c: Content, set: Record<string, Int>): Content {
  for (const id of Object.keys(set)) if (!c.knobs.some((k) => k.id === id)) throw new Error(`There is no knob "${id}" in tuning/.`);
  return { ...c, knobs: c.knobs.map((k) => ({ ...k, value: set[k.id] ?? k.value })) };
}
export const kernelWith = (set: Record<string, Int> = {}): Kernel => whole(withKnobs(content, set), STUBBED);
export const SETUP: Setup = { first: false, lastNight: [], rivals: 0 };

export interface Stop { from: Minute; at: Minute; gear: View['gear']; verb: Verb; cut: boolean }
export interface Campaign {
  seed: Int; by: string; starts: boolean; end: Minute; ended: boolean; demands: Seen[]; stops: Stop[]; moves: Move[]; pegsMoved: Peg[];
  /** `missed`: demands that a fact `unattended` names and nobody saw in the slice. `households`: in places that answer to the leader, as the leader knows. */
  missed: FactId[]; households: Int;
}
/** Called at every stop and every morning that `run` yields, with the facts made since the last call. */
export type See = (s: State, v: View, fresh: Fact[]) => void;
const householdsOf = (v: View): Int =>
  v.places.filter((p) => v.powers.some((w) => w.head === v.me.id && w.id === p.whose.value)).reduce((n, p) => n + (p.households?.value ?? 0), 0);
export function campaign(k: Kernel, seed: Int, who: Small, o: { until?: Minute; setup?: Setup; starts?: boolean; see?: See } = {}): Campaign {
  const until = o.until ?? YEARS * YEAR, demands = new Map<FactId, Seen>(), facts = new Set<string>(), dates = watchDates(), stops: Stop[] = [], missed: FactId[] = [];
  let s = k.begin(seed, o.setup ?? SETUP), idle = 0;
  const me = s.slices.court.leader;
  const look = (v: View): Fact[] => {
    const { open: affairs, pegs, demands: now } = s.slices.affairs, ids = Object.keys(s.facts) as FactId[], fresh: Fact[] = [];
    for (let i = ids.length - 1; i >= 0 && !facts.has(ids[i]!); i--) { facts.add(ids[i]!); fresh.unshift(s.facts[ids[i]!]!); }
    for (const d of now) {
      const old = demands.get(d.id), kind = (d.from && affairs[d.from]?.kind) ?? null, f = s.facts[d.id];
      if (old) old.closes = d.closes;
      else demands.set(d.id, { id: d.id, known: null, opens: d.opens, closes: d.closes, hurts: d.hurts, kind, own: kind === 'undertaking', done: f !== undefined && hasBeenDone(f, me) });
    }
    for (const m of v.matters) { const d = demands.get(m.about); if (d) d.known ??= v.now; }
    for (const f of fresh) if (f.kind === 'unattended' && !demands.has(f.data.demand)) missed.push(f.data.demand);
    dates.look(v.now, affairs, pegs);
    o.see?.(s, v, fresh);
    return fresh;
  };
  let v = k.view(s, me);
  look(v);
  while (v.now < until && v.scene.kind !== 'end') {
    if (idle > 60) throw new Error(`The clock stands still at minute ${v.now} of world ${seed}. Author: ${who.name}.`);
    // A system changes its slice in place, so `s` shows every morning of a run.
    const act = idle < 20 ? who.choose(v) : wait(v), days = k.run(s, act), news: Fact[] = [];
    let day = days.next(false);
    while (!day.done) { news.push(...look(day.value)); day = days.next(day.value.now >= until); }
    s = day.value.state;
    const after = k.view(s, me);
    news.push(...look(after));
    const short = act.verb === 'wait' && (typeof act.until !== 'number' || after.now < act.until);
    stops.push({ from: v.now, at: after.now, gear: v.gear, verb: act.verb, cut: after.now < until && after.pause !== 'midwinter' && (short || news.some((f) => f.kind === 'wake')) });
    idle = after.now > v.now ? 0 : idle + 1;
    v = after;
  }
  const { moves, pegsMoved } = dates, ended = v.scene.kind === 'end', end = Math.min(v.now, until);
  return { seed, by: who.name, starts: o.starts ?? false, end, ended, demands: [...demands.values()], stops, moves, pegsMoved, missed, households: householdsOf(v) };
}
/** Every author in every world, without undertakings and with them. One at a time, because two hundred worlds do not fit into memory with their facts. */
export function* campaigns(see: (c: { seed: Int; by: string }) => See = () => () => {}, k = kernelWith()): Generator<Campaign> {
  for (const seed of SEEDS) for (const make of Object.values(AUTHORS)) for (const starts of [false, true]) {
    const who = starts ? starting(make()) : make();
    yield campaign(k, seed, who, { starts, see: see({ seed, by: who.name }) });
  }
}
