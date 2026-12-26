/** Tempo: somebody stands in the yard while you are away. The doorkeeper holds it back, leaves two signs, and tells you late. */
import type { Act, Affair, Ctx, Demand, Fact, FactId, FirstNight, Held, NewFact, Outcome, PersonId, System } from '@holds/contracts';

const nothing = (c: Ctx<'affairs'>): Outcome<'affairs'> => ({ mine: c.mine, facts: [], dues: [], acts: [] });

/** A sign has the held news as its cause. An innocent one looks the same and has another. */
const sign = (line: string, of: Fact, saw: PersonId, at: number): NewFact<'sign'> => ({
  kind: 'sign', at, where: of.where, by: null, who: [], act: null, data: { line }, charges: [], cause: [of.id], seenBy: [saw],
});

/** One comes at dawn, two close at 02:00. A place, a person and a word are touched once each, and at least one comes from outside. */
export function dealNight(c: Ctx<'affairs'>, lastNight: string[]): FirstNight[] {
  const open = c.content.firstNight.filter((n) => !lastNight.includes(n.id));
  const early = open.filter((n) => n.closes === '02:00');
  const deals = open.filter((n) => n.closes === 'dawn').flatMap((dawn) => early.flatMap((a, i) => early.slice(i + 1).map((b) => [dawn, a, b])));
  const legal = deals.filter((d) => new Set(d.map((n) => n.hurts)).size === 3 && d.some((n) => n.outside));
  return c.dice.pick(legal, 'night');
}

export const affairs: System<'affairs'> = {
  owns: 'affairs',
  begin(setup, c) {
    dealNight(c, setup.lastNight);
    return nothing(c);
  },
  /** Somebody's next step, or the day on which a held matter is told. */
  due(d, c) {
    if (d.what === 'door.tell') {
      const held = c.mine.held.find((h) => h.news === d.data);
      if (!held) return nothing(c);
      c.mine.held = c.mine.held.filter((h) => h !== held);
      const told: NewFact<'told-late'> = {
        kind: 'told-late', at: d.at, where: null, by: held.by, who: [c.s.slices.court.leader], act: null,
        data: { news: held.news, heldFor: d.at - held.since }, charges: [], because: held.because, cause: [held.news], seenBy: [held.by, c.s.slices.court.leader],
      };
      return { ...nothing(c), facts: [told] };
    }
    const a: Affair | undefined = c.mine.open[d.what as Affair['id']];
    const kind = c.content.affairs.find((k) => k.id === a?.kind);
    if (!a || !kind) return nothing(c);
    const could = kind.ways.map((w): Act => ({
      by: a.of, verb: w.verb, to: [c.s.slices.court.leader], venue: 'hall', at: 'l:two-ovens/yard', before: [], about: a.wish.what, say: null,
      give: [], want: [a.wish], until: null, cause: a.since ? [a.since] : [],
    }));
    const own = c.ask.mind.own(a.of, c.s, could);
    a.next = own?.does ?? null;
    a.moved = d.at;
    return { ...nothing(c), acts: own ? [own.does] : [] };
  },
  hear: (_f, c) => nothing(c),
  /** The doorkeeper hears that somebody has come. Does the clock stop? */
  news(who, h, c) {
    const f = c.s.facts[h.fact];
    const door = c.s.slices.court.doorkeeper, leader = c.s.slices.court.leader;
    if (f?.kind !== 'came' || !f.by || who !== door) return nothing(c);
    const at = f.where ?? 'l:two-ovens';
    const demand: Demand = {
      id: f.id, from: null, who: f.by, at, about: f.by, hurts: 'person', opens: f.at, closes: f.at + 3 * 1440, nearest: door, state: 'open',
    };
    c.mine.demands.push(demand);
    const answer = c.ask.mind.wake(door, h, c.mine.standing, c.s);
    if (answer.wake) {
      const wake: NewFact<'wake'> = {
        kind: 'wake', at: h.at, where: at, by: door, who: [leader], act: null, data: null, charges: [], because: answer.because, cause: [f.id],
        seenBy: [door, leader],
      };
      return { ...nothing(c), facts: [wake] };
    }
    const held: Held = { news: f.id, by: door, since: h.at, tellBy: answer.tellBy, signs: [], because: answer.because };
    c.mine.held.push(held);
    return {
      ...nothing(c),
      facts: [sign('sign.strange-horse', f, leader, h.at), sign('sign.second-bowl', f, leader, h.at)],
      dues: [{ at: answer.tellBy, to: 'affairs', what: 'door.tell', data: f.id }],
    };
  },
  act: { see: (_a, c) => nothing(c) },
  /** "Nessit, open the gate to them." She has gone there, an hour has passed, and now it is open until somebody says otherwise. */
  aim: {
    open(a, c) {
      c.mine.spots[a.at] = { is: 'open', by: a.by, since: c.s.slices.time.now };
      const done: NewFact<'order.done'> = {
        kind: 'order.done', at: c.s.slices.time.now, where: a.at, by: a.by, who: [], act: a, data: { aim: 'open' }, charges: [],
        cause: a.cause ?? [], seenBy: [a.by],
      };
      return { ...nothing(c), facts: [done] };
    },
  },
};

/** The matter closes, whether you came or not. What you let them know, and whether you said why, is kept. */
export function unattended(d: Demand, leader: PersonId, sent: PersonId | null, word: FactId | null, toldWhy: FactId | null, now: number): NewFact<'unattended'> {
  const waited = now - d.opens;
  return {
    kind: 'unattended', at: now, where: d.at, by: leader, who: d.who ? [d.who] : [], act: null, data: { demand: d.id, waited, sent, word, toldWhy },
    charges: d.who ? [{ fn: 'T', sign: 1, size: 2, mode: 'asked', on: [d.who], act: 'kept_waiting', ...(sent || word ? {} : { harm: true }) }] : [],
    cause: [d.id], seenBy: d.who ? [d.who] : [],
  };
}
