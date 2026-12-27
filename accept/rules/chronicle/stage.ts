/**
 * The ground the tests of Chronicle stand on: the real clock, a small country made by hand, and a Court that makes only what a test tells it to.
 * Every other part is quiet, so whatever stands on the hem was put there because of a deed in the test.
 *
 * 1 Who there is · 2 Deeds · 3 The quiet parts · 4 A reign · 5 What a picture, a caption and a back must be
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { it } from 'vitest';
import { content } from '@holds/contracts/content';
import type {
  Act, Because, Code, Ctx, Due, EndScene, EndStage, Fact, FactBase, FactData, FactId, FactKind, Fn, Form, Heard, How, Int, Json, Kernel, Kit, Line, LineKey, Make, MindApi,
  Minute, NewFact, Outcome, Parts, PersonId, Picture, PlaceId, Reason, ReasonKind, Said, Silence, SliceName, Slices, Stance, State, System, View, VowId,
} from '@holds/contracts';
import { act, codes, goal, sentence, stage, stanceOf, type Somebody } from '@holds/lab/stage';
import { copy, part, whole } from '@holds/whole';

export { content, copy };

const asked = (process.env['HOLDS_PROVE'] ?? '').includes('chronicle');
/** Only a finished Chronicle can pass these, so they sleep until they are called: HOLDS_PROVE=chronicle npx vitest run accept/rules/chronicle */
export const proof = (name: string, fn: () => void | Promise<void>, timeout: Int = 60_000): void => { (asked ? it : it.skip)(name, fn, timeout); };

export const DAY = 1440, YEAR = 360 * DAY;
/** Noon of a day. Day 0 is the first. */
export const noon = (day: Int): Minute => day * DAY + 720;
/** The minute in which accounts are read, in the year with this number, counted from 0. */
export const midwinter = (year: Int): Minute => (year * 360 + 315) * DAY + 360;

// ------------------------------------------------------------------ 1. Who there is

export const YOU: PersonId = 'p:you', HESSA: PersonId = 'p:hessa', MIP: PersonId = 'p:mip', TESKE: PersonId = 'p:teske', DORREM: PersonId = 'p:dorrem';
export const HOUSE: PlaceId = 'l:town/you', TOWN: PlaceId = 'l:town';
/** Everybody who lives under your roof. Hessa is the only old woman among them and Mip the only child. Hessa and Mip have no seat at the table. */
export const HOUSEHOLD: readonly PersonId[] = [HESSA, MIP, TESKE, DORREM, 'p:bannet', 'p:nessit'];
const many = (name: string, n: Int): PersonId[] => Array.from({ length: n }, (_, i): PersonId => `p:${name}-${i + 1}`);
/** Three peoples outside: 24 in three river towns, 14 in two hill towns, 14 with their herds. None of them has a post or a seat. */
export const RIVER = many('river', 24), HILLS = many('hill', 14), CAMP = many('camp', 14);
export const OUTSIDE: readonly PersonId[] = [...RIVER, ...HILLS, ...CAMP];
/** The first of the hills heads the only other power. */
export const RIVAL: PersonId = 'p:hill-1';
const PLACES: Record<PlaceId, { name: string; people: `n:${string}`; at: [Int, Int]; of: 'w:you' | 'w:hill' | null; holder: PersonId; voice: PersonId }> = {
  'l:town': { name: 'Two Ovens', people: 'n:river', at: [400, 500], of: 'w:you', holder: YOU, voice: TESKE },
  'l:cold-kitchen': { name: 'Cold Kitchen', people: 'n:river', at: [500, 420], of: 'w:you', holder: 'p:river-1', voice: 'p:river-2' },
  'l:sallow-weir': { name: 'Sallow Weir', people: 'n:river', at: [300, 600], of: 'w:you', holder: 'p:river-9', voice: 'p:river-10' },
  'l:oxwait': { name: 'Oxwait', people: 'n:river', at: [600, 600], of: null, holder: 'p:river-17', voice: 'p:river-18' },
  'l:high-cut': { name: 'High Cut', people: 'n:immery', at: [700, 300], of: 'w:hill', holder: RIVAL, voice: 'p:hill-2' },
  'l:iron-stair': { name: 'Iron Stair', people: 'n:immery', at: [800, 250], of: 'w:hill', holder: 'p:hill-8', voice: 'p:hill-9' },
  'l:nearly-there': { name: 'Nearly There', people: 'n:walkers', at: [200, 300], of: null, holder: 'p:camp-1', voice: 'p:camp-2' },
};
const NAMES: Record<PersonId, string> = { [YOU]: 'Harl', [HESSA]: 'Hessa', [MIP]: 'Mip', [TESKE]: 'Teske', [DORREM]: 'Dorrem', 'p:bannet': 'Bannet', 'p:nessit': 'Nessit' };
const homeOf = (who: PersonId): PlaceId => {
  const [, people = '', n = '0'] = who.split(/[:-]/), i = Number(n) - 1;
  if (people === 'river') return (['l:cold-kitchen', 'l:sallow-weir', 'l:oxwait'] as const)[Math.floor(i / 8)]!;
  if (people === 'hill') return i < 7 ? 'l:high-cut' : 'l:iron-stair';
  return people === 'camp' ? 'l:nearly-there' : HOUSE;
};
/** A whole State on the first day. Nobody holds anything for or against anybody yet, and every code is another one. */
function country(seed: Int, change: Partial<Record<PersonId, Somebody>>, coded: (i: Int) => Code): State {
  const house: Record<PersonId, Somebody> = {
    [YOU]: { age: 35, sex: 'm' }, [HESSA]: { age: 63, sex: 'f' }, [MIP]: { age: 9, sex: 'f' }, [TESKE]: { age: 41, sex: 'f', post: 'steward', seat: 1 },
    [DORREM]: { age: 38, sex: 'm', post: 'watch_captain', seat: 2 }, 'p:bannet': { age: 45, sex: 'm', post: 'priest', seat: 4 },
    'p:nessit': { age: 33, sex: 'f', post: 'doorkeeper', seat: 5 },
  };
  const outside = Object.fromEntries(OUTSIDE.map((id, i): [PersonId, Somebody] => [id, { age: 21 + (i * 7) % 29 }]));
  const all = { ...house, ...outside } as Record<PersonId, Somebody>;
  (Object.keys(all) as PersonId[]).forEach((id, i) => {
    const home = homeOf(id);
    all[id] = { home, at: id in house ? TOWN : home,
      people: PLACES[home === HOUSE ? TOWN : home]!.people, ...(id === YOU ? {} : { code: coded(i) }), ...all[id], ...change[id] };
  });
  const places = Object.fromEntries(Object.entries(PLACES).map(([id, p]) => [id,
    { name: p.name, people: p.people, x: p.at[0], y: p.at[1], answersTo: p.of, holder: p.holder, voice: p.voice }]));
  const s = stage(all, { now: 0, seed, places,
    powers: { 'w:you': { name: 'Two Ovens' }, 'w:hill': { name: 'High Cut', head: RIVAL, seat: 'l:high-cut' } }, doorkeeper: 'p:nessit' });
  s.slices.mind.pairs = {};
  const taken = new Set<string>(Object.values(NAMES));
  for (const p of Object.values(s.slices.court.people)) {
    p.name = NAMES[p.id] ?? content.peoples.find((x) => x.id === p.people)!.names.find((x) => !taken.has(x))!;
    taken.add(p.name);
  }
  return s;
}

// ------------------------------------------------------------------ 2. Deeds

type More<K extends FactKind> = Partial<Omit<FactBase, 'id' | 'cause'>> & { cause?: FactId[] } & (K extends keyof FactData ? { data: FactData[K] } : { data?: null });
/**
 * A fact that has not happened yet. Whoever did it has seen it, and so have you and Hessa, unless `seenBy` says otherwise: what one of you two has not
 * heard of is not sewn (`Talk.known` and `Talk.open` in the contracts).
 */
export const about = <K extends FactKind>(kind: K, more: More<K>): NewFact =>
  ({ at: 0, where: TOWN, by: null, who: [], act: null, charges: [], cause: [], data: null,
     seenBy: [...new Set([...(more.by ? [more.by] : []), YOU, HESSA])], ...more, kind }) as unknown as NewFact;
type Own = Partial<Omit<FactBase, 'id' | 'cause' | 'act'>> & { cause?: FactId[] };
/** Things people talk about, each as the team that makes them would write it down. */
export const deeds = {
  burned: (at: PlaceId, by: PersonId = YOU, more: Own = {}) =>
    about('place.burned', { where: at, by, act: act('go', { by, at, venue: 'road', say: sentence('burn', { about: at }) }), data: { households: 90 }, ...more }),
  won: (at: PlaceId, by: PersonId = YOU, more: Own = {}) => about('field.won',
    { where: at, by, data: { of: by === YOU ? 'w:you' : 'w:hill', over: by === YOU ? 'w:hill' : 'w:you', men: [300, 280], lost: 12 }, ...more }),
  lost: (at: PlaceId, by: PersonId = YOU, more: Own = {}) => about('field.lost',
    { where: at, by, data: { of: by === YOU ? 'w:you' : 'w:hill', to: by === YOU ? 'w:hill' : 'w:you', men: [300, 420], lost: 61 }, ...more }),
  married: (a: PersonId, b: PersonId, more: Own = {}) => about('person.married',
    { where: homeOf(a), by: a, who: [a, b], act: act('swear', { by: a, to: b, at: homeOf(a), give: [goal('marries', a, b)] }), ...more }),
  died: (who: PersonId, of: FactData['person.died']['of'] = 'age', more: Own = {}) => about('person.died',
    { where: homeOf(who) === HOUSE ? TOWN : homeOf(who), who: [who], data: { of }, ...more }),
  judged: (who: PersonId, more: Own = {}) => about('judged',
    { by: YOU, who: [who], act: act('judge', { by: more.by ?? YOU, to: who, give: [goal('pays', who, 's:silver', { n: 10 })] }), ...more }),
  starved: (at: PlaceId, two: [PersonId, PersonId], more: Own = {}) => about('starved', { where: at, who: two, data: { households: 2 }, ...more }),
  built: (at: PlaceId, by: PersonId = DORREM, more: Own = {}) => about('work.done', { where: at, by, data: { what: 'bridge' }, ...more }),
  opened: (at: PlaceId, by: PersonId, more: Own = {}) => about('gate.opened', { where: at, by, ...more }),
  /** Needs a vow of `Reign.swear`. */
  broken: (vow: VowId, words: Act, more: Own = {}) => about('vow.broken', { by: words.by, who: words.to, act: words, data: { vow }, ...more }),
};
/** One reason, with a family of lines that no other reason in the test should share. */
export const because = (kind: ReasonKind, fn: Fn = 'L', place: Int = 4, fact: FactId | null = null): Because =>
  [{ kind, weight: 2, fact, fn, line: `because.${kind}.${fn}${place}` } satisfies Reason];

/** Word of a deed reaches some people. Missing: from Dorrem, on the next day, as it was, and they were told. */
export interface Word { who: readonly PersonId[]; from?: PersonId; after?: Minute; how?: How; as?: Fact['data'] }
/** So many outsiders hear of it from Dorrem within two days, out of all three peoples in turn. */
export const crowd = (n: Int, more: Omit<Word, 'who'> = {}): Word =>
  ({ who: Array.from({ length: 24 }, (_, i) => [RIVER[i], HILLS[i], CAMP[i]]).flat().filter((x) => x !== undefined && x !== RIVAL).slice(0, n) as PersonId[], ...more });

// ------------------------------------------------------------------ 3. The quiet parts

const still = <K extends SliceName>(c: Ctx<K>): Outcome<K> => ({ mine: c.mine, facts: [], dues: [], acts: [] });
/** Holds what it was given and does nothing. */
const quiet = <K extends SliceName>(owns: K, mine: () => Slices[K]): System<K> =>
  ({ owns, begin: (_setup, c) => ({ ...still(c), mine: mine() }), due: (_d, c) => still(c), hear: (_f, c) => still(c) });

/** What happened, kept outside the State, so that a test still knows it when the kernel has forgotten. */
export interface Log { facts: Fact[]; knew: Map<FactId, Set<PersonId>> }
type Told = { fact: FactId; word: Word };

/** Makes the facts a test has put on the calendar and brings the news of them. It keeps `heard`, the dead and the open vows, as the contracts say. */
function courtOf(first: State, log: Log): Parts['court'] {
  const stub = part('court', ['court']), waiting: Word[][] = [];
  type C = Ctx<'court'>;
  const tell = (c: C, f: FactId, word: Word, saw: boolean): Outcome<'court'> => {
    const told: { who: PersonId; news: Heard }[] = [], fact = c.s.facts[f];
    if (!fact) return still(c);
    for (const who of word.who) {
      const died = c.mine.people[who]?.dead ?? null;
      if (died !== null && died < c.s.slices.time.now) continue;
      const list = (c.mine.heard[who] ??= []);
      if (list.some((h) => h.fact === f)) continue;
      const news: Heard = { fact: f, as: word.as === undefined ? fact.data : word.as,
        from: saw ? null : (word.from ?? DORREM), at: c.s.slices.time.now, how: word.how ?? (saw ? 'saw' : 'told') };
      list.push(copyOf(news));
      if (list.length >= 120) list.splice(0, list.length - 60);
      log.knew.get(f)?.add(who);
      told.push({ who, news });
    }
    return { ...still(c), told };
  };
  return (kit) => ({
    api: {
      ...stub(kit).api,
      under: (roof, s) => Object.values(s.slices.court.people).filter((p) => p.dead === null && (p.home === roof || p.home.startsWith(`${roof}/`))).map((p) => p.id),
    },
    system: {
      ...quiet('court', () => copy(first).slices.court),
      due(d, c) {
        if (d.what === 'stage.deed') {
          const { fact, words } = d.data as unknown as { fact: NewFact<'said'>; words: Word[] };
          waiting.push(words);
          // Whoever has died by then sees nothing any more.
          return { ...still(c), facts: [{ ...copyOf(fact), at: c.s.slices.time.now, seenBy: fact.seenBy.filter((who) => c.mine.people[who]?.dead === null) }] };
        }
        if (d.what === 'arrive.word') { const { fact, word } = d.data as unknown as Told; return tell(c, fact, word, false); }
        return still(c);
      },
      hear(f, c) {
        log.facts.push(copyOf(f));
        log.knew.set(f.id, new Set());
        if (f.kind === 'person.died' || f.kind === 'starved') for (const who of f.who) {
          const p = c.mine.people[who];
          if (p) p.dead = f.at;
          c.mine.seats = c.mine.seats.map((x) => (x === who ? null : x));
        }
        if (f.kind === 'vow.broken') { const v = c.mine.vows[f.data.vow]; if (v) v.state = 'broken'; }
        const dues = (waiting.shift() ?? []).map((word): Due => ({ at: f.at + (word.after ?? DAY), to: 'court', what: 'arrive.word',
          data: { fact: f.id, word } as unknown as Json }));
        return { ...tell(c, f.id, { who: f.seenBy }, true), dues };
      },
      act: {
        // The last caption is a `name` with words. Court answers that verb and makes `named` of it.
        name(a, c) {
          waiting.push([]);
          return { ...still(c), facts: [{ ...(about('named', { by: a.by, act: a, seenBy: [...HOUSEHOLD, a.by] }) as NewFact<'named'>), at: c.s.slices.time.now }] };
        },
      },
      can(who, c): Form[] {
        if (who !== c.mine.leader || c.s.slices.chronicle.end?.stage !== 'last-words') return [];
        return [{ verb: 'name', at: TOWN, venue: 'hall', to: [], about: [], aims: [], parts: [], costs: 0, full: null, seenBy: [] }];
      },
    },
  });
}
/** Everybody is mild, except as a test says: whom somebody cannot bear, and which code you came nearest to. */
const mindOf = (first: State, more: Partial<MindApi>): Parts['mind'] => (kit) => ({
  api: { ...part('mind', ['mind'])(kit).api, ...more }, system: quiet('mind', () => copy(first).slices.mind),
});
/** The words of the real Voice, and behind them the reasons that were meant: in square brackets what the key says, in pointed ones what was only recorded with it. */
const voiceOf = (kit: Kit): ReturnType<Make<'voice'>> => {
  const { api } = part('voice')(kit);
  const spoken = (said: Said): string[] => said.key.split('+').filter((k) => k.startsWith('because.')).map((k) => `[${k}]`);
  const text: typeof api.text = (said, s) => [api.text(said, s), ...spoken(said), ...(said.because ? [`<${said.because.line}>`] : [])].join(' ');
  return { api: { ...api, text }, system: quiet('voice', () => ({ said: [] })) };
};
const copyOf = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

// ------------------------------------------------------------------ 4. A reign

export interface Options {
  seed?: Int;
  /** Somebody who is otherwise than usual. */
  people?: Partial<Record<PersonId, Somebody>>;
  mind?: Partial<MindApi>;
  /** Everybody's code, by a running number. */
  coded?: (i: Int) => Code;
  make?: Make<'chronicle'>;
  /** The kernel looks after every act whether somebody wrote into a slice that is not theirs. Too slow for many years. */
  watched?: boolean;
  /** Leaves it to the package who sews. Otherwise it is Hessa, with Mip beside her, because the deeds of a test are told to her. */
  dealt?: boolean;
}
export type Holds = 'debt' | 'injury' | 'repaired' | 'nothing';
export const wait = (until: Minute): Act => act('wait', { until });

export class Reign {
  readonly k: Kernel;
  readonly log: Log = { facts: [], knew: new Map() };
  s: State;
  constructor({ seed = 1, people = {}, mind = {}, coded = (i) => ALL_CODES[(i * 37) % ALL_CODES.length]!,
    make = part('chronicle'), watched = true, dealt = false }: Options = {}) {
    const first = country(seed, people, coded);
    this.k = whole(content, [], { watched, instead: {
      chronicle: make, court: courtOf(first, this.log), mind: mindOf(first, mind), voice: voiceOf,
      land: (kit) => ({ api: part('land', ['land'])(kit).api, system: quiet('land', () => copy(first).slices.land) }),
      war: (kit) => ({ api: part('war', ['war'])(kit).api, system: quiet('war', () => copy(first).slices.war) }),
      rivals: () => ({ system: quiet('rivals', () => copy(first).slices.rivals) }),
      affairs: () => ({ system: quiet('affairs', () => copy(first).slices.affairs) }),
    } });
    this.s = this.k.begin(seed, { first: false, lastNight: [], rivals: 0 });
    if (!dealt) Object.assign(this.mine, { sewer: HESSA, child: MIP });
  }
  get now(): Minute { return this.s.slices.time.now; }
  get mine(): Slices['chronicle'] { return this.s.slices.chronicle; }
  get view(): View { return this.k.view(this.s, YOU); }

  play(a: Act): void { this.s = this.k.play(this.s, a).state; }
  /** Nobody does anything until then but what stands on the calendar. */
  until(minute: Minute): this {
    for (let stands = 0; this.now < minute;) {
      const before = this.now;
      this.play(wait(minute));
      if (this.now === before && ++stands > 2)
        throw new Error(`Time stands still on day ${Math.floor(before / DAY)}. The leader ${
          this.s.slices.court.people[YOU]?.dead == null ? 'lives' : this.mine.end ? `is dead, and the end stands at "${this.mine.end.stage}"` : 'is dead, and no end has begun'}. What can be done: ${
          this.view.can.map((f) => f.verb).join(', ') || 'nothing'}.`);
    }
    return this;
  }
  /** Puts a deed on the calendar. */
  plan(at: Minute, fact: NewFact, ...words: Word[]): this {
    const { time } = this.s.slices, due: Due = { at, to: 'court', what: 'stage.deed', data: { fact, words } as unknown as Json };
    if (at <= time.now) throw new Error(`Day ${Math.floor(at / DAY)} is over.`);
    time.queue.push({ at, lane: 3, began: time.now, tie: 0, seq: time.seq++, what: { due } });
    time.queue.sort((a, b) => a.at - b.at || a.lane - b.lane || a.began - b.began || a.tie - b.tie || a.seq - b.seq);
    return this;
  }
  /** It happens in the next minute, and the clock stops behind it. No two deeds of a test share a minute. */
  deed(fact: NewFact, ...words: Word[]): Fact {
    const at = this.now + 1;
    this.plan(at, fact, ...words).until(at);
    return this.log.facts.at(-1)!;
  }
  /** Somebody hears of it now, from somebody else. */
  tell(who: PersonId, f: Fact, more: Omit<Word, 'who' | 'after'> = {}): void {
    const { time } = this.s.slices, data = { fact: f.id, word: { ...more, who: [who] } } as unknown as Json;
    time.queue.push({ at: time.now + 1, lane: 1, began: time.now, tie: 0, seq: time.seq++, what: { due: { at: time.now + 1, to: 'court', what: 'arrive.word', data } } });
    time.queue.sort((a, b) => a.at - b.at || a.lane - b.lane || a.began - b.began || a.tie - b.tie || a.seq - b.seq);
    this.until(time.now + 1);
  }
  /** You swear forty sacks to somebody. Hessa and Teske stand there. */
  swear(to: PersonId, more: Own = {}): { vow: VowId; words: Act; made: Fact } {
    const vow: VowId = `v:${this.now}-${to.slice(2)}`, words = act('swear', { to, before: [HESSA, TESKE], give: [goal('gets', homeOf(to), 's:grain', { n: 40 })] });
    this.s.slices.court.vows[vow] = { id: vow, kind: 'oath', by: YOU, to: [to], words, heard: [HESSA, TESKE], due: this.now + 90 * DAY, state: 'open' };
    return { vow, words, made: this.deed(about('vow.made', { by: YOU, who: [to], act: words, data: { vow }, seenBy: [YOU, to, HESSA, TESKE], ...more })) };
  }
  /** What somebody holds from now on because of a deed: a large debt, an open injury, one that was made good by `good`, or nothing at all. */
  holds(who: PersonId, what: Holds, of: Fact, to: PersonId = YOU, good: Fact = of): void {
    const old = stanceOf(this.s, who, to), shift = what === 'debt' ? 2 : what === 'injury' ? -2 : 0, picture = { ...old.picture.far, L: shift, R: shift };
    const next: Stance = {
      ...old, sentence: shift === 0 ? { line: 'sentence.none', from: [] } : { line: `sentence.L1.${shift > 0 ? 'good' : 'bad'}`, from: [of.id] },
      owes: what === 'debt' ? [{ fact: of.id, size: 3 }] : [],
      injuries: what === 'injury' ? [{ fact: of.id, repairedBy: null }] : what === 'repaired' ? [{ fact: of.id, repairedBy: good.id }] : [],
      picture: { far: picture, near: { ...picture } },
    };
    const { stances } = this.s.slices.mind;
    stances[who] = [...(stances[who] ?? []).filter((x) => x.about !== to), next];
  }
  /** Somebody keeps it from you, and denies it. */
  hides(who: PersonId, f: Fact, rung: Silence['rung'] = 4): void { (this.s.slices.mind.silences[who] ??= []).push({ fact: f.id, about: YOU, rung, because: 'fear' }); }
  /** It comes out: nobody hides it any more, and you hear it as it was. */
  comesOut(f: Fact, from: PersonId): void {
    const { silences } = this.s.slices.mind;
    for (const who of Object.keys(silences) as PersonId[]) silences[who] = silences[who]!.filter((x) => x.fact !== f.id);
    this.tell(YOU, f, { from });
  }

  /** The picture of this deed on the hem as you see it. */
  picture(f: Fact, v: View = this.view): Picture | undefined { return v.hem.find((p) => shows(p, f)); }
  /** The same for a test that has nothing to say without it. */
  sewn(f: Fact, v: View = this.view): Picture {
    const p = this.picture(f, v);
    if (!p) throw new Error(`The deed "${f.kind}" of day ${Math.floor(f.at / DAY)} is not on the hem, which holds ${v.hem.length} pictures.`);
    return p;
  }
  /** Sews the last caption and lets everybody come. Gives what the screen showed at each step, and stops where the thirty years begin. */
  thirtyYears(words = 'THAT WAS ALL OF IT.'): View[] { return this.over(words, 'years-after'); }
  /** The same to the very end: the thirty years go by a season at a time. */
  end(words = 'THAT WAS ALL OF IT.'): View[] { return this.over(words, 'the-back'); }
  /** Before the thirty years it goes from one thing on the calendar to the next. How long a visitor stays is nowhere said, and nobody may be missed. */
  private over(words: string, last: EndStage): View[] {
    const seen = [this.view], stage = (): EndStage | null => endOf(seen.at(-1)!)?.stage ?? null;
    let left: string | null = words;
    for (let n = 0; stage() !== last; n++) {
      if (stage() === null) throw new Error('The leader is dead, and the scene is not the end.');
      if (n > 3000) throw new Error(`The end never comes further than "${stage()}".`);
      const f = left !== null && stage() === 'last-words' ? seen.at(-1)!.can.find((x) => x.verb === 'name' && !x.blocked) : undefined;
      if (f) { this.play(act('name', { venue: f.venue, at: f.at, about: f.about[0] ?? null, words: left! })); left = null; }
      else if (stage() === 'years-after') this.until(this.now + 90 * DAY);
      else this.until(this.s.slices.time.queue.find((q) => q.at > this.now)?.at ?? this.now + 240);
      seen.push(this.view);
    }
    return seen;
  }
}
const ALL_CODES = codes();
export const endOf = (v: View): EndScene | null => (v.scene.kind === 'end' ? v.scene : null);
/** The caption names its deed. If it does not, `Picture.at` is the minute of the deed, as in packages/contracts/uses/chronicle.ts. */
export const shows = (p: Pick<Picture, 'at' | 'caption'>, f: Pick<Fact, 'at' | 'id'>): boolean => (p.caption.fact === null ? p.at === f.at : p.caption.fact === f.id);

// ------------------------------------------------------------------ 5. What a picture, a caption and a back must be

const here = (path: string): URL => new URL(`../../../${path}`, import.meta.url);
const banned = JSON.parse(readFileSync(here('docs/taste/banned.json'), 'utf8')) as Record<string, { id?: string; pattern?: string; flags?: string }[]>;
const { pattern = '', flags = '' } = Object.values(banned).filter(Array.isArray).flat().find((x) => x.id === 'trait') ?? {};
const TRAIT = new RegExp(pattern, flags);
/** The ids of all motifs under one folder of content/motifs, without the name of the folder. A file holds one motif or a list of them. */
export function motifsIn(folder: 'margin' | 'hem'): string[] {
  const at = here(`content/motifs/${folder}/`);
  if (!existsSync(at)) return [];
  return readdirSync(at, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.json')).sort()
    .flatMap((f) => [JSON.parse(readFileSync(new URL(f, at), 'utf8')) as { id: string } | { id: string }[]].flat().map((x) => plainId(x.id)));
}
/** "bent nail" in a canned view, "margin.bent-nail" in the file: the same thing. */
export const plainId = (id: string): string => id.replace(/^(?:margin|hem)[./]/, '').replaceAll(' ', '-');

/** The lines of eighteen letters that it needs, words uncut except at a hyphen. Whoever breaks the lines by hand has the last word. */
export function linesOf(caption: string, wide: Int = 18): string[] {
  return caption.trim().split('\n').flatMap((given) => {
    const lines = [''];
    for (const word of given.trim().split(/\s+/)) word.split(/(?<=-)/).forEach((bit, i) => {
      const line = lines.at(-1)!, longer = line === '' ? bit : `${line}${i === 0 ? ' ' : ''}${bit}`;
      if (longer.length > wide && line !== '') lines.push(bit); else lines[lines.length - 1] = longer;
    });
    return lines;
  });
}
/** A caption without the reason that was only recorded with it. */
const sewnWords = (text: string): string => text.replace(/ <because\.[^>]*>/g, '');
/** What is wrong with a caption, look-sound-words.md 4 and 7. Three lines of eighteen are the 54 letters: the space at which a line ends is not sewn. */
export function wrongWords(caption: string): string[] {
  const text = sewnWords(caption), wrong: string[] = [], lines = linesOf(text), long = lines.find((l) => l.length > 18);
  if (text.trim() === '') wrong.push('it is empty');
  if (!/^[A-Z0-9 .,'?&-]*$/.test(text.replaceAll('\n', ' '))) wrong.push('it needs a letter that nobody can sew');
  if (lines.length > 3) wrong.push(`it needs ${lines.length} lines`);
  if (long) wrong.push(`${long} is too long for a line`);
  if (/(?:^|[.?!]\s+)(?:AND )?HERE\b/i.test(text)) wrong.push('it begins with HERE');
  if (TRAIT.test(text)) wrong.push(`it says what somebody is like: ${TRAIT.exec(text)?.[0]}`);
  return wrong;
}

/** The families of reasons that one line gives, wherever they stand in it. */
export const reasonsIn = (l: Line): LineKey[] => [...new Set(JSON.stringify(l).match(/\bbecause\.[a-z-]+(?:\.[A-Za-z0-9-]+)*/g) ?? [])];
const cut = (k: LineKey): string[] => k.replace(/([A-Z])(\d)$/, '$1.$2').split('.');
/** "because.fear.L4" and "because.fear.L" are one reason: Voice drops the position, then the function, if it has no line for the cell. look-sound-words.md 9. */
export const sameReason = (a: LineKey, b: LineKey): boolean => { const [x, y] = [cut(a), cut(b)]; return x.every((part, i) => i >= y.length || part === y[i]); };
/** A caption gives no reason, neither in its words nor behind them. One that is only recorded in the State is seen by nobody. */
export const reasonsOnFront = ({ caption }: Picture): LineKey[] => reasonsIn({ ...caption, text: sewnWords(caption.text) });
/** Whether a line, or one of several, gives this reason. */
export const gives = (l: Line | readonly Line[], reason: LineKey): boolean => [l].flat().flatMap((x) => reasonsIn(x as Line)).some((r) => sameReason(r, reason));
/** The deed, what caused it, and one step further, which is as far as the kernel keeps facts for a back. */
export function chainOf(p: Picture, facts: (id: FactId) => Fact | undefined, deeds: readonly Fact[]): Set<FactId> {
  const step = (ids: FactId[]): FactId[] => ids.flatMap((id) => { const f = facts(id); return f ? [...f.cause, ...(f.because ?? []).flatMap((r) => r.fact ?? [])] : []; });
  const roots = [...deeds.map((f) => f.id), ...(p.caption.fact ? [p.caption.fact] : []), ...p.behind], once = step(roots);
  return new Set([...roots, ...once, ...step(once)]);
}
export interface Known {
  s: Readonly<State>;
  /** The deeds that the picture may be of. */
  of: readonly Fact[];
  facts: (id: FactId) => Fact | undefined;
  /** Who has ever heard of a fact, if somebody kept a record. */
  knew?: ReadonlyMap<FactId, ReadonlySet<PersonId>>;
}
/** What is wrong with the back of one picture, in words. Nothing: every reason on it is found where it says, somebody knew it, and nothing on it is hidden. */
export function wrongOn(p: Picture, { s, of, facts, knew }: Known): string[] {
  const wrong: string[] = [], over = s.slices.chronicle.end?.stage === 'the-back', chain = chainOf(p, facts, of), links = new Set(p.back.flatMap((l) => l.fact ?? []));
  const { leader } = s.slices.court, heard = s.slices.court.heard[leader] ?? [];
  if (reasonsOnFront(p).length > 0) wrong.push('its caption gives a reason');
  if (!p.finished && p.back.length > 0) wrong.push('it can be read before midwinter');
  if (links.size > 3 && !over) wrong.push(`it has ${links.size} links`);
  for (const l of p.back) {
    if (l.fact === null) { if (reasonsIn(l).length > 0) wrong.push(`${reasonsIn(l)[0]} stands beside no fact`); continue; }
    const f = facts(l.fact);
    if (!f) { wrong.push(`${l.fact} is no fact`); continue; }
    if (!chain.has(f.id)) wrong.push(`${f.id} (${f.kind}) has nothing to do with the deed`);
    if (!over && Object.values(s.slices.mind.silences).some((list) => list.some((x) => x.fact === f.id && x.about === leader)))
      wrong.push(`${f.id} (${f.kind}) is still hidden`);
    if (!over && heard.some((h) => h.fact === f.id && JSON.stringify(h.as) !== JSON.stringify(f.data)))
      wrong.push(`${f.id} (${f.kind}) is told otherwise than you were told`);
    for (const r of reasonsIn(l)) if (!(f.because ?? []).some((x) => sameReason(x.line, r))) wrong.push(`${r} is no reason of ${f.id} (${f.kind})`);
    if (knew && l.who && l.who !== f.by && !f.who.includes(l.who) && !knew.get(f.id)?.has(l.who)) wrong.push(`${l.who} never heard of ${f.id} (${f.kind})`);
    if (l.at !== undefined && (l.at < f.at || l.at > s.slices.time.now)) wrong.push(`${f.id} (${f.kind}) has the wrong date`);
  }
  return wrong;
}
/** The same for a picture of a reign on this stage. */
export const wrongOnBack = (r: Reign, p: Picture): string[] =>
  wrongOn(p, { s: r.s, of: r.log.facts.filter((f) => shows(p, f)), facts: (id) => r.log.facts.find((f) => f.id === id), knew: r.log.knew });
/** A code such as SEE-CNHD, wherever it stands. */
export const codeIn = (x: unknown): string | null => /\b[A-Z]{3}-[DCNH]{4}\b/.exec(JSON.stringify(x))?.[0] ?? null;
