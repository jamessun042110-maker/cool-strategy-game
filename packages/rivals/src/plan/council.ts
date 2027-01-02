/** What a ruler makes of a plan as a person, and who says no to it. The style of a ruler comes in only here, by the same table everybody decides by. */
import type { Act, Because, Decision, Form, Goal, Int, PersonId, PowerId, View } from '@holds/contracts';
import { base, goal, sentence, YEAR, type C } from '../half.ts';
import type { Known } from './know.ts';
import { LETTER, type Plan } from './make.ts';

const act = (a: Pick<Act, 'by' | 'verb' | 'to' | 'at'> & Partial<Act>): Act => ({ venue: 'table', before: [], about: null, say: null, give: [], want: [], until: null, ...a });
export const orderOf = (p: Plan, k: Known): Act =>
  act({ by: k.head, verb: 'order', to: [p.carrier], at: k.power.seat, before: k.power.council.filter((x) => x !== p.carrier), about: p.say.about, say: p.say, cause: p.rests });
export const showOf = (p: Plan, k: Known, to: PersonId[]): Act => act({ by: k.head, verb: 'show', to, at: k.power.seat, about: p.say.about, say: p.say, cause: p.rests });
export const callOf = (p: Plan, k: Known, to: PersonId[]): Act => act({ by: k.head, verb: 'call', to, at: k.power.seat, venue: 'hall', about: p.say.about, say: p.say, cause: p.rests });

/** What goes out as a letter: an offer of peace to another ruler, or a word at night to somebody inside a place who might open it. */
export function letterOf(p: Plan, k: Known, to: PersonId): Act {
  const foe = p.say.about as PowerId, letter = act({ by: k.head, verb: 'offer', to: [to], at: k.power.seat, venue: 'letter', cause: p.rests });
  return p.kind === 'peace'
    ? { ...letter, about: foe, say: sentence({ aim: 'guard', by: k.now + YEAR }), give: [goal('stays', k.head, foe)], want: [goal('stays', to, k.power.id)] }
    : { ...letter, about: p.say.about, say: sentence({ aim: 'open', about: p.say.about }), give: [{ ...goal('gets', to, 's:silver'), n: 20 }] };
}

const LIKES: Record<Decision['does'], Int> = { 'as-you-would': 3, 'own-way': 1, usual: 0, 'asks-for': -1, stalls: -1, 'says-yes-does-little': -3, refuses: -3, leaves: -3 };
/** In eighths. The ruler is asked as if somebody they listen to had told them to do it. */
export function liking(p: Plan, k: Known, c: C): { points: Int; because: Because } {
  const says = c.ask.mind.decide(k.head, { ...orderOf(p, k), to: [k.head], before: [] }, c.s);
  return { points: 8 * LIKES[says.does], because: says.because };
}

/** What somebody can be given on the spot: less than two points, and a point is 100 silver. Whoever asks for more has as good as said no. */
const CHEAP = new Set(['is-asked', 'learns']), MOST = 200;
const grants = (d: Decision): boolean => d.asksFor !== null && (CHEAP.has(d.asksFor.that) || ['t:rest', 't:freedom'].includes(d.asksFor.what ?? '') || (d.asksFor.that === 'gets' && ['s:silver', 's:grain'].includes(d.asksFor.what ?? '') && (d.asksFor.n ?? 0) <= MOST));
/** They will see to it, or say that they will. */
export const GOES: ReadonlySet<string> = new Set<Decision['does']>(['as-you-would', 'own-way', 'usual', 'says-yes-does-little']);
/** What the carrier says to the order. If they ask for something small and there are words to give it, the order with that in it, as long as it changes their mind. */
export function asked(p: Plan, k: Known, c: C): { says: Decision; with: Act | null } {
  const order = orderOf(p, k), says = c.ask.mind.decide(p.carrier, order, c.s), more = says.does === 'asks-for' && grants(says) ? legal(k.v, { ...order, give: [says.asksFor!] }) : null;
  return { says, with: more && GOES.has(c.ask.mind.decide(p.carrier, more, c.s).does) ? more : null };
}
/**
 * Whoever would have to carry it can stop it alone. Of the others who are there it takes half who say no aloud. Somebody who says yes and means no is not found out here,
 * and whoever only asks for time or for something else has not said no.
 */
export function consent(p: Plan, k: Known, c: C): { carrier: Decision; carries: boolean; no: Decision[]; yes: boolean } {
  // A letter is written by whoever rules. Then nobody has to carry it, and all of them only have a voice.
  const there = k.power.council.filter((x) => (LETTER[p.kind] || x !== p.carrier) && k.here.includes(x)), { says: carrier, with: given } = asked(p, k, c), no = there.map((x) => c.ask.mind.decide(x, showOf(p, k, [x]), c.s)).filter((d) => d.does === 'refuses' || d.does === 'leaves');
  const carries = !!LETTER[p.kind] || GOES.has(carrier.does) || given !== null;
  return { carrier, carries, no, yes: carries && (there.length === 0 || 2 * no.length < there.length) };
}

/** The act as a form allows it now, with the parts it has no room for left out. Null: it cannot be said today. */
export function legal(v: View, a: Act): Act | null {
  const same = (x: Goal, y: Goal): boolean => x.that === y.that && x.who === y.who && x.what === y.what;
  for (const f of v.can) {
    if (f.blocked || f.verb !== a.verb || (a.venue === 'letter') !== (f.venue === 'letter') || a.to.length > (f.upTo ?? 1) || !a.to.every((x) => f.to.includes(x))) continue;
    // A wall that nobody has begun has no name yet, but the town it is for has one.
    const about = !a.about || f.about.includes(a.about) ? a.about : a.about.startsWith('l:') && f.about.includes(base(a.about as `l:${string}`)) ? base(a.about as `l:${string}`) : undefined;
    const give = a.give.flatMap((g) => { const y = f.goals?.give?.find((x) => same(x, g)); return y ? [g.n !== undefined && y.n !== undefined ? { ...g, n: Math.min(g.n, y.n) } : g] : []; });
    if (about === undefined || give.length < a.give.length || !a.want.every((g) => f.goals?.want?.some((x) => same(x, g)))) continue;
    const say = a.say, may = (x: Form['parts'][number]): boolean => f.parts.includes(x), most = f.means, now = { ...a, about, give, at: f.at, venue: f.venue, before: f.seenBy.filter((x) => !a.to.includes(x)) };
    if (!say) { if (f.aims.length === 0) return now; continue; }
    if (!f.aims.includes(say.aim)) continue;
    const { grain, silver } = say.means.stock, stock = { ...(grain ? { grain: Math.min(grain, most?.stock.grain ?? 0) } : {}), ...(silver ? { silver: Math.min(silver, most?.stock.silver ?? 0) } : {}) };
    const bands = say.means.bands.filter((b) => most?.bands.includes(b)), people = say.means.people.filter((p) => most?.people.includes(p));
    if (bands.length + people.length < say.means.bands.length + say.means.people.length && may('means')) continue;
    return { ...now, say: { ...say, about: say.about && say.about === a.about ? about : say.about, at: may('at') ? say.at : null, by: may('by') ? say.by : null, means: may('means') ? { stock, bands, people } : { stock: {}, bands: [], people: [] }, tellMe: may('tellMe') ? say.tellMe : null, doNot: null, ifThen: null, why: null } };
  }
  return null;
}
