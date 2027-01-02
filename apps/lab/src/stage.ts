/**
 * The ground the Lab and the tests of Mind stand on: who exists, what is done, who hears it, what they answer.
 * Numbers with "people.md 9" beside them stand in that section of docs/plan/people.md. Nothing here knows how Mind works inside.
 *
 * 1 Dice · 2 Codes · 3 Goals, acts, charges · 4 Mind and the services round it · 5 Facts · 6 The stage
 * 7 Acts that are heard, read and answered · 8 Time · 9 Comparing
 */
import { content } from '@holds/contracts/content';
import type {
  Act, Aim, Band, BandId, Body, Card, Charge, Code, Content, CourtApi, Ctx, Decision, Dice, Fact, FactBase, FactData, FactId, FactKind, FactOf, Fn, Gap,
  Goal, Heard, Inner, Int, Json, Kin, Kit, LandApi, Letter, Make, Meeting, Minute, Outcome, Person, PersonId, Place, PlaceId, Post, PostKind, Power,
  PowerId, Reading, Reads, Ref, Sentence, Services, Silence, SociType, Stance, State, System, Verb, VoiceApi, Vow, VowId, WarApi, Whereabouts,
} from '@holds/contracts';
import { part } from '@holds/whole';

export { content };

// ------------------------------------------------------------------ 1. Dice and days

export const DAY = 1440, MONTH = 43200, YEAR = 518400;
/** Noon of a day, or another hour. Day 0 is the first. */
export const day = (n: Int, hour: Int = 12): Minute => n * DAY + hour * 60;

/** A roll is a hash of the seed and its key: FNV-1a, then the last steps of MurmurHash3, so that keys which differ in one letter fall far apart. */
export function dice(seed: Int = 1): Dice {
  const roll = (key: readonly string[]): number => {
    let h = 0x811c9dc5 ^ seed;
    for (const c of `${key.length}|${key.join('|')}`) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193);
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return (h ^ (h >>> 16)) >>> 0;
  };
  const int: Dice['int'] = (low, high, ...key) => {
    if (high < low) throw new Error(`There is no number from ${low} to ${high}.`);
    return low + (roll(key) % (high - low + 1));
  };
  return {
    int,
    chance: (perMille, ...key) => int(0, 999, ...key) < perMille,
    pick: <T>(from: readonly T[], ...key: string[]): T => {
      if (from.length === 0) throw new Error(`Nothing to pick from (${key.join(', ')}).`);
      return from[int(0, from.length - 1, ...key)] as T;
    },
  };
}

// ------------------------------------------------------------------ 2. Codes

export const FNS: readonly Fn[] = ['F', 'S', 'E', 'R', 'I', 'T', 'P', 'L'];
export const LETTERS: readonly Letter[] = ['D', 'C', 'N', 'H'];
/** In the order of `SociType`. */
export const TYPES: readonly SociType[] = [
  'ILE', 'SEI', 'ESE', 'LII', 'EIE', 'LSI', 'SLE', 'IEI', 'SEE', 'ILI', 'LIE', 'ESI', 'LSE', 'EII', 'IEE', 'SLI',
];
/** The 24 orders of the four letters. In every four neighbours, counted from the first, each letter stands once in each place. */
export const ORDERS: readonly string[] = ['123', '231', '312', '132', '213', '321']
  .flatMap((steps) => LETTERS.map((first, i) => first + [...steps].map((n) => LETTERS[(i + Number(n)) % 4]).join('')));

/** All 384 codes without a strained function. Every 16 neighbours hold each type once, every 64 (from a multiple of 16) each type with each first letter. */
export const codes = (): Code[] => ORDERS.flatMap((_, round) => TYPES.map((type, i) => `${type}-${ORDERS[(i + round) % 24]}`));
/** `n` codes for a sweep, dealt evenly. `from` begins further on, for a second sample. Good sizes are 16, 64 and 384. */
export function sample(n: Int, from: Int = 0): Code[] {
  const all = codes();
  return Array.from({ length: n }, (_, i) => all[(from + i) % all.length]!);
}

export interface Layers { type: SociType; letters: [Letter, Letter, Letter, Letter]; strained: Fn | null }
export function layers(code: Code): Layers {
  const [type, letters, strained] = code.split('-');
  const good = TYPES.includes(type as SociType) && ORDERS.includes(letters ?? '') && (strained === undefined || FNS.includes(strained as Fn));
  if (!good) throw new Error(`"${code}" is no code.`);
  return { type: type as SociType, letters: [...letters!] as Layers['letters'], strained: (strained as Fn | undefined) ?? null };
}
const join = (l: Layers): Code => `${l.type}-${l.letters.join('')}${l.strained ? `-${l.strained}` : ''}`;
export const withType = (code: Code, type: SociType): Code => join({ ...layers(code), type });
export const withStrain = (code: Code, strained: Fn | null): Code => join({ ...layers(code), strained });
/** Two letters change places, 1 to 4. A new first letter alone is `exchange(code, 1, 3)` or `(code, 1, 4)`: with 2 the second would change too. */
export function exchange(code: Code, one: 1 | 2 | 3 | 4, other: 1 | 2 | 3 | 4): Code {
  const l = layers(code), was = l.letters[one - 1]!;
  l.letters[one - 1] = l.letters[other - 1]!;
  l.letters[other - 1] = was;
  return join(l);
}

// ------------------------------------------------------------------ 3. Goals, acts, charges

export const YOU: PersonId = 'p:you';
export const TOWN: PlaceId = 'l:town';
/** The leader's own roof. */
export const HOUSE: PlaceId = 'l:town/you';
/** Somebody and somewhere no act ever touches. Nobody of this name is on the stage. */
export const NOBODY: PersonId = 'p:nobody', NOWHERE: PlaceId = 'l:nowhere';

export const goal = (that: Goal['that'], who: Ref, what: Ref | null = null, more: Pick<Goal, 'not' | 'n'> = {}): Goal => ({ that, who, what, ...more });

export const GAPS: readonly Gap[] = ['about', 'at', 'by', 'means', 'doNot', 'ifThen', 'tellMe', 'why'];
type Parts = Partial<Omit<Sentence, 'aim' | 'left' | 'means'>> & { left?: readonly Gap[]; means?: Partial<Sentence['means']> };
/** Nothing is filled and nothing counts as left open. `left: GAPS` leaves open whatever you do not fill. */
export function sentence(aim: Aim, { left = [], means, ...more }: Parts = {}): Sentence {
  const said: Sentence = {
    aim, about: null, at: null, by: null, doNot: null, ifThen: null, tellMe: null, why: null, ...more,
    means: { stock: {}, bands: [], people: [], ...means }, left: [],
  };
  said.left = left.filter((g) => (g === 'means' ? means === undefined : said[g] === null));
  return said;
}
/** By you, in the hall, in the town, with nobody else there. */
export function act(verb: Verb, { to = [], ...more }: Partial<Omit<Act, 'verb' | 'to'>> & { to?: PersonId | PersonId[] } = {}): Act {
  const whom = typeof to === 'string' ? [to] : to;
  return { by: YOU, verb, to: whom, venue: 'hall', at: TOWN, before: [], about: null, say: null, give: [], want: [], until: null, ...more };
}

type Written = `${Fn}${'+' | '-' | ' '}${Charge['size']} ${Charge['mode']}`;
type Marks = Pick<Charge, 'harm' | 'good' | 'flat' | 'act'>;
/** A charge as people.md writes it: charge('F-3 pressed', ['p:radda'], { harm: true }). A blank in place of the sign: it only touches the function. */
export function charge(text: Written, on: PersonId[] = [], marks: Marks = {}): Charge {
  const sign = text[1] === '+' ? 1 : text[1] === '-' ? -1 : 0;
  return { fn: text[0] as Fn, size: Number(text[2]) as Charge['size'], sign, mode: text.slice(4) as Charge['mode'], on, ...marks };
}
/** The way back, for a list that reads well when it is wrong: "F-3 pressed harm on p:morl p:radda". It leaves out `act`. */
export function written(c: Charge): string {
  const sign = c.sign > 0 ? '+' : c.sign < 0 ? '-' : ' ';
  const on = c.on.length > 0 ? `on ${[...c.on].sort().join(' ')}` : 'shown';
  return [`${c.fn}${sign}${c.size} ${c.mode}`, c.harm && 'harm', c.good && 'good', c.flat && 'flat', on].filter(Boolean).join(' ');
}

const post = (id: string, needs: PostKind['needs'], skill: PostKind['skill'], venue: PostKind['venue'], ...aims: Aim[]): PostKind =>
  ({ id, needs, skill, venue, aims });
/** The table of people.md 9. Mind writes the same into content/posts/. */
export const POSTS: readonly PostKind[] = [
  post('steward', { L: 2, S: 1, P: 1 }, 'count', 'table', 'count', 'feed', 'collect', 'spend'),
  post('watch_captain', { F: 3, L: 1 }, 'command', 'hall', 'guard', 'hold', 'open', 'chase', 'escort'),
  post('works', { P: 2, S: 1, L: 1 }, 'build', 'road', 'build'),
  post('doorkeeper', { R: 2, L: 1, T: 1 }, 'read', 'hall', 'bring', 'send-word', 'wake-me', 'keep-from-me'),
  post('envoy', { E: 2, R: 1, I: 1 }, 'speak', 'hall', 'win-over', 'settle', 'send-word', 'marry', 'bring'),
  post('priest', { T: 2, E: 1, R: 1 }, 'rite', 'hall', 'settle'),
  post('healer', { S: 3, R: 1 }, 'heal', 'road', 'bring', 'feed'),
  post('factor', { P: 3, I: 1 }, 'trade', 'table', 'collect', 'count', 'spend'),
  post('judge', { L: 2, R: 2 }, 'judge', 'hall', 'settle', 'find-out'),
  post('governor', { F: 1, P: 1, L: 1, R: 1 }, 'judge', 'hall', 'govern', 'collect', 'guard', 'build'),
  post('side_captain', { F: 3, P: 1 }, 'command', 'hall', 'take', 'hold', 'raid', 'chase'),
  post('quartermaster', { P: 2, L: 1, S: 1 }, 'count', 'letter', 'feed', 'count', 'bring'),
  post('horse_master', { F: 2, I: 1 }, 'ride', 'road', 'escort', 'chase', 'bring'),
  post('engineer', { L: 2, P: 2 }, 'build', 'road', 'build'),
  post('listener', { T: 2, R: 1, F: 1 }, 'scout', 'table', 'find-out'),
  post('tollmaster', { L: 2, F: 1, P: 1 }, 'count', 'hall', 'collect', 'count', 'spend'),
  post('guardian', { R: 2, T: 1, E: 1 }, 'speak', 'table', 'guard'),
  post('bodyguard', { F: 2, R: 2 }, 'command', 'road', 'guard'),
];
export function postKind(id: string): PostKind {
  const kind = POSTS.find((p) => p.id === id);
  if (!kind) throw new Error(`There is no post "${id}".`);
  return kind;
}

// ------------------------------------------------------------------ 4. Mind and the services round it

/** What a test puts in place of the usual. A fake gets the State it is asked about, so most need nothing here. */
export interface Options {
  land?: Partial<LandApi>;
  war?: Partial<WarApi>;
  court?: Partial<CourtApi>;
  voice?: Partial<VoiceApi>;
  content?: Partial<Content>;
  /** Knob id and value. A knob that does not exist is an error. */
  tune?: Record<string, Int>;
}
export interface Mind { api: ReturnType<Make<'mind'>>['api']; system: System<'mind'>; kit: Kit }

/** The town of a spot: "l:town" for "l:town/gate". */
const town = (at: string): PlaceId => at.split('/')[0] as PlaceId;
const RATE = { foot: 1440, rider: 480, cart: 2880, boat: 1440 };
/** Land has nothing to report: two days between any two places, no tie, no burden, no door. */
const land: LandApi = {
  travel: (from, to, how) => ({ minutes: typeof from === 'string' && town(from) === town(to) ? 0 : 2 * RATE[how], via: [] }),
  ties: () => [], burdens: () => [], doors: () => [], margins: () => ({ holder: 0, voice: 0 }),
};
const war: WarApi = {
  wouldCome: () => [],
  // UNCLEAR: people.md 6 weighs "hands in sight" and does not say where Mind finds them; here they are the bands standing at the place.
  strength: (at, s) => Object.values(s.slices.war.bands).filter((b) => b.at === at).reduce((n, b) => n + b.men, 0),
};
/** Court tells what stands in the State: `heard`, `home` and `posts`. */
const court: CourtApi = {
  knows: (who, fact, s) => s.slices.court.heard[who]?.filter((h) => h.fact === fact).at(-1) ?? null,
  under: (roof, s) => Object.values(s.slices.court.people).filter((p) => p.home === roof && p.dead === null).map((p) => p.id),
  post: (who, s) => Object.values(s.slices.court.posts).filter((p) => p.who === who),
  // Mind never asks for a face, it gives the bearing in one.
  face: (id, _by, _venue, s) => {
    const p = s.slices.court.people[id];
    if (!p) throw new Error(`${id} is not on the stage.`);
    const bearing = { pose: 'still', at: null, tired: 0, hands: null } as const;
    return { id, name: p.name, they: p.sex === 'f' ? 'she' : 'he', seed: 1, age: Math.trunc((s.slices.time.now - p.born) / YEAR), people: p.people, bearing, wears: [] };
  },
};
const voice: VoiceApi = { text: (said) => said.key, phrase: (_v, part, value) => `${part}:${JSON.stringify(value)}` };

/** The kit alone. `whole` is asked for Mind's own answers only when somebody calls for them. */
export function kit(o: Options = {}, whole: () => Services['mind'] = () => mind().api): Kit {
  const real: Content = { ...content, ...o.content };
  const has = new Set(real.posts.map((p) => p.id));
  const knobs = new Map(real.knobs.map((k) => [k.id, k.value]));
  for (const id of Object.keys(o.tune ?? {})) if (!knobs.has(id)) throw new Error(`There is no knob "${id}" to turn.`);
  return {
    ask: {
      get mind() { return whole(); },
      land: { ...land, ...o.land }, war: { ...war, ...o.war }, court: { ...court, ...o.court }, voice: { ...voice, ...o.voice },
    },
    content: { ...real, posts: [...real.posts, ...POSTS.filter((p) => !has.has(p.id))] },
    tune(id) {
      const value = o.tune?.[id] ?? knobs.get(id);
      if (value === undefined) throw new Error(`There is no knob "${id}" in tuning/.`);
      return value;
    },
  };
}
let usual: Mind | undefined;
/** Mind, made from the package when a test first asks. Without options everybody shares one, with options you get your own. */
export function mind(o?: Options): Mind {
  if (!o) return (usual ??= mind({}));
  const its = kit(o, () => made.api);
  const made: Mind = { ...part('mind')(its), kit: its };
  return made;
}

// ------------------------------------------------------------------ 5. Facts

/** Every person, place and power named anywhere inside, a spot also as its town. */
function* named(x: unknown): Generator<Ref> {
  if (typeof x === 'string' && /^[plw]:/.test(x)) {
    yield x as Ref;
    if (x.startsWith('l:') && x.includes('/')) yield town(x);
  } else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) { yield* named(k); yield* named(v); }
}
const idsOf = <R extends Ref>(start: 'p:' | 'l:' | 'w:', x: unknown): R[] => [...named(x)].filter((r): r is R => r.startsWith(start));
/** Puts `x` behind everything that is not younger. */
function byDate<T>(list: T[], x: T, at: (x: T) => Minute): void {
  let i = list.length;
  while (i > 0 && at(list[i - 1]!) > at(x)) i--;
  list.splice(i, 0, x);
}

type FactMore<K extends FactKind> = Partial<FactBase> & (K extends keyof FactData ? { data: FactData[K] } : { data?: null });
/**
 * Something is so. It gets an id, stands in `about`, and whoever saw it has heard it. Nobody has read it yet.
 * Now, in the town, by nobody, without charges, seen by `by` and `who`, unless you say otherwise.
 */
export function fact<K extends FactKind>(s: State, kind: K, more: FactMore<K>): FactOf<K> {
  const by = more.by ?? null, who = more.who ?? [];
  const f = {
    id: `f:${s.slices.time.seq++}`, at: s.slices.time.now, where: TOWN, by, who, act: null, charges: [], cause: [], data: null,
    seenBy: [...new Set([...(by ? [by] : []), ...who])], ...more, kind,
  } as unknown as FactOf<K>;
  if (s.facts[f.id]) throw new Error(`There is a fact ${f.id} already.`);
  s.facts[f.id] = f as Fact;
  // UNCLEAR: the contracts say `about` holds "the facts that name it"; here that includes whoever saw it, so Mind finds at least what the kernel will offer.
  for (const ref of new Set(named({ ...f, cause: [], because: null }))) byDate((s.about[ref] ??= []), f.id, (id) => s.facts[id]!.at);
  for (const p of f.seenBy) hear(s, p, f as Fact, { from: null, how: 'saw', at: f.at });
  return f;
}
/** Word of it reaches somebody who was not there. `as`: how they heard it, if somebody made it differ. */
export function hear(s: State, who: PersonId, f: Fact, how: Partial<Omit<Heard, 'fact'>> = {}): Heard {
  const h: Heard = { fact: f.id, as: f.data, from: f.by, at: s.slices.time.now, how: 'told', ...how };
  byDate((s.slices.court.heard[who] ??= []), h, (x) => x.at);
  return h;
}

// ------------------------------------------------------------------ 6. The stage

/** What one person holds about another. Facts you only name by id are made for you, 100 days old. */
export interface Opinion {
  /** 'good' and 'bad' are enough where only that matters. */
  sentence?: 'good' | 'bad' | Stance['sentence'];
  owes?: Stance['owes'];
  /** Unrepaired, if you give only the id. */
  injuries?: (FactId | Stance['injuries'][number])[];
  seenDoneToOthers?: FactId[];
  far?: Partial<Record<Fn, Int>>;
  near?: Partial<Record<Fn, Int>>;
  pleased?: Stance['pleased'];
}
export type Pair = State['slices']['mind']['pairs'][string];
type Job = string | (Partial<Omit<Post, 'job' | 'who'>> & { job: string });
export interface Somebody {
  code?: Code;
  sex?: Person['sex'];
  people?: Person['people'];
  /** In years. `born` wins. */
  age?: Int;
  born?: Minute;
  dead?: Minute | null;
  /** A roof of their own, unless you say otherwise. `HOUSE` is yours. */
  home?: PlaceId;
  /** Where they are now. */
  at?: Whereabouts;
  /** What the other one is to them: { 'p:brold': 'child' } on Radda says that Brold is her child. The other side is written for you. */
  kin?: Partial<Record<PersonId, Kin>>;
  skill?: Person['skill'];
  honesty?: Int;
  courage?: Int;
  /** 'side_captain', or more about it. Handed over face to face on day 0, by you, in the town. */
  post?: Job | Job[];
  seat?: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  /** Null: nobody has made one. */
  card?: Partial<Card> | null;
  /** About you. */
  stance?: Opinion;
  /** About others. */
  toward?: Partial<Record<PersonId, Opinion>>;
  /** A bare number is the load. */
  inner?: Int | Partial<Inner>;
  silences?: (Partial<Silence> & { fact: FactId })[];
  /** They are near these, by a hardship they shared (people.md 3). Works for `YOU` too. */
  near?: PersonId[];
  pair?: Partial<Record<PersonId, Partial<Pair>>>;
}
export interface World {
  now?: Minute;
  seed?: Int;
  places?: Partial<Record<PlaceId, Partial<Place>>>;
  powers?: Partial<Record<PowerId, Partial<Power>>>;
  /** Thirty men on foot, yours, in the town. */
  bands?: Partial<Record<BandId, Partial<Band> & { captain: PersonId }>>;
  /** UNCLEAR: nobody says whether `breath` counts from 0; here 1 is the first and 2 the second, at which people move closer. */
  meeting?: Partial<Meeting> & { who: PersonId[] };
  doorkeeper?: PersonId;
}

const entries = <K extends string, V>(o: Partial<Record<K, V>> | undefined): [K, V][] => Object.entries(o ?? {}) as [K, V][];
const name = (id: string): string => id.slice(2).replace('/', '-');
const none = (): Record<Fn, Int> => ({ F: 0, S: 0, E: 0, R: 0, I: 0, T: 0, P: 0, L: 0 });
/** Idle and rested, as in packages/contracts/uses/mind.ts. */
export const RESTED: Readonly<Inner> = { load: 0, started: 0, fuel: 1, sore: 0, eased: 0, mood: null };
/** Somebody without a code of their own in a test has this one. */
export const PLAIN: Code = 'SLI-NHDC';

/**
 * Goals no act of a test comes near. The fear is of a kind that picks no row (people.md 5).
 * UNCLEAR: which rows of the study's table `goodLeader` and `cannotRespect` name is written only there, so 0 is a row like any other and may colour a sentence.
 */
const card = (who: PersonId): Card => ({
  want: goal('returns', NOBODY, NOWHERE), settlesFor: goal('stays', NOBODY, NOWHERE), fear: goal('comes', NOBODY, NOWHERE), line: goal('marries', who, NOBODY),
  protects: null, believesWrongly: null, elsewhere: [], ownDate: null, talksTo: [], trusts: [], caresFor: [], watches: [],
  rolls: { pro: 50, con: 50, silence: 5 }, goodLeader: 0, cannotRespect: 0,
});
export const pairKey = (a: PersonId, b: PersonId): string => (a < b ? `${a}|${b}` : `${b}|${a}`);

/**
 * stage({ 'p:radda': { code: 'SEE-CDHN', post: 'side_captain', near: [YOU] } }) is a whole State at noon of day 400.
 * You head "w:you" in "l:town". Everybody stands there, lives under a roof of their own, knows everybody since day 0 and is near nobody.
 * Whoever is only mentioned exists too. One roof for two, `HOUSE` for example, makes them near, because day 0 is longer ago than 90 days (people.md 3).
 */
export function stage(who: Record<PersonId, Somebody> = {}, world: World = {}): State {
  const now = world.now ?? day(400), old = now - 100 * DAY;
  const all = [...new Set([YOU, ...entries(who).map(([id]) => id), ...idsOf<PersonId>('p:', [who, world])])].filter((id) => id !== NOBODY);
  const cast = all.map((id): [PersonId, Somebody] => [id, who[id] ?? {}]);
  const others = cast.filter(([id]) => id !== YOU);

  const people: Record<PersonId, Person> = {}, bodies: Record<PersonId, Body> = {}, posts: State['slices']['court']['posts'] = {};
  const seats: (PersonId | null)[] = Array.from({ length: 7 }, () => null);
  cast.forEach(([id, p], i) => {
    if (p.code) layers(p.code);
    people[id] = {
      id, name: `name.${name(id)}`, sex: p.sex ?? (i % 2 ? 'm' : 'f'), people: p.people ?? 'n:river',
      born: p.born ?? now - (p.age ?? 30) * YEAR, dead: p.dead ?? null, home: p.home ?? `l:town/${name(id)}`,
      kin: entries(p.kin).map(([k, as]) => ({ who: k, as })), code: id === YOU ? null : (p.code ?? PLAIN),
      skill: p.skill ?? {}, honesty: p.honesty ?? 3, courage: p.courage ?? 3,
    };
    if (people[id].dead === null) bodies[id] = { at: p.at ?? TOWN, doing: null, paused: null, then: [] };
    if (p.seat) {
      if (seats[p.seat - 1]) throw new Error(`Two people sit on seat ${p.seat}.`);
      seats[p.seat - 1] = id;
    }
    for (const j of [p.post ?? []].flat()) {
      const { job, ...more } = typeof j === 'string' ? { job: j } : j;
      const at = more.at ?? [TOWN], since = more.since ?? Math.min(0, now);
      const its: Post = { id: `j:${job}@${at[0] ?? TOWN}`, of: 'w:you', at, job, who: id, since, givenBy: YOU, handedOver: since, unpaid: 0, ...more };
      if (posts[its.id]) throw new Error(`Two people hold ${its.id}.`);
      posts[its.id] = its;
    }
  });
  // UNCLEAR: the contracts do not say which way `kin.as` points; here it is what `who` is to this person.
  const back: Record<Kin, Kin> = { parent: 'child', child: 'parent', sibling: 'sibling', spouse: 'spouse', foster: 'foster' };
  for (const [id, p] of cast) for (const [k, as] of entries(p.kin)) if (!people[k]!.kin.some((x) => x.who === id)) people[k]!.kin.push({ who: id, as: back[as] });

  const places: Record<PlaceId, Place> = {}, powers: Record<PowerId, Power> = {}, bands: Record<BandId, Band> = {};
  for (const [id, b] of entries(world.bands)) {
    bands[id] = { id, of: 'w:you', from: TOWN, men: 30, mounted: false, at: TOWN, homeBy: null, food: 900, unpaid: 0, ...b };
  }
  const towns = new Set(idsOf<PlaceId>('l:', [TOWN, who, world]).map(town).filter((id) => id !== NOWHERE));
  [...towns].forEach((id, i) => {
    places[id] = {
      id, name: `place.${name(id)}`, people: 'n:river', x: 400 + 100 * i, y: 500, kind: 'town', households: 400, larder: 10800,
      stock: { grain: 1400, silver: 180, hands: 400 }, wall: 0, gift: null, holder: id === TOWN ? YOU : null, voice: null, answersTo: 'w:you',
      works: [], ...world.places?.[id],
    };
  });
  for (const id of new Set(idsOf<PowerId>('w:', ['w:you', who, world]))) {
    const mine = id === 'w:you';
    powers[id] = {
      id, name: `power.${name(id)}`, head: mine ? YOU : null, seat: TOWN, council: mine ? seats.filter((x) => x !== null) : [], heir: null, under: null,
      custom: 'custom.none', ...world.powers?.[id],
    };
  }

  const pairs: Record<string, Pair> = {};
  all.forEach((a, i) => { for (const b of all.slice(i + 1)) pairs[pairKey(a, b)] = { since: Math.min(0, now), hardship: null, flipsAt: 54, parts: 9 }; });
  const s: State = {
    v: 1, seed: world.seed ?? 1, facts: {}, about: {}, ext: {},
    slices: {
      time: { now, seq: 1000, gear: 'watch', nightsAwake: 0, evening: 0, bodies, queue: [] },
      court: {
        leader: YOU, people, posts, seats, heard: {}, vows: {}, riders: {},
        doorkeeper: world.doorkeeper ?? posts['j:doorkeeper@l:town']?.who ?? others.find(([id]) => people[id]!.home === people[YOU]!.home)?.[0] ?? null,
      },
      mind: { cards: {}, stances: {}, silences: {}, inner: {}, landed: {}, pairs },
      land: {
        places, usages: [], rounds: {}, kept: {}, sky: [{ until: now + YEAR, harvest: 100, rain: 100, frost: false, flood: false }],
        roads: Object.keys(places).slice(1).map((b) => ({ id: `r:${name(b)}`, a: TOWN, b: b as PlaceId, kind: 'road', days: { summer: 2, winter: 3 } })),
      },
      rivals: { powers, beliefs: {}, plans: {} },
      war: { bands, field: null, sieges: [], calls: [], captives: [], taken: {} },
      affairs: { open: {}, pegs: [], demands: [], held: [], standing: [], meeting: null, waiting: [], spots: {} },
      chronicle: { pictures: [], byNames: [], sewer: NOBODY, child: NOBODY, end: null },
      voice: { said: [] },
    },
  };
  if (world.meeting) s.slices.affairs.meeting = {
    venue: 'table', at: TOWN, breath: 1, patience: Object.fromEntries(world.meeting.who.map((p) => [p, 3])), said: [], opened: true, ...world.meeting,
  };

  /** Something from before, for an id that is only named. */
  const before = (id: FactId | null, by: PersonId | null, those: PersonId[]): void => {
    if (id && !s.facts[id]) fact(s, 'said', { id, at: old, by, who: those, data: { claims: null } });
  };
  const m = s.slices.mind;
  for (const [id, p] of others) {
    if (p.card !== null) m.cards[id] = { ...card(id), ...p.card };
    m.inner[id] = { ...RESTED, ...(typeof p.inner === 'number' ? { load: p.inner } : p.inner) };
    m.silences[id] = (p.silences ?? []).map((x) => ({ about: YOU, rung: 2, because: 'fear', ...x }));
    m.stances[id] = [[YOU, p.stance ?? {}] as [PersonId, Opinion], ...entries(p.toward)].map(([about, o]) => holds(id, about, o));
    for (const x of m.silences[id]) before(x.fact, null, [id]);
    for (const x of m.stances[id]) {
      const rests = [...x.sentence.from, ...x.owes.map((d) => d.fact), ...x.injuries.flatMap((d) => [d.fact, d.repairedBy]), ...x.seenDoneToOthers];
      for (const f of rests) before(f, x.about, [id]);
    }
  }
  for (const [id, p] of cast) {
    for (const [b, more] of entries(p.pair)) Object.assign(pairs[pairKey(id, b)]!, more);
    for (const b of p.near ?? []) {
      const pair = pairs[pairKey(id, b)]!, both = [id, b].sort() as PersonId[];
      pair.hardship ??= `f:hardship-${both.map(name).join('-')}`;
      if (!s.facts[pair.hardship]) fact(s, 'fire', { id: pair.hardship, at: old, who: both, charges: [charge('F+3 asked', both, { act: 'crisis' })] });
    }
  }
  for (const { hardship } of Object.values(pairs)) before(hardship, null, []);
  // A copy, so that two stages never share a card or a list that a test has written down once.
  return copy(s);
}
function holds(who: PersonId, about: PersonId, o: Opinion): Stance {
  // The family of lines is that of people.md 17. A stranger's is that of packages/contracts/uses/mind.ts.
  let said: Opinion['sentence'] = o.sentence ?? { line: 'sentence.none', from: [] };
  if (typeof said === 'string') said = { line: `sentence.L1.${said}`, from: [`f:sentence-${name(who)}-${name(about)}`] };
  return {
    about, sentence: said, owes: o.owes ?? [], seenDoneToOthers: o.seenDoneToOthers ?? [], pleased: o.pleased ?? {},
    injuries: (o.injuries ?? []).map((i) => (typeof i === 'string' ? { fact: i, repairedBy: null } : i)),
    picture: { far: { ...none(), ...o.far }, near: { ...none(), ...o.near } },
  };
}
/** The stance as it stands now. Everybody has one about you from the start. */
export function stanceOf(s: Readonly<State>, who: PersonId, about: PersonId = YOU): Stance {
  return s.slices.mind.stances[who]?.find((x) => x.about === about) ?? holds(who, about, {});
}
export const copy = (s: Readonly<State>): State => structuredClone(s) as State;

// ------------------------------------------------------------------ 7. Acts that are heard, read and answered

/**
 * The one fact that says an act was done, by verb.
 * UNCLEAR: no plan names the fact of an `offer`, a `refuse`, a `yield` or a word in the field; here all of them are `said`.
 */
const KIND: Record<Verb, FactKind> = {
  go: 'came', wait: 'waited', see: 'met', ask: 'asked', tell: 'said', show: 'shown', order: 'order.given', offer: 'said', promise: 'vow.made', swear: 'vow.made',
  threaten: 'vow.made', refuse: 'said', appoint: 'post.given', dismiss: 'post.taken', seat: 'seat.moved', judge: 'judged', share: 'shared', name: 'named',
  call: 'war.called', yield: 'said', stand: 'said', ride: 'said', 'send-rider': 'order.given', loose: 'said', shout: 'said', 'break-off': 'said',
};
const SWORN: Partial<Record<Verb, Vow['kind']>> = { promise: 'promise', swear: 'oath', threaten: 'threat' };

/**
 * An act becomes the fact Court would make of it, with Mind's charges. Everybody in the room sees it, and a letter only whoever gets it.
 * A promise, an oath and a threat are also written into `court.vows`. Nothing else in the world moves: posts, seats and stores are the test's to change.
 */
export function happen(s: State, a: Act, more: Partial<FactBase> = {}, m: Mind = mind()): Fact {
  const seenBy = [...new Set(a.venue === 'letter' ? a.to : [a.by, ...a.to, ...a.before])];
  const charges = more.charges ?? m.api.charge(a, s);
  const about = a.about?.startsWith('j:') ? (a.about as Post['id']) : 'j:none', here = s.slices.time.bodies[a.by]?.at;
  let data: Fact['data'] = null;
  if (KIND[a.verb] === 'said') data = { claims: a.claims ?? null };
  if (a.verb === 'go') data = { from: typeof here === 'string' ? here : a.at };
  if (a.verb === 'appoint') data = { post: about, faceToFace: a.venue !== 'letter' };
  if (a.verb === 'dismiss') data = { post: about, judged: null };
  // A word about what will happen is a forecast that somebody can hold against them (people.md 4).
  const sworn = SWORN[a.verb] ?? (a.verb === 'tell' && a.claims ? 'forecast' : undefined);
  if (sworn) {
    const vow: VowId = `v:${s.slices.time.seq++}`;
    const date = a.say?.by ?? (typeof a.until === 'number' ? a.until : null);
    const due = sworn !== 'forecast' ? date : date === null ? (more.at ?? s.slices.time.now) + 30 * DAY : date + 10 * DAY;
    s.slices.court.vows[vow] = { id: vow, kind: sworn, by: a.by, to: a.to, words: a, heard: seenBy, due, state: 'open' };
    if (sworn !== 'forecast') data = { vow };
  }
  const f = fact(s, KIND[a.verb], { where: a.at, by: a.by, who: a.to, act: a, cause: a.cause ?? [], seenBy, ...more, charges, data } as FactMore<FactKind>) as Fact;
  // Whoever hears it told has the news from the teller. A denial (`claims`) is no news.
  const news = a.verb === 'tell' && !a.claims && a.about?.startsWith('f:') ? s.facts[a.about as Fact['id']] : undefined;
  if (news) for (const p of f.seenBy) if (p !== a.by && !court.knows(p, news.id, s)) hear(s, p, news, { from: a.by });
  return f;
}

/** Somebody who has heard of it reads it, as they heard it. The new stance, inner state and landing go into the State, as `System.news` would put them. */
export function read(s: State, who: PersonId, f: Fact, m: Mind = mind()): Reading {
  if (s.slices.court.people[who]?.code == null) throw new Error(`${who} is the leader or nobody, and reads nothing.`);
  const h = court.knows(who, f.id, s);
  if (!h) throw new Error(`${who} has not heard of ${f.id}. Tell them first, with hear().`);
  const r = m.api.read(who, { ...f, data: h.as } as Fact, s), mine = s.slices.mind;
  mine.stances[who] = [...(mine.stances[who] ?? []).filter((x) => x.about !== r.stance.about), r.stance];
  mine.inner[who] = r.inner;
  if (f.act) mine.landed[who] = { fact: f.id, step: r.step };
  return r;
}
/** Everybody who saw it reads it, except whoever did it and you. */
export function readAll(s: State, f: Fact, m: Mind = mind()): Partial<Record<PersonId, Reading>> {
  return Object.fromEntries(f.seenBy.filter((p) => p !== f.by && p !== YOU).map((p) => [p, read(s, p, f, m)]));
}
/** The order of people.md 6: the act becomes a fact, whoever is asked reads it, and then they decide. */
export function answer(s: State, a: Act, who: PersonId | undefined = a.to[0], m: Mind = mind()): { fact: Fact; reading: Reading; decision: Decision } {
  if (!who) throw new Error('Nobody is asked.');
  const f = happen(s, a, {}, m), reading = read(s, who, f, m);
  return { fact: f, reading, decision: m.api.decide(who, a, s) };
}

// ------------------------------------------------------------------ 8. Time

/** What a system is handed by the kernel. */
export function ctx(s: State, m: Mind = mind()): Ctx<'mind'> {
  return {
    s, mine: s.slices.mind, ask: m.kit.ask, dice: dice(s.seed), content: m.kit.content, tune: m.kit.tune,
    view: () => { throw new Error('Mind has no use for a View.'); },
  };
}
/**
 * Mind alone lives through some days: what it put on its calendar, the facts it makes, and what people read in those. Its acts are handed back undone.
 * Build the stage with `now: 0`. What `system.begin` makes besides the calendar is thrown away, so the people stay as the test made them.
 * UNCLEAR: nobody says how Mind plans its weeks and seasons; here `begin` sets the first due, and each due the next, as for every other system.
 */
export function live(s: State, days: Int, m: Mind = mind()): { facts: Fact[]; acts: Act[] } {
  const time = s.slices.time, until = time.now + days * DAY, facts: Fact[] = [], acts: Act[] = [];
  const plan = (o: Outcome<'mind'>): void => {
    for (const due of o.dues) {
      if (due.at < time.now) throw new Error(`"${due.what}" was due on day ${Math.trunc(due.at / DAY)}. Build the stage with now: 0.`);
      if (due.to === 'mind') time.queue.push({ at: due.at, lane: 3, began: time.now, tie: 0, seq: time.seq++, what: { due } });
    }
  };
  const keep = (o: Outcome<'mind'>): void => {
    s.slices.mind = o.mine;
    plan(o);
    acts.push(...o.acts);
    const made: Fact[] = [];
    for (const { kind, cause, ...n } of o.facts) {
      const causes = cause.map((c) => (typeof c === 'string' ? c : made[c]!.id));
      made.push(fact(s, kind, { ...n, cause: causes } as FactMore<typeof kind>) as Fact);
    }
    facts.push(...made);
    for (const f of made) {
      keep(m.system.hear(f, ctx(s, m)));
      for (const p of f.seenBy) if (m.system.news) keep(m.system.news(p, court.knows(p, f.id, s)!, ctx(s, m)));
    }
  };
  if (time.queue.length === 0) plan(m.system.begin({ first: false, lastNight: [], rivals: 0 }, ctx(copy(s), m), []));
  for (;;) {
    const next = time.queue.sort((a, b) => a.at - b.at || a.seq - b.seq)[0];
    if (!next || next.at > until) break;
    time.queue.shift();
    time.now = next.at;
    if ('due' in next.what) keep(m.system.due(next.what.due, ctx(s, m)));
  }
  time.now = until;
  return { facts, acts };
}

// ------------------------------------------------------------------ 9. Comparing

/**
 * What can be seen of the total, the load and the loudest function (people.md 22).
 * The load stands in `inner`. A Reading does not carry the total, only what follows from it. `because` holds the three heaviest rows of the sum, so
 * their weights together are the total, but for a fourth, light row and the limit of 3. `as` changes where the total crosses 2 or -2 and, for a
 * bystander, 0. `step` is that of the loudest charge. The loudest function is that of the reason `manner`
 * (people.md 6): a `habit` of weight 0, or a `fear`, names a function of the person and not of the act.
 * Left out is what may differ while those three are the same: the rest of `inner`, `Reason.line` and `sentence.line` (they name the place, which is
 * another for every type), and the picture, which counts all that was noticed. A Decision takes only `step` from the reading, so it adds nothing.
 * UNCLEAR: nobody says that the weights in `because` of a Reading are those of the sum; here they are.
 */
export interface Trace { total: Int; as: Reads; step: Int; load: Int; loudest: Fn | null }
export const trace = (r: Reading): Trace => ({
  total: r.because.reduce((n, x) => n + x.weight, 0), as: r.as, step: r.step, load: r.inner.load, loudest: r.because.find((x) => x.kind === 'manner')?.fn ?? null,
});
const same = (a: Json, b: Json): boolean => JSON.stringify(a) === JSON.stringify(b);
/** Two reactions to one act, by readers with the same load before it. Begin at load 3: at 0 nobody can be relieved, and at 10 nobody burdened. */
export const differ = (a: Reading, b: Reading): boolean => !same({ ...trace(a) }, { ...trace(b) });
/** Two answers differ in what somebody does or asks for, never only in the reasons. */
export const answersDiffer = (a: Decision, b: Decision): boolean => a.does !== b.does || !same(a.asksFor && { ...a.asksFor }, b.asksFor && { ...b.asksFor });
/** How many in a hundred, rounded towards 0. */
export function share<T>(of: readonly T[], hold: (x: T, i: Int) => boolean): Int {
  if (of.length === 0) throw new Error('A share of nothing.');
  return Math.trunc((100 * of.filter(hold).length) / of.length);
}
