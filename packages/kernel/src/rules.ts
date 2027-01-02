/** The parts, once they know each other. Everything that is the same for all campaigns played with them. */
import type {
  Act, AnswersAim, AnswersVerb, Content, Ctx, Due, Fact, Form, Heard, Kit, Outcome, Parts, PersonId, Services, SliceName, State, System, Systems, Verb, View,
} from '@holds/contracts';
import { diceOf } from './dice.ts';
import { guard } from './guard.ts';
import { time } from './time.ts';
import { glance } from './view.ts';

type Ctxs = { [K in SliceName]: Ctx<K> };
/** One system without its type parameter. Built once for each, so the types are checked here and nowhere else has to forget them. */
export interface Part {
  name: SliceName;
  due(d: Due, c: Ctxs): Outcome<SliceName>;
  hear(f: Fact, c: Ctxs): Outcome<SliceName>;
  news(who: PersonId, h: Heard, c: Ctxs): Outcome<SliceName> | null;
  see(who: PersonId, c: Ctxs): Partial<View>;
  can(who: PersonId, c: Ctxs): Form[];
  /** Null if this system does not answer for the verb, or for the aim. */
  act(a: Act, c: Ctxs): Outcome<SliceName> | null;
  aim(a: Act, c: Ctxs): Outcome<SliceName> | null;
  letter(a: Act, c: Ctxs): Outcome<SliceName> | null;
}
export interface Rules {
  sys: Systems;
  content: Content;
  ask: Services;
  /** In the order in which they hear: time, court, mind, land, war, rivals, affairs, chronicle, voice. */
  each: Part[];
  ctxOf(s: State): Ctxs;
}
export const HEARS: readonly SliceName[] = ['time', 'court', 'mind', 'land', 'war', 'rivals', 'affairs', 'chronicle', 'voice'];
export const DEALS: readonly SliceName[] = ['land', 'rivals', 'war', 'court', 'mind', 'affairs', 'chronicle', 'voice', 'time'];

/** `silent`: Voice finds no words. A player who reads none saves half the time, and the same things happen. */
export function rulesOf(content: Content, parts: Parts, watched: boolean, silent = false): Rules {
  const knobs = new Map(content.knobs.map((k) => [k.id, k.value]));
  const tune = (id: string): number => {
    const value = knobs.get(id);
    if (value === undefined) throw new Error(`No knob is called "${id}". Knobs stand in tuning/<team>.json.`);
    return value;
  };
  // The parts are made one after the other, and each may keep `kit.ask`. It is filled when all of them exist, so nobody may use it while being made.
  const ask = {} as Services;
  const kit: Kit = { ask, content, tune };
  const court = parts.court(kit), mind = parts.mind(kit), land = parts.land(kit), war = parts.war(kit), rivals = parts.rivals(kit), voice = parts.voice(kit);
  Object.assign(ask, { court: court.api, mind: mind.api, land: land.api, war: war.api, voice: silent ? { ...voice.api, text: () => '' } : voice.api, ...(rivals.api ? { rivals: rivals.api } : {}) } satisfies Services);
  const sys: Systems = {
    time: time(), court: court.system, mind: mind.system, land: land.system, war: war.system, rivals: rivals.system,
    affairs: parts.affairs(kit).system, chronicle: parts.chronicle(kit).system, voice: voice.system,
  };
  const only = new Map(HEARS.map((k) => [k, watched ? guard(k) : <T extends object>(x: T): T => x]));
  const each = HEARS.map((k) => partOf(sys[k] as System<SliceName>, k, watched ? only.get(k)! : null));

  const known = new WeakMap<State, Ctxs>();
  const ctxOf = (s: State): Ctxs => {
    const old = known.get(s);
    if (old) return old;
    const dice = diceOf(s.seed);
    const ctx = <K extends SliceName>(k: K): Ctx<K> => ({
      s: only.get(k)!(s), get mine() { return s.slices[k]; }, ask, dice, content, tune, view: (who) => only.get(k)!(glance(rules, s, who)),
    });
    const all: Ctxs = {
      time: ctx('time'), court: ctx('court'), mind: ctx('mind'), land: ctx('land'), war: ctx('war'), rivals: ctx('rivals'), affairs: ctx('affairs'),
      chronicle: ctx('chronicle'), voice: ctx('voice'),
    };
    known.set(s, all);
    return all;
  };
  const rules: Rules = { sys, content, ask, each, ctxOf };
  return rules;
}

/** `only`: for tests. What comes in is for reading, and whoever is only asked may not even change what is theirs. */
function partOf<K extends SliceName>(system: System<K>, name: K, only: (<T extends object>(x: T) => T) | null): Part {
  type Verbs = Partial<Record<Verb, (a: Act, c: Ctx<K>) => Outcome<K>>>;
  const verbs = (system.act ?? {}) as Partial<Record<AnswersVerb[K], unknown>> as Verbs;
  const aims = (system.aim ?? {}) as Partial<Record<AnswersAim[K], unknown>> as Partial<Record<string, (a: Act, c: Ctx<K>) => Outcome<K>>>;
  const mine = (c: Ctxs): Ctx<K> => c[name], read = <T extends object>(x: T): T => (only ? only(x) : x);
  const asked = (c: Ctxs): Ctx<K> => (only ? { ...mine(c), mine: only(c[name].mine) } : mine(c));
  const wide = (o: Outcome<K> | undefined): Outcome<SliceName> | null => (o as Outcome<SliceName> | undefined) ?? null;
  return {
    name,
    due: (d, c) => wide(system.due(read(d), mine(c)))!,
    hear: (f, c) => wide(system.hear(read(f), mine(c)))!,
    news: (who, h, c) => wide(system.news?.(who, read(h), mine(c))),
    see: (who, c) => system.see?.(who, asked(c)) ?? {},
    can: (who, c) => system.can?.(who, asked(c)) ?? [],
    act: (a, c) => wide(verbs[a.verb]?.(read(a), mine(c))),
    aim: (a, c) => wide(a.say ? aims[a.say.aim]?.(read(a), mine(c)) : undefined),
    letter: (a, c) => wide(system.letter?.(read(a), mine(c))),
  };
}
