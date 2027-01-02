import type { FactId, Int, Minute, PersonId, PlaceId } from '@holds/contracts';

/*
 * What the city stores. These types move into packages/contracts as soon as Keel has the slice `city`.
 * Everything is counted for a place, a quarter or a trade, never for one person.
 */
export type QuarterId = `q:${string}`;
export type CraftId = `c:${string}`;
/** Why something is as it is: up to five facts, the nearest first. A chain ends at a person, the weather or the ruler, and the kernel keeps what stands here. */
export type Why = FactId[];
export type DisputeId = `i:${string}`;
export type Animal = 'sheep' | 'cattle' | 'horses';
export type Herd = Record<Animal, Int>;
export type Good =
  | 'wool' | 'hides' | 'sinew' | 'horn' | 'wood' | 'charcoal' | 'iron'
  | 'felt' | 'bows' | 'arrows' | 'armour' | 'carts' | 'gear';
/** What holds a step back. `before`: the step before it has sent nothing. `enough`: nobody wants more. */
export type Narrow = Good | 'hands' | 'masters' | 'before' | 'enough';
/** How hungry a quarter is: nobody, living on what others give, thin soup and hunting, eating the ewes, people die or ride off. */
export type Rung = 0 | 1 | 2 | 3 | 4;
export type Winter = 'mild' | 'usual' | 'hard' | 'killing';

export interface Camp {
  at: PlaceId;
  store: Partial<Record<Good, Int>>;
  /** How many animals, counted in sheep, its grass can carry. `fat`: how the animals went into the winter, 0 to 3. */
  grass: Int;
  fat: Int;
  winter: Winter;
  /** In a bad winter: part of the herds found grass on a neighbour's land. */
  away: boolean;
  /** Dead since December, counted in sheep. */
  dead: Int;
  /** Tents whose felt is 0 to 4 years old. */
  felt: [Int, Int, Int, Int, Int];
  /** The newest fact that explains why a good is short, why the animals are thin, why so many of them died. */
  why: Partial<Record<Good | 'fat' | 'winter' | 'came', Why>>;
}
export interface Quarter {
  id: QuarterId;
  at: PlaceId;
  kind: string;
  tents: Int;
  /** Tents of theirs without felt on them. */
  bare: Int;
  herd: Herd;
  /** Killed since spring. */
  killed: Herd;
  /** Days of food for one tent, all tents together. */
  food: Int;
  rung: Rung;
  /** Animals among theirs that belong to another quarter. The milk and the wool are theirs while they have them. */
  lent?: { by: QuarterId; sheep: Int; cattle: Int; horses: Int; since: Minute; why: Why };
  /** Some of them have said that they will go before the winter. */
  leaving?: Why;
  /** Since when, and the fact that says why. */
  since: Minute;
  why: Why;
  speaker: PersonId;
  second: PersonId | null;
  /** It holds the good winter grass this year. */
  good: boolean;
  /** Tents, a circle, a quarter, a body with rights of its own. */
  stage: 0 | 1 | 2 | 3;
  raisedBy: FactId[];
}
export interface Craft {
  id: CraftId;
  at: PlaceId;
  kind: string;
  head: PersonId;
  /** For each step: what lies in front of it, and the hands at it. */
  stock: Int[];
  hands: Int[];
  /** Only where a step has to lie for a while: what is ready in one month, in two, and so on. */
  lying: Int[];
  masters: Int;
  /** When each learner will be a master. */
  learners: Minute[];
  /** The step that holds the trade back, and what it lacks there. */
  /** `gone`: there is none of it left at all, and not only too little. */
  narrow: { step: Int; what: Narrow; since: Minute; gone?: true };
  /** What held it back in each month of the last year, March first. Only what differs from that is news. */
  usual: string[];
  why: Why;
  /** Of the finished goods, in the last twelve months, the newest last. */
  made: Int[];
}
/** Two people want what only one can have. `gate` says why it is above everybody else, 0 if it is not. */
export interface Dispute {
  id: DisputeId;
  at: PlaceId;
  kind: string;
  sides: { who: PersonId; of: QuarterId | CraftId }[];
  /** Who decides if nobody asks the ruler, and by when. */
  falls: PersonId;
  until: Minute;
  gate: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  why: Why;
}
export interface City {
  camps: Record<PlaceId, Camp>;
  quarters: Record<QuarterId, Quarter>;
  crafts: Record<CraftId, Craft>;
  disputes: Record<DisputeId, Dispute>;
  /** How like cases were settled: kind of matter, for which kind of side, by the ruler or in the ruler's name. */
  rulings: { kind: string; forKind: string; by: PersonId; at: Minute }[];
}

/** What the city tells the rest of the game. The kernel makes facts of it. Whatever is not worth a line to somebody is not told. */
export interface News {
  what:
    | 'narrow' | 'master.dead' | 'master.new' | 'learner'
    | 'rain.none' | 'winter' | 'grass.full'
    | 'caravan.came' | 'caravan.stayed'
    | 'rung' | 'kept.back' | 'leaving' | 'moved' | 'left' | 'came' | 'joined' | 'grown' | 'speaker' | 'lent' | 'asked.back'
    | 'grass.given' | 'grass.elsewhere' | 'grass.refused' | 'dispute' | 'settled' | 'custom' | 'called' | 'hands';
  who: PersonId | null;
  about: PlaceId | QuarterId | CraftId | DisputeId;
  n?: Int;
  word?: string;
  because: FactId[];
}
export type Tell = (n: News) => FactId;

// ---------------------------------------------------------------- content
export interface Beast { worth: Int; mix: Int; meat: Int; milked: Int; milk: Int; milkMonths: Int[]; bear: Int; raise: Int; born: Int; spare: Int; loses: Int; wool: Int; hide: Int; sinew: Int; horn: Int }
export interface Step { id: string; months?: Int[]; much?: Int; led?: Int; needs?: Partial<Record<Good, Int>>; of?: Int; fails?: Int; rest?: Int; all?: boolean; makes?: Good; gives?: Int; keep?: Int; carted?: boolean }
export interface CraftKind { home: string; ride: Int; good: Good; want?: { riders?: Int; tents?: Int; realm?: Int }; used?: Int; wears?: Int; steps: Step[] }
export interface QuarterKind { tents: Int; herd: Herd; lent?: { by: string; sheep: Int; cattle: Int }; fedBy: string[]; least: Int; share?: Int; due?: Int; first: Int }
export interface CityContent { herds: Record<Animal, Beast>; crafts: Record<string, CraftKind>; quarters: Record<string, QuarterKind> }

export interface Dice { chance(perMille: Int, ...key: string[]): boolean; int(low: Int, high: Int, ...key: string[]): Int }
/** What a month needs to know from others. */
export interface Month {
  at: Minute;
  /** 1 to 12, 1 is March. */
  month: Int;
  content: CityContent;
  /** Who rules here. A ruling of theirs is worth more than an officer's. */
  ruler: PersonId;
  dice: Dice;
  tell: Tell;
  /** Riders who are away with the army, for each quarter, and the fact that called them. */
  away(q: Quarter): { riders: Int; craftsmen: boolean; why: Why };
  riders(at: PlaceId): Int;
  /** All riders who would answer whoever rules this place, if everybody came. Its workshops make arrows for them too. */
  realm(at: PlaceId): Int;
  /** The traders' carts of September: who leads them, or why they did not come. */
  caravan(camp: Camp): { who: PersonId | null; why: Why; comes: boolean };
  /** In a bad winter, whether a neighbour lets the herds onto his grass. */
  elsewhere(camp: Camp): { who: PersonId | null; why: Why; allows: boolean };
  /** Who decides in a place when nobody asks the ruler: the stores, the grass, the workshops. */
  officer(at: PlaceId, of: 'stores' | 'herds' | 'workshops'): PersonId;
  /** Whom somebody would give way to. Their own circle, their kin, whoever they owe. */
  leans(who: PersonId, sides: PersonId[]): PersonId;
}
