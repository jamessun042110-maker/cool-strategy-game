/** A small world by hand for the tests of Mind, so that they need neither the kernel nor any other team. */
import type {
  Act, Band, Card, Charge, Code, Dice, Fact, FactData, FactId, FactKind, Goal, Int, Kit, Person, PersonId, Place, PlaceId, Post, PostId, Reading, Ref, Sentence, Services,
  State, Venue,
} from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { charge } from '../src/person/charge.ts';
import { read } from '../src/person/read.ts';

export const YOU: PersonId = 'p:you', DAY = 1440;
export function dice(seed: Int): Dice {
  const int: Dice['int'] = (low, high, ...key) => {
    let h = (2166136261 ^ seed) >>> 0;
    for (const x of key.join('|')) h = Math.imul(h ^ x.charCodeAt(0), 16777619) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0;
    return low + (((h ^ (h >>> 16)) >>> 0) % (high - low + 1));
  };
  return { int, chance: (perMille, ...key) => int(0, 999, ...key) < perMille, pick: (from, ...key) => from[int(0, from.length - 1, ...key)]! };
}
const notAsked = (): never => { throw new Error('This test has nobody who answers for another team'); };
export const card = (more: Partial<Card> = {}): Card => ({
  want: { that: 'gets', who: 't:rest', what: null }, settlesFor: { that: 'gets', who: 't:rest', what: null }, fear: { that: 'loses', who: 't:rest', what: null },
  line: { that: 'loses', who: 't:rest', what: null }, protects: null, believesWrongly: null, elsewhere: [], ownDate: null, talksTo: [], trusts: [], caresFor: [], watches: [],
  rolls: { pro: 0, con: 0, silence: 0 }, goodLeader: 99, cannotRespect: 99, ...more,
});
export const goal = (that: Goal['that'], who: Ref, what: Ref | null = null, n?: Int): Goal => ({ that, who, what, ...(n === undefined ? {} : { n }) });
export const say = (aim: Sentence['aim'], about: Ref | null, more: Partial<Sentence> = {}): Sentence => ({
  aim, about, at: null, by: null, means: { stock: {}, bands: [], people: [] }, doNot: null, ifThen: null, tellMe: null, why: null, left: [], ...more,
});

export class World {
  s: State;
  readonly kit: Kit;
  private n = 0;
  readonly tuning: Record<string, Int>;
  constructor(tuning: Record<string, Int> = {}) {
    this.tuning = tuning;
    this.s = {
      v: 1, seed: 1, facts: {}, about: {}, ext: {},
      slices: {
        time: { now: 0, seq: 0, gear: 'watch', nightsAwake: 0, evening: 0, bodies: {}, queue: [] },
        court: { leader: YOU, people: {}, posts: {}, seats: [null, null, null, null, null, null, null], doorkeeper: null, heard: {}, vows: {}, riders: {} },
        mind: { cards: {}, stances: {}, silences: {}, inner: {}, landed: {}, pairs: {} },
        land: { places: {}, roads: [], usages: [], rounds: {}, kept: {}, sky: [] },
        rivals: { powers: {}, beliefs: {}, plans: {} },
        war: { bands: {}, field: null, sieges: [], calls: [], captives: [], taken: {} },
        affairs: { open: {}, pegs: [], demands: [], held: [], standing: [], meeting: null, waiting: [], spots: {} },
        chronicle: { pictures: [], byNames: [], sewer: YOU, child: YOU, end: null },
        voice: { said: [] },
      },
    };
    const ask = {
      mind: { read: notAsked }, voice: { text: notAsked },
      land: { ties: () => [], burdens: () => [], doors: () => [], margins: () => ({ holder: 0, voice: 0 }), travel: () => ({ minutes: DAY, via: [] }) },
      war: { wouldCome: () => [], strength: () => 0 },
      court: {
        knows: (who: PersonId, fact: FactId) => this.s.slices.court.heard[who]?.find((h) => h.fact === fact) ?? null,
        under: (roof: PlaceId) => Object.values(this.s.slices.court.people).filter((p) => p.home === roof && !p.dead).map((p) => p.id),
        post: (who: PersonId) => Object.values(this.s.slices.court.posts).filter((p) => p.who === who),
      },
    } as unknown as Services;
    this.kit = {
      ask, content,
      tune: (id) => {
        const v = tuning[id] ?? content.knobs.find((k) => k.id === id)?.value;
        if (v === undefined) throw new Error(`There is no knob "${id}"`);
        return v;
      },
    };
    this.person(YOU, null);
  }
  get now(): Int { return this.s.slices.time.now; }
  set now(at: Int) { this.s.slices.time.now = at; }
  person(id: PersonId, code: Code | null, more: Partial<Person> = {}, life?: Partial<Card>): PersonId {
    this.s.slices.court.people[id] = {
      id, name: `name.${id}`, sex: 'f', people: 'n:river', born: -40 * 518400, dead: null, home: 'l:ferry', kin: [], code, skill: {}, honesty: 3, courage: 3, ...more,
    };
    if (code) this.s.slices.mind.cards[id] = card(life);
    return id;
  }
  place(id: PlaceId, more: Partial<Place> = {}): Place {
    return this.s.slices.land.places[id] = {
      id, name: `place.${id}`, people: 'n:river', x: 0, y: 0, kind: 'town', households: 300, larder: 3000, stock: { grain: 1000, silver: 200, hands: 300 }, wall: 0, gift: null,
      holder: null, voice: null, answersTo: null, works: [], ...more,
    };
  }
  post(job: string, who: PersonId | null, at: PlaceId = 'l:ferry'): PostId {
    const id: PostId = `j:${job}@${at}`;
    this.s.slices.court.posts[id] = { id, of: 'w:you', at: [at], job, who, since: 0, givenBy: YOU, handedOver: 0, unpaid: 0 } satisfies Post;
    return id;
  }
  band(id: Band['id'], captain: PersonId, men: Int, more: Partial<Band> = {}): Band['id'] {
    this.s.slices.war.bands[id] = { id, of: 'w:you', captain, from: 'l:ferry', men, mounted: false, at: 'l:ferry', homeBy: null, food: 0, unpaid: 0, ...more };
    return id;
  }
  fact<K extends FactKind>(kind: K, data: K extends keyof FactData ? FactData[K] : null, more: Partial<Fact> = {}): Fact {
    const f = { id: `f:${++this.n}`, at: this.now, kind, data, where: 'l:ferry', by: YOU, who: [], act: null, charges: [], cause: [], seenBy: [], ...more } as unknown as Fact;
    this.s.facts[f.id] = f;
    for (const ref of new Set([f.by, ...f.who, f.where && (f.where.split('/')[0] as PlaceId)])) if (ref) (this.s.about[ref] ??= []).push(f.id);
    for (const who of f.seenBy) (this.s.slices.court.heard[who] ??= []).push({ fact: f.id, as: f.data, from: null, at: f.at, how: 'saw' });
    return f;
  }
  act(verb: Act['verb'], to: PersonId[], more: Partial<Act> = {}): Act {
    return { by: YOU, verb, to, venue: 'hall', at: 'l:ferry', before: [], about: null, say: null, give: [], want: [], until: null, ...more };
  }
  /** Somebody does it now, and a fact says so. */
  does(verb: Act['verb'], to: PersonId[], more: Partial<Act> = {}, kind: FactKind = 'said'): Fact {
    const a = this.act(verb, to, more);
    return this.fact(kind as 'said', { claims: null }, { by: a.by, who: a.to, act: a, where: a.at, charges: charge(a, this.s), cause: a.cause ?? [], seenBy: [...new Set([a.by, ...a.to, ...a.before])] });
  }
  /** Read it and remember it, as the system does when news arrives. */
  reads(who: PersonId, f: Fact): Reading {
    const r = read(this.kit, who, f, this.s), m = this.s.slices.mind;
    m.stances[who] = [...(m.stances[who] ?? []).filter((x) => x.about !== r.stance.about), r.stance];
    m.inner[who] = r.inner;
    m.landed[who] = { fact: f.id, step: r.step };
    return r;
  }
}
export const on = (charges: Charge[], who: PersonId): string[] => charges.filter((c) => c.on.includes(who)).map(write);
/** "L+2 pressed", with an exclamation mark if it hurt. */
export const write = (c: Charge): string => `${c.fn}${c.sign > 0 ? '+' : c.sign < 0 ? '-' : ''}${c.size} ${c.on.length > 0 ? c.mode : 'shown'}${c.harm ? '!' : ''}`;
export type { Venue };
