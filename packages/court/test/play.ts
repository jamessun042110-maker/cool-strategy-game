/** What Court's tests need: whole reigns with somebody who watches every word that passes, and short words for playing by hand. */
import type { Act, Ctx, Decision, Fact, FactId, Form, Heard, Kernel, Kit, Make, Minute, Outcome, PersonId, PlaceId, Sentence, State, Verb, View } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { stubs } from '@holds/stubs';
import { diceOf, PARTS, whole, type More } from '@holds/whole';
import { anything } from '@holds/whole/robot';
import { make } from '../src/index.ts';

export const DAY = 1440, YEAR = 360 * DAY, YOU: PersonId = 'p:you', SEAT: PlaceId = 'l:two-ovens';
const real = make!;
export const base = (at: PlaceId): PlaceId => at.split('/')[0] as PlaceId;
export const placeOf = (who: PersonId, s: Readonly<State>): PlaceId | null => {
  const at = s.slices.time.bodies[who]?.at ?? s.slices.court.people[who]?.home;
  return typeof at === 'string' ? base(at) : null;
};

/** One thing that somebody learnt: when, where they stood, and from whom. */
export interface Learnt { who: PersonId; h: Heard; at: PlaceId | null }
type Does = (a: Act, c: Ctx<'court'>) => Outcome<'court'>;
/** Real Court, and whoever watches is asked about every line it hands on, in the moment it does. */
export function overheard(told: (x: Learnt, f: Fact | undefined, s: Readonly<State>, kit: Kit) => void): Make<'court'> {
  return (kit) => {
    const { api, system } = real(kit);
    const watch = <O extends { told?: { who: PersonId; news: Heard }[] }>(o: O, s: Readonly<State>): O => {
      for (const { who, news } of o.told ?? []) told({ who, h: news, at: placeOf(who, s) }, s.facts[news.fact], s, kit);
      return o;
    };
    const all = (list: Partial<Record<string, Does>>): Partial<Record<string, Does>> => Object.fromEntries(Object.entries(list).map(([k, f]) => [k, (a, c) => watch(f!(a, c), c.s)] as [string, Does]));
    return { api, system: {
      ...system, due: (d, c) => watch(system.due(d, c), c.s), hear: (f, c) => watch(system.hear(f, c), c.s), news: (who, h, c) => watch(system.news!(who, h, c), c.s), letter: (a, c) => watch(system.letter!(a, c), c.s),
      act: all(system.act!) as NonNullable<typeof system.act>, aim: all(system.aim!),
    } };
  };
}
/** Everybody but Court is a stand-in, and `decide` says what the test wants it to. */
export function answering(decide: (who: PersonId, asked: Act, usual: Decision) => Decision['does'] | null): Make<'mind'> {
  return (kit) => {
    const { api, system } = stubs.mind(kit), says = api.decide;
    api.decide = (who, asked, s) => { const usual = says(who, asked, s), does = decide(who, asked, usual); return does ? { ...usual, does } : usual; };
    return { api, system };
  };
}
/** War is a stand-in that also makes happen, or has somebody do, whatever the test has put down for a minute. */
const happening: Make<'war'> = (kit) => {
  const { api, system } = stubs.war(kit), usual = system.due!.bind(system);
  return { api, system: { ...system, due: (d, c) => (d.what === 'test.happens' ? { mine: c.mine, facts: [d.data as never], dues: [], acts: [] } : d.what === 'test.does' ? { mine: c.mine, facts: [], dues: [], acts: [d.act!] } : usual(d, c)) } };
};
export const stubbed = (more: More['instead'] = {}): Kernel => whole(content, PARTS, { watched: true, instead: { court: real, war: happening, ...more } });
export const PLAINLY: Sentence = { aim: 'promise', about: null, at: null, by: null, means: { stock: {}, bands: [], people: [] }, doNot: null, ifThen: null, tellMe: null, why: null, left: [] };
export const SETUP = { first: false, lastNight: [], rivals: 0 } as const;

export class Reign {
  s: State;
  readonly k: Kernel;
  constructor(k: Kernel, seed = 1) { this.k = k; this.s = k.begin(seed, { ...SETUP, lastNight: [] }); }
  get now(): Minute { return this.s.slices.time.now; }
  get view(): View { return this.k.view(this.s, YOU); }
  get facts(): Fact[] { return Object.values(this.s.facts); }
  form(verb: Verb, fits: (f: Form) => boolean = () => true): Form {
    const f = this.view.can.find((x) => x.verb === verb && fits(x));
    if (!f) throw new Error(`No form for "${verb}".`);
    return f;
  }
  play(act: Act): Fact[] {
    const had = new Set(Object.keys(this.s.facts));
    this.s = this.k.play(this.s, act).state;
    return this.facts.filter((f) => !had.has(f.id));
  }
  /** The first form that fits, filled with what is given. */
  do(verb: Verb, more: Partial<Act> = {}, fits: (f: Form) => boolean = () => true): Fact[] {
    const f = this.form(verb, (x) => fits(x) && (more.to ?? []).every((p) => x.to.includes(p)) && (more.at === undefined || x.at === more.at) && (more.venue === undefined || x.venue === more.venue)
      && (more.about === undefined || more.about === null || x.about.includes(more.about)));
    // Some words carry a reason and a day if one likes. Without either they are said plainly.
    return this.play({ by: YOU, verb, to: [], venue: f.venue, at: f.at, before: [], about: null, say: f.aims[0] === 'promise' ? PLAINLY : null, give: [], want: [], until: null, ...more });
  }
  /** Lets time run until this minute, whoever comes. */
  until(minute: Minute): Fact[] {
    const all: Fact[] = [];
    while (this.now < minute) all.push(...this.do('wait', { until: minute }));
    return all;
  }
  /** Something takes place in a minute, whoever is there sees it, and Court hears of it like of anything else. */
  happens(kind: Fact['kind'], fact: Partial<Omit<Fact, 'data' | 'kind'>> & { data: unknown; where: PlaceId }, at = this.now + 1): FactId {
    const here = Object.keys(this.s.slices.court.people).filter((p) => this.s.slices.court.people[p as PersonId]!.dead === null && placeOf(p as PersonId, this.s) === fact.where) as PersonId[];
    this.due('war', 'test.happens', { kind, at, by: null, who: [], act: null, charges: [], cause: [], seenBy: here, ...fact }, at);
    return this.until(at + 1).find((f) => f.kind === kind && f.at === at)!.id;
  }
  /** Somebody else does something of their own accord. */
  other(act: Partial<Act> & Pick<Act, 'by' | 'verb'>, at = this.now + 1): Fact[] {
    this.due('war', 'test.does', null, at, { to: [], venue: 'table', at: placeOf(act.by, this.s) ?? SEAT, before: [], about: null, say: null, give: [], want: [], until: null, ...act });
    return this.until(at + 1);
  }
  /** Puts something down for a minute. */
  due(to: 'war' | 'court', what: string, data: unknown, at: Minute, act?: Act): void {
    const s = JSON.parse(JSON.stringify(this.s)) as State, { queue } = s.slices.time, lane = what.startsWith('body.') ? 0 : 3;
    const i = queue.findIndex((q) => q.at > at);
    queue.splice(i < 0 ? queue.length : i, 0, { at, lane, began: this.now, tie: 0, seq: 0, what: { due: { at, to, what, data: data as never, ...(act ? { act } : {}) } } });
    this.s = s;
  }
  /** Whoever does anything, for so many days. */
  anything(days: number, seed = 1): void {
    for (let n = 0; this.now < days * DAY && !this.s.slices.chronicle.end; n++) this.s = this.k.play(this.s, anything.choose(this.view, diceOf(seed + n))).state;
  }
  knows(who: PersonId, fact: FactId): Heard | undefined { return this.s.slices.court.heard[who]?.filter((h) => h.fact === fact).at(-1); }
}
