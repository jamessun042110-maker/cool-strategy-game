/** What the tests of the clock need: a kernel of stubs whose slices are guarded, and short words for playing it. */
import type { Act, Content, Fact, FactKind, Form, Kernel, PersonId, PlaceId, Sentence, State, Verb, View } from '@holds/contracts';
import { diceOf, PARTS, whole, type More } from '@holds/whole';
import { anything } from '@holds/whole/robot';

export const DAY = 1440, YOU: PersonId = 'p:you';
export const EMPTY: Content = { affairs: [], firstNight: [], posts: [], lines: [], usages: [], peoples: [], placeNames: [], stones: [], knobs: [] };
export const SETUP = { first: true, lastNight: [], rivals: 0 } as const;
export const stubbed = (more: More = {}): Kernel => whole(EMPTY, PARTS, { watched: true, ...more });
export const begun = (k: Kernel, seed = 1): State => k.begin(seed, { ...SETUP, lastNight: [] });

export class Reign {
  s: State;
  acts: Act[] = [];
  constructor(readonly k: Kernel, seed = 1, s?: State) { this.s = s ?? begun(k, seed); }
  get now(): number { return this.s.slices.time.now; }
  get view(): View { return this.k.view(this.s, YOU); }
  form(verb: Verb, fits: (f: Form) => boolean = () => true): Form {
    const f = this.view.can.find((x) => x.verb === verb && fits(x));
    if (!f) throw new Error(`No form for "${verb}".`);
    return f;
  }
  play(act: Act): Fact[] {
    const p = this.k.play(this.s, act);
    this.s = p.state;
    this.acts.push(p.act);
    return p.happened.map((id) => this.s.facts[id]!);
  }
  /** The first form that fits, filled with what is given. */
  do(verb: Verb, more: Partial<Act> = {}, fits: (f: Form) => boolean = () => true): Fact[] {
    const f = this.form(verb, (x) => fits(x) && (more.to ?? []).every((p) => x.to.includes(p)) && (more.at === undefined || x.at === more.at) && (more.venue === undefined || x.venue === more.venue));
    return this.play({ by: YOU, verb, to: [], venue: f.venue, at: f.at, before: [], about: null, say: null, give: [], want: [], until: null, ...more });
  }
  wait(until: Act['until'] = null): Fact[] { return this.do('wait', { until }); }
  /** Lets time run until this minute, whoever comes. */
  until(minute: number): Fact[] {
    const all: Fact[] = [];
    while (this.now < minute) all.push(...this.wait(minute));
    return all;
  }
  random(acts: number, seed = 7): this {
    for (let i = 0; i < acts && !this.s.slices.chronicle.end; i++) this.play(anything.choose(this.view, diceOf(seed + i)));
    return this;
  }
  made(kind: FactKind): Fact[] { return Object.values(this.s.facts).filter((f) => f?.kind === kind) as Fact[]; }
}
export const say = (x: Pick<Sentence, 'aim'> & Partial<Sentence>): Sentence =>
  ({ about: null, at: null, by: null, means: { stock: {}, bands: [], people: [] }, doNot: null, ifThen: null, tellMe: null, why: null, left: [], ...x });
export const kinds = (list: Fact[]): FactKind[] => list.map((f) => f.kind);
export const HOME: PlaceId = 'l:two-ovens';
