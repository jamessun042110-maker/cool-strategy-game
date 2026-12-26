/**
 * Keel: one item of the calendar. Facts are finished first, then the news they carry, then the acts they set off.
 * A toy: a busy body, the same minute and what interrupts are in time-and-trouble.md, section 2.
 */
import type {
  Act, Aim, Content, Ctx, Dice, Fact, FactId, Heard, Minute, NewFact, Outcome, PersonId, Played, Queued, Services, SliceName, State, Systems,
  Verb, View,
} from '@holds/contracts';

const ORDER: readonly SliceName[] = ['time', 'court', 'mind', 'land', 'war', 'rivals', 'affairs', 'chronicle', 'voice'];
type Answer<K extends SliceName> = (a: Act, c: Ctx<K>) => Outcome<K>;

export interface Machine {
  sys: Systems;
  ask: Services;
  content: Content;
  dice: Dice;
  tune(id: string): number;
  view(s: State, who: PersonId): View;
}

export function handle(m: Machine, s: State, item: Queued): FactId[] {
  const made: FactId[] = [];
  const facts: NewFact[] = [];
  const news: { who: PersonId; news: Heard }[] = [];
  const later: Act[] = [];
  const time = s.slices.time;

  const ctx = <K extends SliceName>(k: K): Ctx<K> =>
    ({ s, mine: s.slices[k], ask: m.ask, dice: m.dice, content: m.content, tune: m.tune, view: (who) => m.view(s, who) });
  const queue = (at: Minute, lane: Queued['lane'], what: Queued['what']): void => {
    time.queue.push({ at, lane, began: time.now, tie: 0, seq: time.seq++, what });
  };
  const keep = <K extends SliceName>(k: K, o: Outcome<K>): void => {
    s.slices[k] = o.mine;
    facts.push(...o.facts);
    news.push(...(o.told ?? []));
    later.push(...o.acts);
    for (const d of o.dues) queue(d.at, 3, { due: d });
  };
  /** Exactly one system answers for a verb or an aim, and the types say which. Here it is looked up by name. */
  const answer = <K extends SliceName>(k: K, a: Act, table: 'act' | 'aim', word: Verb | Aim): boolean => {
    const answers = sysTable(m.sys, k, table);
    const its = answers[word];
    if (its) keep(k, its(a, ctx(k)));
    return its !== undefined;
  };

  time.now = item.at;
  if ('due' in item.what) {
    const d = item.what.due;
    const due = <K extends SliceName>(k: K): void => keep(k, m.sys[k].due(d, ctx(k)));
    due(d.to);
  } else {
    const a = item.what.ends;
    ORDER.some((k) => answer(k, a, 'act', a.verb));
    // Whoever has gone somewhere with a sentence now does what it says.
    const aim = a.verb === 'go' ? a.say?.aim : undefined;
    if (aim) ORDER.some((k) => answer(k, a, 'aim', aim));
  }

  while (facts.length > 0 || news.length > 0) {
    const n = facts.shift();
    if (n) {
      const id: FactId = `f:${time.seq++}`;
      const cause = n.cause.map((c): FactId => (typeof c === 'string' ? c : made[c]!));
      const f = { ...n, id, cause } as Fact;
      s.facts[id] = f;
      made.push(id);
      const hear = <K extends SliceName>(k: K): void => keep(k, m.sys[k].hear(f, ctx(k)));
      ORDER.forEach(hear);
    } else {
      const { who, news: h } = news.shift()!;
      const learn = <K extends SliceName>(k: K): void => {
        const o = m.sys[k].news?.(who, h, ctx(k));
        if (o) keep(k, o);
      };
      ORDER.forEach(learn);
    }
  }
  for (const a of later) queue(time.now, 2, { ends: a });
  return made;
}

/** The one place where the kernel forgets which system it is talking to. */
function sysTable<K extends SliceName>(sys: Systems, k: K, table: 'act' | 'aim'): Partial<Record<string, Answer<K>>> {
  return (sys[k][table] ?? {}) as Partial<Record<string, Answer<K>>>;
}

/** `run` gives a View each day. Between two of them the worker can hear *Stop*. */
export function* run(m: Machine, s: State, act: Act, until: Minute): Generator<View, Played, boolean> {
  const happened: FactId[] = [];
  const leader = s.slices.court.leader;
  let nextDay = s.slices.time.now + 1440;
  while (s.slices.time.now < until) {
    s.slices.time.queue.sort((a, b) => a.at - b.at || a.lane - b.lane || a.began - b.began || a.tie - b.tie || a.seq - b.seq);
    const item = s.slices.time.queue.shift();
    if (!item || item.at > until) break;
    for (; nextDay <= item.at; nextDay += 1440) {
      const stop = yield m.view(s, leader);
      if (stop) return { state: s, happened, act: { ...act, until: nextDay } };
    }
    happened.push(...handle(m, s, item));
  }
  return { state: s, happened, act };
}
