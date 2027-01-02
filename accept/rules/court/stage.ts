/**
 * What the tests of Court stand on: the whole game with stand-ins for everybody else, and Court from its package. A test changes who answers what,
 * what Land deals and what happens when, and then looks at the State, the facts and the news. Nothing here knows how Court works inside.
 *
 * 1 Days and dice · 2 The world a test asks for · 3 The parts around Court · 4 The stage
 */
import { it } from 'vitest';
import type {
  Act, Casting, Decision, Fact, FactBase, FactData, FactId, FactKind, FactOf, Form, Goal, Heard, Int, Json, Kernel, Make, MindApi, Minute, NewFact, Outcome, PartName,
  PersonId, PlaceId, Post, PostId, Queued, Sentence, Services, Silence, State, Verb, View, Vow, Whereabouts,
} from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { codes, goal, layers, sentence } from '@holds/lab/stage';
import { campaign, playerCalled, world as worldOf } from '@holds/robots';
import { copy, part, same, whole } from '@holds/whole';

export { content, copy, goal, layers, same, sentence };

/** A test that needs the package. Skipped until somebody asks for it: HOLDS_PROVE=court npx vitest run accept/rules/court */
export const proof: (name: string, fn: () => void | Promise<void>, timeout?: number) => void =
  (process.env['HOLDS_PROVE'] ?? '').includes('court') ? it : it.skip;

// ------------------------------------------------------------------ 1. Days

export const DAY = 1440, MONTH = 30 * DAY, YEAR = 360 * DAY;
/** Ten in the morning of a day, or another hour. Day 0 is the first. */
export const day = (n: Int, hour: Int = 10): Minute => n * DAY + hour * 60;

// ------------------------------------------------------------------ 2. The world a test asks for

export const YOU: PersonId = 'p:you';
/** The six places of the stand-in for Land, and how far each lies from your seat on foot: 1, 1, 1, 2 and 3 days. The last two are the neighbour's. */
export const HOME: PlaceId = 'l:two-ovens', ACRE: PlaceId = 'l:thin-acre', KITCHEN: PlaceId = 'l:cold-kitchen', MARSH: PlaceId = 'l:long-marsh';
export const FORD: PlaceId = 'l:red-ford', STAIRS: PlaceId = 'l:grey-stairs';
/** Whoever holds a place there. Land gives them these names, so every Court has them. */
export const holder = (at: PlaceId): PersonId => (at === HOME ? YOU : at === STAIRS ? 'p:head-grey-stairs' : `p:holder-${at.slice(2)}`);
/** Three grown people under your roof, without kin and without a post. The stage asks for them in the deal, because nobody can say whom Court deals. */
export const RADDA: PersonId = 'p:radda', MORL: PersonId = 'p:morl', ULPET: PersonId = 'p:ulpet';
export const GUESTS = [RADDA, MORL, ULPET] as const;

export interface World {
  seed?: Int;
  /** In place of the package. The tests of the stage itself use the stand-in. */
  court?: Make<'court'>;
  /** Everybody else as they stand today, the real part where there is one, and all that comes of it. Otherwise stand-ins, and nobody comes or raids. */
  busy?: boolean;
  /** The doorkeeper hears what comes to the door and never passes it on. */
  silent?: boolean;
  /** What somebody answers, whoever asks. Without it everybody says yes. */
  says?: (who: PersonId, asked: Act) => Decision['does'];
  mind?: Partial<MindApi>;
  /** Changes what Land has dealt, before anybody else hears of it. */
  deal?: (o: Outcome<'land'>) => void;
  /** Where the test begins. Day 8, when the first night and the first morning of candidates are over. */
  from?: Minute;
}
export interface Told { who: PersonId; news: Heard; now: Minute; at: Whereabouts | null }

// ------------------------------------------------------------------ 3. The parts around Court

export const standIn = <K extends PartName>(name: K): Make<K> => part(name, [name]);
const nothing = <M>(c: { mine: M }) => ({ mine: c.mine, facts: [], dues: [], acts: [] });

/**
 * People who differ, from a Mind that is not finished: every code is as likely as any other, and it falls from the name and the dice alone.
 * The circle keeps what Mind promises of it: no type with the same first letter twice, and all four letters among the first four, in any order.
 */
export const VARIED: Partial<MindApi> = {
  drawCode: (who, _setting, dice) => dice.pick(codes(), 'code', who),
  drawCircle(dice, n) {
    const order = ['DCNH', 'CHDN', 'NDHC', 'HNCD'][dice.int(0, 3, 'circle', 'order')]!, found: string[] = [];
    const same = (a: string, b: string): boolean => layers(a).type === layers(b).type && layers(a).letters[0] === layers(b).letters[0];
    for (let i = 0; found.length < n; i++) {
      const code = dice.pick(codes().filter((x) => found.length >= 4 || layers(x).letters[0] === order[found.length]), 'circle', String(i));
      if (!found.some((x) => same(x, code))) found.push(code);
    }
    return found;
  },
};

const before = (a: Queued, b: Queued): number => a.at - b.at || a.lane - b.lane || a.began - b.began || a.tie - b.tie || a.seq - b.seq;

// ------------------------------------------------------------------ 4. The stage

type More<K extends FactKind> = Partial<FactBase> & (K extends keyof FactData ? { data: FactData[K] } : { data?: null });

export class Stage {
  readonly k: Kernel;
  readonly seed: Int;
  s: State;
  /** Every fact since the deal, in order, also those the kernel has forgotten. */
  readonly facts: Fact[] = [];
  /** All news that reached anybody since the deal, in order, with where they were. */
  readonly told: Told[] = [];
  /** Who was asked to decide about what, when, and how much news had been read by then. */
  readonly decided: { who: PersonId; asked: Act; now: Minute; read: number }[] = [];
  /** The services as every part is given them. */
  ask!: Services;
  /** What people knew when the deal was over, and who was there. */
  readonly knew: Partial<Record<PersonId, Heard[]>>;
  readonly dealt: Set<string>;
  /** The vows that were there before the test began to do anything. */
  readonly old: Set<string>;

  constructor(w: World = {}) {
    this.seed = w.seed ?? 1;
    const base = <K extends PartName>(name: K): Make<K> => (w.busy ? part(name) : standIn(name));
    this.k = whole(content, [], {
      watched: true,
      instead: {
        court: w.court ?? part('court'), voice: base('voice'), war: base('war'), mind: this.#mind(base('mind'), w), land: this.#land(base('land'), w),
        rivals: w.busy ? base('rivals') : quiet(base('rivals')), affairs: this.#script(base('affairs'), w), chronicle: this.#spy(base('chronicle')),
      },
    });
    this.s = this.k.begin(this.seed, { first: false, lastNight: [], rivals: 0 });
    if (!w.busy) this.change((s) => {
      const { people } = s.slices.court;
      for (const p of Object.values(people)) p.kin = GUESTS.some((x) => x === p.id) ? [] : p.kin.filter((x) => !GUESTS.some((y) => y === x.who));
      for (const id of GUESTS) people[id]!.born = -30 * YEAR;
    });
    this.knew = copy(this.s).slices.court.heard;
    this.dealt = new Set(Object.keys(this.court.people));
    if (!w.busy) this.until(w.from ?? day(8));
    this.old = new Set(Object.keys(this.court.vows));
  }

  #mind(make: Make<'mind'>, w: World): Make<'mind'> {
    return (kit) => {
      const mind = make(kit), { decide } = mind.api;
      Object.assign(mind.api, w.mind, {
        decide: (who, asked, s) => {
          this.decided.push({ who, asked, now: s.slices.time.now, read: this.told.length });
          if (w.busy) return decide(who, asked, s);
          const does = w.says?.(who, asked) ?? 'as-you-would';
          return { by: who, about: asked, does, asksFor: null, hides: keeps(who, asked, s), because: [{ kind: 'habit', weight: 1, fact: null, fn: null, line: 'because.habit' }] };
        },
      } satisfies Partial<MindApi>);
      return mind;
    };
  }
  #land(make: Make<'land'>, w: World): Make<'land'> {
    return (kit) => {
      const land = make(kit), { begin } = land.system;
      land.system.begin = (setup, c, cast) => {
        const o = begin(setup, c, cast);
        if (!w.busy) o.cast = [...(o.cast ?? []), ...GUESTS.map((id): Casting => ({ id, as: 'household', at: HOME, people: 'n:river', of: 'w:you' }))];
        w.deal?.(o);
        return o;
      };
      return land;
    };
  }
  /** Tempo's stand-in also does what a test has written into the calendar: an act that somebody begins, or a fact of any kind. */
  #script(make: Make<'affairs'>, w: World): Make<'affairs'> {
    return (kit) => {
      const { system } = make(kit), { begin, due, news } = system;
      system.begin = (setup, c, cast) => (w.busy ? begin(setup, c, cast) : { ...begin(setup, c, cast), dues: [] });
      system.due = (d, c) => {
        if (d.what === 'stage.act') return { ...nothing(c), acts: [d.act!] };
        if (d.what === 'stage.fact') return { ...nothing(c), facts: [d.data as unknown as NewFact<'told'>] };
        return due.call(system, d, c);
      };
      system.news = (who, h, c) => (w.silent ? nothing(c) : (news?.call(system, who, h, c) ?? nothing(c)));
      return { system };
    };
  }
  #spy(make: Make<'chronicle'>): Make<'chronicle'> {
    return (kit) => {
      this.ask = kit.ask;
      const { system } = make(kit), { hear, news } = system;
      system.hear = (f, c) => { this.facts.push(f); return hear.call(system, f, c); };
      system.news = (who, h, c) => {
        this.told.push({ who, news: { ...h }, now: c.s.slices.time.now, at: c.s.slices.time.bodies[who]?.at ?? null });
        return news?.call(system, who, h, c) ?? nothing(c);
      };
      return { system };
    };
  }

  // ---------------------------------------------------------------- looking

  get now(): Minute { return this.s.slices.time.now; }
  get court(): State['slices']['court'] { return this.s.slices.court; }
  get view(): View { return this.k.view(this.s, YOU); }
  made<K extends FactKind>(kind: K, fits: (f: FactOf<K>) => boolean = () => true): FactOf<K>[] {
    return this.facts.filter((f): f is FactOf<K> => f.kind === kind && fits(f as FactOf<K>));
  }
  /** Every time this news reached this person. */
  news(who: PersonId, id: FactId): Told[] { return this.told.filter((x) => x.who === who && x.news.fact === id); }
  knows(who: PersonId, id: FactId): boolean { return this.knew[who]?.some((h) => h.fact === id) === true || this.news(who, id).length > 0; }
  /** A post of yours, or of somebody else. */
  post(job: string, of: Post['of'] = 'w:you'): Post {
    const found = Object.values(this.court.posts).find((p) => p.job === job && p.of === of);
    if (!found) throw new Error(`${of} has no post "${job}".`);
    return found;
  }
  who(job: string): PersonId {
    const { who } = this.post(job);
    if (!who) throw new Error(`Nobody is ${job}.`);
    return who;
  }
  /** Those posts in your own town that stand empty. */
  empty(): Post[] { return Object.values(this.court.posts).filter((p) => p.of === 'w:you' && p.who === null && p.at.includes(HOME)); }
  /** What somebody has given their word for since the test began. */
  vows(by: PersonId): Vow[] { return Object.values(this.court.vows).filter((v) => v.by === by && !this.old.has(v.id)); }
  minutes(from: PlaceId, to: PlaceId, how: 'foot' | 'rider' = 'rider'): Minute { return this.ask.land.travel(from, to, how, this.now, this.s)!.minutes; }

  // ---------------------------------------------------------------- letting things happen

  /** Something is otherwise than it was dealt. The State is a new one afterwards, so nobody can rely on having seen the old one. */
  change(how: (s: State) => void): this {
    const s = copy(this.s);
    how(s);
    this.s = s;
    return this;
  }
  /** Lets time run until then, whoever comes to the door. */
  until(minute: Minute): this {
    for (let still = 0; this.now < minute;) {
      const f = this.form('wait'), at = this.now;
      this.play({ by: YOU, verb: 'wait', to: [], venue: f.venue, at: f.at, before: [], about: null, say: null, give: [], want: [], until: minute });
      still = this.now === at ? still + 1 : 0;
      if (still > 50) throw new Error(`Time stands still on day ${Math.floor(at / DAY)}.`);
    }
    return this;
  }
  run(minutes: Minute): this { return this.until(this.now + minutes); }

  #plan(what: string, at: Minute, data: Json, act?: Act): void {
    this.change((s) => {
      const t = s.slices.time, item: Queued = { at, lane: 3, began: t.now, tie: 0, seq: t.seq++, what: { due: { at, to: 'affairs', what, data, ...(act ? { act } : {}) } } };
      const i = t.queue.findIndex((q) => before(q, item) > 0);
      t.queue.splice(i < 0 ? t.queue.length : i, 0, item);
    });
  }
  /** Somebody begins an act, now or later. By you it needs no form, because the test and not a player has chosen it. */
  does(by: PersonId, verb: Verb, { at = HOME, to = [], ...more }: Partial<Act> = {}, when: Minute = this.now): this {
    this.#plan('stage.act', when, null, { by, verb, to, venue: 'table', at, before: [], about: null, say: null, give: [], want: [], until: null, cause: [], ...more });
    return this;
  }
  /** Something has happened, at this minute, and whoever is in `seenBy` saw it. A minute later the test goes on. */
  happens<K extends FactKind>(kind: K, more: More<K>): FactOf<K> {
    const n = this.facts.length, at = this.now;
    this.#plan('stage.fact', at, { kind, at, where: HOME, by: null, who: [], act: null, charges: [], cause: [], seenBy: [], data: null, ...more } as unknown as Json);
    this.run(1);
    return this.facts.slice(n).find((f) => f.kind === kind && f.at === at) as FactOf<K>;
  }
  dies(who: PersonId, seenBy: PersonId[] = []): FactOf<'person.died'> {
    const at = this.s.slices.time.bodies[who]?.at;
    return this.happens('person.died', { who: [who], where: typeof at === 'string' ? at : null, data: { of: 'accident' }, seenBy });
  }

  // ---------------------------------------------------------------- your own acts, by the forms

  form(verb: Verb, fits: (f: Form) => boolean = () => true): Form {
    const f = this.view.can.find((x) => x.verb === verb && !x.blocked && fits(x));
    if (!f) throw new Error(`Nothing in "can" lets you "${verb}" on day ${Math.floor(this.now / DAY)}.`);
    return f;
  }
  play(act: Act): Fact[] {
    const p = this.k.play(this.s, act);
    this.s = p.state;
    const no = this.facts.filter((f) => f.kind === 'cannot' && f.by === YOU && f.at === this.now && f.act?.verb === act.verb && p.happened.includes(f.id))[0];
    if (no) throw new Error(`"${act.verb}" was refused: ${no.because?.[0].line}.`);
    return p.happened.map((id) => this.s.facts[id]!);
  }
  /** The plainest act a form stands for, and what the test wants otherwise. */
  do(verb: Verb, to: PersonId | null, venue: Act['venue'], more: Partial<Act> = {}): Fact[] {
    const f = this.form(verb, (x) => x.venue === venue && (to === null ? x.to.length === 0 : x.to.includes(to)) && (more.at === undefined || x.at === more.at));
    return this.play({ ...plain(f, to), ...more });
  }
  /** You write to somebody, whatever it may be about. Gives back the minute. */
  write(to: PersonId, verbs: readonly Verb[] = ['tell', 'ask', 'promise', 'order']): Minute {
    const open = this.view.can.filter((f) => f.venue === 'letter' && !f.blocked && f.to.includes(to)), at = this.now;
    const f = verbs.flatMap((v) => open.filter((x) => x.verb === v))[0];
    if (!f) throw new Error(`Nothing in "can" lets you write to ${to} on day ${Math.floor(at / DAY)}.`);
    this.play(plain(f, to));
    return at;
  }

  // ---------------------------------------------------------------- a robot in your place

  /** Lets the monkey play for so many days, and says after every act what you saw before it. */
  async wander(days: Int, each: (v: View, before: Minute) => void = () => undefined): Promise<this> {
    const who = await playerCalled('monkey');
    this.s = campaign(this.k, { world: worldOf(this.seed), who, days: Math.floor(this.now / DAY) + days, from: { s: this.s, acts: [], at: [] }, each: (m) => { if (m.v) each(m.v, m.before); } }).s;
    return this;
  }
}

/** What Mind would answer about something that is kept from whoever asks: at rung 2 it is said to nobody but them, face to face, and above that not at all. */
function keeps(who: PersonId, asked: Act, s: Readonly<State>): Silence | null {
  const alone = asked.before.length === 0 && (asked.venue === 'table' || asked.venue === 'road'), named = asked.about ? [asked.about, ...(s.about[asked.about] ?? [])] : [];
  return (asked.verb === 'ask' && (s.slices.mind.silences[who] ?? []).find((x) => x.about === asked.by && x.rung > (alone ? 2 : 1) && named.includes(x.fact))) || null;
}
/** The neighbour's stand-in raids every ninety days. Here it does not. */
function quiet(make: Make<'rivals'>): Make<'rivals'> {
  return (kit) => {
    const { system } = make(kit), { begin } = system;
    system.begin = (setup, c, cast) => ({ ...begin(setup, c, cast), dues: [] });
    return { system };
  };
}
function plain(f: Form, to: PersonId | null): Act {
  const claim: Goal | undefined = f.verb === 'tell' ? f.goals?.claim?.[0] : undefined, say: Sentence | null = f.aims[0] ? sentence(f.aims[0]) : null;
  const needs = f.verb === 'ask' || (f.verb === 'tell' && !claim);
  return {
    by: YOU, verb: f.verb, to: to ? [to] : [], venue: f.venue, at: f.at, before: [], about: needs ? (f.about[0] ?? null) : null, say, ...(claim ? { claims: claim } : {}),
    give: f.verb === 'promise' ? (f.goals?.give ?? []).slice(0, 1) : [], want: [], until: null,
  };
}
/** "j:judge@l:thin-acre", held since the first day and handed over face to face. */
export const postAt = (job: string, at: PlaceId, who: PersonId, more: Partial<Post> = {}): Post => {
  const id: PostId = `j:${job}@${at}`;
  return { id, of: 'w:you', at: [at], job, who, since: 0, givenBy: YOU, handedOver: 0, unpaid: 0, ...more };
};
