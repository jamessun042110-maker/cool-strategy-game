/** What a ruler makes of a plan as a person, and who says no to it. The style of a ruler comes in only here, by the same table everybody decides by. */
import type { Act, Because, Decision, Form, Int, PersonId, View } from '@holds/contracts';
import type { C } from '../half.ts';
import type { Known } from './know.ts';
import type { Plan } from './search.ts';

const act = (a: Pick<Act, 'by' | 'verb' | 'to' | 'at'> & Partial<Act>): Act => ({ venue: 'table', before: [], about: null, say: null, give: [], want: [], until: null, ...a });
export const orderOf = (p: Plan, k: Known): Act =>
  act({ by: k.head, verb: 'order', to: [p.carrier], at: k.power.seat, before: k.power.council.filter((x) => x !== p.carrier), about: p.say.about, say: p.say, cause: p.rests });
export const showOf = (p: Plan, k: Known, to: PersonId[]): Act => act({ by: k.head, verb: 'show', to, at: k.power.seat, about: p.say.about, say: p.say, cause: p.rests });
export const callOf = (p: Plan, k: Known, to: PersonId[]): Act => act({ by: k.head, verb: 'call', to, at: k.power.seat, venue: 'hall', about: p.say.about, say: p.say, cause: p.rests });

const LIKES: Record<Decision['does'], Int> = { 'as-you-would': 3, 'own-way': 1, usual: 0, 'asks-for': -1, stalls: -1, 'says-yes-does-little': -3, refuses: -3, leaves: -3 };
/** In eighths. The ruler is asked as if somebody they listen to had told them to do it. */
export function liking(p: Plan, k: Known, c: C): { points: Int; because: Because } {
  const says = c.ask.mind.decide(k.head, { ...orderOf(p, k), to: [k.head], before: [] }, c.s);
  return { points: 8 * LIKES[says.does], because: says.because };
}

/** What somebody can be given on the spot. Whoever asks for more has as good as said no. */
const CHEAP = new Set(['is-asked', 'learns']);
const grants = (d: Decision): boolean => d.asksFor !== null && (CHEAP.has(d.asksFor.that) || d.asksFor.what === 't:rest' || d.asksFor.what === 't:freedom');
/**
 * Whoever would have to carry it can stop it alone. Of the others it takes half who say no aloud. Somebody who says yes and means no is not found out here,
 * and whoever only asks for time or for something else has not said no.
 */
export function consent(p: Plan, k: Known, c: C): { carrier: Decision; carries: boolean; no: Decision[]; yes: boolean } {
  const alive = k.power.council.filter((x) => x !== p.carrier && c.s.slices.court.people[x]?.dead === null);
  const carrier = c.ask.mind.decide(p.carrier, orderOf(p, k), c.s), no = alive.map((x) => c.ask.mind.decide(x, showOf(p, k, [x]), c.s)).filter((d) => d.does === 'refuses' || d.does === 'leaves');
  const carries = carrier.does !== 'refuses' && carrier.does !== 'leaves' && carrier.does !== 'stalls' && (carrier.does !== 'asks-for' || grants(carrier));
  return { carrier, carries, no, yes: carries && (alive.length === 0 || 2 * no.length < alive.length) };
}

/** The act as a form allows it now, with the parts it has no room for left out. Null: it cannot be said today. */
export function legal(v: View, a: Act): Act | null {
  for (const f of v.can) {
    if (f.blocked || f.verb !== a.verb || a.to.length > (f.upTo ?? 1) || !a.to.every((x) => f.to.includes(x)) || (a.about && !f.about.includes(a.about))) continue;
    const say = a.say, may = (x: Form['parts'][number]): boolean => f.parts.includes(x), most = f.means;
    if (!say) { if (f.aims.length === 0) return { ...a, at: f.at, venue: f.venue, before: f.seenBy }; continue; }
    if (!f.aims.includes(say.aim)) continue;
    const { grain, silver } = say.means.stock, stock = { ...(grain ? { grain: Math.min(grain, most?.stock.grain ?? 0) } : {}), ...(silver ? { silver: Math.min(silver, most?.stock.silver ?? 0) } : {}) };
    const bands = say.means.bands.filter((b) => most?.bands.includes(b));
    if (bands.length < say.means.bands.length && may('means')) continue;
    return {
      ...a, at: f.at, venue: f.venue, before: f.seenBy.filter((x) => !a.to.includes(x)),
      say: { ...say, at: may('at') ? say.at : null, by: null, means: may('means') ? { stock, bands, people: [] } : { stock: {}, bands: [], people: [] }, tellMe: may('tellMe') ? say.tellMe : null, doNot: null, ifThen: null, why: null },
    };
  }
  return null;
}
