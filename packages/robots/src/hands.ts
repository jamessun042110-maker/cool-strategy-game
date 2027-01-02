/** From an idea to an act that a form covers. A robot says what matters to it, and everything else is left as the form has it. */
import type { Act, Aim, Form, Goal, Int, Minute, PersonId, Ref, Sentence } from '@holds/contracts';

export interface Idea {
  to?: PersonId | readonly PersonId[];
  at?: Form['at'];
  venue?: Form['venue'];
  about?: Ref;
  aim?: Aim;
  /** As much of it as the form allows. */
  stock?: Sentence['means']['stock'];
  bands?: 'all' | readonly Ref[];
  people?: readonly PersonId[];
  by?: Minute;
  tellMe?: Sentence['tellMe'];
  /** With the first "do not", the first "if" and the first reason the form offers. */
  inFull?: true;
  /** A part of a goal is enough: { what: 's:grain', n: 40 } finds the one that gives grain, and asks for no more of it than there is. */
  give?: Partial<Goal> | readonly Partial<Goal>[];
  want?: Partial<Goal> | readonly Partial<Goal>[];
  claims?: Partial<Goal>;
  until?: Goal | Minute;
}
const list = <T>(x: T | readonly T[] | undefined): readonly T[] => (x === undefined ? [] : Array.isArray(x) ? (x as readonly T[]) : [x as T]);
/** Those of the goals on offer that are meant, or null if one of them is not on offer. */
function goals(from: readonly Goal[] | undefined, wished: readonly Partial<Goal>[]): Goal[] | null {
  const found: Goal[] = [];
  for (const w of wished) {
    const g = (from ?? []).find((x) => (Object.keys(w) as (keyof Goal)[]).every((k) => k === 'n' || w[k] === x[k]) && !found.includes(x));
    if (!g) return null;
    found.push(w.n !== undefined && g.n !== undefined ? { ...g, n: Math.max(1, Math.min(w.n, g.n)) } : g);
  }
  return found;
}

/** Null if this form does not cover the idea. */
export function fit(f: Form, x: Idea, me: PersonId, now: Minute): Act | null {
  const may = (p: Form['parts'][number]): boolean => f.parts.includes(p), to = x.to === undefined ? f.to.slice(0, 1) : list(x.to);
  if (f.blocked || (x.at && f.at !== x.at) || (x.venue && f.venue !== x.venue)) return null;
  if (to.length > (f.upTo ?? 1) || to.some((p) => !f.to.includes(p)) || (x.about && !f.about.includes(x.about))) return null;
  if (x.aim ? !f.aims.includes(x.aim) : f.aims.length > 1 && f.verb !== 'go') return null;
  if (x.by !== undefined && (!may('by') || x.by <= now)) return null;
  // Somebody who may be given something is meant: "grain" for whoever it is said to.
  const give = goals(f.goals?.give, list(x.give).map((g) => (g.what?.startsWith('s:') && !g.who && to[0] ? { that: 'gets', who: to[0], ...g } : g)));
  const want = goals(f.goals?.want, list(x.want)), claims = x.claims ? goals(f.goals?.claim, [x.claims]) : [];
  if (!give || !want || !claims) return null;
  // A visit that is offered for one matter is meant for that one. Without it the act would be the other form, which may be closed in the evening.
  const matter = x.about ?? (f.verb === 'see' && f.about.length === 1 ? f.about[0]! : null);
  const act: Act = { by: me, verb: f.verb, to: [...to], venue: f.venue, at: f.at, before: [], about: matter, say: null, give, want, until: null };
  if (claims[0]) act.claims = claims[0];
  // To tell somebody nothing is no act.
  if (f.verb === 'tell' && !act.claims && act.about === null) { const claim = f.goals?.claim?.[0], news = f.about.at(-1); if (claim) act.claims = claim; else if (news) act.about = news; else return null; }
  if (x.until !== undefined) {
    if (f.verb === 'wait' && typeof x.until === 'number' ? x.until <= now : !(f.untils ?? []).some((u) => JSON.stringify(u) === JSON.stringify(x.until))) return null;
    act.until = x.until;
  }
  const aim = x.aim ?? (f.verb === 'go' ? undefined : f.aims[0]);
  if (aim) {
    const stock: Sentence['means']['stock'] = {}, most = f.means;
    if (may('means')) for (const [k, n] of Object.entries(x.stock ?? {}) as [keyof typeof stock, Int][]) { const m = Math.min(n, most?.stock[k] ?? 0); if (m > 0) stock[k] = m; }
    const bands = !may('means') ? [] : x.bands === 'all' ? [...(most?.bands ?? [])] : (most?.bands ?? []).filter((b) => x.bands?.includes(b));
    // Marching has another price than going alone, so a form that lists bands is for somebody who takes one along.
    if (bands.length === 0 && (x.bands || (f.verb === 'go' && (most?.bands.length ?? 0) > 0))) return null;
    const sign = x.inFull && may('ifThen') ? f.goals?.sign?.[0] : undefined;
    act.say = {
      aim, about: x.about ?? null, at: null, by: x.by ?? null, means: { stock, bands, people: may('means') ? (x.people ?? []).filter((p) => most?.people.includes(p)) : [] },
      doNot: x.inFull && may('doNot') ? (f.nots?.[0] ?? null) : null, ifThen: sign ? { sign, then: 'come-back' } : null,
      tellMe: may('tellMe') ? (x.tellMe ?? 'when-done') : null, why: x.inFull && may('why') ? (f.goals?.why?.at(-1) ?? null) : null, left: [],
    };
  }
  return act;
}
