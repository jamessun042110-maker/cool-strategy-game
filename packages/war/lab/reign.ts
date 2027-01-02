/** A small world of stand-ins with the real War in it, and short words for playing it. */
import type { Act, Aim, Band, BandId, Fact, FactKind, FactOf, Form, Kernel, Make, PersonId, PlaceId, Sentence, State, Verb, View } from '@holds/contracts';
import { content, steppe } from '@holds/contracts/content';
import { whole, type More } from '@holds/whole';
import { make } from '../src/system.ts';

export const YOU: PersonId = 'p:you', DAY = 1440;
export const world = (more: More = {}): Kernel => whole(content, ['court', 'land', 'rivals', 'affairs', 'chronicle', 'voice'], { instead: { war: make }, watched: true, ...more });
/** The real country from April 1190, where everybody rides. */
export const grass = (more: More = {}): Kernel => whole(steppe, ['court', 'land', 'rivals', 'affairs', 'chronicle', 'voice'], { instead: { war: make }, watched: true, ...more });

export class Reign {
  s: State;
  readonly k: Kernel;
  constructor(k: Kernel = world(), seed = 1) { this.k = k; this.s = k.begin(seed, { first: true, lastNight: [], rivals: 0 }); }
  get now(): number { return this.s.slices.time.now; }
  get view(): View { return this.k.view(this.s, YOU); }
  get bands(): Band[] { return Object.values(this.s.slices.war.bands); }
  form(verb: Verb, fits: (f: Form) => boolean = () => true): Form {
    // What was interrupted stands there as it was, and nobody here wants to go on with it.
    const f = this.view.can.find((x) => x.verb === verb && !x.again && fits(x));
    if (!f) throw new Error(`No form for "${verb}".`);
    return f;
  }
  play(act: Act): Fact[] {
    const p = this.k.play(this.s, act);
    this.s = p.state;
    return p.happened.map((id) => this.s.facts[id]!);
  }
  do(verb: Verb, more: Partial<Act> = {}, fits: (f: Form) => boolean = () => true): Fact[] {
    const f = this.form(verb, (x) => fits(x) && (more.to ?? []).every((p) => x.to.includes(p)) && (more.at === undefined || x.at === more.at) && (more.about === undefined || more.about === null || x.about.includes(more.about)));
    return this.play({ by: YOU, verb, to: [], venue: f.venue, at: f.at, before: [], about: null, say: null, give: [], want: [], until: null, ...more });
  }
  until(minute: number): void { while (this.now < minute && !this.s.slices.chronicle.end) this.do('wait', { until: minute }); }
  made<K extends FactKind>(...kinds: K[]): FactOf<K>[] { return Object.values(this.s.facts).filter((f) => (kinds as FactKind[]).includes(f!.kind)) as FactOf<K>[]; }
}
export const say = (x: Pick<Sentence, 'aim'> & Partial<Sentence>): Sentence =>
  ({ about: null, at: null, by: null, means: { stock: {}, bands: [], people: [] }, doNot: null, ifThen: null, tellMe: null, why: null, left: [], ...x });
export type { PlaceId };
export interface Errand { by: PersonId; at: PlaceId; aim: Aim; bands?: BandId[]; stock?: Sentence['means']['stock']; day?: number }
/** What somebody else's half of the game would give: on that day (the second, if none is named) each captain sets out with the sentence as it stands. */
export const errands = (...list: Errand[]): Make<'war'> => (kit) => {
  const real = make(kit);
  return {
    ...real,
    system: {
      ...real.system,
      due: (d, c) => {
        const out = real.system.due(d, c), today = Math.floor(c.s.slices.time.now / DAY), now = d.what === 'day' ? list.filter((x) => (x.day ?? 2) === today) : [];
        return { ...out, acts: [...out.acts, ...now.map((x): Act => ({ by: x.by, verb: 'go', to: [], venue: 'road', at: x.at, before: [], about: x.at, say: say({ aim: x.aim, about: x.at, means: { stock: x.stock ?? {}, bands: x.bands ?? [], people: [] } }), give: [], want: [], until: null, cause: [] }))] };
      },
    },
  };
};
