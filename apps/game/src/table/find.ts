/** Where on the map each thing that can be done is found. Every form of `can` stands on at least one leaf, and a test holds that. */
import type { Form, Line, Matter, PersonId, PlaceId, Ref, View } from '@holds/contracts';
import { keyOf, speaksOf } from '../game/draft.ts';
import { here, placeOf } from '../say.ts';

export const goes = (f: Form): boolean => f.verb === 'go' || f.verb === 'see';
const once = (forms: readonly Form[]): Form[] => forms.filter((f, i) => forms.findIndex((g) => keyOf(g) === keyOf(f)) === i);

/** Somebody who could be sent about something, and the form that sends them. */
export interface Sender { form: Form; who: PersonId; about: Ref }
export const senders = (v: View, ...refs: (Ref | null)[]): Sender[] =>
  v.can.filter((f) => f.verb === 'order' && !f.blocked && f.venue !== 'letter').flatMap((form) => {
    const about = refs.find((r): r is Ref => r !== null && form.about.includes(r));
    return about ? form.to.map((who) => ({ form, who, about })) : [];
  }).filter((x, i, all) => all.findIndex((y) => y.who === x.who) === i);

/** On the leaf of a place: ways there, whatever is about it, and at home also what is done without speaking to anybody. */
export function ofPlace(v: View, id: PlaceId): Form[] {
  const home = placeOf(here(v)) === id;
  return once(v.can.filter((f) => f.verb !== 'wait' && f.verb !== 'order' && (goes(f) && f.to.length === 0 ? placeOf(f.at) === id || f.about.includes(id) : f.about.includes(id) || (home && f.to.length === 0))));
}
/** On the leaf of a matter: going there, dealing with it, asking about it, and letting time run until it comes. */
export function ofMatter(v: View, m: Matter): Form[] {
  const go = v.can.filter((f) => goes(f) && speaksOf(f, m.about, m.at)), rest = v.can.filter((f) => !goes(f) && f.about.includes(m.about));
  const wait = v.can.filter((f) => f.verb === 'wait' && f.untils?.length === 1 && m.due !== null && f.untils[0] === m.due.value);
  return once([...go, ...rest.filter((f) => !['order', 'wait', 'ask'].includes(f.verb)), ...rest.filter((f) => f.verb === 'ask'), ...wait]);
}
export const ofPerson = (v: View, id: PersonId): Form[] => v.can.filter((f) => f.to.includes(id));

/**
 * At a table with several people nobody reads a list of ten things. What is for all of them stands there at rest, what is for one of them
 * comes when you turn to that person, and what is about a thing stands beside the words in which it was spoken of.
 */
export interface Company { rest: Form[]; of: Map<PersonId, Form[]>; beside: Map<Line, { form: Form; about: Ref }[]> }
const LAST = ['ask', 'tell', 'offer', 'show', 'share', 'see', 'go', 'wait'];
export function inCompany(v: View, who: readonly PersonId[], said: readonly Line[]): Company {
  const beside: Company['beside'] = new Map(), rest: Form[] = [], of: Company['of'] = new Map(who.map((p) => [p, []]));
  for (const f of v.can) {
    if (f.verb === 'name' || f.verb === 'judge') {
      const spoken = f.about.flatMap((about) => { const line = [...said].reverse().find((l) => l.fact === about); return line ? [{ line, about }] : []; });
      for (const { line, about } of spoken) beside.set(line, [...(beside.get(line) ?? []), { form: f, about }]);
      if (spoken.length === f.about.length && spoken.length > 0) continue;
    }
    const here = f.to.filter((p) => who.includes(p));
    for (const p of here) of.get(p)!.push(f);
    // A seat, an order or an oath is for one person. A question, a word and the way out are for the table.
    if (here.length === 0 || here.length < f.to.length || (f.to.length > 1 && f.verb !== 'seat')) rest.push(f);
  }
  const rank = (f: Form) => { const i = LAST.indexOf(f.verb); return i < 0 ? 4.5 : i; };
  return { rest: rest.sort((a, b) => rank(a) - rank(b)), of, beside };
}
