/** Whole reigns on the real clock, with the real rules of this package and whatever else is on main. */
import type { Act, Content, Fact, FactKind, Form, Int, Kernel, PartName, PersonId, State, View } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { copy, whole } from '@holds/whole';
import { make } from '../src/index.ts';
import { DAY } from '../src/look.ts';

export const YOU: PersonId = 'p:you';
const tuned = (knobs: Record<string, Int>): Content => ({ ...content, knobs: content.knobs.map((k) => (k.id in knobs ? { ...k, value: knobs[k.id] as Int } : k)) });
/** `stub`: parts that stand-ins play. Without it everything that is on main plays. */
export const kernel = (knobs: Record<string, Int> = {}, stub: readonly PartName[] = []): Kernel => {
  if (!make) throw new Error('No affairs.');
  return whole(tuned(knobs), stub, { instead: { affairs: make }, watched: true });
};
/** The act a form stands for, with what is given. */
export const from = (f: Form, more: Partial<Act> = {}): Act => ({ by: YOU, verb: f.verb, to: [], venue: f.venue, at: f.at, before: [], about: null, say: null, give: [], want: [], until: null, ...more });

export class Reign {
  s: State; readonly k: Kernel;
  constructor(k: Kernel, seed: number, more: { first?: boolean; s?: State } = {}) { this.k = k; this.s = more.s ?? k.begin(seed, { first: more.first ?? false, lastNight: [], rivals: 0 }); }
  get now(): number { return this.s.slices.time.now; }
  get mine(): State['slices']['affairs'] { return this.s.slices.affairs; }
  get facts(): Fact[] { return Object.values(this.s.facts).filter((f): f is Fact => !!f).sort((a, b) => Number(a.id.slice(2)) - Number(b.id.slice(2))); }
  view(): View { return this.k.view(this.s, YOU); }
  all<K extends FactKind>(kind: K): Extract<Fact, { kind: K }>[] { return this.facts.filter((f) => f.kind === kind) as Extract<Fact, { kind: K }>[]; }
  play(a: Act): Fact[] { const p = this.k.play(this.s, a); this.s = p.state; return p.happened.map((id) => this.s.facts[id] as Fact); }
  form(fits: (f: Form) => boolean): Form {
    const f = this.view().can.find((x) => !x.blocked && fits(x));
    if (!f) throw new Error('There is no such form.');
    return f;
  }
  do(fits: (f: Form) => boolean, more: Partial<Act> = {}): Fact[] { return this.play(from(this.form(fits), more)); }
  /** Waits, whoever comes, until this day. `each` looks on, and ends it with a true. */
  until(day: number, each?: (v: View) => boolean | void): this {
    while (this.now < day * DAY && !this.s.slices.chronicle.end) { const v = this.view(); if (each?.(v) === true) break; this.play(from(v.can.find((f) => f.verb === 'wait' && !f.blocked) as Form, { until: day * DAY })); }
    return this;
  }
  /** The same moment once more, to be played differently. */
  again(): Reign { return new Reign(this.k, 0, { s: copy(this.s) }); }
}
