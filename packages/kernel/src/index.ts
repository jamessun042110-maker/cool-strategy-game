import type { Act, Casting, Content, FactId, Int, Kernel, NewFact, Parts, Played, Setup, SliceName, State, View } from '@holds/contracts';
import { OPENS } from './calendar.ts';
import { onlyWhole } from './guard.ts';
import { hashOf } from './plain.ts';
import { DEALS, rulesOf, type Rules } from './rules.ts';
import { gearNow, machine } from './run.ts';
import { ledgerOf, viewOf } from './view.ts';

export { diceOf } from './dice.ts';
export { copy, same } from './plain.ts';
export { open, saveOf, type Opened } from './save.ts';

export interface Options {
  /** For tests. A system that writes into somebody else's slice is stopped with its name, and so is a state that holds anything but plain JSON and whole numbers. */
  watched?: boolean;
}
/**
 * Puts the parts to work: clock, queue, keyed dice, view, save and replay. The slice `time` is the kernel's own.
 * It gives every part one `Kit`, whose `ask` finds the other parts when it is called, not when it is handed in.
 */
export function kernel(content: Content, parts: Parts, options: Options = {}): Kernel {
  const { watched = false } = options, r = rulesOf(content, parts, watched);
  /** The slices, and every fact since that minute. The older ones have been looked at. */
  const checked = (s: State, since = -Infinity): State => {
    if (!watched) return s;
    onlyWhole(s.slices, 's.slices');
    for (const id in s.facts) { const f = s.facts[id as FactId]!; if (f.at >= since) onlyWhole(f, `s.facts.${id}`); }
    return s;
  };
  return {
    begin: (seed, setup) => checked(deal(r, seed, setup)),
    play(s, act) {
      const from = s.slices.time.now, days = machine(r, s).turn(act, false);
      let day = days.next(false);
      while (!day.done) day = days.next(false);
      checked(s, from);
      return day.value;
    },
    run: (s, act) => machine(r, s).turn(act, true) as Generator<View, Played, boolean>,
    view: (s, who) => viewOf(r, s, who),
    ledger: (s, who) => ledgerOf(r, s, who),
    hash: hashOf,
  };
}

const blank = (seed: Int): State => ({
  v: 1, seed, facts: {}, about: {}, ext: {},
  slices: {
    time: { now: OPENS, seq: 0, gear: 'watch', nightsAwake: 0, evening: 0, bodies: {}, queue: [], night: { worked: false, slept: 0, owes: 0, busy: 0 } },
    court: { leader: 'p:you', people: {}, posts: {}, seats: [null, null, null, null, null, null, null], doorkeeper: null, heard: {}, vows: {}, riders: {} },
    mind: { cards: {}, stances: {}, silences: {}, inner: {}, landed: {}, pairs: {} },
    land: { places: {}, roads: [], usages: [], rounds: {}, kept: {}, sky: [] },
    rivals: { powers: {}, beliefs: {}, plans: {} },
    war: { bands: {}, field: null, sieges: [], calls: [], captives: [], taken: {} },
    affairs: { open: {}, pegs: [], demands: [], held: [], standing: [], meeting: null, waiting: [], spots: {} },
    chronicle: { pictures: [], byNames: [], sewer: 'p:you', child: 'p:you', end: null },
    voice: { said: [] },
  },
});

/** Each system in turn. Facts of the deal wait until Court has made the people, and Court alone hears them. */
function deal(r: Rules, seed: Int, setup: Setup): State {
  const s = blank(seed), m = machine(r, s), c = r.ctxOf(s), cast: Casting[] = [];
  let court = false;
  const tell = (): void => {
    for (let f = m.facts.shift(); f; f = m.facts.shift()) {
      m.store(f);
      const o = r.sys.court.hear(f, c.court);
      s.slices.court = o.mine;
      m.add(o.facts);
      o.dues.forEach(m.queueDue);
      o.acts.forEach((a) => m.own(OPENS, 'act.begin', a));
    }
  };
  const one = <K extends SliceName>(name: K): void => {
    const o = r.sys[name].begin(setup, c[name], cast);
    s.slices[name] = o.mine;
    cast.push(...(o.cast ?? []));
    m.add((o.past ?? []) as NewFact[]);
    m.add(o.facts);
    o.dues.forEach(m.queueDue);
    o.acts.forEach((a: Act) => m.own(OPENS, 'act.begin', a));
    court ||= name === 'court';
    if (court) tell();
  };
  DEALS.forEach((name) => one(name));
  m.mark();
  // What belongs to the first minute has happened before anybody looks.
  m.thisVeryMinute();
  s.slices.time.gear = gearNow(s);
  return s;
}
