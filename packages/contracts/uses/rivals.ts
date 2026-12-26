/** Rivals: a ruler looks at the map as she knows it, wants a place, and wins over the one who would have to take it. */
import type { Act, Belief, Ctx, Form, Goal, Outcome, PersonId, Power, Sentence, View } from '@holds/contracts';

/** What she believes, with source and date. The ties are those she has heard of, which may no longer be true. */
export function look(c: Ctx<'rivals'>, head: PersonId, v: View): Belief[] {
  return v.places.map((p): Belief => {
    const holder = p.holder?.value ?? null, whose = p.whose.value;
    const men = v.bands.filter((b) => b.at.value === p.id).reduce((n, b) => n + b.men.value, 0);
    const ties = holder && whose ? c.ask.land.ties(holder, whose, c.s, head) : [];
    return { place: p.id, holder, voice: p.voice?.value ?? null, ties, burdens: 0, men, asOf: p.whose.asOf, from: p.whose.saidBy };
  });
}

export function turn(c: Ctx<'rivals'>, me: Power): Outcome<'rivals'> {
  const nothing: Outcome<'rivals'> = { mine: c.mine, facts: [], dues: [], acts: [] };
  const general = me.council[0];
  if (!me.head || !general) return nothing;
  const v = c.view(me.head);
  const beliefs = look(c, me.head, v);
  c.mine.beliefs[me.id] = beliefs;

  // Equal places are sorted by id with `<`, so that every browser chooses the same one.
  const weakest = beliefs
    .filter((b) => b.ties.length < 2)
    .sort((a, b) => a.men - b.men || (a.place < b.place ? -1 : 1))[0];
  const form = weakest && v.can.find((f) => canOrder(f, general, weakest));
  if (!weakest || !form) return nothing;

  const why: Goal = { that: 'holds', who: me.head, what: weakest.place };
  const say: Sentence = {
    aim: 'take', about: weakest.place, at: weakest.place, by: null, means: { stock: {}, bands: [], people: [] },
    doNot: null, ifThen: null, tellMe: 'when-done', why, left: ['by', 'means'],
  };
  const order: Act = {
    by: me.head, verb: 'order', to: [general], venue: form.venue, at: form.at, before: form.seenBy, about: weakest.place, say,
    give: [], want: [], until: null, cause: [],
  };
  // The best plan falls if nobody will carry it.
  if (c.ask.mind.decide(general, order, c.s).does === 'refuses') return nothing;
  c.mine.plans[me.id] = [say];
  return { ...nothing, acts: [order] };
}
const canOrder = (f: Form, whom: PersonId, b: Belief): boolean =>
  f.verb === 'order' && !f.blocked && f.to.includes(whom) && f.aims.includes('take') && f.about.includes(b.place);
