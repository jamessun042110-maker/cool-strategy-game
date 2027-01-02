/**
 * The ground on which War is tried: the real kernel, stand-ins for everybody else, and two hosts that march to one place and meet there.
 * Numbers with "war.md 8" beside them stand in that section of docs/plan/war.md. Nothing here knows how War works inside. It writes into the State
 * only what the contract describes, and only before a minute begins.
 *
 * 1 The switch · 2 The other parts · 3 A world and its clock · 4 People, bands and wars written by hand · 5 Two hosts meet · 6 A battle by breaths
 * 7 Fields by the dice
 */
import type {
  Act, Aim, Band, BandId, Code, Decision, Fact, FactId, FactKind, FactOf, Field, FieldPart, FieldScene, Form, Int, Kernel, LandApi, Letter, Make, MindApi, Minute, Part, PartId,
  PersonId, Place, PlaceId, PowerId, ReasonKind, Ref, Sentence, SociType, State, Verb, View,
} from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { DAY, dice, LETTERS, sentence, TYPES } from '@holds/lab/stage';
import { since } from '@holds/robots';
import { copy, part, PARTS, whole } from '@holds/whole';
import { proofsOf } from '../proof.ts';
import { open } from './open.ts';

export { copy };
export { DAY, dice, GAPS, goal, LETTERS, MONTH, sentence, TYPES, YEAR } from '@holds/lab/stage';

// ------------------------------------------------------------------ 1. The switch

/** Only War itself can pass these. They run in every gate, except those that stand in open.ts. */
export const proof = proofsOf('war', open);

// ------------------------------------------------------------------ 2. The other parts

export type Does = Decision['does'];
export interface Options {
  seed?: Int;
  /** What somebody answers, whatever they are asked, and the reason they would give. Everybody else does what the ruler of their home says. */
  says?: Partial<Record<PersonId, Does | [Does, ReasonKind]>>;
  land?: Partial<LandApi>;
  /** Another War than the package, for the tests of this stage. */
  war?: Make<'war'>;
  /** Off where hundreds of battles are fought: then nobody checks that War writes only into its own slice. */
  watched?: boolean;
}
export interface Asked { who: PersonId; act: Act; at: Minute; does: Does }

const PUSH: readonly SociType[] = ['ESE', 'EIE', 'LIE', 'LSE'], STRIKE: readonly SociType[] = ['ILE', 'SLE', 'SEE', 'IEE'], SLIP: readonly SociType[] = ['SEI', 'IEI', 'ILI', 'SLI'];
const groupOf = (type: SociType): Letter => (PUSH.includes(type) ? 'D' : STRIKE.includes(type) ? 'C' : SLIP.includes(type) ? 'H' : 'N');
/** Which part of which side somebody leads. */
export function leads(field: Field, who: PersonId): { side: 0 | 1; part: Part } | null {
  for (const side of [0, 1] as const) for (const name of PARTS_OF_A_LINE) if (field.parts[side][name].captain === who && field.parts[side][name].state === 'line') return { side, part: name };
  return null;
}
/**
 * The table of war.md 9, which the plan wants inside `fill`: at nerve 2 the first letter, at nerve 1 the type by its group, at 0 a last stand or none.
 * Whoever still keeps their sentence can only have been asked about a chase, and then D and C run after a beaten enemy unless they were told not to.
 */
const inField = (base: MindApi['fill']): MindApi['fill'] => (who, told, s, answer) => {
  const field = s.slices.war.field, place = field && leads(field, who), code = s.slices.court.people[who]?.code;
  if (!field || !place || !code) return base(who, told, s, answer);
  const { nerve } = field.parts[place.side][place.part], [type, letters] = code.split('-') as [SociType, string], first = letters[0] as Letter;
  const does = (verb: Verb, aim: Aim | null, about: PartId | null = null): ReturnType<MindApi['fill']> => ({
    does: [{ by: who, verb, to: [], venue: 'hall', at: field.at, before: [], about, say: aim && sentence(aim, { about }), give: [], want: [], until: null }],
    because: [{ kind: 'load', weight: 1, fact: null, fn: null, line: 'because.load' }],
  });
  if (told.aim === 'chase' || nerve >= 3) return 'DC'.includes(first) && told.doNot?.aim !== 'chase' ? does('order', 'chase') : does('order', 'hold');
  if (nerve === 0) return ['LSI', 'ESI'].includes(type) ? does('stand', null) : { ...does('stand', null), does: [] };
  const acts = nerve === 2 ? first : groupOf(type), opposite = `x:${FACING[place.part === 'reserve' ? 'middle' : place.part]}` as const;
  if (acts === 'D') return does('order', 'take', opposite);
  if (acts === 'C') return does('order', 'take', opposite === 'x:middle' ? 'x:left' : 'x:middle');
  return does('order', acts === 'N' ? 'hold' : 'come-back');
};
/** The stand-in for Mind, except that a test may write down somebody's answer, that every question is kept, and that captains near breaking follow war.md 9. */
const double = (o: Options, asked: Asked[]): Make<'mind'> => (kit) => {
  const { api, system } = part('mind', ['mind'])(kit);
  return { system, api: {
    ...api, fill: inField(api.fill),
    decide(who, act, s) {
      const own = o.says?.[who], [does, kind] = typeof own === 'string' ? [own, 'order' as const] : (own ?? [null, 'order' as const]);
      const because: Decision['because'] = [{ kind, weight: 1, fact: null, fn: null, line: `because.${kind}` }];
      const d: Decision = does ? { by: who, about: act, does, asksFor: null, hides: null, because } : api.decide(who, act, s);
      asked.push({ who, act, at: s.slices.time.now, does: d.does });
      return d;
    },
  } };
};
/** Nobody comes to the door, nothing stops the clock, and there is a gate to every town. */
const quiet: Make<'affairs'> = (kit) => {
  const { system } = part('affairs', ['affairs'])(kit), nothing: typeof system.hear = (_f, c) => ({ mine: c.mine, facts: [], dues: [], acts: [] });
  return { system: { owns: 'affairs', begin: (setup, c, cast) => ({ ...system.begin(setup, c, cast), dues: [] }), due: (_d, c) => nothing({} as Fact, c), hear: nothing } };
};
/** No ruler wants anything. An act that a test has put on the calendar is begun here, because the kernel lets only a part begin one. */
const puppets: Make<'rivals'> = (kit) => {
  const { system } = part('rivals', ['rivals'])(kit);
  return { system: {
    ...system, begin: (setup, c, cast) => ({ ...system.begin(setup, c, cast), dues: [] }),
    due: (d, c) => ({ mine: c.mine, facts: [], dues: [], acts: d.what === 'by-hand' && d.act ? [d.act] : [] }),
  } };
};

// ------------------------------------------------------------------ 3. A world and its clock

export const YOU: PersonId = 'p:you', HEAD: PersonId = 'p:head-grey-stairs';
export const OURS: PowerId = 'w:you', THEIRS: PowerId = 'w:grey-stairs';
/** Yours and your seat; yours and a day from it; theirs, open, two days from you and one from them; their seat. */
export const HOME: PlaceId = 'l:two-ovens', ACRE: PlaceId = 'l:thin-acre', FORD: PlaceId = 'l:red-ford', STAIRS: PlaceId = 'l:grey-stairs';
/** These answer to nobody, a day from you. */
export const KITCHEN: PlaceId = 'l:cold-kitchen', MARSH: PlaceId = 'l:long-marsh';
/** 06:00 of a day, or another hour. */
export const morning = (day: Int, hour: Int = 6): Minute => day * DAY + hour * 60;

/** The town a fact names. A gate is a spot of its own, "l:red-ford/gate", and War may name either. */
export const townOf = (at: PlaceId | null): PlaceId | null => (at === null ? null : (at.split('/')[0] as PlaceId));
export const made = <K extends FactKind>(list: readonly Fact[], ...kinds: K[]): FactOf<K>[] => list.filter((f): f is FactOf<K> => (kinds as FactKind[]).includes(f.kind));
/** One reign without a screen. You see it through the View, and a test sees all of it. */
export class Reign {
  s: State;
  readonly k: Kernel;
  readonly asked: Asked[] = [];
  constructor(o: Options = {}, s?: State) {
    const war = o.war ?? part('war');
    this.k = whole(content, PARTS, { watched: o.watched ?? true, instead: {
      war, mind: double(o, this.asked), affairs: quiet, rivals: puppets,
      ...(o.land ? { land: (kit) => { const { api, system } = part('land', ['land'])(kit), its = { ...api, ...o.land }; return { api: its, system }; } } : {}),
    } });
    this.s = s ?? this.k.begin(o.seed ?? 1, { first: false, lastNight: [], rivals: 0 });
  }
  get now(): Minute { return this.s.slices.time.now; }
  get war(): State['slices']['war'] { return this.s.slices.war; }
  get view(): View { return this.k.view(this.s, YOU); }
  /** The same world once more. What happens in one does not touch the other. */
  again(o: Options = {}): Reign { return new Reign(o, copy(this.s)); }
  /** Everything that happened anywhere while this was done. */
  play(act: Act): Fact[] {
    const from = this.s.slices.time.seq;
    this.s = this.k.play(this.s, act).state;
    return since(this.s, from);
  }
  form(verb: Verb, fits: (f: Form) => boolean = () => true): Form | undefined { return this.view.can.find((f) => f.verb === verb && !f.blocked && fits(f)); }
  /** Does what a form offers. `to` is whoever the form names first, unless you say otherwise. */
  do(verb: Verb, more: Partial<Act> = {}): Fact[] {
    const { can } = this.view, fits = (f: Form): boolean => (!more.at || f.at === more.at) && (!more.about || f.about.includes(more.about)) && (!more.to || more.to.every((p) => f.to.includes(p)));
    const f = can.find((x) => x.verb === verb && !x.blocked && fits(x) && (!more.venue || x.venue === more.venue));
    if (!f) throw new Error(`Nobody offers "${verb}"${more.about ? ` about ${more.about}` : ''} on day ${Math.floor(this.now / DAY)}. There is: ${[...new Set(can.map((x) => x.verb))].join(', ')}.`);
    const { seq } = this.s.slices.time, plain = { by: YOU, verb, to: f.to.slice(0, f.upTo ?? 1), venue: f.venue, at: f.at, before: [], about: null, say: null, give: [], want: [], until: null };
    const facts = this.play({ ...plain, ...more });
    const no = made(facts, 'cannot').find((x) => x.by === YOU && x.act?.verb === verb && x.at === this.now && Number(x.id.slice(2)) >= seq);
    if (no) throw new Error(`"${verb}" was offered and then refused: ${no.because?.[0].line}.`);
    return facts;
  }
  wait(until: Minute): Fact[] { return this.do('wait', { until }); }
  /** Lets time run until this minute, whatever stops the clock. */
  until(minute: Minute): Fact[] {
    const all: Fact[] = [];
    for (let i = 0; this.now < minute; i++) {
      if (i > 5000) throw new Error(`The clock stands still on day ${Math.floor(this.now / DAY)}.`);
      all.push(...this.wait(minute));
    }
    return all;
  }
  /** A day at a time, until something is so or the days are over. */
  days(n: Int, done: (facts: Fact[]) => boolean = () => false): Fact[] {
    const all: Fact[] = [];
    for (let i = 0; i < n && !done(all); i++) all.push(...this.until(morning(Math.floor(this.now / DAY) + 1)));
    return all;
  }

  /** You call for that place, with a muster at your seat after so many days, and a term soon after. What the form does not ask for, War has to know by itself. */
  call(to: PersonId[], about: PlaceId, days: Int = 12): Fact[] {
    const f = this.form('call', (x) => to.every((p) => x.to.includes(p)) && x.about.includes(about));
    if (!f || to.length > (f.upTo ?? 1)) throw new Error(`Nobody offers a call for ${about} that reaches ${to.join(', ')}.`);
    return this.play(called(f, YOU, HOME, to, about, this.now + days * DAY));
  }

  // ---------------------------------------------------------------- 4. People, bands and wars written by hand

  place(id: PlaceId, more: Partial<Place>): this { Object.assign(this.s.slices.land.places[id]!, more); return this; }
  person(id: PersonId, home: PlaceId, code: Code = 'SLI-NHDC', at: PlaceId = home): this {
    const s = this.s.slices;
    s.court.people[id] = { id, name: id.slice(2), sex: 'f', people: 'n:river', born: -30 * 360 * DAY, dead: null, home, kin: [], code, skill: { command: 3 }, honesty: 3, courage: 3 };
    s.time.bodies[id] = { at, doing: null, paused: null, then: [] };
    s.mind.cards[id] = copy(s.mind.cards[HEAD]!);
    return this;
  }
  /** A called band on foot, fed for twenty days and free until the summer, unless you say otherwise. Its captain comes from where it comes from. */
  band(captain: PersonId, more: Partial<Band> & { code?: Code } = {}): BandId {
    const { code, ...its } = more, from = its.from === undefined ? ACRE : its.from, id: BandId = `b:${captain.slice(2)}`, men = its.men ?? 100;
    if (!this.s.slices.court.people[captain]) this.person(captain, from ?? HOME, code, typeof its.at === 'string' ? its.at : (from ?? HOME));
    this.war.bands[id] = { id, of: OURS, captain, from, men, mounted: false, at: from ?? HOME, homeBy: from ? morning(150) : null, food: 20 * men, unpaid: 0, ...its };
    return id;
  }
  guard(of: PowerId): Band {
    const b = Object.values(this.war.bands).find((x) => x.of === of && x.from === null && x.homeBy === null);
    if (!b) throw new Error(`${of} has no paid guard.`);
    return b;
  }
  /** A war as war.md 1 carries it: the fact, and who said what. `named` is the place it is for. */
  atWar(by: PersonId, aim: Aim, named: PlaceId, to: PersonId[]): FactId {
    const s = this.s.slices, id: FactId = `f:${s.time.seq++}`, seat = by === YOU ? HOME : STAIRS, say = sentence(aim, { about: named, at: seat, by: this.now + DAY });
    const act: Act = { by, verb: 'call', to, venue: 'hall', at: seat, before: [], about: named, say, give: [], want: [], until: this.now + 60 * DAY };
    const seenBy = [by, ...to];
    this.s.facts[id] = { id, at: this.now, where: seat, by, who: to, act, charges: [], cause: [], seenBy, kind: 'war.called', data: null };
    for (const ref of [by, ...to, named, seat] as Ref[]) (this.s.about[ref] ??= []).push(id);
    for (const p of seenBy) (s.court.heard[p] ??= []).push({ fact: id, as: null, from: null, at: this.now, how: 'saw' });
    s.war.calls.push({ fact: id, by, say, answers: Object.fromEntries(to.map((p) => [p, 'full'])) });
    return id;
  }
  /** Somebody begins an act at that minute. */
  puts(at: Minute, act: Act): this {
    const { time } = this.s.slices;
    time.queue.push({ at, lane: 3, began: this.now, tie: 0, seq: time.seq++, what: { due: { at, to: 'rivals', what: 'by-hand', data: null, act } } });
    time.queue.sort((a, b) => a.at - b.at || a.lane - b.lane || a.began - b.began || a.tie - b.tie || a.seq - b.seq);
    return this;
  }
  /** A captain sets out with bands, by the sentence they were given. */
  sends(at: Minute, captain: PersonId, aim: Aim, to: PlaceId, bands: BandId[], more: Partial<Sentence> & { cause?: FactId[] } = {}): this {
    const { cause = [], ...say } = more;
    const told = { ...sentence(aim, { about: to, at: to, means: { bands } }), ...say };
    return this.puts(at, { by: captain, verb: 'go', to: [], venue: 'road', at: to, before: [], about: to, say: told, give: [], want: [], until: null, cause });
  }
}

/** Fills a form for a call with what war.md 1 puts into it, as far as the form has a place for it. */
export function called(f: Form, by: PersonId, seat: PlaceId, to: PersonId[], about: Ref, muster: Minute): Act {
  const aim = f.aims.includes('take') ? 'take' : f.aims[0]!, may = (x: 'at' | 'by'): boolean => f.parts.includes(x);
  const term = f.untils?.find((x) => typeof x === 'number' && x > muster + 5 * DAY) ?? null;
  return {
    by, verb: 'call', to, venue: f.venue, at: f.at, before: [], about, give: [], want: [], until: term,
    say: sentence(aim, { about, at: may('at') ? seat : null, by: may('by') ? muster : null }),
  };
}
/** The first of these kinds to which the causes of a fact lead back. */
export function origin(s: State, f: Fact, ...kinds: FactKind[]): Fact | null {
  const seen = new Set<FactId>(), next: FactId[] = [f.id];
  for (let id = next.shift(); id; id = next.shift()) {
    const x = s.facts[id];
    if (!x || seen.has(id)) continue;
    seen.add(id);
    if (kinds.includes(x.kind)) return x;
    next.push(...x.cause);
  }
  return null;
}

// ------------------------------------------------------------------ 5. Two hosts meet

export interface Troop { men: Int; code?: Code; mounted?: boolean; /** Days of food when they set out. */ days?: Int; homeBy?: Minute }
export type Host = Record<PersonId, Troop>;
/** Left, middle, right, reserve, as in the battle of war.md 14. */
export const OUR_CAPTAINS: Record<Part, PersonId> = { left: 'p:daro', middle: 'p:kolmet', right: 'p:sunnet', reserve: 'p:yessa' };
export const THEIR_CAPTAINS: Record<Part, PersonId> = { left: 'p:haddo', middle: 'p:merrun', right: 'p:tovik', reserve: 'p:bress' };
const host = (names: PersonId[], men: Int[]): Host => Object.fromEntries(names.map((p, i): [PersonId, Troop] => [p, { men: men[i]! }]));
/** He has five men to four, so nothing in war.md 9 lets him avoid it. Four captains a side make three fronts, and two make one. */
export const BIG = { ours: host(Object.values(OUR_CAPTAINS), [250, 260, 250, 240]), theirs: host(Object.values(THEIR_CAPTAINS), [350, 360, 350, 340]) };
export const SMALL = { ours: host(['p:kolmet', 'p:yessa'], [140, 60]), theirs: host(['p:merrun', 'p:bress'], [160, 100]) };

/**
 * Two called hosts march to Red Ford, which is theirs, open, and holds nobody else. They hold it from day 3. Yours sets out to take it and is there on the
 * morning of day 4, you with them unless a test says otherwise. By war.md 5 that is a field on the morning of day 5, because an open place shelters no host.
 */
export function marches({ ours, theirs }: { ours: Host; theirs: Host }, o: Options = {}, youToo = true): Reign {
  const r = new Reign(o);
  r.place(FORD, { wall: 0, kind: 'town', households: 60 }).until(morning(2));
  r.s.slices.court.people[HEAD]!.code = 'SLE-DNHC';
  const both = [[YOU, OURS, ours, ACRE, HOME, 'take'], [HEAD, THEIRS, theirs, STAIRS, STAIRS, 'hold']] as const;
  for (const [by, of, its, from, at, aim] of both) {
    const cause = [r.atWar(by, aim, FORD, Object.keys(its) as PersonId[])];
    for (const [captain, { days = 20, code, ...more }] of Object.entries(its) as [PersonId, Troop][]) {
      const id = r.band(captain, { of, from, at, food: days * more.men, ...(code ? { code } : {}), ...more });
      r.sends(r.now, captain, aim, FORD, [id], { cause });
    }
  }
  r.puts(r.now, { by: HEAD, verb: 'go', to: [], venue: 'road', at: FORD, before: [], about: FORD, say: null, give: [], want: [], until: null });
  if (!youToo) return r;
  r.until(morning(3, 14));
  r.do('go', { at: FORD });
  return r;
}
export const fieldOf = (v: View): FieldScene | null => (v.scene.kind === 'field' ? v.scene : null);
/** Waits through the eve, from 02:00 on by half hours, so that no breath is missed whenever the day begins. The next act is that of the first breath. */
export function dawn(r: Reign): Reign {
  while (r.now < morning(6)) {
    if (fieldOf(r.view)?.phase === 'day') return r;
    const clock = r.now % DAY;
    r.wait(r.now + (clock >= 120 && clock < 720 ? 30 - (r.now % 30) : 240 - ((r.now - 120) % 240)));
  }
  throw new Error(`Both hosts were at Red Ford by day 4, and on day ${Math.floor(r.now / DAY)} there is still no battle by breaths. The scene is "${r.view.scene.kind}".`);
}
const ready = new Map<string, State | Error>();
/** The first breath of that battle, before anybody has done anything. Marching there takes a while, so it happens once, also if it fails. */
export function battle(hosts: { ours: Host; theirs: Host } = BIG, o: Options = {}): Reign {
  const key = `${o.war ? 'toy' : 'package'} ${o.seed ?? 1} ${JSON.stringify(hosts)}`;
  if (!ready.has(key)) try { ready.set(key, dawn(marches(hosts, { ...o, says: {} })).s); } catch (e) { ready.set(key, e as Error); }
  const kept = ready.get(key)!;
  if (kept instanceof Error) throw kept;
  return new Reign(o, copy(kept));
}

// ------------------------------------------------------------------ 6. A battle by breaths

export type Front = Exclude<Part, 'reserve'>;
export const FRONTS: readonly Front[] = ['left', 'middle', 'right'], PARTS_OF_A_LINE: readonly Part[] = [...FRONTS, 'reserve'];
export const FACING: Record<Front, Front> = { left: 'right', middle: 'middle', right: 'left' };
/** Which side of the State is whose. */
export const sideOf = (field: Field, power: PowerId): 0 | 1 => (field.sides[0] === power ? 0 : 1);
export const partOf = (r: Reign, power: PowerId, name: Part): FieldPart => r.war.field!.parts[sideOf(r.war.field!, power)][name];

export interface Stand { men: Int; nerve?: Int; told?: Aim | Sentence; code?: Code; memo?: Partial<FieldPart['memo']>; /** Standing on a bank or slope: 150 (war.md 7). */ ground?: Int }
export interface Lines {
  ours: Partial<Record<Part, Stand>>;
  theirs: Partial<Record<Part, Stand>>;
  /** Where the standards are. The middle, unless you say otherwise. */
  you?: Part; him?: Part | null;
  /** Fronts of yours before which there is water or mud. */
  wet?: Front[];
  /** How many men have room before each front, for a gate or a ford. */
  width?: Int;
}
const FRESH: FieldPart['memo'] = { moves: [], gone: false, fought: false, stood: false, warned: false, tempted: false, asked: false, helpBy: null, backBy: null };
/**
 * Draws both lines anew before the first breath: who stands where, how many, how sure of themselves, and what they were told. A part you leave out has no men.
 * War goes on from there by its own calendar.
 */
export function drawn(r: Reign, lines: Lines): Reign {
  const { field, bands } = r.war, { you = 'middle', him = 'middle' } = lines;
  if (!field) throw new Error('There is no field to draw on.');
  for (const [power, its, captains, standard] of [[OURS, lines.ours, OUR_CAPTAINS, you], [THEIRS, lines.theirs, THEIR_CAPTAINS, him]] as const) {
    const side = field.parts[sideOf(field, power)];
    for (const name of PARTS_OF_A_LINE) {
      const x = its[name], captain = captains[name], id: BandId = `b:${captain.slice(2)}`;
      if (!x) { side[name] = { ...side[name], bands: [], captain: null, men: 0, state: 'spent', memo: { ...FRESH, moves: [] } }; continue; }
      if (!bands[id]) throw new Error(`${captain} is not on this field.`);
      bands[id].men = x.men;
      r.s.slices.court.people[captain]!.code = x.code ?? 'SLI-NHDC';
      const told = typeof x.told === 'object' ? x.told : sentence(x.told ?? 'hold');
      side[name] = { bands: [id], captain, told, nerve: x.nerve ?? 4, ground: x.ground ?? 125, men: x.men, state: 'line', memo: { ...FRESH, stood: name === standard, ...x.memo, moves: [] } };
    }
  }
  // Left, middle and right as the first side of the State has them, and that need not be you.
  const mine = (i: number): Front => (sideOf(field, OURS) === 0 ? FRONTS[i]! : FACING[FRONTS[i]!]);
  field.fronts = field.fronts.map((f, i) => ({ ...f, wet: field.fronts.length === 3 && (lines.wet ?? []).includes(mine(i)), width: lines.width ?? null, met: 0 }));
  field.quiet = 0;
  field.riders = [4, 4];
  field.standards = [{ who: YOU, part: you }, ...(him ? [{ who: HEAD, part: him }] : [])];
  return r;
}

/** One act of yours in one breath: 'stand', or 'ride left', or 'loose right'. A rider carries the word to hold, unless you give him another. */
export type Word = 'stand' | 'break-off' | `${'ride' | 'loose' | 'send-rider'} ${Part}`;
export const does = (r: Reign, word: Word, aim: Aim = 'hold'): Fact[] => {
  const [verb, to] = word.split(' ') as [Verb, Part?];
  if (!to || verb !== 'send-rider') return r.do(verb, to ? { about: `x:${to}` } : {});
  // A form may name the captain he rides to, as the canned View does, or only the part.
  const { captain } = partOf(r, OURS, to), named = captain !== null && r.form(verb, (f) => f.to.includes(captain)) !== undefined;
  return r.do(verb, { ...(named ? { to: [captain] } : { about: `x:${to}` }), say: sentence(aim) });
};
export interface Day {
  /** After each breath, the first first: nerve of whoever began the day on the left, in the middle and on the right, or "gone", yours before theirs. */
  rows: string[];
  facts: Fact[];
  /** `field.won` and `field.lost`, also if they are made only when the hour after has shown who is missing. */
  ends: Fact[];
  /** Who holds the field, or null. */
  won: PowerId | null;
  breaths: Int;
}
/** Who won, as this day or the hour after it says, also if you were led away before it was over. It looks ahead in a copy, so the hour after is still to come. */
function ending(r: Reign, day: Fact[]): Fact[] {
  const found = made(day, 'field.won', 'field.lost');
  let s = found.length > 0 ? r.s : copy(r.s);
  for (let i = 0; i < 16 && found.length === 0 && s.slices.war.field; i++) {
    const v = r.k.view(s, YOU), from = s.slices.time.seq, f = v.can.find((x) => x.verb === 'wait');
    if (!f) break;
    s = r.k.play(s, { by: YOU, verb: 'wait', to: [], venue: f.venue, at: f.at, before: [], about: null, say: null, give: [], want: [], until: v.now + 30 }).state;
    found.push(...made(since(s, from), 'field.won', 'field.lost'));
  }
  return found;
}
/**
 * By the captain who began the day there, as the tables of war.md 14 have it, because somebody else may stand in their place by now. War.md 8 lets a reserve join
 * before both leaders choose. So whoever comes may be seen there as soon as a breath is over, or only within the next one, and both keep to the plan.
 */
export const nerves = (field: Field): string => ([OURS, THEIRS] as const).map((power) => {
  const parts = Object.values(field.parts[sideOf(field, power)]), captains = power === OURS ? OUR_CAPTAINS : THEIR_CAPTAINS;
  const fronts: readonly Front[] = field.fronts.length === 1 ? ['middle'] : power === OURS ? FRONTS : ['right', 'middle', 'left'];
  return fronts.map((x) => String(parts.find((p) => p.captain === captains[x] && (p.state === 'line' || p.state === 'away'))?.nerve ?? 'gone')).join(' ');
}).join(' | ');
export const isDay = (r: Reign): boolean => fieldOf(r.view)?.phase === 'day';
/** War.md 11: the part in which you stood has just run. In the breath that is yours you ride to whoever still stands, or off the field. */
const rides = (r: Reign): Word | null => {
  const at = r.form('stand')?.about[0]?.slice(2), to = r.form('ride')?.about[0];
  return to && fieldOf(r.view)!.see.some((x) => x.part === at && x.side === 'ours' && x.stance === 'running') ? `ride ${to.slice(2) as Part}` : null;
};
/** Fights until the day is over. `choose` is asked before every breath, the first is 1. */
export function fight(r: Reign, choose: (breath: Int, r: Reign) => Word, each: (breath: Int, facts: Fact[]) => void = () => undefined): Day {
  const facts: Fact[] = [], rows: string[] = [];
  for (let n = 1; isDay(r); n++) {
    const now = does(r, rides(r) ?? choose(n, r));
    facts.push(...now);
    if (n > 12) throw new Error('The day does not end.');
    // The day was over already, and only you had still to choose.
    if (made(now, 'field.breath').length === 0) continue;
    if (n > 10) throw new Error('A day has ten breaths, and this is the eleventh.');
    rows.push(r.war.field ? nerves(r.war.field) : 'over');
    each(n, now);
  }
  const ends = ending(r, facts);
  return { rows, facts, ends, won: made(ends, 'field.won')[0]?.data.of ?? null, breaths: rows.length };
}
/** The acts of a list, one for each breath, and `stand` after the last. */
export const by = (...words: Word[]) => (breath: Int): Word => words[breath - 1] ?? 'stand';

/** Kolmet's one clause at Sarn Ford. */
export const CALM = sentence('hold', { doNot: { aim: 'chase', about: null } });
/** The battle that war.md 14 tells. Kolmet keeps the middle on a bank. Haddo has to come through a soft meadow. */
export const sarnFord = (kolmet: Sentence = CALM): Lines => ({
  ours: {
    left: { men: 280, nerve: 3, code: 'SEE-CDHN' }, middle: { men: 340, nerve: 4, code: 'LSE-NHDC', ground: 150, told: kolmet },
    right: { men: 220, nerve: 4, code: 'SLI-NHDC' }, reserve: { men: 200, nerve: 3, code: 'SLE-DNHC' },
  },
  theirs: {
    right: { men: 280, nerve: 3, code: 'LIE-NHDC', told: 'take' }, middle: { men: 420, nerve: 3, code: 'LSE-DNHC', told: 'take' },
    left: { men: 300, nerve: 4, code: 'LIE-CDHN', told: 'take' }, reserve: { men: 200, nerve: 3, code: 'SEE-DCHN' },
  },
  wet: ['right'],
});

// ------------------------------------------------------------------ 7. Fields by the dice

export type Rolls = ReturnType<typeof dice>;
/** Any type, and any order of the four letters. */
export function anyCode(d: Rolls, ...key: string[]): Code {
  const from = [...LETTERS];
  let letters = '';
  while (from.length > 0) letters += from.splice(d.int(0, from.length - 1, ...key, String(from.length)), 1)[0]!;
  return `${d.pick(TYPES, ...key, 'type')}-${letters}`;
}
/** So many men in any plan: how they are divided, who leads them, how sure they are, a bank for one part in four, and whether they were told to go forward. */
export function anyPlan(d: Rolls, men: Int, whose: string, parts: readonly Part[] = PARTS_OF_A_LINE): Lines['ours'] {
  const shares = parts.map((x) => d.int(3, 8, whose, x, 'share')), all = shares.reduce((a, b) => a + b, 0);
  return Object.fromEntries(parts.map((x, i): [Part, Stand] => [x, {
    men: Math.floor((men * shares[i]!) / all), nerve: d.pick([2, 3, 3, 4, 4, 5], whose, x, 'nerve'), code: anyCode(d, whose, x),
    ground: x !== 'reserve' && d.chance(250, whose, x, 'bank') ? 150 : 125, told: d.chance(500, whose, x, 'told') ? 'take' : 'hold',
  }]));
}
/** What war.md 9 gives a leader who is not you: help goes where a part is gone, then to the most shaken that has fought (nerve 2 or less), then round a side. */
export function wouldLoose(field: Field, side: 0 | 1): Front | null {
  const mine = field.parts[side], one = field.fronts.length === 1, own: readonly Front[] = one ? ['middle'] : ['middle', 'left', 'right'];
  if (mine.reserve.state !== 'line') return null;
  const low = own.filter((x) => mine[x].state === 'line' && mine[x].memo.fought && mine[x].nerve <= 2).sort((a, b) => mine[a].nerve - mine[b].nerve)[0];
  return own.find((x) => ['broken', 'off'].includes(mine[x].state)) ?? low ?? (one && field.parts[side === 0 ? 1 : 0].reserve.state === 'spent' ? 'left' : null);
}
/** You lead like them, so that a field is even in everything but its men and its plans. */
export function likeThem(): (breath: Int, r: Reign) => Word {
  let sent = false;
  return (_breath, r) => {
    const to = sent ? null : wouldLoose(r.war.field!, sideOf(r.war.field!, OURS));
    sent ||= to !== null;
    return to ? `loose ${to}` : 'stand';
  };
}
