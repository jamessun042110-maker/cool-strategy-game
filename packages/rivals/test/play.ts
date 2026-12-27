/** What the tests of Rivals need: a kernel with the real rulers in it, the stand-ins for everybody else, and short words for playing it. */
import type { Act, Content, Fact, FactId, FactKind, Form, Goal, Heard, Kernel, PersonId, PlaceId, PowerId, State, Verb, View } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { PARTS, whole, type More } from '@holds/whole';
import type { Half } from '../src/half.ts';
import { rulers } from '../src/index.ts';
import { league } from '../src/league/index.ts';
import { plan } from '../src/plan/index.ts';
import { spied } from './spy.ts';

export const DAY = 1440, YOU: PersonId = 'p:you', HOME: PlaceId = 'l:two-ovens', NEIGHBOUR: PowerId = 'w:grey-stairs', HEAD: PersonId = 'p:head-grey-stairs';
/** The stand-in for War lets one household in six stand on the wall and wants no more men than that. The rulers reckon with it here, and with the real War outside the tests. */
const AS_STANDS: Record<string, number> = { 'rivals.onWall': 17, 'rivals.storm.open': 100, 'rivals.storm.bank': 170, 'rivals.storm.stone': 240 };
export const CONTENT: Content = { ...content, knobs: content.knobs.map((k) => (k.id in AS_STANDS ? { ...k, value: AS_STANDS[k.id]! } : k)) };
/** Stand-ins everywhere, except for the rulers and whatever `more` puts in. */
export const withRulers = (more: More = {}, halves: { plan?: Half; league?: Half } = {}): Kernel =>
  whole(CONTENT, PARTS, { watched: true, ...more, instead: { rivals: rulers({ league, ...halves, plan: spied(halves.plan ?? plan) }), ...more.instead } });

export class World {
  s: State;
  constructor(readonly k: Kernel, seed = 1, level: 0 | 1 | 2 = 0) { this.s = k.begin(seed, { first: false, lastNight: [], rivals: level }); }
  get now(): number { return this.s.slices.time.now; }
  /** What a ruler is after, from now on. */
  wants(who: PersonId, want: Goal, fear?: Goal): this { const card = this.s.slices.mind.cards[who]!; card.want = want; card.settlesFor = want; if (fear) card.fear = fear; return this; }
  /** Somebody has told them this, face to face or by letter, and it may be untrue. */
  told(who: PersonId, claims: Goal, from: PersonId = 'p:pedlar', how: Heard['how'] = 'told'): FactId {
    const id: FactId = `f:said-${Object.keys(this.s.facts).length}`, at = this.now;
    this.s.facts[id] = { id, kind: 'said', at, where: this.s.slices.court.people[who]!.home, by: from, who: [who], act: null, charges: [], cause: [], seenBy: [who], data: { claims } };
    (this.s.slices.court.heard[who] ??= []).push({ fact: id, as: { claims }, from, at, how });
    return id;
  }
  view(who: PersonId = YOU): View { return this.k.view(this.s, who); }
  form(verb: Verb, fits: (f: Form) => boolean = () => true): Form {
    const f = this.view().can.find((x) => x.verb === verb && !x.blocked && fits(x));
    if (!f) throw new Error(`No form for "${verb}".`);
    return f;
  }
  do(verb: Verb, more: Partial<Act> = {}, fits: (f: Form) => boolean = () => true): Fact[] {
    const f = this.form(verb, (x) => fits(x) && (more.to ?? []).every((p) => x.to.includes(p)) && (more.venue === undefined || x.venue === more.venue));
    const p = this.k.play(this.s, { by: YOU, verb, to: [], venue: f.venue, at: f.at, before: [], about: null, say: null, give: [], want: [], until: null, ...more });
    this.s = p.state;
    return p.happened.map((id) => this.s.facts[id]!);
  }
  /** Lets time run until this minute, whoever comes, and looks at each stop. */
  until(minute: number, look: () => void = () => undefined): this {
    while (this.now < minute && !this.s.slices.chronicle.end) { this.do('wait', { until: minute }); look(); }
    return this;
  }
  made<K extends FactKind>(kind: K): Extract<Fact, { kind: K }>[] { return Object.values(this.s.facts).filter((f) => f.kind === kind) as Extract<Fact, { kind: K }>[]; }
  fact(id: FactId): Fact { return this.s.facts[id]!; }
}
