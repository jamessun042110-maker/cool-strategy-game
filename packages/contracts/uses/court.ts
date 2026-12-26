/** Court: an order goes out by rider, arrives, is read, decided on, filled and carried. And news travels from one person to the next. */
import type { Act, Ctx, Fact, Form, Heard, NewFact, Outcome, PersonId, System, Vow, VowId } from '@holds/contracts';

const nothing = (c: Ctx<'court'>): Outcome<'court'> => ({ mine: c.mine, facts: [], dues: [], acts: [] });
const RIDERS = 4;

export const court: System<'court'> = {
  owns: 'court',
  begin: (_setup, c, cast) => {
    for (const x of cast) {
      c.mine.people[x.id] = {
        id: x.id, name: `name.${x.id}`, sex: c.dice.chance(500, 'sex', x.id) ? 'f' : 'm', people: x.people, born: -c.dice.int(25, 60, 'age', x.id) * 518400,
        dead: null, home: x.at, kin: x.kinOf ? [{ who: x.kinOf.who, as: x.kinOf.as }] : [],
        code: c.ask.mind.drawCode(x.id, 'town', c.dice), skill: {}, honesty: c.dice.int(0, 5, 'honesty', x.id), courage: c.dice.int(0, 5, 'courage', x.id),
      };
    }
    return nothing(c);
  },
  act: {
    /** The words are said. In one room they are heard at once, otherwise a rider carries them and is away for twice the way. */
    order(a, c) {
      const now = c.s.slices.time.now;
      const to = a.to[0];
      const there = to && c.s.slices.time.bodies[to]?.at;
      if (!to || !there) return nothing(c);
      const way = a.venue === 'letter' && typeof there === 'string' ? c.ask.land.travel(a.at, there, 'rider', now, c.s) : null;
      const minutes = way?.minutes ?? 0;
      if (minutes > 0) (c.mine.riders[a.by] ??= []).push(now + 2 * minutes);
      return { ...nothing(c), dues: [{ at: now + minutes, to: 'court', what: 'arrive.order', data: null, act: a }] };
    },
    /** "You swore to send Cold Kitchen forty sacks." The number stands in the goal. */
    promise(a, c) {
      const id: VowId = `v:${c.s.slices.time.now}-${a.by.slice(2)}`;
      const vow: Vow = { id, kind: 'promise', by: a.by, to: a.to, words: a, heard: a.before, due: a.say?.by ?? null, state: 'open' };
      c.mine.vows[id] = vow;
      const made: NewFact<'vow.made'> = {
        kind: 'vow.made', at: c.s.slices.time.now, where: a.at, by: a.by, who: a.to, act: a, data: { vow: id }, charges: c.ask.mind.charge(a, c.s),
        cause: a.cause ?? [], seenBy: [a.by, ...a.to, ...a.before],
      };
      return { ...nothing(c), facts: [made] };
    },
  },
  /** Two dues in one minute: the order is heard and read, and then it is decided on. */
  due(d, c) {
    const a = d.act, who = a?.to[0];
    if (!a || !who) return nothing(c);
    const inRoom = a.venue === 'letter' ? [] : [a.by, ...a.before];
    if (d.what === 'arrive.order') {
      const given: NewFact<'order.given'> = {
        kind: 'order.given', at: d.at, where: a.at, by: a.by, who: [who], act: a, data: null, charges: c.ask.mind.charge(a, c.s),
        cause: a.cause ?? [], seenBy: [who, ...inRoom],
      };
      return { ...nothing(c), facts: [given], dues: [{ at: d.at, to: 'court', what: 'arrive.answer', data: null, act: a }] };
    }
    if (d.what !== 'arrive.answer') return nothing(c);
    const answer = c.ask.mind.decide(who, a, c.s);
    const goes = answer.does === 'as-you-would' || answer.does === 'own-way' || answer.does === 'usual';
    const carried = goes && a.say ? c.ask.mind.fill(who, a.say, c.s, answer) : null;
    const said: NewFact<'answered'> = {
      kind: 'answered', at: d.at, where: a.at, by: who, who: [a.by], act: a, data: { does: answer.does, asksFor: answer.asksFor },
      charges: [], because: answer.because, cause: a.cause ?? [], seenBy: [who, ...inRoom],
    };
    return { ...nothing(c), facts: [said], acts: carried?.does ?? [] };
  },
  /** Whoever saw it knows it at once. */
  hear(f, c) {
    return { ...nothing(c), told: f.seenBy.map((who) => ({ who, news: learn(c, who, f, null) })) };
  },
};

/** Writes into `heard` in place, and cuts the list when it gets long. Copying it each time would cost seconds a year. */
export function learn(c: Ctx<'court'>, who: PersonId, f: Fact, from: PersonId | null): Heard {
  const h: Heard = { fact: f.id, as: f.data, from, at: c.s.slices.time.now, how: from ? 'told' : 'saw' };
  const list = (c.mine.heard[who] ??= []);
  list.push(h);
  if (list.length >= 120) list.splice(0, list.length - 60);
  return h;
}

/** With no rider at home the letter cannot go, and the form says who is out until when. */
export function letterForm(c: Ctx<'court'>, by: PersonId, to: PersonId[]): Form {
  const now = c.s.slices.time.now;
  const out = (c.mine.riders[by] ?? []).filter((back) => back > now);
  const form: Form = {
    verb: 'order', at: 'l:two-ovens', venue: 'letter', to, about: ['l:two-ovens/gate'], aims: ['hold', 'open'], parts: ['aim', 'about', 'by', 'tellMe'],
    costs: 0, full: 240, seenBy: [],
  };
  if (out.length < RIDERS) return form;
  return { ...form, blocked: { who: null, text: '', key: 'blocked.no-rider', fact: null, at: Math.min(...out) } };
}
export type { Act };
