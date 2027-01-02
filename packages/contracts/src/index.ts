/**
 * WHAT HOLDS. Contracts, version 1.
 *
 * Types only, no logic. The Keel team owns this file. Everything here is plain JSON, and every number is an integer.
 * Nothing here is ever shown to a player as it is.
 *
 * The whole game passes through two things:
 *   an ACT is the only way anything is done, by anybody (player, officer, rival, robot);
 *   a FACT is the only way anything is known, and it names what caused it and who saw it.
 *
 * 1 Basics · 2 People · 3 Acts · 4 Facts, news, vows · 5 Land, powers, war · 6 What people are up to · 7 State
 * 8 Questions between teams · 9 Systems and the kernel · 10 The View · 11 Content
 */

// ------------------------------------------------------------------ 1. Basics

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
export type Int = number;

/** Minutes since the campaign began. Minute 0 is midnight on the first day of spring, and what the deal made older is negative. There is no other clock. */
export type Minute = Int;
export interface ClockRules {
  talkBreath: 5; fieldBreath: 30; watch: 240; day: 1440; month: 43200; year: 518400;
  /** Waking watches begin at 06:00, 10:00, 14:00 and 18:00, night watches at 22:00 and 02:00. */
  watchesPerDay: 4;
  /** Day of the year on which accounts are read. */
  midwinter: 315;
}

export type PersonId = `p:${string}`;
/** A spot inside a place extends its id: "l:two-ovens/gate". */
export type PlaceId = `l:${string}`;
export type RoadId = `r:${string}`;
/** A place that answers to nobody is a door of its own: "w:own:<place>". */
export type PowerId = `w:${string}`;
export type PeopleId = `n:${string}`;
/** A stretch of border between two lands, for example "e:tuul-ford". It is drawn once, and both lands share it. */
export type EdgeId = `e:${string}`;
/** A rank that can be offered, given and refused, and so has to be named in a goal: `{ that: 'gets', who: 'p:you', what: 'h:great-khan' }`. */
export type Title = 'chief' | 'khan' | 'king' | 'great-khan' | 'emperor';
export type TitleId = `h:${Title}`;
export type BandId = `b:${string}`;
export type FactId = `f:${string}`;
export type VowId = `v:${string}`;
export type AffairId = `a:${string}`;
/** "j:steward@l:two-ovens". The seats at the table are "j:seat-1" to "j:seat-7". */
export type PostId = `j:${string}`;
export type Part = 'left' | 'middle' | 'right' | 'reserve';
export type PartId = `x:${Part}`;
/** What somebody can want for themselves and that has no id of its own: to be rested, under nobody's orders, well, and at your table. */
export type SelfId = 't:rest' | 't:freedom' | 't:health' | 't:seat';
/** Herds are sheep (and goats), cattle and horses. Everything else a craft needs or makes. `gear` is bits, stirrups, knives and kettles. */
export type Animal = 'sheep' | 'cattle' | 'horses';
export type Good =
  | 'wool' | 'hides' | 'sinew' | 'horn' | 'wood' | 'charcoal' | 'iron' | 'salt' | 'furs' | 'cloth'
  | 'felt' | 'tents' | 'bows' | 'arrows' | 'lances' | 'armour' | 'carts' | 'gear';
export type Stock = 'grain' | 'silver' | 'hands' | Animal | Good;
/** The first three are always there. Of the others a place has no entry if it has none. */
export type Stocks<T = Int> = Record<'grain' | 'silver' | 'hands', T> & Partial<Record<Stock, T>>;
/** A community of a camp or a land: "q:widows@blue-lake". A craft: "c:bows@blue-lake". Two who want what only one can have: "i:loan@blue-lake". */
export type QuarterId = `q:${string}`;
export type CraftId = `c:${string}`;
export type DisputeId = `i:${string}`;
/** Something that not everybody can make or do, for example "k:scale-armour". */
export type KnowHowId = `k:${string}`;
/**
 * What a ruler can give to a people for good or for a time. It is something one gets and loses, like a land: `{ that: 'gets', who: 'q:smiths@blue-lake', what: 'g:water' }`.
 * Winter grass, water and ground to bury or to pray need a place. `no-call`: they need not ride when they are called, once or never. `speaks`: whoever speaks for them
 * comes in unannounced. `safe`: nobody may touch their goods and their travellers. `booty`: all they take is theirs. `name`: they are called by your people's name.
 * Whoever gives one in person says a `share` with that goal, `about` the place and `until` a day. Whoever sends somebody gives an `order` with the aim `grant`, and then it is for good.
 */
export type Right = 'grass' | 'water' | 'market' | 'ground' | 'judge' | 'no-call' | 'speaks' | 'safe' | 'booty' | 'name';
export type RightId = `g:${Right}`;
export type Ref =
  | PersonId | PlaceId | RoadId | EdgeId | PowerId | PeopleId | BandId | TitleId | QuarterId | CraftId | DisputeId | KnowHowId | RightId
  | FactId | VowId | AffairId | PostId | PartId | SelfId | `s:${Stock}`;

/** Key of a line, or of a family of lines, in content/. Rules never contain a sentence. */
export type LineKey = string;
export type How = 'saw' | 'counted' | 'told' | 'guessed';

/** Compiles only while T is `never`. The lists in this file are held together with it: the error names what is missing. */
type Never<T extends never> = T;

// ------------------------------------------------------------------ 2. People: the SHS code and the life

export type Fn = 'F' | 'S' | 'E' | 'R' | 'I' | 'T' | 'P' | 'L';
export type Letter = 'D' | 'C' | 'N' | 'H';
export type SociType =
  | 'ILE' | 'SEI' | 'ESE' | 'LII' | 'EIE' | 'LSI' | 'SLE' | 'IEI'
  | 'SEE' | 'ILI' | 'LIE' | 'ESI' | 'LSE' | 'EII' | 'IEE' | 'SLI';
/**
 * "SEE-CNHD" or "SEE-CNHD-T". First letter: in public. Second: up close. Third: an ambition. Fourth: what is left undone.
 * Last: the strained function.
 */
export type Code = string;

/** The distance between people, never a room. With how near the two are, it decides which layer answers. All seven round the map is a council, and that is `hall`. */
export type Venue = 'hall' | 'table' | 'road' | 'letter';

/** Sixteen common acts that some types and letters take otherwise than their function says. The ids are those of the table Mind commits. */
export type ReadyAct =
  | 'asked_frankly' | 'crisis' | 'friend_harmed' | 'gift' | 'inspected' | 'kept_waiting' | 'order_bare' | 'order_open'
  | 'passed_over' | 'praise_public' | 'rebuke_private' | 'rebuke_public' | 'rushed' | 'threatened' | 'word_broken' | 'word_kept_at_cost';
/** What an act is made of. A reader who is not in `on` was only shown it. */
export interface Charge {
  fn: Fn;
  size: 1 | 2 | 3;
  /** 1 enlarges or opens something good, -1 cuts, guards or ends something, 0 only touches it. */
  sign: 1 | 0 | -1;
  mode: 'gave' | 'asked' | 'pressed';
  on: PersonId[];
  /** Meant to hurt them, or it took something from them. It never speaks for whoever did it. */
  harm?: true;
  /** Something was given up for them. It never counts against whoever did it. */
  good?: true;
  /** Somebody uses their will on them, and it is neither a present nor an attack: an order without a reason, a rebuke in private. It never pleases and never eases. */
  flat?: true;
  /** Set if this charge is one of the sixteen. */
  act?: ReadyAct;
}

export type Skill = 'command' | 'count' | 'build' | 'heal' | 'speak' | 'judge' | 'scout' | 'trade' | 'rite' | 'ride' | 'read';
export type Kin = 'parent' | 'child' | 'sibling' | 'spouse' | 'foster';

export interface Person {
  id: PersonId;
  /** The short name itself, such as "Ulpet", from `PeopleKind.names`. No line has to be looked up for it. */
  name: string;
  sex: 'f' | 'm';
  people: PeopleId;
  born: Minute;
  dead: Minute | null;
  home: PlaceId;
  /** What the other one is to them: `{ who: 'p:tovik', as: 'child' }` on Radda says that Tovik is Radda's child. Both sides are written. For 'foster' the elder raises the younger. */
  kin: { who: PersonId; as: Kin }[];
  /** Dealt at birth from its own dice key. Never on a screen during a reign. Null only for the player's leader. */
  code: Code | null;
  /** Skill, honesty and courage are never derived from the code. 0 to 5. */
  skill: Partial<Record<Skill, Int>>;
  honesty: Int;
  courage: Int;
}

/**
 * The life. Made when somebody comes near the player, or first has to decide for a place, a band or a council.
 * Only from what the deal fixed, so it is the same whenever it is made.
 */
export interface Card {
  want: Goal;
  settlesFor: Goal;
  fear: Goal;
  /** What they will not do. */
  line: Goal;
  protects: Ref | null;
  believesWrongly: { about: Ref; value: Json } | null;
  /** What else they could do instead of serving you. */
  elsewhere: Ref[];
  ownDate: { at: Minute; what: Ref } | null;
  talksTo: PersonId[];
  trusts: PersonId[];
  caresFor: PersonId[];
  watches: PersonId[];
  /** Rolled once: which reason for and which against counts double (0 to 99 each), and how they keep bad news if life gives no reason (0 to 9). */
  rolls: { pro: Int; con: Int; silence: Int };
  /** Which row of the table for their type was dealt: what they hope for in a leader, and what they cannot respect in one. */
  goodLeader: Int;
  cannotRespect: Int;
}

/** A state of the world somebody would like, or would hate. Checked against facts, never scripted. */
export interface Goal {
  that:
    | 'holds' | 'gets' | 'loses' | 'dies' | 'returns' | 'learns' | 'marries' | 'stays' | 'pays'
    | 'is-shamed' | 'is-asked' | 'is-away' | 'comes' | 'moves' | 'breaks'
    /** In the field: they ride after somebody who rides off. They are shaken, and still there. */
    | 'follows' | 'wavers'
    /** `who` goes over a border under arms: a power, a band or a person. `what` is the stretch of border, or the land they come into. */
    | 'crosses';
  who: Ref;
  what: Ref | null;
  not?: true;
  /** How many, when `what` is a stock. */
  n?: Int;
}

/** What one person holds about another. There is no trust number, here or anywhere. */
export interface Stance {
  about: PersonId;
  /** For example "Same measure for everyone." */
  sentence: { line: LineKey; from: FactId[] };
  /** What the holder of this stance owes. Debts do not add up: the largest stands. */
  owes: { fact: FactId; size: 1 | 2 | 3 }[];
  injuries: { fact: FactId; repairedBy: FactId | null }[];
  /** Two at most, the most vivid. */
  seenDoneToOthers: FactId[];
  /** What they have come to expect, per function, in public and up close. -3 to 3. */
  picture: { far: Record<Fn, Int>; near: Record<Fn, Int> };
  /** When `about` last pleased or eased the holder through a function. It works again after 90 days. */
  pleased: Partial<Record<Fn, Minute>>;
}

/** The state of a person now. Load is 0 to 10. `eased` counts from 4 down to 0: at 0 an act can relieve them once more. */
export interface Inner { load: Int; started: Int; fuel: Int; sore: Int; eased: Int; mood: Fn | null }

/** Bad news somebody holds, whom it is kept from, and how near they are to saying it. */
export interface Silence {
  fact: FactId;
  about: PersonId;
  /** 1 comes unasked, 2 tells if asked alone and face to face, 3 dodges, 4 denies. */
  rung: 1 | 2 | 3 | 4;
  because: 'fear' | 'kindness' | 'protecting' | 'self' | 'purpose' | 'ordered';
  /** They have told it, all but this part of what they did. */
  part?: Gap;
}

/** `manner`: how it was asked. A decision that was tipped by nothing else says so. */
export type ReasonKind =
  | 'want' | 'fear' | 'owed' | 'injury' | 'kept-word' | 'broken-word' | 'trusted-agrees' | 'hurts-loved'
  | 'others-will' | 'others-punished' | 'sentence-good' | 'sentence-bad' | 'line' | 'cannot' | 'manner'
  | 'habit' | 'load' | 'tie' | 'burden' | 'others-gone' | 'presence' | 'door' | 'order' | 'season';
/** `line` names the family of lines in which that person would say it. */
export interface Reason { kind: ReasonKind; weight: Int; fact: FactId | null; fn: Fn | null; line: LineKey }
/** Never empty. Every decision, reading and filled gap carries at least one reason, the heaviest first. */
export type Because = [Reason, ...Reason[]];

export type Reads =
  | 'kindness' | 'price' | 'debt' | 'weakness' | 'nothing' | 'insult' | 'wrong' | 'warning'
  | 'ownership' | 'trap' | 'permission' | 'sign-of-you';
/** `stance` and `inner` are the whole new ones. If nobody did it, `stance` is the one about the leader, unchanged. `step` says how the act landed, and `decide` adds it when the same act asked for something. */
export interface Reading { who: PersonId; fact: FactId; as: Reads; stance: Stance; inner: Inner; step: -1 | 0 | 1; because: Because }

export interface Decision {
  by: PersonId;
  about: Act;
  does: 'as-you-would' | 'own-way' | 'usual' | 'asks-for' | 'stalls' | 'refuses' | 'says-yes-does-little' | 'leaves';
  asksFor: Goal | null;
  hides: Silence | null;
  because: Because;
}

/** What a body shows. The first nine are for company, the last six only for a table or a road. */
export interface Bearing {
  pose:
    | 'still' | 'leaning-in' | 'eyes-shut' | 'looking-at' | 'amused' | 'jaw-set' | 'nodding-fast' | 'looking-down' | 'looking-at-door'
    | 'slumped' | 'laughing' | 'face-in-hands' | 'turned-away' | 'moved-closer' | 'hands-busy';
  at: PersonId | null;
  tired: 0 | 1 | 2 | 3;
  hands: LineKey | null;
  /** How they hold themselves when nothing stronger shows: the first four in the hall, the last four near to somebody. Missing: no posture. */
  habit?: 'square' | 'sideways' | 'upright' | 'set-back' | 'good-seat' | 'feet-up' | 'sleeves-up' | 'cup-in-hands';
}
/** How somebody speaks here and now. */
export interface Manner {
  fn: Fn;
  letter: Letter | null;
  pull: Fn | null;
  state: 'steady' | 'flaring' | 'bare' | 'broken';
  speaks: { words: [Int, Int]; directness: Int; asks: Int; reachesFor: Fn[]; never: Fn };
}

// ------------------------------------------------------------------ 3. Acts

export type Verb =
  | 'go' | 'wait' | 'see' | 'ask' | 'tell' | 'show'                       // be somewhere, talk
  | 'order' | 'offer' | 'promise' | 'swear' | 'threaten' | 'refuse'       // bind and move people
  | 'appoint' | 'dismiss' | 'seat' | 'judge' | 'share' | 'name'           // run a household and a realm
  | 'call' | 'yield'                                                      // war
  | 'stand' | 'ride' | 'send-rider' | 'loose' | 'shout' | 'break-off';    // in the field, one per breath

export type Aim =
  | 'hold' | 'take' | 'open' | 'bring' | 'find-out' | 'win-over' | 'guard' | 'feed' | 'build' | 'count'
  /** What a part of the line can be told besides `hold` and `take`, which is the charge: ride up, shoot and ride off; ride off as if beaten; stay out of sight. */
  | 'shoot' | 'draw' | 'wait'
  /** What a leader says about the spoils before the fight, as an `order` to the captains. */
  | 'each-keeps' | 'one-heap'
  /** In a camp: what a craft is to make, whom somebody is to teach, and a right, ground or a market day for a quarter. */
  | 'make' | 'teach' | 'grant'
  /** Of riders and prisoners: practise together, be shared out among the bands in `means`, go home free. */
  | 'train' | 'divide' | 'free'
  | 'chase' | 'escort' | 'collect' | 'settle' | 'govern' | 'marry' | 'raid' | 'burn' | 'cross' | 'leave' | 'spend' | 'promise'
  | 'come-back' | 'send-word' | 'decide-yourself'
  | 'wake-me' | 'keep-from-me';                                           // the standing words given to a doorkeeper

/** The parts of a sentence that may be left open. */
export type Gap = 'about' | 'at' | 'by' | 'means' | 'doNot' | 'ifThen' | 'tellMe' | 'why';

/** What somebody is told to do. Whoever carries it fills what is missing. */
export interface Sentence {
  aim: Aim;
  about: Ref | null;
  at: PlaceId | null;
  by: Minute | null;
  means: {
    stock: Partial<Record<Stock, Int>>; bands: BandId[]; people: PersonId[];
    /** In a `call`: who stays at home and goes on working. Everybody else who can ride comes along, and a craft then stands still. */
    stay?: (QuarterId | CraftId)[];
    /** What a `grant` gives to the quarter in `about`, and what a `collect` takes back from it. Whoever is sent gives it for good, and Land picks the place: `at` and `by` only say where and by when the errand is done. */
    rights?: RightId[];
  };
  /** One, never two. */
  doNot: { aim: Aim; about: Ref | null } | null;
  /** One, never two. */
  ifThen: { sign: Goal; then: Aim } | null;
  tellMe: 'when-done' | 'when-changed' | 'on-the-day' | null;
  why: FactId | Goal | null;
  /** Which of the parts that were offered the speaker left open. A gap is information too. */
  left: Gap[];
  /** Only in the sentence of a deed: why each part that was left open was filled as it was. Mind writes it, Voice says it, and Screens lets you press a gap and ask. */
  because?: Partial<Record<Gap, Reason>>;
}

export interface Act {
  by: PersonId;
  verb: Verb;
  to: PersonId[];
  venue: Venue;
  /** Where it happens. For `go`, the place somebody goes to. */
  at: PlaceId;
  /** Who else hears it. */
  before: PersonId[];
  about: Ref | null;
  say: Sentence | null;
  /** What the speaker says is so, for `tell`. It may be untrue. */
  claims?: Goal;
  /** For an offer, a promise, an oath, a threat, a share. */
  give: Goal[];
  want: Goal[];
  /** For waiting and letting it run. Null on a `wait`: until somebody needs me. On a `share` of a right: the day on which it ends, and null is for good. */
  until: Goal | Minute | null;
  /** What moved somebody to it. Missing only for the leader's own choices. */
  cause?: FactId[];
  /** The leader's name and the last caption. Rules never read it. */
  words?: string;
}

/** What somebody could do now. Screens draw it, robots choose from it, a tester can see it. An act is legal if a form covers it. */
export interface Form {
  verb: Verb;
  /** Where it would happen. For `go`, the place you go to. Copy `at` and `venue` into the act. */
  at: PlaceId;
  venue: Venue;
  /** Whom it could be said to. People who cost the same stand in one form. */
  to: PersonId[];
  /** How many of `to` one act may name. Missing: one. */
  upTo?: Int;
  about: Ref[];
  /** With one aim here and no 'aim' in `parts`, the sentence has that aim, and the player is not asked for it. */
  aims: Aim[];
  /** The parts of the sentence that can be filled. A part that is not here is no gap. */
  parts: ('aim' | Gap)[];
  /**
   * One price per form. `full`: once doNot, ifThen or why is filled, or for more than one thing offered by letter, or for a march
   * with grain, which goes by cart. Null if that cannot be.
   */
  costs: Minute;
  full: Minute | null;
  /** Who else will hear it. */
  seenBy: PersonId[];
  nots?: { aim: Aim; about: Ref | null }[];
  /** `claim` is what the speaker of a `tell` could say is so, true or not. The chosen one becomes `Act.claims`. */
  goals?: { give?: Goal[]; want?: Goal[]; claim?: Goal[]; sign?: Goal[]; why?: (Goal | FactId)[] };
  untils?: (Goal | Minute)[];
  /** The most that could be given. If a `go` names bands here, the act must name one of them. */
  means?: Sentence['means'];
  /** When it would reach each of them, as far as you know the way. */
  arrives?: Partial<Record<PersonId, Claim<Minute>>>;
  /** What else is certain, for example what you promised about this before. */
  also?: Line[];
  /** What happens if somebody goes there under arms, for each place where that would be an act of war. The kernel writes it, and only the places stand here that lie behind a border at peace. */
  warns?: { at: PlaceId; line: Line }[];
  /** Why it cannot be done now, and who says so. */
  blocked?: Line;
  /** This would be the week's evening, and it belongs to the first in `to`. The kernel writes it. */
  evening?: true;
  /** The interrupted act itself. Commit it as it is, and it goes on for the minutes in `costs`. */
  again?: Act;
  /** At most five whole sentences that make sense today, each with the reason in somebody's words. Whoever makes the form fills it: Court for `order`. */
  fits?: { say: Sentence; because: Line }[];
  /** How somebody in `to` does it when a part is left to them, as far as you have heard: the last time they were left the same. Nothing for strangers. */
  leaves?: Partial<Record<PersonId, Partial<Record<Gap, Line>>>>;
  /** The one part that somebody in `to` asks back for if it is left open. Mind names it, and Court fills it in. */
  asks?: Partial<Record<PersonId, Gap>>;
  /** What *where* could mean for each aim, spots of a town included, each with what you know of it. An aim that is not in it has no *where*. Missing: every place you know. */
  ats?: Partial<Record<Aim, { at: PlaceId; because?: Line }[]>>;
}

// ------------------------------------------------------------------ 4. Facts, news, vows

/**
 * Which system makes which fact. This is the whole list of kinds. A new kind is one word here, and Keel merges it the same day.
 * A system that makes a fact from somebody else's row does not compile.
 */
export interface Emits {
  /** A `go` has begun, a `go` has ended, an act could not be done. */
  time: 'set-out' | 'came' | 'cannot' | 'order.done' | 'order.bent';
  court:
    | 'said' | 'asked' | 'answered' | 'shown' | 'judged' | 'named' | 'omen' | 'sign'
    | 'order.given' | 'order.done' | 'order.bent' | 'stock.drawn'
    | 'post.given' | 'post.taken' | 'post.empty' | 'seat.moved' | 'hired' | 'left-service'
    | 'title.offered' | 'title.refused' | 'place.claimed'
    | 'vow.made' | 'vow.kept' | 'vow.broken' | 'vow.released'
    | 'person.born' | 'person.died' | 'person.married' | 'person.fostered' | `body.${string}`;
  /** `person.changed`: once a year, what the years did to somebody's letters. Nobody sees it, and Court stores the new code. */
  mind: 'quarrel' | 'broke-down' | 'sign' | 'person.changed';
  land:
    | 'place.left' | 'place.joined' | 'place.held' | 'place.split' | 'border.sworn' | 'border.ended' | 'tie.ending' | 'moved-house' | 'starved' | 'fire' | 'office' | 'sign'
    | 'shared' | 'tenth.paid' | 'store.short' | 'stock.drawn' | 'work.done' | 'work.stopped'
    | 'order.done' | 'order.bent' | `sky.${string}` | CampFact | 'know-how.changed' | 'right.given' | 'right.taken';
  rivals: 'ruler.named' | 'ruler.under' | 'claim.made' | 'place.claimed' | 'people.accepted' | 'title.raised' | 'league.made' | 'league.ended' | 'office' | 'sign';
  war:
    | 'war.called' | 'war.over' | 'border.crossed' | 'call.not-asked' | 'mustered' | 'band.arrived' | 'band.left' | 'stock.drawn' | 'enemy-in-sight'
    | 'raid.done' | 'siege.set' | 'siege.lifted' | 'yielded' | 'gate.opened' | 'place.burned' | 'person.taken' | 'person.died' | 'sign'
    | 'field.refused' | 'field.none' | 'field.breath' | 'field.won' | 'field.lost' | 'nerve.lost'
    | 'spoils.rule' | 'spoils.shared' | 'men.divided' | 'stock.brought'
    | 'order.done' | 'order.bent' | `after.${string}`;
  affairs:
    /** `told`: ordinary news that the doorkeeper passes on without stopping the clock. After `wake`, `met`, `told` and `told-late` Court tells the leader every fact in `cause`. */
    | 'wake' | 'unattended' | 'held' | 'told-late' | 'told' | 'met' | 'waited' | 'sign' | 'gate.opened'
    | 'order.done' | 'order.bent' | `stone.${string}`
    /** A rider of the house leaves with an alarm. `by` is null, because nobody by name is missing at the table. */
    | 'set-out';
  chronicle: never;
  voice: never;
}
export type FactKind = Emits[SliceName];

/** Why a part of a battle line lost nerve. */
export type NerveWhy =
  | 'standard-went' | 'even-fight' | 'outweighed' | 'charged' | 'struck-from-the-side'
  | 'neighbour-went' | 'nobody-came' | 'charge-failed' | 'captain-gone'
  /** In a battle of riders. */
  | 'outshot' | 'even-arrows' | 'rode-through-arrows' | 'caught-strung-out' | 'caught-on-tired-horses' | 'caught-changing-horses' | 'ridden-down-while-shaken' | 'thought-they-ran';

/**
 * What somebody says a person can do, themselves or another, and how they knew them. `n` is what is said, 0 to 5, not what is so. `as` is what they saw of
 * them there: the letter in company, at table or on the road, the function in letters. Never the code.
 */
export interface Word { of: PersonId; skill: Skill; n: Int; met: Venue | null; as: Letter | Fn | null }

/**
 * What can happen in a camp or a land without anybody having ordered it. `about` is the quarter, the craft, the quarrel or the land it happened to, and the
 * one who did it or speaks for it stands in `by`.
 */
export type CampNews =
  | 'narrow' | 'master-dead' | 'master-new' | 'learner' | 'dry' | 'grass-full' | 'winter' | 'traders' | 'no-traders'
  | 'hungry' | 'kept-back' | 'leaving' | 'moved' | 'left' | 'came' | 'joined' | 'grown' | 'speaker' | 'lent' | 'asked-back'
  | 'grass-given' | 'grass-found' | 'grass-refused' | 'quarrel' | 'settled' | 'custom' | 'called' | 'hands';
export type CampFact = `camp.${CampNews}`;
/** What `Fact.data` holds, by kind. A kind without a row carries null. The team that makes a kind writes its row. */
export interface FactData extends Record<CampFact, { about: PlaceId | QuarterId | CraftId | DisputeId; n?: Int; word?: string }> {
  /** `to` is where the whole journey ends, `due` when. A journey makes one for every link of the way. The next stop stands in the body's `at`. */
  'set-out': { to: PlaceId; due: Minute };
  'came': { from: PlaceId };
  'said': { claims: Goal | null; word?: Word };
  'answered': { does: Decision['does']; asksFor: Goal | null };
  /**
   * `act` is the deed as it was done: `say` with everything the order left open filled in, and `left` empty. `cause` holds the `order.given` it answers.
   * So the player can lay what was said beside what was done. The same for `order.bent`.
   * `untold`: the parts they say nothing about. Never set in the fact itself, only in `Heard.as` of whoever was told, and the View says no more than that.
   */
  'order.done': { aim: Aim; untold?: Gap[] };
  /** Done otherwise than it was said. The reason stands in `because`. */
  'order.bent': { aim: Aim; untold?: Gap[] };
  'post.given': { post: PostId; faceToFace: boolean };
  /** `judged` is the judgement it rests on. Null: taken without one. */
  'post.taken': { post: PostId; judged: FactId | null };
  'post.empty': { post: PostId };
  /** The stool they had until then. */
  'seat.moved': { from: PostId | null };
  'vow.made': { vow: VowId };
  /** `got`: how much of a promised number has come. */
  'vow.kept': { vow: VowId; got?: Int | null };
  'vow.broken': { vow: VowId; got?: Int | null };
  'vow.released': { vow: VowId };
  'person.died': { of: 'age' | 'illness' | 'hunger' | 'battle' | 'violence' | 'accident' };
  'person.taken': { by: PowerId };
  'person.changed': { code: Code };
  /** What can be noticed. The true cause of a sign stands in `cause`, and an innocent one has another. */
  'sign': { line: LineKey };
  /** `word` is what you let them know in time, `toldWhy` the same if it gave a reason. Null: nothing came. */
  'unattended': { demand: FactId; waited: Int; sent: PersonId | null; word: FactId | null; toldWhy: FactId | null };
  /** `evening`: the one evening in seven days that is the leader's own. It belongs to the first in `who`. */
  'met': { evening: boolean } | null;
  'held': { news: FactId };
  'told-late': { news: FactId; heldFor: Minute };
  'place.left': { from: PowerId | null; to: PowerId | null };
  'place.joined': { from: PowerId | null; to: PowerId | null };
  /**
   * A land is held otherwise than before, and the seam is sewn again. Somebody has accepted (`force` becomes `sworn`), or the ruler has named who runs it
   * (`sworn` becomes `own`). `by` is whoever did it. A land that changes its ruler makes `place.joined` first, and this fact names how it came.
   */
  'place.held': { to: PowerId; how: Holding; was: Holding | null };
  /** `on` false: the claim has been given up, by word or by treaty. `where` is the land. */
  'place.claimed': { by: PowerId; on: boolean };
  /** Two rulers have agreed on a border before witnesses. `vow` is the treaty. */
  'border.sworn': { between: [PowerId, PowerId]; along: EdgeId[]; vow: VowId; until: Minute | null };
  'border.ended': { between: [PowerId, PowerId]; sworn: FactId; how: 'date' | 'crossed' | 'war' | 'given-up' };
  /** Riders under arms have gone over a border that was at peace. `of` is whose border it is, and `where` the land they came into. */
  'border.crossed': { of: PowerId; by: PowerId; over: EdgeId | null; men: Int };
  /** A whole people has accepted the head of a power. `from` is whom it followed until then. */
  'people.accepted': { people: PeopleId; to: PowerId; from: PowerId | null };
  /** `of` bears the title from now on. `who` are those who raised them. The assembly makes this fact, a ruler who names another does, and whoever takes it for themselves. */
  'title.raised': { title: Title; of: PowerId; was: Title | null };
  /** `of` is whom it is offered to, `by` the power that offers it, or null for an assembly. */
  'title.offered': { title: Title; of: PowerId; by: PowerId | null };
  'title.refused': { title: Title; of: PowerId; offer: FactId | null };
  /** Nothing is gained by it. `households` is how many lived there. */
  'place.burned': { households: Int };
  /** `who` names two adults who died. Court makes `person.died` for them. */
  'starved': { households: Int };
  'moved-house': { to: PlaceId; households: Int };
  'tie.ending': { kind: TieKind; to: PowerId };
  /** `sacks`: what left the place. */
  'tenth.paid': { to: PowerId; sacks: Int; due: Int };
  'store.short': { sacks: Int };
  /** Land takes it from the store, and adds it at `to` if it went to another place. */
  'stock.drawn': { from: PlaceId; stock: Stock; n: Int; to: PlaceId | null };
  'work.done': { what: Work['what'] };
  'work.stopped': { what: Work['what'] };
  /** War always fills `of` and `men`: somebody holds on to a band until they hear that it has gone, and by then it may exist no longer. */
  'band.arrived': { band: BandId; of?: PowerId; men?: Int };
  'band.left': { band: BandId; of?: PowerId; men?: Int };
  'enemy-in-sight': { of: PowerId | null; men: Int };
  'raid.done': { of: PowerId | null; took: Partial<Record<Stock, Int>> };
  /** `of`: who lies before the gate. */
  'siege.set': { of: PowerId | null } | null;
  /** Nobody lies before the gate any more, and it was never opened. `gone`: nobody knows why. The `siege.set` stands among the causes. */
  'siege.lifted': { of: PowerId | null; why: 'relief' | 'hunger' | 'peace' | 'order' | 'gone' };
  /** Null: the whole power, or a field. A place named here answers to the other side from now on. */
  'yielded': { to: PowerId; place: PlaceId | null };
  'league.made': { against: PowerId; vows: VowId[]; leads: PersonId; until: Minute };
  'league.ended': { league: FactId; how: 'aim-met' | 'date' | 'leader-gone' | 'idle' | 'split' };
  /** `who` names whoever carried the dead one, where a custom asks for it. */
  'ruler.named': { of: PowerId; after: PersonId | null; custom: LineKey };
  /** Land makes both, and keeps what stands now in the quarter. The act is a `share` of whoever gave it in person, or the `grant` or `collect` of somebody they sent. */
  'right.given': { to: QuarterId; what: RightId; at: PlaceId | null; until: Minute | null; left?: Int };
  'right.taken': { from: QuarterId; what: RightId; given: FactId };
  'know-how.changed': { of: PowerId; what: KnowHowId; was: KnownHow; now: KnownHow };
  /** The ruler of `of` has come under somebody, or is free again. Null: nobody stands above them. */
  'ruler.under': { of: PowerId; from: PowerId | null; to: PowerId | null };
  /** `places`: where custom divides a realm, the places nearest to this child. */
  'claim.made': { of: PowerId; as: PowerId; places?: PlaceId[] };
  'war.over': { how: 'aim-met' | 'treaty' | 'gone-home' | 'head-gone' | 'nobody-marched' };
  'field.breath': { breath: Int };
  /** `men`: their own and the enemy's when it began. */
  'field.won': { of: PowerId; over: PowerId | null; men: [Int, Int]; lost: Int };
  'field.lost': { of: PowerId; to: PowerId | null; men: [Int, Int]; lost: Int };
  'nerve.lost': { side: 0 | 1; part: Part; by: Int; why: NerveWhy };
  /** What holds for the spoils, said before the fight. `by` is whoever said it, `where` the muster or the field. It stands until the host goes home or somebody says otherwise. */
  'spoils.rule': { of: PowerId; rule: SpoilsRule };
  /** What was taken, and who got how many tenths of it. `broken`: it was done otherwise than it had been said before. Herds are counted in sheep. Everybody in `to` also stands in `who`, or nobody would ever find it under their name. */
  'spoils.shared': { of: PowerId; from: PowerId | null; rule: SpoilsRule; horses: Int; herds: Int; bows: Int; lances: Int; armour: Int; to: { who: PersonId; tenths: Int }[]; broken: boolean };
  /** A band has come home with something, or sends it home. Land adds it to the stock, and nobody else does. */
  'stock.brought': { to: PlaceId; got: Partial<Record<Stock, Int>> };
  /** The riders of a beaten people ride in the bands of others from now on. `who` are the captains who took them in. */
  'men.divided': { people: PeopleId; of: PowerId; men: Int; into: BandId[] };
}

export interface FactBase {
  id: FactId;
  at: Minute;
  where: PlaceId | null;
  by: PersonId | null;
  who: PersonId[];
  act: Act | null;
  /**
   * What people read in it. The one fact that says an act was done carries `MindApi.charge(act)`. The facts listed in docs/plan/people.md,
   * section 4, carry what stands there. What only follows from an act (`set-out`, `answered`, `order.done`) carries none.
   */
  charges: Charge[];
  /** The reasons somebody had, the heaviest first. Voice says the first aloud, Chronicle puts them on the back of the cloth. */
  because?: Because;
  /** Empty only for the deal, the sky, a fire, the body, the years, and a free choice of the leader. A `vow.made` that somebody asked for names their asking. */
  cause: FactId[];
  seenBy: PersonId[];
}
/** One fact of one kind. Test `f.kind`, and the compiler knows what `f.data` is. */
export type FactOf<K extends FactKind> = K extends FactKind
  ? FactBase & { kind: K; data: K extends keyof FactData ? FactData[K] : null }
  : never;
export type Fact = FactOf<FactKind>;
/** A fact before it has an id. A cause may be a number: the index of another fact in the same outcome. */
export type NewFact<K extends FactKind = FactKind> = K extends FactKind
  ? Omit<FactOf<K>, 'id' | 'cause'> & { cause: (FactId | Int)[] }
  : never;

/**
 * What a person has heard. `as` may differ from the truth, and then somebody made it differ.
 * News from somebody who gains by it is `guessed`. It ends no tie and changes no belief until a second
 * person, who does not serve the teller, says the same. From nobody and `counted`: seen with their own eyes, or worked out from two things they knew.
 */
export interface Heard { fact: FactId; as: Fact['data']; from: PersonId | null; at: Minute; how: How }

/** Everything said that somebody may later point to. */
export interface Vow {
  id: VowId;
  kind: 'promise' | 'oath' | 'threat' | 'treaty' | 'forecast';
  by: PersonId;
  to: PersonId[];
  words: Act;
  heard: PersonId[];
  due: Minute | null;
  state: 'open' | 'kept' | 'broken' | 'released';
  /** The fact in which somebody asked for it. Missing: given freely. What keeps a dated word that was asked for costs no quiet week. */
  asked?: FactId;
}

// ------------------------------------------------------------------ 5. Land, powers, war

export type TieKind = 'force' | 'need' | 'word' | 'office' | 'name';
/** Worked out from facts whenever somebody has to decide. Never stored, never shown as a table. */
export interface Tie {
  kind: TieKind;
  to: PowerId;
  carrier: PersonId | BandId | PlaceId;
  firm: 1 | 2;
  rests: FactId[];
  ending: FactId | null;
}
export interface Hold {
  who: PersonId;
  to: PowerId;
  margin: Int;
  /** Minutes this person waits before acting on a margin below 0. A length of time, not a date. */
  after: Minute;
  ties: Tie[];
  burdens: FactId[];
  door: PowerId | null;
  because: Because;
}

/** What a land is good for. */
export type Gift =
  | 'horses' | 'iron' | 'timber' | 'salt' | 'crossing' | 'shrine'
  | 'summer-grass' | 'winter-grass' | 'furs' | 'fish' | 'silver' | 'fields' | 'market' | 'pass';
/**
 * How the ruler to whom a land answers holds it. `own`: the ruler runs it, or has named who does. `sworn`: it has its own chief, who has accepted the ruler.
 * `force`: it was taken, and nobody there has accepted yet. It is theirs only while their people stand there.
 */
export type Holding = 'own' | 'sworn' | 'force';
export interface Work {
  what: 'granary' | 'bank' | 'bridge' | 'stone-wall' | 'canal' | 'road';
  since: Minute;
  left: Int;
  inCharge: PersonId | null;
}
export interface Place {
  id: PlaceId;
  /** The name itself, such as "Two Ovens", from `PlaceName.name`. */
  name: string;
  people: PeopleId;
  x: Int;
  y: Int;
  /** `shrine` and `harbour` belong to the dealt country and go with it. A `holy` place may be a mountain or a spring where nobody lives all year. */
  kind:
    | 'town' | 'fort' | 'shrine' | 'harbour' | 'camp'
    | 'pasture' | 'ford' | 'market' | 'holy' | 'mine' | 'lake' | 'ruin' | 'forest' | 'desert';
  /** Called tents wherever people live in tents. */
  households: Int;
  larder: Int;
  /**
   * What whoever runs the place can give away, send along and lose. Crafts of the ruler's camp take from it and add to it. Its animals are those of the
   * ruler's own house: if that is a quarter, the same number stands in its `herd`, and Land changes both. What the people have stands in their quarters.
   */
  stock: Stocks;
  wall: 0 | 1 | 2;
  gift: Gift | null;
  /** Null: dead or gone, and nobody follows yet. */
  holder: PersonId | null;
  voice: PersonId | null;
  answersTo: PowerId | null;
  /** How `answersTo` holds it. Missing: the country was dealt without borders. Null: it answers to nobody. */
  held?: Holding | null;
  /** Everybody else who says that this land is theirs, and what the claim rests on. */
  claimed?: { by: PowerId; rests: FactId | null }[];
  works: Work[];
}

/** Why something is as it is: up to five facts, the nearest first. The last one is a person, the weather or the ruler. The kernel keeps what stands here. */
export type Why = FactId[];
export type Herd = Record<Animal, Int>;
/** What holds a step of a craft back. `before`: the step before it has sent nothing. `enough`: nobody wants more. */
export type Narrow = Good | 'hands' | 'masters' | 'before' | 'enough';
/**
 * The herds and the grass of a land, or of the ruler's own camp, which is a spot in its land ("l:blue-lake/camp"). Counted for everybody who lives there,
 * never for one person.
 */
export interface Camp {
  at: PlaceId;
  /**
   * What the people of a land have made for themselves. Missing in the ruler's own camp: there every good lies in `Place.stock`, because that is what can be
   * given away, sent along, counted and robbed. No good ever stands in both.
   */
  store?: Partial<Record<Good, Int>>;
  /** How many animals, counted in sheep, its winter grass can carry. `fat`: how the animals went into the winter, 0 to 3. */
  grass: Int;
  fat: Int;
  winter: 'mild' | 'usual' | 'hard' | 'killing';
  /** In a bad winter: part of the herds found other grass. */
  away: boolean;
  /** Until spring: whose grass some of its herds stand on, and how many animals, counted in sheep. */
  guests?: { at: PlaceId; worth: Int; why: Why }[];
  /** Dead since December, counted in sheep. */
  dead: Int;
  /** Tents whose felt is 0 to 4 years old. */
  felt: [Int, Int, Int, Int, Int];
  /** The newest fact that explains why a good is short, why the animals are thin, why so many of them died. */
  why: Partial<Record<Good | 'fat' | 'winter' | 'came', Why>>;
}
/** People who live together and have somebody who speaks for them: the smiths' row, the widows' tents, the chief's own house. */
export interface Quarter {
  id: QuarterId;
  at: PlaceId;
  /** Where one walks in: "l:blue-lake/widows". No two of a place have the same. Affairs offers a `see` there to a leader who is in the place, and the meeting then has a `visit`. */
  spot: PlaceId;
  kind: string;
  /** Missing: the people of the land. */
  people?: PeopleId;
  tents: Int;
  /** Tents of theirs without felt on them. */
  bare: Int;
  herd: Herd;
  /** Killed since spring. */
  killed: Herd;
  /** Days of food for one tent, all tents together. */
  food: Int;
  /** How hungry they are: not at all, living on what others give, thin soup and hunting, killing the animals that should bear young, people die or ride off. */
  rung: 0 | 1 | 2 | 3 | 4;
  /** Animals among theirs that belong to another quarter. The milk and the wool are theirs while they have them. */
  lent?: { by: QuarterId; sheep: Int; cattle: Int; horses: Int; since: Minute; why: Why };
  /** Some of them have said that they will go before the winter. */
  leaving?: Why;
  /** Since when they are as hungry as they are, and why. */
  since: Minute;
  why: Why;
  speaker: PersonId;
  second: PersonId | null;
  /** It has the good winter grass this year. */
  good: boolean;
  /** Tents, a circle, a quarter, a body with rights of its own. */
  stage: 0 | 1 | 2 | 3;
  raisedBy: FactId[];
  /** The oldest first. Taking one back is an injury, and everybody in `before` remembers what was said. */
  rights?: { what: RightId; at: PlaceId | null; by: PersonId; before: PersonId[]; given: FactId; until: Minute | null; /** Of `no-call`: how many calls are left. Missing: no call at all. */ left?: Int }[];
}
/** One trade: steps in a row, and at any time one thing that holds the whole trade back. */
export interface Craft {
  id: CraftId;
  at: PlaceId;
  spot: PlaceId;
  kind: string;
  head: PersonId;
  /** Masters with a name, three at most and counted in `masters`. One meets them again. */
  known?: PersonId[];
  /** For each step: what lies in front of it, and the hands at it. */
  stock: Int[];
  hands: Int[];
  /** Only where a step has to lie for a while: what is ready in one month, in two, and so on. */
  lying: Int[];
  masters: Int;
  /** When each learner will be a master. */
  learners: Minute[];
  /** `gone`: there is none of it left at all, and not only too little. */
  narrow: { step: Int; what: Narrow; since: Minute; gone?: true };
  /** What held it back in each month of the last year, March first. Only what differs from that is news. */
  usual: string[];
  why: Why;
  /** Of the finished goods, in the last twelve months, the newest last. */
  made: Int[];
}
/** Two people want what only one can have. `gate` says why it is above everybody else there, 0 if it is not. */
export interface Dispute {
  id: DisputeId;
  at: PlaceId;
  kind: string;
  /** What it is about, and how much of it. */
  over?: Ref;
  n?: Int;
  /** `settles`: what this side would be content with. */
  sides: { who: PersonId; of: QuarterId | CraftId; wants?: Goal; settles?: Goal }[];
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
  rulings: { kind: string; forKind: string; by: PersonId; at: Minute; of?: PowerId; fact?: FactId }[];
}
/** Heard of, tried, a first poor use, a few can do it, taught, ordinary. */
export type KnownHow = 0 | 1 | 2 | 3 | 4 | 5;
/** How far the people of a power have come with one thing. It grows only when somebody knows it, a need has hurt, the material is there, and the ruler stands behind it. */
export interface KnowHow {
  id: KnowHowId;
  state: KnownHow;
  who: PersonId[];
  need: FactId | null;
  material: boolean;
  backed: FactId | null;
}
/** A border that two rulers have agreed on. Where there is none, custom holds: riders under arms on the other side are an attack all the same. */
export interface Border {
  between: [PowerId, PowerId];
  along: EdgeId[];
  /** The `border.sworn`, and the treaty that carries the words. */
  sworn: FactId;
  vow: VowId;
  until: Minute | null;
  /** What was left out. Each of the two remembers it in their own favour. */
  open: { of: PowerId; line: LineKey }[];
}
export interface Road {
  id: RoadId;
  a: PlaceId;
  b: PlaceId;
  kind: 'road' | 'track' | 'river' | 'coast' | 'pass';
  /** Days on foot. Null: shut. */
  days: { summer: Int; winter: Int | null };
  /** The stretch of border it goes over. Missing: the country was dealt without borders. */
  over?: EdgeId;
}
/** One link at a time, so somebody on a journey is seen at every place they pass. */
export type Whereabouts = PlaceId | { road: [PlaceId, PlaceId]; left: Minute; due: Minute };

export interface Post {
  id: PostId;
  of: PowerId;
  at: PlaceId[];
  /** The `id` of a PostKind in content/posts. */
  job: string;
  who: PersonId | null;
  since: Minute;
  givenBy: PersonId | null;
  /** When it was handed over face to face. Null: only by letter, and then it is no tie of Office. */
  handedOver: Minute | null;
  /** Months in which more than a tenth of the pay was missing. A post that is not paid is no tie either. */
  unpaid: Int;
}
export interface Power {
  id: PowerId;
  /** The name itself. It may be the name of its seat. */
  name: string;
  head: PersonId | null;
  seat: PlaceId;
  council: PersonId[];
  heir: PersonId | null;
  /** The power this one answers to. It may draw what docs/plan/land-and-rivals.md, section 4, says, and may call its men. */
  under: PowerId | null;
  custom: LineKey;
  /** Somebody lays claim to that power and heads this one until it is settled. For its places this power is a door. */
  claims?: PowerId;
  /** Dealt once: which ruler's thread (0 is the player's) and which house mark. `see` hands it to `KnownPower`. */
  sewn?: { thread: Int; mark: Int };
  /** The peoples who have accepted its head, the first one first. Rivals adds to it with each `people.accepted`. */
  peoples?: PeopleId[];
  /** What its head is called, and the fact it rests on. Null: from before the game. */
  title?: { is: Title; rests: FactId | null };
}
/** What a ruler believes about a place. Never the truth, and always with a source. */
export interface Belief {
  place: PlaceId;
  holder: PersonId | null;
  voice: PersonId | null;
  ties: Tie[];
  burdens: Int;
  men: Int;
  asOf: Minute;
  from: PersonId | null;
}
/**
 * What a ruler keeps between two turns. `turns`: when they sat down to think within the last year. `begun`: what was agreed and has not happened yet,
 * `on` its day, null once somebody has been sent.
 */
export interface Mood {
  head: PersonId;
  turns: Minute[];
  overruled: Minute | null;
  scouted: Minute | null;
  begun: { kind: string; carrier: PersonId; agreed: Minute; on: Minute | null; rests: FactId[] } | null;
}

/** Each keeps what he grabs, or nobody takes until all is won and then it is shared. */
export type SpoilsRule = 'each-keeps' | 'one-heap';
/** Riders of one people in a band. `proven`: they have won a field or made a hard march together with the others, and the old name no longer calls them. */
export interface Lot { people: PeopleId; men: Int; since: Minute; proven: boolean }
/**
 * What a band of riders is made of. Everything is counted and nothing is a level, so that anybody can say it aloud: 400 riders, 320 of them with a good bow.
 * War fills it at the call from what their tents have (`LandApi.brings`) and from the stock of the camp (`stock.drawn`).
 */
export interface Outfit {
  /** Their `men` together are the `men` of the band. */
  lots: Lot[];
  /** Men with a good bow. Single arrows, all of the band together. Pieces. All horses, ridden and spare. */
  bows: Int;
  arrows: Int;
  lances: Int;
  armour: Int;
  horses: Int;
  /** How the horses are fed: failing, thin, fit, fat. It changes in weeks. */
  flesh: 0 | 1 | 2 | 3;
  /** Days of rest the horses need. */
  worn: Int;
  /** Months they have trained together, a mean over the men. */
  drilled: Int;
  /** Since when this captain leads them. */
  under: Minute;
}
export interface Band {
  id: BandId;
  of: PowerId;
  captain: PersonId;
  /** Null for the paid guard and for hired men. */
  from: PlaceId | null;
  men: Int;
  /** A band with a `kit` sets it too, as long as something asks for it. */
  mounted?: boolean;
  /** Missing: a band of the dealt country, where nobody counts bows. */
  kit?: Outfit;
  at: Whereabouts;
  homeBy: Minute | null;
  /** In man-days, thirty to a sack. */
  food: Int;
  /** Months in which more than a tenth of the pay was missing. */
  unpaid: Int;
  /** How many came from which quarter, and how many hands from which craft. Written at the call, so that Land and War never have to guess it. */
  quarters?: Partial<Record<QuarterId, Int>>;
  crafts?: Partial<Record<CraftId, Int>>;
}
/** What a part of the line does in one breath, which every text calls an hour. The second row belongs to a battle of riders. */
export type Move =
  | 'hold' | 'press' | 'charge' | 'turn' | 'give' | 'chase' | 'run'
  | 'shoot' | 'draw' | 'wait' | 'strike' | 'round' | 'follow' | 'change' | 'plunder';
/** What a part of the line has left in a battle of riders. */
export interface Riding {
  bows: Int;
  arrows: Int;
  lances: Int;
  armour: Int;
  drilled: Int;
  /** Hard rides left in the horses they sit on, how many a fresh one of theirs has, and how often they can change to fresh ones. */
  wind: Int;
  best: Int;
  fresh: Int;
  /** For how many more hours they are strung out because they rode after somebody. */
  strung: Int;
  /** Hours in which they rode off as if beaten. */
  drew: Int;
  /** Hours in which they met somebody. */
  met: Int;
  /** Their nerve in the morning. */
  from: Int;
  /** They were broken once today and have come together again. */
  rallied: boolean;
}
export interface FieldPart {
  bands: BandId[];
  captain: PersonId | null;
  told: Sentence | null;
  /** 0 to 5. Drawn, never printed. */
  nerve: Int;
  ground: Int;
  men: Int;
  state: 'line' | 'broken' | 'off' | 'away' | 'spent';
  /** Missing: a battle in which some fight on foot. */
  riding?: Riding;
  /** What only the battle needs to remember. */
  memo: {
    /** What it did in each breath, the first breath first. */
    moves: Move[];
    /** It has gone forward. It has met the enemy. */
    gone: boolean;
    fought: boolean;
    /** Its leader's standard has been here today. It was told that the standard is going. */
    stood: boolean;
    warned: boolean;
    /** Its captain was asked about a chase, or for a last stand. Each happens once a day. */
    tempted: boolean;
    asked: boolean;
    /** The breath until which help is promised, and the one by which its leader promised to be back. */
    helpBy: Int | null;
    backBy: Int | null;
  };
}
export type Weather = 'dry' | 'rain' | 'storm';
/** Three places and a reserve, or one front and a reserve. Breath 0 is the eve, 1 to 10 the day, 11 to 13 the hour after. */
export interface Field {
  at: PlaceId;
  breath: Int;
  /** Breaths in a row without contact, from breath 2 on. */
  quiet: Int;
  sides: [PowerId, PowerId];
  parts: [Record<Part, FieldPart>, Record<Part, FieldPart>];
  /** Left, middle and right, or the middle alone. With one front the parts `left` and `right` begin as 'spent', with no bands. */
  fronts: { wet: boolean; width: Int | null; met: Int }[];
  riders: [Int, Int];
  standards: { who: PersonId; part: Part | null }[];
  /** Known on the evening before. Rain halves every bow, and in a storm nobody shoots. */
  weather?: Weather;
  /** What each side has said about the spoils. Null: nothing, and then each keeps what he grabs. */
  spoils?: [SpoilsRule | null, SpoilsRule | null];
}
/** `offer` is tried every five days on the holder, the voice and whoever keeps the gate. */
export interface Siege { at: PlaceId; by: PowerId; since: Minute; halfRations: boolean; offer: Act | null }
export interface Call { fact: FactId; by: PersonId; say: Sentence; answers: Record<PersonId, 'full' | 'short' | 'excuse' | 'silent'> }
export interface Captives { from: PlaceId; men: Int; at: PlaceId; heldBy: PowerId; since: Minute }

// ------------------------------------------------------------------ 6. What people are up to

/** Something a person is trying to bring about. No outcome is written anywhere: only the wish and the ways they might try. */
export interface Affair {
  id: AffairId;
  /** The `id` of an AffairKind, or 'undertaking' if the leader started it. */
  kind: string;
  /** Whose wish it is. The leader's own undertakings are affairs too, at most three at once. */
  of: PersonId;
  /** Who carries it, if that is somebody else. An undertaking with nobody in charge stands still. */
  inCharge: PersonId | null;
  wish: Goal;
  next: Act | null;
  notBefore: Minute;
  needs: Goal[];
  signs: LineKey[];
  since: FactId | null;
  moved: Minute;
  tried: FactId[];
  /** Who and what the roles of its kind stand for, bound at birth. "p:$foe" is somebody with a name. */
  roles?: Partial<Record<string, Ref>>;
  /** Which of its ways `next` is, whether its sign has been seen, and whether it has been moved. */
  way?: Int;
  signed?: true;
  shifted?: true;
  /** The next step waits for the leader to be busy, but not longer than this. */
  patientUntil?: Minute;
}
/** A thing that needs the leader. It closes whether they come or not. */
export interface Demand {
  id: FactId;
  from: AffairId | null;
  who: PersonId | null;
  at: PlaceId;
  about: Ref;
  hurts: 'place' | 'person' | 'word';
  opens: Minute;
  closes: Minute;
  /** The day the leader was told, by which a wait ends. Null: the leader has not heard of it yet. Missing: `closes`. */
  told?: Minute | null;
  nearest: PersonId | null;
  state: 'open' | 'went' | 'sent' | 'past';
  /** The family of lines in which somebody at the door would tell it. */
  say?: LineKey;
}
/** A date on the strip, where somebody said it would be. */
export interface Peg { at: Minute; what: Ref; saidBy: PersonId | null; sure: How }
/** What the doorkeeper is sitting on. */
export interface Held { news: FactId; by: PersonId; since: Minute; tellBy: Minute; signs: FactId[]; because: Because }
/** One of up to three words left with the doorkeeper. It names a person or thing, or a kind of news: a word about everything is none. */
export type Standing = { does: 'wake' | 'hold' } & ({ about: Ref; kind: FactKind | null } | { about: null; kind: FactKind });
export interface Meeting {
  venue: Venue;
  at: PlaceId;
  who: PersonId[];
  breath: Int;
  patience: Record<PersonId, Int>;
  said: FactId[];
  /** The leader opened it, and pays for it with the rest of the watch. */
  opened: boolean;
  /** Who came with whom. `of`: the visitor or the leader. `who`: somebody with a name among them. The source of `MeetingScene.behind`. */
  behind?: { of: PersonId; who: PersonId | null; men: Int }[];
}
/** A gate, a store or a crossing after somebody was told to open, hold or guard it. */
export interface Spot { is: 'open' | 'shut' | 'watched'; by: PersonId; since: Minute }

// ------------------------------------------------------------------ 7. State: one owner per slice

/**
 * What was settled when an act began and stays so. `back`: where somebody who is to bring something goes with it. `turned`: they are on that way now.
 * `week`: it takes the week. `evening`: the `see` that is this week's evening, and `met` says the same.
 * `pace`: they go along with somebody who is slower than a rider alone.
 */
export interface Underway { back?: PlaceId; turned?: true; week?: true; evening?: true; pace?: 'foot' | 'cart' }
export interface Body {
  at: Whereabouts;
  doing: ({ act: Act; began: Minute; ends: Minute } & Underway) | null;
  /** `left`: how much of it is still to do. For a visit that goes down while people talk. `gone`: the minutes spent on it so far. */
  paused: ({ act: Act; left: Minute; gone?: Minute } & Underway) | null;
  /** Three at most. */
  then: Act[];
}
export interface Queued {
  at: Minute;
  lane: 0 | 1 | 2 | 3 | 4;
  began: Minute;
  tie: Int;
  seq: Int;
  what: { due: Due } | { ends: Act };
}
/** A line somebody has said. Chosen once by Voice and recorded, so nothing is said twice in a reign. */
export interface Said { at: Minute; who: PersonId | null; key: LineKey; slots: Record<string, string>; fact: FactId | null; because: Reason | null }
/** A line of the book: who said it or did it, and when. A key and its slots, never a finished sentence. People, places and things stand in the slots as ids. */
export interface Note { at: Minute; who: PersonId | null; key: LineKey; slots: Record<string, string> }
/** What came of a decision. */
export interface Came extends Note {
  /** When the leader learned of it. Null: never, and then it is shown only after the reign. */
  heard: Minute | null;
  /** The same person did the same again for the same reason: how often, and when last. */
  times?: Int;
  last?: Minute;
  /** Who told the leader, if it was somebody else than whoever did it. */
  from?: PersonId;
  /** What the leader was told, where that is not what happened. When the reign is over, the truth stands below it. */
  told?: Pick<Note, 'key' | 'slots'>;
  /** Somebody did it because of this decision, and said so, or kept the reason back. Kept back, it is shown only after the reign. */
  why?: 'aloud' | 'silent';
  reason?: ReasonKind;
}
/** One decision of the leader, as the book of the reign keeps it. Chronicle writes it in the minute of the decision, and it goes on growing. */
export interface Entry {
  /** The number of the entry. A picture, a promise and a line of talk can carry the same number. */
  n: Int;
  at: Minute;
  where: PlaceId | null;
  /** `left`: somebody wanted an answer and got none. `came`: something heavy came over the leader, and no decision is behind it. */
  how: 'did' | 'left' | 'came';
  /** The decision in one sentence, fixed on that day, because lands and people belong to somebody else ten years later. */
  is: Pick<Note, 'key' | 'slots'>;
  /** What was said, without the parts that are empty. The gaps stand in `say.left`. */
  act: Partial<Act>;
  /** What was asked of the leader, and by whom. */
  asked: Note | null;
  /** What the leader had been told about it. Three at most. */
  knew: Came[];
  /** Who carried it out, and how they filled what was left open, as far as the leader was told. */
  by: Came | null;
  came: Came[];
  /** The fact it was written for, by its number alone ("4711"). With the `f:` in front the kernel would keep that fact for ever. */
  of: string;
  /** Who somebody was to the leader on that day, as the key of a line: "your storekeeper". People change their work. */
  roles?: Partial<Record<PersonId, LineKey>>;
}
/** Which entries a fact came of, and by how many links. The keys are the numbers of facts without the `f:`. It forgets with the kernel, at midwinter. */
export type Traces = Record<string, { to: [entry: Int, links: Int][]; row?: [entry: Int, row: Int][] }>;

/** What the book can be narrowed to. An entry can be two of them. */
export type Sort = 'war' | 'camp' | 'people' | 'promise' | 'judgement' | 'left';
/** One sentence of the book, with its day. `late`: the leader never knew it, and it stands there only since the reign is over. */
export interface Told { at: Minute; text: string; who: PersonId | null; from: PersonId | null; heard: Minute | null; late?: true; until?: Minute }
/** An entry in words, as a screen gets it. */
export interface Written {
  n: Int;
  at: Minute;
  where: PlaceId | null;
  how: Entry['how'];
  sorts: Sort[];
  /** The decision in one sentence. It is always there. */
  text: string;
  /** The leader's own words, to stand in quotation marks. Null: nothing was said. */
  words: string | null;
  /** What was left open, in one sentence. */
  open: string | null;
  asked: Told | null;
  knew: Told[];
  by: Told | null;
  came: Told[];
  /** Everybody and everything that is named in it, for the list by person, land and matter. */
  about: Ref[];
  /** If a word was given: how it stands as far as the leader knows, and its day. */
  vow: { state: Vow['state']; due: Minute | null } | null;
}
/** Thirty entries at most, the newest first. `more`: there are older ones. */
export interface BookPage { entries: Written[]; more: boolean }
/** Which page: older than the entry with this number, and only those that name somebody, are of a sort, or hold an open promise. Left out: the newest of all. */
export interface BookAsk { before?: Int; about?: Ref; sort?: Sort; open?: true }
export type EndStage = 'last-words' | 'they-come' | 'years-after' | 'the-back';

/**
 * A deed people talk about, until it is sewn or a year has passed. `among`: in each people, how many heard of it, and how many of those were told by
 * somebody. `known`: as whoever sews the hem has it. Missing: she has not heard. `open`: the leader has heard of it too. Before that it is not sewn,
 * or the hem would tell the leader what somebody is keeping back. `told`: how the leader was told of it last, and the hem shows no more than that in a reign.
 */
export interface Talk { fact: FactId; heard: Int; among: Partial<Record<PeopleId, [heard: Int, retold: Int]>>; known?: Heard; told?: Heard; open?: true }

/** A system changes its own slice in place and returns the same object. It never writes into another. */
export interface Slices {
  /** Keel. Only the leader works nights. */
  time: {
    now: Minute;
    seq: Int;
    /** The minute in which the reign opened. */
    opened?: Minute;
    gear: 'breath' | 'watch' | 'run';
    nightsAwake: Int;
    /** Until then the one evening in seven days is spent, in every gear and in every place. */
    evening: Minute;
    /** What the leader `owes` to sleep. `worked`: a watch of this night has been worked. `slept`: nights slept in a row. `busy`: until when the leader last worked. */
    night?: { worked: boolean; slept: Int; owes: Minute; busy: Minute };
    bodies: Record<PersonId, Body>;
    queue: Queued[];
  };
  court: {
    leader: PersonId;
    people: Record<PersonId, Person>;
    posts: Record<PostId, Post>;
    /** Seven. */
    seats: (PersonId | null)[];
    /** The door is never empty: without a named one, whoever has lived longest under the leader's roof keeps it. Null only if nobody does. */
    doorkeeper: PersonId | null;
    /** The newest 60 for each person. Cut back to that at 120. */
    heard: Record<PersonId, Heard[]>;
    vows: Record<VowId, Vow>;
    /**
     * When each rider who is out will be home. Whoever heads a power has four, any other holder, captain or holder of a post has one.
     * A rider carries any number of letters written in one minute to one place.
     */
    riders: Record<PersonId, Minute[]>;
  };
  mind: {
    cards: Record<PersonId, Card>;
    stances: Record<PersonId, Stance[]>;
    silences: Record<PersonId, Silence[]>;
    inner: Record<PersonId, Inner>;
    /**
     * The act each person read last, and its step. `decide` takes the step from here, so no act lands twice.
     * `load`: what the readings of this breath have put on them or taken off, 3 at most either way.
     */
    landed: Record<PersonId, { fact: FactId; step: -1 | 0 | 1; load?: Int }>;
    /**
     * Keyed by both ids, the smaller first: "p:bannet|p:teske". Two rolls are kept: `flipsAt`, the month after `since` in which the two
     * turn against their nature (30 to 54), and `parts` (0 to 9), by which some then part for good.
     */
    pairs: Record<string, { since: Minute; hardship: FactId | null; flipsAt: Int; parts: Int }>;
  };
  land: {
    places: Record<PlaceId, Place>;
    roads: Road[];
    /** The borders that have been agreed and still hold. */
    borders?: Border[];
    /** Herds, quarters, crafts and quarrels of every land where people live. Missing: the country was dealt without herds. */
    city?: City;
    knowHow?: Record<PowerId, KnowHow[]>;
    /** What people have shown the leader, and who it was. It adds nothing to what a craft makes. It gives the leader better questions. */
    shown?: { from: PersonId; about: Ref; key: LineKey; slots: Record<string, string>; at: Minute }[];
    usages: { people: PeopleId | null; id: string }[];
    /** Where each people that moves stands in spring, summer, harvest and winter. */
    rounds: Partial<Record<PeopleId, [PlaceId, PlaceId, PlaceId, PlaceId]>>;
    /** The ids of `place.left` and `place.joined` of the last ten years, for each place. The kernel would drop them after three. */
    kept: Partial<Record<PlaceId, FactId[]>>;
    sky: { until: Minute; harvest: Int; rain: Int; frost: boolean; flood: boolean }[];
  };
  rivals: {
    powers: Record<PowerId, Power>;
    beliefs: Record<PowerId, Belief[]>;
    plans: Record<PowerId, Sentence[]>;
    moods?: Partial<Record<PowerId, Mood>>;
    /** From the setup: how good their councils are and how fast their news. */
    level?: Setup['rivals'];
  };
  war: {
    bands: Record<BandId, Band>;
    field: Field | null;
    sieges: Siege[];
    calls: Call[];
    captives: Captives[];
    /** How many months the riders of a land have trained together, and when they last did. It fades. */
    trained?: Record<PlaceId, { months: Int; at: Minute }>;
    /** Named people somebody holds, the leader too. The kernel asks here before it lets them begin an act. */
    taken: Record<PersonId, { by: PowerId; since: Minute }>;
  };
  /** Tempo. */
  affairs: {
    open: Record<AffairId, Affair>;
    pegs: Peg[];
    demands: Demand[];
    held: Held[];
    standing: Standing[];
    meeting: Meeting | null;
    waiting: { who: PersonId; since: Minute; about: Ref }[];
    /** Besides `/gate` and `/granary`, a custom may need one of its own: `/jar`, `/stones`, `/door`. Whoever builds the custom asks for it. */
    spots: Record<PlaceId, Spot>;
    /** What ended within the last year. Nobody begins the same kind twice in that time. */
    ended?: { kind: string; of: PersonId; at: Minute }[];
    /** Steps moved to shape the rhythm, for the back of the cloth. */
    moves?: { affair: AffairId; at: Minute; from: Minute; to: Minute }[];
    /** Loose stones that have gone in this reign. */
    stones?: string[];
  };
  chronicle: {
    /** `said`: the caption, chosen once from what whoever sewed it knew that day. */
    pictures: (Omit<Picture, 'caption' | 'back'> & { said?: Said })[];
    /** `told`: how many had heard the deed when the name was given. It gives way only to one told half as much again. */
    byNames: { who: PersonId; people: PeopleId; line: LineKey; from: FactId; slots?: Record<string, string>; told?: Int }[];
    talk?: Talk[];
    /** Every decision of the reign, the oldest first. */
    book?: Entry[];
    traces?: Traces;
    /** Questions to the leader that have no answer yet, by the number of the fact, and when they were heard. After three days each becomes an entry of its own. */
    asks?: Record<string, Minute>;
    /** What the child sews in the margin for somebody of the house: a spoon, a boot. Dealt once by dice, and kept, or nobody could ever learn whose spoon it is. */
    objects?: Record<PersonId, string>;
    /** The old woman, and the child who later takes over. */
    sewer: PersonId;
    child: PersonId;
    /** Whose cloth of the same years it is, chosen once, and one or two pictures a year. When the head dies, it goes on with whoever heads that power. */
    theirs?: { of: PersonId; power: PowerId; pictures: Slices['chronicle']['pictures'] };
    /** What heads of other powers have heard of the leader since midwinter. Court cuts its lists short, so it is noted when it arrives. */
    ears?: Record<PersonId, Heard[]>;
    /** `again`: who would come again. Settled when the last visitor leaves, because after thirty years people have forgotten or are dead. */
    end: {
      stage: EndStage; visitors: PersonId[]; gone: Int; did?: EndScene['did']; again?: { who: PersonId; would: 'yes' | 'no' | 'unsure'; fact: FactId | null }[];
    } | null;
  };
  voice: { said: Said[] };
}
export type SliceName = keyof Slices;

/** `Kernel.play` uses up the state it is given. Whoever wants the old one keeps a save. */
export interface State {
  v: 1;
  seed: Int;
  slices: Slices;
  /** At midwinter the kernel drops every fact older than three years whose id stands nowhere in a slice. Keep the ids you need. */
  facts: Record<FactId, Fact>;
  /** Kept by the kernel: for every place, person and power, the facts that name it, oldest first. Look here. Nobody walks `facts`. */
  about: Partial<Record<Ref, FactId[]>>;
  /** `ext.<team>`: for a field that is not agreed yet. It expires after two releases. */
  ext: Record<string, Json>;
}

/** What a new reign starts from, besides its seed. */
export interface Setup {
  /** The first reign played in this browser. Only then is the first letter sure to be held back. */
  first: boolean;
  /** Ids of the first-night demands of the last reign. None of them is dealt again. */
  lastNight: string[];
  /** 0 is the first reign's. Higher means better councils and faster news for rivals, and nothing else. */
  rivals: 0 | 1 | 2;
  /** The name the player chose, and whether people say he or she. Missing: dealt. */
  you?: { name: string; they: 'he' | 'she' };
}

// ------------------------------------------------------------------ 8. The questions teams answer for each other

/** Handed in by the kernel, so no package imports another. Each has a stub that stays in the build for ever. */
export interface Services { mind: MindApi; land: LandApi; war: WarApi; court: CourtApi; voice: VoiceApi; /** Missing until the rulers are the real ones. */ rivals?: RivalsApi }

/**
 * Where somebody grew into their work. The odds of a code follow from this, never from people, class or family.
 * 'camp' is an army or a garrison. Whoever lives in a place of the kind 'camp', or in the hills, is dealt as 'town'.
 */
export type Setting = 'town' | 'farm' | 'workshop' | 'market' | 'court' | 'camp' | 'temple' | 'exiles';
export interface MindApi {
  /** Mind puts `who` into every key. Without it a keyed roll gives everybody the same code. */
  drawCode(who: PersonId, setting: Setting, dice: Dice): Code;
  /** The inner circle at the deal, `n` codes at once. Nobody shares both the type and the first letter with another, and no type fills the circle. */
  drawCircle(dice: Dice, n: Int, settings: Setting[]): Code[];
  makeCard(who: Person, s: Readonly<State>, dice: Dice): Card;
  /** What an act is made of. One table for everybody. */
  charge(act: Act, s: Readonly<State>): Charge[];
  read(who: PersonId, fact: Fact, s: Readonly<State>): Reading;
  /**
   * An act is read first and decided on afterwards in the same minute: Court makes the fact, Mind reads it, and Court asks here through a due of
   * its own. If nobody has read it, because somebody only wonders what the answer would be, this works out the step and changes nothing.
   */
  decide(who: PersonId, asked: Act, s: Readonly<State>): Decision;
  /**
   * Fill what the sentence left open, as this person would. This is what delegation is. Also asked for a captain near breaking.
   * The deed among `does` is always a `go` whose `say` is the filled sentence, also when it is done on the spot.
   * Only in a battle nobody goes anywhere: there it is an `order` to their own men, or `stand`.
   */
  fill(who: PersonId, told: Sentence, s: Readonly<State>, answer?: Decision): { does: Act[]; because: Because };
  /** What they do when nobody asked them for anything. Usually null. `could`: the acts to choose from, if somebody knows them. */
  own(who: PersonId, s: Readonly<State>, could?: Act[]): { does: Act; because: Because } | null;
  /** How they weigh their ties. `leans` are reasons that Land adds: others gone, the ruler present. */
  hold(who: PersonId, to: PowerId, ties: Tie[], burdens: FactId[], doors: PowerId[], leans: Reason[], s: Readonly<State>): Hold;
  /** Would this person stop the clock for that? */
  wake(door: PersonId, news: Heard, standing: Standing[], s: Readonly<State>): { wake: boolean; tellBy: Minute; because: Because };
  /** The date they would give for something due then. Some people are bad with time. */
  when(who: PersonId, due: Minute, s: Readonly<State>): { says: Minute; because: Because };
  /**
   * How `from` takes to `to`: what `to` is to `from`. -8 to 8, and not the same both ways.
   * With the leader as `to` it uses the picture `from` has of the leader. With the leader as `from` it is 0.
   */
  contact(from: PersonId, to: PersonId, s: Readonly<State>): Int;
  /** How long two people need for one job together, in per cent of the usual time: 60 to 140. */
  pace(who: PersonId, beside: PersonId, s: Readonly<State>): Int;
  /** A skill as it counts today: one more while somebody flares up. Missing: the bare number of `Person.skill`, or 2. The clock and War ask here. */
  skill?(who: PersonId, skill: Skill, s: Readonly<State>): Int;
  /** The part, of those left open, that this person asks back for. Null if they ask for none. Court puts it into `Form.asks`. */
  asksBack?(who: PersonId, left: readonly Gap[], venue: Venue, s: Readonly<State>): Gap | null;
  /** The leader does not count. */
  room(who: PersonId[], s: Readonly<State>): { heat: Int; closure: Int; hearing: Int };
  /** What a post costs somebody. What they leave undone there (`neglects`) and in which manner (`gap`, the fourth letter, null if their own strong side fills it), what they fret about, and by how many steps of skill they overstate themselves (`says`, -2 to 2). */
  fit(who: Person, post: PostKind): { loadPerSeason: Int; neglects: Fn; frets: Fn; gap: Letter | null; says: Int };
  /** `to` is whom they are with. Left out: the leader. Between people who are not near, even a private talk begins with the first letter. */
  bearing(who: PersonId, venue: Venue, s: Readonly<State>, to?: PersonId): Bearing;
  manner(who: PersonId, venue: Venue, s: Readonly<State>, to?: PersonId): Manner;
  /** Null if nobody has seen anything. */
  nearestCode(pictures: Stance['picture'][]): Code | null;
}
export interface LandApi {
  /** Null: there is no way now. `from` may be a road, so somebody can turn back or be caught up with. */
  travel(
    from: Whereabouts, to: PlaceId, how: 'foot' | 'rider' | 'cart' | 'boat', at: Minute, s: Readonly<State>,
  ): { minutes: Minute; via: PlaceId[] } | null;
  /** From what `knower` has heard. Left out: what `who` has heard. A ruler plans from her own idea of your ties. */
  ties(who: PersonId, to: PowerId, s: Readonly<State>, knower?: PersonId): Tie[];
  burdens(who: PersonId, to: PowerId, s: Readonly<State>): FactId[];
  doors(who: PersonId, s: Readonly<State>): PowerId[];
  margins(at: PlaceId, s: Readonly<State>): { holder: Int; voice: Int };
  /** The lands that touch this one, each with the stretches of border between the two. Empty if the country was dealt without borders. */
  beside?(at: PlaceId, s: Readonly<State>): { at: PlaceId; over: EdgeId[] }[];
  /** What somebody sees who walks into a craft or a quarter. Every sign is true in the month it is seen. `what` names the picture: "cold-forge", "last-charcoal". */
  signs?(at: CraftId | QuarterId, who: PersonId, s: Readonly<State>): { what: string; who: PersonId | null; key: LineKey; slots: Record<string, string>; fact: FactId | null }[];
  /** What a hundred riders of this land bring from their own tents: good bows, single arrows, lances, armour and horses, all hundred together. */
  brings?(at: PlaceId, s: Readonly<State>): Record<'bows' | 'arrows' | 'lances' | 'armour' | 'horses', Int>;
  /** For how many days that many horses of strangers can stand there in that month (1 is March) before they get thin. */
  grazes?(at: PlaceId, horses: Int, month: Int, s: Readonly<State>): Int;
}
/** One of the last five rulers whom a power has won, as far as somebody has heard. */
export interface Won {
  who: PersonId;
  of: PowerId;
  at: Minute;
  /** Before they were asked, when they were asked, when they saw the army, after they had held out, or by storm. */
  how: 'first' | 'asked' | 'army' | 'held' | 'storm';
  /** A season later. Null: it is too early to say. */
  fared: 'well' | 'badly' | null;
  /** What it rests on, the newest first. */
  facts: FactId[];
}
export interface RivalsApi {
  /**
   * The reasons of a ruler who is asked to answer to somebody else, or for the place where they live. Empty: the act asks for neither. If it is not
   * empty, it holds "this is mine", and Mind leaves out what silver and presents do.
   */
  bows(who: PersonId, asked: Act, s: Readonly<State>): Reason[];
  /** What would move them if it were in the act. Null: nothing that could be named. */
  lacks(who: PersonId, asked: Act, s: Readonly<State>): Goal | null;
  /** The newest first, five at most. */
  came(to: PowerId, knower: PersonId, s: Readonly<State>): Won[];
  /** What speaks for and against keeping the peace for a season, for a ruler who is offered one. Empty: the act is no such offer, or nothing changes. */
  still?(who: PersonId, asked: Act, s: Readonly<State>): Reason[];
  /** What they name as their price, if the act has nothing of it. Null: nothing. */
  names?(who: PersonId, asked: Act, s: Readonly<State>): Goal | null;
}

export interface WarApi {
  wouldCome(power: PowerId, say: Sentence, s: Readonly<State>): { who: PersonId; men: Int }[];
  strength(at: PlaceId, s: Readonly<State>): Int;
  /** Whether somebody cannot leave the place where they are, because others lie round it. The kernel asks before anybody sets out. */
  shut?(who: PersonId, s: Readonly<State>): boolean;
  /** The fact with which the war between two powers began, either way round. Null: they are at peace. Riders who cross a border in a war break nothing. */
  atWar?(a: PowerId, b: PowerId, s: Readonly<State>): FactId | null;
}
export interface CourtApi {
  knows(who: PersonId, fact: FactId, s: Readonly<State>): Heard | null;
  /** Whoever has lived there longest stands first. */
  under(roof: PlaceId, s: Readonly<State>): PersonId[];
  post(who: PersonId, s: Readonly<State>): Post[];
  /** Somebody as `by` sees them there and now. */
  face(who: PersonId, by: PersonId, venue: Venue, s: Readonly<State>): Face;
  /** Whether that word binds this person, who may be somebody's heir: customs differ. Missing until Court has it. Then ask `vow.by === who`. */
  binds?(vow: VowId, who: PersonId, s: Readonly<State>): boolean;
}
/** What a screen may ask Voice to put into words. */
export type PhrasePart = 'to' | 'aim' | Gap | 'give' | 'want' | 'claim' | 'until' | 'pose' | 'day';
/** `pose` takes a Bearing ("leans in"), `day` a minute ("the 14th"). */
export type Phrased = Ref | Goal | Aim | Int | Bearing | Sentence['means'] | Sentence['doNot'] | Sentence['ifThen'] | Sentence['tellMe'];
/** Voice chooses lines inside its own system and records them. Here it only turns a recorded choice, a part or a thing into words. */
export interface VoiceApi {
  /**
   * `said.key` is a recorded line, or two joined by a plus sign (an answer and its reason). It may also be a family (`blocked.no-rider`): then Voice
   * picks a member by hash and records nothing, so every system can put a key into words while it fills its part of the View.
   */
  text(said: Said, s: Readonly<State>): string;
  /** Screens calls this with the View it has. It never needs State. */
  phrase(v: Pick<View, 'now' | 'names' | 'people' | 'places' | 'powers'>, part: PhrasePart, value: Phrased): string;
}

// ------------------------------------------------------------------ 9. Systems and the kernel

/** Keyed, not a stream: a roll is a hash of the campaign seed and its key, so one team's roll never moves another's. */
export interface Dice {
  chance(perMille: Int, ...key: string[]): boolean;
  pick<T>(from: readonly T[], ...key: string[]): T;
  int(low: Int, high: Int, ...key: string[]): Int;
}

/** Something a system has put on the calendar for itself, or for another. */
export interface Due { at: Minute; to: SliceName; what: string; data: Json; act?: Act }

/** Which system answers when an act with this verb has taken its time. Exactly one for each. */
export interface AnswersVerb {
  time: 'go' | 'wait';
  court:
    | 'ask' | 'tell' | 'show' | 'order' | 'offer' | 'promise' | 'swear' | 'threaten' | 'refuse'
    | 'appoint' | 'dismiss' | 'seat' | 'judge' | 'name';
  mind: never;
  land: 'share';
  rivals: never;
  war: 'call' | 'yield' | 'stand' | 'ride' | 'send-rider' | 'loose' | 'shout' | 'break-off';
  affairs: 'see';
  chronicle: never;
  voice: never;
}
/** Which system answers when a sentence with this aim has been carried out. `decide-yourself` has become another aim by then. */
export interface AnswersAim {
  time: 'come-back' | 'leave';
  court: 'find-out' | 'count' | 'bring' | 'settle' | 'win-over' | 'marry' | 'promise' | 'govern' | 'send-word';
  mind: never;
  land: 'feed' | 'spend' | 'collect' | 'build' | 'make' | 'teach' | 'grant';
  rivals: never;
  war: 'take' | 'raid' | 'chase' | 'escort' | 'cross' | 'burn' | 'shoot' | 'draw' | 'wait' | 'each-keeps' | 'one-heap' | 'train' | 'divide' | 'free';
  affairs: 'open' | 'hold' | 'guard' | 'wake-me' | 'keep-from-me';
  chronicle: never;
  voice: never;
}
/** Which system fills which field of the View. For `scene`: Chronicle first (the end), then War, then Tempo (a meeting), otherwise the map. */
export interface Shows {
  time: 'now' | 'opened' | 'at' | 'date' | 'gear' | 'evening' | 'look' | 'pause';
  court: 'me' | 'table' | 'people' | 'vows' | 'names' | 'riders' | 'asked';
  mind: never;
  land: 'places' | 'roads' | 'stocks' | 'borders' | 'isTo' | 'camp' | 'count' | 'knowHow' | 'shown';
  rivals: 'powers';
  war: 'scene' | 'bands' | 'captive';
  affairs: 'scene' | 'door' | 'strip' | 'matters' | 'begun' | 'standing' | 'woken' | 'plainly' | 'answers' | 'brief';
  chronicle: 'scene' | 'hem' | 'myByNames' | 'book';
  voice: 'meanwhile';
}
/** An error on one of these lines names a verb, an aim or a field that no system answers for. */
export type Complete = [
  Never<Exclude<Verb, AnswersVerb[SliceName]>>,
  Never<Exclude<Aim, AnswersAim[SliceName] | 'decide-yourself'>>,
  Never<Exclude<keyof View, Shows[SliceName] | 'can'>>,
  Never<Exclude<keyof FactData, FactKind>>,
];

export interface Outcome<K extends SliceName> {
  /** The slice you were given, changed in place. */
  mine: Slices[K];
  facts: NewFact<Emits[K]>[];
  dues: Due[];
  /**
   * Begun after all facts of this minute have been heard. Nobody but the leader begins more than three free acts in one minute. What Rivals begins
   * for the head of a power has to be covered by a form of theirs. Everybody else, and a ruler in an affair of their own, needs only to be able to.
   */
  acts: Act[];
  /** Court alone: news that reached somebody in this minute. The kernel hands each to every system's `news`. No fact is made of it. */
  told?: { who: PersonId; news: Heard }[];
  /** Court alone: letters that have arrived and whose verb belongs to somebody else. The kernel now asks the system that answers it. */
  carried?: Act[];
  /** People this system needs, and Court makes them: in the deal for the systems that come before Court, later at once, through `System.cast`. */
  cast?: Casting[];
  /** In `begin` only: where somebody is in the first minute, if not at home. */
  here?: Partial<Record<PersonId, PlaceId>>;
  /**
   * In `begin` only, and only from Land: what happened before the game, of any kind, with negative minutes. Every tie rests on one of these.
   * The kernel stores them like the other facts of the deal and hands them to Court's `hear` alone. Court makes the record from the act and the
   * data: a `vow.made` becomes the `Vow` with that id, a `post.given` the `Post`, a `person.married` kin.
   */
  past?: NewFact[];
}
/** Somebody a system needs before Court has dealt anybody. The asker chooses the id. */
export interface Casting {
  id: PersonId;
  as: 'holder' | 'voice' | 'head' | 'heir' | 'council' | 'captain' | 'household';
  at: PlaceId;
  people: PeopleId;
  /** What the one who is cast is to `who`. */
  kinOf?: { who: PersonId; as: Kin };
  /** The power they head, lead men for or hold a place of. For a `head`, Rivals makes the `Power` from this. */
  of?: PowerId;
  /** For a head: the power above theirs. */
  under?: PowerId;
  /** For a council: the `id` of the PostKind they hold there. Court makes the post. */
  job?: string;
  /** Somebody who lived. `id` is the id of a `Figure` in content: Court takes name, age and kin from there, Mind the wishes. Only the code is dealt. */
  figure?: true;
}

export interface Ctx<K extends SliceName> {
  s: Readonly<State>;
  mine: Slices[K];
  ask: Services;
  dice: Dice;
  content: Content;
  tune(id: string): Int;
  /** What one person can see. Rivals plan from this and from nothing else. A field is worked out when it is read, so read it before you change `mine`. */
  view(who: PersonId): View;
}

export interface System<K extends SliceName> {
  owns: K;
  /** The deal, in this order: land, rivals, war, court, mind, affairs, chronicle, voice, time. `cast` is what those before Court asked for. */
  begin(setup: Setup, c: Ctx<K>, cast: Casting[]): Outcome<K>;
  /** A thing on the calendar has come. */
  due(d: Due, c: Ctx<K>): Outcome<K>;
  /** An act has taken its time. */
  act?: Partial<Record<AnswersVerb[K], (a: Act, c: Ctx<K>) => Outcome<K>>>;
  /** A sentence has been carried out: `a` is the act of the person who carried it, and `a.say.aim` is set. */
  aim?: Partial<Record<AnswersAim[K], (a: Act, c: Ctx<K>) => Outcome<K>>>;
  /** Court alone: a letter whose verb another system answers. Court takes the rider, and gives the act back in `carried` when it is there. */
  letter?(a: Act, c: Ctx<K>): Outcome<K>;
  /** Court alone: somebody asks for people in the middle of a reign, for example a voice for a place where nobody of that house is left. */
  cast?(list: Casting[], c: Ctx<K>): Outcome<K>;
  /** Something happened. All nine hear every fact, in this order: time, court, mind, land, war, rivals, affairs, chronicle, voice. */
  hear(f: Fact, c: Ctx<K>): Outcome<K>;
  /**
   * News has reached somebody: at once for those in `seenBy`, later for everybody else.
   * Mind reads it, Land reckons, Tempo opens the demand, Rivals wake.
   */
  news?(who: PersonId, h: Heard, c: Ctx<K>): Outcome<K>;
  /** Chronicle alone: a page of the book, with nothing in it that the leader has not learned, unless the reign is over. */
  book?(ask: BookAsk, c: Ctx<K>): BookPage;
  /** The fields of the View this system answers for, as that person knows them. The kernel lays the pieces together. */
  see?(who: PersonId, c: Ctx<K>): Partial<Pick<View, Shows[K]>>;
  /**
   * Its own verbs, as that person could use them now: the lists, or why not. The kernel writes `costs` and `full` into every form from its one
   * table of prices, and checks the acts of whoever heads a power against the forms.
   */
  can?(who: PersonId, c: Ctx<K>): Form[];
}
/** Hold systems like this, never in a list: a System<'land'> is no System<SliceName>. */
export type Systems = { [K in SliceName]: System<K> };

/** What a rules package is given once. Its answers keep hold of it, because they are asked with the State alone. */
export interface Kit { ask: Services; content: Content; tune(id: string): Int }
/** What packages/<name>/src/index.ts exports under the name `make`. packages/whole hands these to the kernel, the real one or the stub. */
export interface Parts {
  court(kit: Kit): { system: System<'court'>; api: CourtApi };
  mind(kit: Kit): { system: System<'mind'>; api: MindApi };
  land(kit: Kit): { system: System<'land'>; api: LandApi };
  rivals(kit: Kit): { system: System<'rivals'>; api?: RivalsApi };
  war(kit: Kit): { system: System<'war'>; api: WarApi };
  affairs(kit: Kit): { system: System<'affairs'> };
  chronicle(kit: Kit): { system: System<'chronicle'> };
  voice(kit: Kit): { system: System<'voice'>; api: VoiceApi };
}
/** Every slice but `time`, which is the kernel's own. */
export type PartName = keyof Parts;
export type Make<K extends PartName> = Parts[K];

/** `happened`: what the leader saw or was told since the commit, in order. `act`: the act as it is saved, with the day a run was stopped. */
export interface Played { state: State; happened: FactId[]; act: Act }
export interface Kernel {
  begin(seed: Int, setup: Setup): State;
  /** Do one act for the leader and let the world run until it is done or somebody interrupts. */
  play(s: State, act: Act): Played;
  /**
   * The same, a day at a time, so that a worker can hear *Stop* between two days. Send in true to stop.
   * The act returned names the day reached. After the reign it gives one View a season.
   */
  run(s: State, act: Act): Generator<View, Played, boolean>;
  view(s: State, who: PersonId): View;
  /** What was said and promised, as far as this person knows. */
  ledger(s: State, who: PersonId): Line[];
  /** A page of the leader's book. */
  book(s: State, ask?: BookAsk): BookPage;
  hash(s: State): string;
}
export interface Save {
  build: string;
  seed: Int;
  setup: Setup;
  acts: Act[];
  hash: string;
  snapshot?: { after: Int; state: State };
  /** The dates at which an older copy was opened. Each is an unpicked seam in the cloth. */
  opened?: Minute[];
  /** Drafts, notes and guesses. Rules never read it, and the hash leaves it out. */
  desk?: Json;
}
/** The player, a rival and a robot all look like this. */
export interface Author { name: string; choose(v: View, dice: Dice): Act }

// ------------------------------------------------------------------ 10. What a screen receives. It never sees State.

export interface Claim<T> { value: T; saidBy: PersonId | null; asOf: Minute; how: How }
export interface Line {
  who: PersonId | null;
  text: string;
  key: LineKey;
  fact: FactId | null;
  at?: Minute;
  /** What *Why?* opens. */
  because?: Line;
  /** Who might know, if the speaker does not. */
  couldSay?: PersonId[];
  /** Which of your acts it answers. The first of the reign is 1. */
  act?: Int;
  /**
   * On a line in which somebody reports on an order: when and what was said to them, and what they say they did (null: nothing). `silent`: the parts they have
   * said nothing about. Whoever makes the line fills it from what was told, never from what is true.
   */
  order?: { at?: Minute; given: Act; did: Act | null; silent: PhrasePart[] };
}
export interface Face {
  id: PersonId;
  name: string;
  they: 'he' | 'she';
  seed: Int;
  age: Int;
  people: PeopleId;
  bearing: Bearing;
  wears: { what: string; from: Ref | null }[];
}
/** One deed on the hem, sewn on a scrap of its own. */
export interface Picture {
  at: Minute;
  /** Which of the sixty compositions. */
  shows: string;
  /** What it is sewn on: a sack, a sail, a cloak. */
  scrap: string;
  cast: PersonId[];
  sizes: Int[];
  places: PlaceId[];
  loose: boolean;
  sewnBy: PersonId;
  /** An object the child has sewn beside it. */
  margin: string | null;
  /** What the child says if somebody touches that object: whose it is. */
  whose?: Line;
  /** The number of its entry in the book. */
  entry?: Int;
  behind: FactId[];
  finished: boolean;
  caption: Line;
  back: Line[];
}

export type Scene =
  | { kind: 'map' }
  | MeetingScene
  | FieldScene
  /** `for`: what they were called for. An assembly comes without weapons, and who is missing is the true count of a realm. Missing: war. */
  | { kind: 'muster'; came: { standard: PersonId; men: Claim<Int> }[]; missing: PersonId[]; for?: 'war' | 'assembly' }
  | EndScene;
/** You have gone into a craft or a quarter of a camp, and somebody who belongs there talks with you. */
export interface Visit {
  what: CraftId | QuarterId;
  /** Three to five things that can be seen here, in a few words each. `ask`: the form with which you ask about it. */
  signs: { what: string; who: PersonId | null; line: Line; ask?: Form }[];
  /** At most two that wait for a word of yours. `otherwise`: what happens if you do nothing. */
  matters: { about: FactId; line: Line; otherwise: Line }[];
}
export interface MeetingScene {
  kind: 'meeting';
  venue: Venue;
  who: PersonId[];
  /** One breath of patience is left. */
  leaving: boolean;
  said: Line[];
  /** Who stands behind whom. `of`: the visitor or the leader. `who`: somebody with a name among them. `men`: how many came with that person. */
  behind?: { of: PersonId; who: PersonId | null; men: Claim<Int> | null }[];
  /** The meeting takes place in a craft or a quarter, among those who belong there. */
  visit?: Visit;
}
export interface FieldScene {
  kind: 'field';
  phase: 'eve' | 'day' | 'after';
  mine: Part | null;
  /** The breath your next act belongs to: 1 to 10 the day, 11 to 13 the hour after. 0 on the eve. */
  breath: Int;
  see: {
    part: Part;
    side: 'ours' | 'theirs';
    stance: 'straight' | 'leaning' | 'bunching' | 'leaking' | 'running' | 'gone';
    /** What they did in the last hour, and whether they are strung out over the grass. */
    does?: Move;
    strung?: true;
    how: 'saw' | 'told';
    asOf: Minute;
  }[];
  /** Your own. `men`: still there. `arrows`: for each rider, as many as his captain would say. `fell`: dead and badly hurt since the morning. Missing where nobody counts them. */
  told: { part: Part; captain: PersonId | null; say: Sentence | null; men?: Int; arrows?: Int; fell?: Int }[];
  heard: Line | null;
  ridersLeft: Int;
  weather?: Weather;
}
export interface EndScene {
  kind: 'end';
  stage: EndStage;
  who: Face[];
  said: Line[];
  /** What each visitor did to the cloth. `stood`: looked at it for a while and left. */
  did: { who: PersonId; how: 'sewed' | 'mended' | 'cut' | 'unpicked' | 'stood'; at: PlaceId | null }[];
  codes: Record<PersonId, Code>;
  nearest: Code | null;
  /** Only at `the-back`: the same years on somebody else's cloth. */
  theirs?: { of: PersonId; hem: Picture[] };
}

export interface KnownPlace {
  id: PlaceId;
  name: string;
  kind: Place['kind'];
  people: PeopleId;
  x: Int;
  y: Int;
  whose: Claim<PowerId | null>;
  /** It did something for its ruler within a year, and somebody saw it. */
  proven: boolean;
  garrisoned: Claim<boolean>;
  households: Claim<Int> | null;
  wall: Claim<0 | 1 | 2> | null;
  works: Claim<string[]> | null;
  holder: Claim<PersonId> | null;
  voice: Claim<PersonId> | null;
  /** Why it answers to whom it does, as far as you know: the firmest tie you have heard of, and the fact it rests on. Null where you know of none. */
  stays?: Line | null;
  /** How `whose` holds it, as far as you know. Null: nobody has told you. The edge, the features and what the land is good for stand in `Content.lands` under the same id. */
  held?: Claim<Holding> | null;
  /** How many could ride for it, as somebody has told you. */
  riders?: Claim<Int> | null;
  /** Who else calls it theirs. */
  claimed?: PowerId[];
}
/**
 * The border between your lands and those of another power, as you know it. There is one of these for every power whose lands touch yours, agreed or not.
 * Borders between two others are seen on the map from `KnownPlace.whose`: two lands that touch and belong to different powers.
 */
export interface KnownBorder {
  with: PowerId;
  along: EdgeId[];
  is: 'custom' | 'sworn' | 'war';
  /** What happens to whoever crosses it under arms, in one sentence. */
  line: Line;
  /** For a sworn one: until when, and what was left out as you remember it. */
  until: Minute | null;
  open: Line | null;
  /** Whom you have put in charge of it, and what they may decide without asking. */
  keeper: PersonId | null;
}
export interface KnownPerson { who: Face; at: Claim<PlaceId> | null; post: string | null; heard: Line[] }
export interface KnownPower {
  id: PowerId;
  name: string;
  head: PersonId | null;
  thread: Int;
  mark: string;
  /** What its head is called, and the peoples who have accepted that head, as far as you know. */
  title?: Title;
  peoples?: PeopleId[];
  /** The power it answers to. */
  under?: Claim<PowerId> | null;
  /** You are at war with it. */
  war?: boolean;
}
export interface KnownBand {
  id: BandId;
  whose: PowerId;
  men: Claim<Int>;
  at: Claim<PlaceId>;
  captain?: PersonId;
  /** What they have with them. Of your own bands everything is counted. Of others only what somebody has seen stands here. */
  has?: Partial<Record<'bows' | 'arrows' | 'lances' | 'armour' | 'horses' | 'flesh' | 'worn' | 'drilled', Claim<Int>>>;
  /** Of which peoples they are. Only for your own bands. */
  lots?: Lot[];
}
/** A demand you know of. `about` is its `Demand.id`. */
/** `who`: who brings it. `otherwise`: what happens if you say nothing. */
export interface Matter { about: FactId; at: PlaceId | null; line: Line; due: Claim<Minute> | null; nearest: PersonId | null; who?: PersonId | null; otherwise?: Line }

/** What the page of your camp shows. You walk in with a `see` whose `at` is the `spot`. `does` is what they are at, `held` what holds them up. */
export interface KnownCamp {
  at: PlaceId;
  crafts: { id: CraftId; kind: string; name: string; spot: PlaceId; head: PersonId | null; does: Line; held: Line | null; asks: FactId | null }[];
  quarters: {
    id: QuarterId; kind: string; name: string; spot: PlaceId; people: PeopleId; tents: Claim<Int>; stage: Quarter['stage']; hungry: Claim<Quarter['rung']> | null;
    speaker: PersonId | null; second: PersonId | null; does: Line; asks: FactId | null;
  }[];
}
/**
 * One line of the count. `per`: all together, days it will last, or for each rider. `note`: what else one has to know about it, "a hard battle takes 30".
 * `low`: somebody who knows about it is worried.
 */
export interface Counted { what: Stock | 'tents' | 'people' | 'riders' | 'food'; n: Claim<Int> | null; per: 'all' | 'days' | 'rider'; was: Int | null; note: Line | null; low: boolean }
/** One line of *What we can make*. All four of `needs` have to be there at once, and each says in a sentence how it stands. */
export interface KnownKnowHow {
  id: KnowHowId;
  name: string;
  state: Claim<KnownHow>;
  changes: Line;
  costs: Line | null;
  needs: { of: 'somebody' | 'need' | 'material' | 'word'; there: boolean; line: Line }[];
}

/**
 * What somebody asks of the leader, in an `ask` or an `offer` with something in `want`. It stands open until it is answered, its day has passed, or
 * three days are over. `yes` is a `promise` to give what they want, `no` a `refuse`, and `about` is this fact in both. Both stand in `can` too, and
 * the kernel charges nothing for them.
 */
export interface Question { fact: FactId; by: PersonId; since: Minute; want: Goal[]; give: Goal[]; yes: Form; no: Form }

/** An undertaking of the leader as the leader knows it. `needs` is what the person in charge says is still missing, `last` the last word about it. */
export interface Begun { about: AffairId; wish: Goal; said: Line; before: PersonId[]; inCharge: PersonId | null; needs: Goal[]; last: Line | null }

export interface View {
  now: Minute;
  at: Whereabouts;
  /**
   * Month 1 to 12, day 1 to 30, counted from the first day of spring. The lines `month.1` to `month.12` name the months of this world.
   * `real`: the same day as it is written on the page, where January is month 1 and the year changes with it: 12 April 1190. Only in a country that exists.
   */
  date: { year: Int; season: Season; month: Int; day: Int; real?: { year: Int; month: Int; day: Int } };
  gear: 'breath' | 'watch' | 'run';
  /** When the next evening of your own begins. At or before `now` one is free. */
  evening?: Minute;
  /** The minute in which the reign opened. The first night lasts until the next six in the morning. Minute 0 is the first day of spring, and a real country opens later. */
  opened?: Minute;
  scene: Scene;
  me: Face;
  myByNames: Line[];
  look: { ground: string; scale: Int; root: Int };
  /** Seven seats. Null is an empty stool, or somebody the leader has not met yet. */
  table: (Face | null)[];
  door: { who: Face; since: Minute }[];
  people: KnownPerson[];
  strip: { at: Minute; label: Line; sure: How }[];
  matters: Matter[];
  /** What somebody wants to hear yes or no to, the oldest first. */
  asked?: Question[];
  /**
   * In the page's own plain words, so that nobody has to guess what is going on: who is here and why, what is at stake, and what came of your last act.
   * `who` of each line is null. Tempo fills it with the matter whose scene it is, and Voice has the words.
   */
  plainly?: { who: Line | null; means: Line | null; came: Line | null };
  /** Two to four whole answers that would settle the open matter. Each act is covered by a form in `can`. `follows`: what it will lead to, as far as anybody can know. */
  answers?: { act: Act; says: Line; follows: Line | null }[];
  /** What the leader began and has not ended. Three at most. */
  begun: Begun[];
  places: KnownPlace[];
  roads: Road[];
  borders?: KnownBorder[];
  /** What anybody in your place knows: who you are, whom you rule, who decides, what has happened. It can be opened again at any time and is always as of today. */
  brief?: { title: Line; figures: { n: Int; of: Line }[]; parts: { head: Line; says: Line[] }[] };
  /** What each place is to you: a few words for under its name, and a whole sentence for when it is pressed. */
  isTo?: Partial<Record<PlaceId, { short: Line; long: Line }>>;
  /** The camp or town you live in, as it works by itself. */
  camp?: KnownCamp;
  /** What you have, in plain numbers. */
  count?: Counted[];
  /** What your people can make or do, and what they have heard of. */
  knowHow?: KnownKnowHow[];
  /** What people have shown you. */
  shown?: { from: PersonId; about: Ref; line: Line }[];
  powers: KnownPower[];
  bands: KnownBand[];
  stocks: Stocks<Claim<Int> | null>;
  /** How many riders are at home, and when the others are expected. */
  riders: { free: Int; back: Minute[] };
  hem: Picture[];
  /** The newest page of the book. `Kernel.book` turns to the older ones. */
  book?: BookPage;
  /** `state` is what this person believes. The true one never enters a View. */
  vows: { vow: Omit<Vow, 'state'> & { /** Never filled. It goes with the next change. */ state?: Vow['state'] }; state: Claim<Vow['state']>; text: string }[];
  names: Partial<Record<Ref, string>>;
  standing: Line[];
  /** What was said, came or could be noticed meanwhile, each with its day. A sign stays thirty days. */
  meanwhile: Line[];
  can: Form[];
  woken: { by: PersonId | null; news: Line; came: Minute } | null;
  captive: { by: PowerId; since: Minute } | null;
  pause: 'midwinter' | null;
}

// ------------------------------------------------------------------ 11. Content: one file per item. tools/ joins them into one object

/** Everything found in content/ and tuning/. Node and the browser read the same. No package opens a content file itself. */
export interface Content {
  affairs: AffairKind[];
  firstNight: FirstNight[];
  posts: PostKind[];
  lines: VoiceLine[];
  usages: Usage[];
  peoples: PeopleKind[];
  placeNames: PlaceName[];
  stones: Stone[];
  knobs: Knob[];
  omens?: Omen[];
  nuisances?: Nuisance[];
  /** The real country, the same in every reign. If there are lands, Land begins from them and deals no country. */
  sheets?: Sheet[];
  lands?: Land[];
  edges?: Edge[];
  marks?: Mark[];
  ways?: Road[];
  realms?: Realm[];
  figures?: Figure[];
  /** What a camp of herders lives on, and what it is made of. */
  herds?: Beast[];
  quarters?: QuarterKind[];
  crafts?: CraftKind[];
  /** What people can learn to make or do. */
  knowHow?: KnowHowKind[];
}

/** What an animal gives and costs. All numbers are of 100 animals, and `worth` counts it in sheep. content/city/README.md says what each one means. */
export interface Beast {
  id: Animal;
  worth: Int; mix: Int; meat: Int; milked: Int; milk: Int; milkMonths: Int[]; bear: Int; raise: Int; born: Int; spare: Int; loses: Int; wool: Int; hide: Int; sinew: Int; horn: Int;
}
export interface CraftStep {
  id: string;
  months?: Int[]; much?: Int; led?: Int; needs?: Partial<Record<Good, Int>>; of?: Int; fails?: Int; rest?: Int; all?: boolean; makes?: Good; gives?: Int; keep?: Int; carted?: boolean;
}
export interface CraftKind { id: string; home: string; ride: Int; good: Good; want?: { riders?: Int; tents?: Int; realm?: Int }; used?: Int; wears?: Int; steps: CraftStep[] }
export interface QuarterKind { id: string; tents: Int; herd: Herd; lent?: { by: string; sheep: Int; cattle: Int }; fedBy: string[]; least: Int; share?: Int; due?: Int; first: Int }
export interface KnowHowKind {
  id: KnowHowId;
  field: 'bow-and-horse' | 'iron-and-armour' | 'walls' | 'powder' | 'crossing' | 'camp' | 'writing' | 'roads' | 'healing';
  name: LineKey;
  /** What it changes, and what it costs somebody. */
  changes: LineKey;
  costs: LineKey | null;
  material: Partial<Record<Stock, Int>>;
  /** What has to be ordinary before. */
  after: KnowHowId[];
  /** Who can have it in the first spring, by power. */
  known: Partial<Record<PowerId, KnownHow>>;
}

// The real country. Screens and Cloth read all of it from here. A State holds only what can change.

/** One map. All maps share one grid, so a new one is sewn on to the old one where it lies. */
export interface Sheet {
  id: 'steppe' | 'south' | 'west';
  /** The corner of the grid in which it begins, and how wide and high it is. */
  x: Int; y: Int; width: Int; height: Int;
  /** How many steps of the grid are a hundred kilometres. */
  scale: Int;
  /** Midnight of the first of this month is minute 0. Month 3 is March. `opens`: the minute in which the player first sees something. Only the first map has this. */
  begins?: { year: Int; month: Int; opens: Minute };
}
/** What the country there is like. It says what it looks like on the cloth, and how many animals its grass can carry. */
export type Ground = 'steppe' | 'river' | 'lake' | 'hills' | 'dry' | 'woodland' | 'forest' | 'desert' | 'oasis' | 'fields';
/** One land. `id` is the id of its `Place`. */
export interface Land {
  id: PlaceId;
  sheet: Sheet['id'];
  /** The name of the land, and of its main place if that has another one: "The Tuul", "the Black Grove". */
  name: string;
  seat?: string;
  /** The name in the sources, shown to whoever presses the land, if the map says another one. */
  old?: string | null;
  /** What its main place is. */
  kind: Place['kind'];
  /** Where its main place lies. */
  x: Int; y: Int;
  ground: Ground;
  /** In square kilometres. */
  km2: Int;
  /** Who lives there in the first spring. Null: nobody does, and nobody can hold it. It is bare cloth, and a `Place` with no households and no holder, because roads go through it. */
  people: PeopleId | null;
  /** About how many tents and riders in the first spring. Land deals a little more or less. */
  tents: Int;
  riders: Int;
  wall: Place['wall'];
  good: Gift[];
  /** How many tents get through an ordinary winter there, and how many the grass feeds in summer. Missing: as many as live there. */
  winter?: Int;
  summer?: Int;
  /** Which animals they have, most first. */
  herds?: (Animal | 'camels')[];
  /** What it is to somebody on the Kherlen, in one sentence. */
  tells: LineKey;
}
/**
 * A stretch of border between two lands, or between a land and the rim of the sheet. All edges of a land, laid end to end, are the line round it. So two lands
 * never overlap and never leave a hole, and the border of a ruler is every edge with that ruler on one side only.
 */
export interface Edge {
  id: EdgeId;
  sides: [PlaceId, PlaceId | null];
  path: [Int, Int][];
  along: 'river' | 'shore' | 'ridge' | 'wall' | 'sand' | 'trees' | 'open';
  /** How people call it: "the Tuul". Null: it has no name, and one says where it lies. */
  name: string | null;
}
/** What is drawn on the cloth and is nobody's border by itself. */
export interface Mark {
  id: string;
  sheet: Sheet['id'];
  kind: 'river' | 'lake' | 'ridge' | 'peak' | 'sand' | 'trees' | 'wall';
  name: string | null;
  /** One point for a peak, a line for a river, a ridge and a wall, and a closed ring for the rest. */
  path: [Int, Int][];
  /** From 1, a brook, to 5. */
  size: Int;
}
/** A power as it stands in the first spring. The leader's own is `w:you`. */
export interface Realm {
  id: PowerId;
  name: string;
  /** The id of a `Figure`. Null for the leader's own, and for a ruler whose name nobody knows: then Court deals one. */
  head: PersonId | null;
  heir: PersonId | null;
  title: Title;
  peoples: PeopleId[];
  seat: PlaceId;
  under: PowerId | null;
  lands: { at: PlaceId; held: Holding }[];
  claims: PlaceId[];
  thread: Int;
  mark: string;
}
/** Somebody who lived, or is `invented` where nobody has written down who was there. Life, kin and wishes are history. The code is dealt in every reign, and nothing that happened after the first spring stands here. */
export interface Figure {
  id: PersonId;
  name: string;
  sex: Person['sex'];
  /** The page about the real history says so. */
  invented?: true;
  people: PeopleId;
  /** The year, as far as it is known. */
  born: Int;
  home: PlaceId;
  of: PowerId;
  as: Casting['as'];
  kin: Person['kin'];
  skill: Person['skill'];
  /** What history says of their wishes. Mind fills the rest. */
  card: Partial<Pick<Card, 'want' | 'settlesFor' | 'fear' | 'line' | 'protects' | 'believesWrongly'>>;
  /** Old stories between them and others, told when somebody asks: who owes whom, and why. */
  tells: LineKey[];
}

export type Season = 'spring' | 'summer' | 'harvest' | 'winter';
/** One way of going about a wish. `to` and `about` are roles. Missing: whoever leads them, and what the wish names. */
export interface Way { verb: Verb; aim: Aim | null; to?: PersonId; about?: Ref }
/** A kind of thing people get up to. There is no field for what happens next, on purpose. Roles such as "p:$me" and "p:$leader" are bound at birth. */
export interface AffairKind {
  id: string;
  who: Goal[];
  /** Null: whatever they themselves want, their `want`. */
  wish: Goal;
  ways: (Way & { needs: Goal[]; sign: LineKey })[];
  season: Season[] | null;
  weight: Int;
}
/** One of the demands of the first night. content/affairs/first-night. */
export interface FirstNight {
  id: string;
  /** What the lamp-bearer can say. */
  say: LineKey;
  who: Goal[];
  wants: Goal;
  hurts: Demand['hurts'];
  /** At dawn they come to you. The other two close at 02:00. */
  closes: 'dawn' | '02:00';
  /** It comes from outside the town. At least one of the three does. */
  outside: boolean;
  ways: Way[];
  nearest: LineKey;
}
/** `aims` are part of the post: an order with one of them needs no other reason. content/posts, one file each. */
export interface PostKind { id: string; needs: Partial<Record<Fn, Int>>; skill: Skill; venue: Venue; aims: Aim[] }
export interface VoiceLine {
  key: LineKey;
  text: string;
  when: {
    fn?: Fn; pos?: Int; pull?: Fn; letter?: Letter; venue?: Venue;
    state?: Manner['state']; reason?: ReasonKind; people?: PeopleId;
    /** What the fact behind the reason was, so that a line may speak of the deed itself: a judgement, a broken word, somebody left waiting. */
    did?: FactKind | Verb;
    /** Whose way of putting it this is, where function and position leave two. Never on a screen. */
    type?: SociType;
  };
  slots: string[];
}

/** The answers a custom may change, by the package that gives them. */
export interface UsageHooks {
  land: 'tie' | 'burden' | 'door' | 'draw';
  war: 'call';
  rivals: 'heir';
  court: 'vow' | 'delay';
  mind: 'decide' | 'silence';
}
/** A local custom with a real effect. `rule` names a function in the usages/ folder of the package that owns the hook. */
export interface Usage {
  id: string;
  hook: UsageHooks[keyof UsageHooks];
  rule: string;
  told: LineKey[];
  broken: LineKey[];
  /** Who can have it. 'all': the whole country or nobody. Missing: any one people. */
  of?: 'settled' | 'moving' | 'all';
  /** Nobody has two customs of one set. */
  set?: string;
}
export interface PeopleKind {
  id: PeopleId;
  /** With their herds, on the water, or between a summer and a winter home. Null for peoples who stay. */
  moves: 'herds' | 'boats' | 'two-homes' | null;
  /** If there is a list for `women`, `names` are those of men. Otherwise anybody can have any of them. */
  names: string[];
  women?: string[];
  /** How a name is said in full, with {name}, {parent} and {second}: "{name} of {parent}", "{second} {name}". Missing: the name alone. Court puts the result into `Face.name` and the short name into `View.names`. */
  full?: string;
  /** What can stand for {second}: a house, a boat. One household shares one. */
  seconds?: string[];
  wears: string[];
  funny: LineKey[];
  rude: LineKey[];
}
export interface PlaceName {
  id: string;
  name: string;
  because: LineKey;
  kinds: Place['kind'][];
  people: PeopleId | null;
  /** Where such a name makes sense, by the ground Land deals. Missing: anywhere. */
  on?: ('river' | 'mouth' | 'coast' | 'pass' | 'hill' | 'land')[];
  /** The id of the name a neighbouring place must have, or neither is dealt. */
  beside?: string;
  /** Somebody smiles at it. At most one on a map, or one pair. */
  funny?: true;
}
/** Something odd that people argue about, and that means nothing by itself. `months`: 1 to 12. Null: at any time. Its lines stand under `omen.<id>`. */
export interface Omen { id: string; where: 'place' | 'seat' | 'road' | 'river' | 'sky'; months: Int[] | null }
/** Somebody who comes again and again and wants nothing the realm needs. `age`: from and to. `shows`: the endings of its line keys, in the order in which they come. */
export interface Nuisance { id: string; they: 'he' | 'she'; age: [Int, Int]; shows: string[] }
/** A rare event that conditions set loose, never a date. Tempo looks once a month whether `when` holds. */
export interface Stone {
  id: string;
  when: Goal[];
  makes: `stone.${string}`;
  about: Ref;
  signs: LineKey[];
  /** For how many days in a row `when` must have held before the stone can go. Missing: none. */
  after?: Int;
}

/** `angle`: 0 to 179 clockwise from level, -1 along the path, -2 handed in when sewn. */
export interface Motif {
  id: string;
  strokes: { path: string; stitch: 'stem' | 'rows' | 'chain' | 'basting' | 'satin'; thread: string; angle: Int }[];
  anchors: Record<string, [Int, Int]>;
}
export interface Knob { id: string; value: Int; min: Int; max: Int; unit: string; why: string }
