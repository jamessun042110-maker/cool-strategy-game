import type { Animal, Beast, Camp as Stored, CampNews, City as AllOf, CraftId, CraftKind, DisputeId, FactId, Good, Herd, Int, Minute, PersonId, PlaceId, Quarter, QuarterId, QuarterKind, Why } from '@holds/contracts';

/* What a month needs and what it tells. What is stored stands in packages/contracts: Camp, Quarter, Craft, Dispute and City. */
export type { Animal, Beast, Craft, CraftId, CraftKind, Dispute, DisputeId, Good, Herd, Narrow, Quarter, QuarterId, QuarterKind, Why } from '@holds/contracts';
export type { CraftStep as Step } from '@holds/contracts';
/** In the ruler's own camp the goods lie in the stock of the place. Whoever asks the rules here anything lays that stock down in the camp first. */
export type Camp = Stored & { store: Partial<Record<Good, Int>> };
export type City = Omit<AllOf, 'camps'> & { camps: Record<PlaceId, Camp> };
export type Rung = Quarter['rung'];
export type Winter = Camp['winter'];

/** What the city tells the rest of the game. The kernel makes facts of it. Whatever is not worth a line to somebody is not told. */
export interface News {
  what: CampNews;
  who: PersonId | null;
  about: PlaceId | QuarterId | CraftId | DisputeId;
  n?: Int;
  word?: string;
  because: FactId[];
}
/** Null: nobody needs to hear of it there, and then the reasons behind it stand in its place. */
export type Tell = (n: News) => FactId | null;

/** The content by its ids, as every rule here looks it up. `byHand`: what 100 riders of a land without workshops have at home. */
export interface CityContent { herds: Record<Animal, Beast>; crafts: Record<string, CraftKind>; quarters: Record<string, QuarterKind>; byHand: Partial<Record<Good, Int>> }
/** How a camp differs from the first one. Without this it is that one, as large as asked. */
export interface Founding {
  /** Which circles there are, and how many of 100 tents live in each. */
  circles?: Record<string, Int>;
  /** Where one walks in to a quarter or a trade. Without this it is the camp and the kind. */
  spot?(kind: string, trade: boolean): PlaceId;
  /** False: no workshops. Every family makes what it needs. */
  workshops?: boolean;
  /** How many animals its winter grass carries, counted in sheep, and how many it has. */
  grass?: Int;
  worth?: Int;
  /** Which animals they have most of. */
  most?: Animal[];
}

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
  /** The year's rain and the winter's cold, 0 to 99, much the same for everybody near. `why`: the fact of the sky, if there is one. */
  weather(camp: Camp): { rain: Int; cold: Int; why: Why };
  /** October: there are more animals than the grass can carry, by so many sheep. Whose grass takes them in, and who said yes or no to it. */
  pasture(camp: Camp, much: Int): { at: PlaceId | null; who: PersonId | null; worth: Int; why: Why };
  /** These families have left the camp with these animals. */
  goes(camp: Camp, q: Quarter, tents: Int, bare: Int, herd: Herd): boolean;
  /** There is grass to spare. How many families who have too little come, with what they own. */
  comes(camp: Camp, tents: Int): { tents: Int; herd: Herd; why: Why };
  /** Who decides in a place when nobody asks the ruler: the stores, the grass, the workshops. */
  officer(at: PlaceId, of: 'stores' | 'herds' | 'workshops'): PersonId;
  /** Whom somebody would give way to. Their own circle, their kin, whoever they owe. */
  leans(who: PersonId, sides: PersonId[]): PersonId;
}
