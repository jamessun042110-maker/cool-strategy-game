/**
 * The number table of the SHS study: whole numbers and ids, no sentence. Nobody edits it by hand. What the theory fixes stays as it is,
 * and what the game changes stands in tuning/mind.json.
 */
import type { Charge, Fn, Int, Letter, ReadyAct, ReasonKind, Setting, SociType, TieKind, Verb } from '@holds/contracts';
import raw from './numbers.json' with { type: 'json' };

/** `shown`: they only saw it done to somebody else. */
export type Mode = Charge['mode'] | 'shown';
export type Place = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export type Effect = 'carried' | 'eased' | 'fed' | 'flares' | 'mask' | 'shut' | 'sore' | 'started' | 'takenup';
/** What one person is to another: the sixteen keys of the table. */
export type Relation = keyof (typeof raw)['relations'];
/** The everyday questions the game asks. The table holds a few more. */
export type Question =
  // what fills a gap in an order
  | 'early' | 'finish' | 'more' | 'open_store' | 'prepare' | 'cross_limit' | 'pursue' | 'punish' | 'spare' | 'keep_plan' | 'ask_first'
  | 'hold_alone' | 'report' | 'wake_leader' | 'bad_news'
  // what else somebody may do with nobody looking
  | 'change_side' | 'begin' | 'credit' | 'share' | 'talk';
/** The posts as the study calls them. Two have another name in the game: see `jobOf` in codes.ts. */
export type Job = keyof (typeof raw)['partOfPost'];
/** Ways of making up. `deny` never works. */
export type Repair =
  | 'deed' | 'gift' | 'meal' | 'payment' | 'time' | 'laugh' | 'pity' | 'deny' | 'explain' | 'talk_through' | 'say_public' | 'say_alone';
export type Shock = keyof (typeof raw)['shocks'];
export type Hush = 'kindness' | 'protecting' | 'self' | 'purpose' | 'ordered' | 'fear';
export type Role = 'proposes' | 'decides' | 'finishes' | 'mends';
/** The study has two settings more than the game uses. */
export type AnySetting = Setting | 'hills' | 'herders';

export type For = Extract<ReasonKind, 'kept-word' | 'others-will' | 'owed' | 'sentence-good' | 'trusted-agrees' | 'want'>;
export type Against = Extract<ReasonKind, 'broken-word' | 'fear' | 'hurts-loved' | 'injury' | 'others-punished' | 'sentence-bad'>;
export type Weighed = For | Against;

export interface Temper {
  anger: 'hours' | 'hidden' | 'weeks' | 'years_then_one_night';
  angerWeeks: Int;
  injury: 'fades' | 'kept' | 'fades_if_reason_true' | 'evened_out' | 'final';
  injuryWeeks: Int | null;
  finalAt: Int | null;
  waitsWeeks: Int;
  dateHelps: boolean;
  threat: string;
  bareOrder: string;
  visible: 'plainly' | 'sometimes' | 'hardly';
}
/** A wish as the study deals it. Who and what are roles, and card.ts binds them to somebody. */
export interface RawGoal { that: string; who: string; what: string }
export interface RawConduct { verb: Verb; fn: Fn; sign: 1 | 0 | -1; mode: Charge['mode']; to: string; venue: string }
export interface Goals {
  wants: RawGoal[];
  settles: RawGoal[];
  fears: RawGoal[];
  lines: RawGoal[];
  protects: { who: string; what: string }[];
  wrong: RawGoal[];
  goodLeader: RawConduct[];
  contempt: RawConduct[];
}
type PerType<X> = Record<SociType, X>;
/** By type, then by the twelve pairs of first and second letter, then by the nine strained functions (none first). */
type PerCode<X> = PerType<X[][]>;

export interface Table {
  version: string;
  types: SociType[];
  functions: Fn[];
  letters: Letter[];
  pairs: string[];
  accents: (Fn | null)[];
  questions: Question[];
  posts: Job[];
  reasonsFor: For[];
  reasonsAgainst: Against[];
  allReasons: Weighed[];
  ties: TieKind[];
  repairs: Repair[];
  row: PerType<string[]>;
  group: PerType<{ extravert: boolean; rational: boolean; temperament: string; static: boolean; central: boolean; logical: boolean }>;
  temper: PerType<Record<Letter, Temper>>;
  repair: PerType<Int[]>;
  silence: PerType<{ own: Hush; byLetter: Record<Letter, Hush> }>;
  goals: PerType<Goals>;
  part: PerType<Record<Role, Int>>;
  partOfPost: Record<Job, Record<Role, Int>>;
  letter: Record<Letter, {
    core: Fn[]; extra: Fn; contact: boolean; terminal: boolean; connecting: boolean; against: ReadyAct[]; showsAt: Int; tell: string;
  }>;
  letterValue: Record<string, [Int, Int]>;
  landing: Record<Place, Record<Mode, [Effect, Int, Int, Int]>>;
  acts: Record<ReadyAct, {
    mode: Charge['mode']; fn: Fn; size: 1 | 2 | 3; harm?: true; good?: true; flat?: true;
    only?: Partial<PerType<{ step: Int; load: Int; effect?: Effect }>>;
  }>;
  accentActs: Record<Fn, ReadyAct[]>;
  leans: PerCode<Int[]>;
  tie: PerCode<Int[]>;
  movesFirst: PerCode<Int>;
  post: PerCode<[Int, Int][]>;
  claims: PerCode<Int[]>;
  doubles: PerCode<[Int[], Int[], Int[]]>;
  startsLower: PerCode<Int>;
  draw: [Int, Int, Int];
  relation: PerType<PerType<Relation>>;
  relations: Record<Relation, { first: Int; comfort: Int; energy: Int; flip: Relation }>;
  comfort: PerType<PerType<Int>>;
  accentOn: Int[];
  near: Record<'own' | 'other', Int[]>;
  far: Record<'own' | 'other', Int[]>;
  seen: Record<'hall' | 'table', { floor: Int[]; core: Int[]; extra: Int[] }>;
  placeEnergy: Int[];
  odds: Record<AnySetting, { types: PerType<Int>; first: PerType<Record<Letter, Int>> }>;
  second: Record<'order' | 'dual' | 'revision', Int>;
  accentShare: Int;
  accentOdds: Record<Fn, Int>;
  drift: { third: Int; second: Int; first: Int; turning: Int; turningAges: [Int, Int][] };
  shocks: Record<Shock, { letter: Letter; chance: Int; accent: Fn | null; accentChance: Int }>;
  tells: { byFunction: Record<Fn, string>; byAccent: Record<Fn, string[]>; pose: Record<string, string> };
}

export const T = raw as unknown as Table;
