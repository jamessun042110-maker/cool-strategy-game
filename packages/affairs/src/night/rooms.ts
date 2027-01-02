/**
 * Every room of the first night, with everything one can do there. A row is a button: real words, a real act, and what comes of it. What people answer is
 * decided by who they are (`MindApi.decide`), and nothing here says how anybody feels.
 */
import type { Act, Goal, LineKey, PersonId, Ref } from '@holds/contracts';
import { act, type C } from '../look.ts';
import { add, get, goal, is, KIND, listed, matter, type Night, put, speak, spot, type Thing } from './keep.ts';
import type { Role } from './who.ts';

export type Room =
  | 'ten' | 'two' | 'chief' | 'chief.aside' | 'herder' | 'families' | 'captain.aside' | 'elder.aside' | 'spy'
  | 'late.mother' | 'late.brother' | 'late.friend' | 'late.chief' | 'late.captain' | 'riders' | 'cousin.aside' | 'asked' | 'visitor';
export interface Row {
  id: string; act: Act; says: LineKey; follows: LineKey | null;
  /** Whom a slot {who} names, if it is not whoever is spoken to. */
  who?: PersonId;
  /** They have to agree to it. Without this it is done as soon as it is said. */
  needs?: true;
  /** Nobody asks for a price here: the answer is yes or no. */
  plain?: true;
  /** What is so from then on, once it is agreed or done. */
  then?: (n: Night) => void;
  /** What they say to it and what has happened: `answer` and `came`, with `.yes`, `.no` or `.asks` behind them. Missing: nothing is said. */
  line?: LineKey;
  /** Instead of `.yes`. */
  yes?: string;
}

/** Where the leader is and with whom. Everything else follows from that. */
export function roomOf(n: Night): Room | null {
  const m = n.c.mine.meeting, { now } = n.c.s.slices.time, { R } = n;
  if (now >= n.opens + 24 * 60) return null;
  if (!m) return now < n.two ? 'ten' : now < n.dawn ? 'two' : null;
  const only = m.who.length === 1 ? m.who[0] : null, hall = m.venue === 'hall';
  if (now < n.two) {
    if (m.at === spot(n, 'herder')) return only === R.herder ? 'herder' : only === R.chief ? (hall ? 'chief' : 'chief.aside') : null;
    if (m.at === spot(n, 'families')) return hall ? 'families' : only === R.captain ? 'captain.aside' : only === R.elder ? 'elder.aside' : only === R.spy ? 'spy' : null;
    return null;
  }
  if (now < n.dawn) { const late = (['mother', 'brother', 'friend', 'chief', 'captain'] as const).find((r) => only === R[r]); return late ? `late.${late}` : null; }
  if (get(n, 'visitor') !== null) return 'visitor';
  if (only === R.mother && get(n, 'asked') !== null) return 'asked';
  return m.who.includes(R.cousin) ? (hall ? 'riders' : 'cousin.aside') : null;
}

// ------------------------------------------------------------------ questions

const QUESTIONS: Partial<Record<Room, readonly [Role, readonly string[]][]>> = {
  ten: [['lamp', ['herder', 'chief', 'captain', 'cousin', 'other']]],
  chief: [['chief', ['shooting', 'horses', 'herder', 'other']]], 'chief.aside': [['chief', ['horses', 'shooting', 'other']]], herder: [['herder', ['shooting', 'horses', 'daughter']]],
  families: [['captain', ['families', 'spy', 'riders']], ['elder', ['why', 'other', 'riders']]], 'captain.aside': [['captain', ['spy', 'families']]], 'elder.aside': [['elder', ['spy']]], spy: [['spy', ['chief', 'guards']]],
  'late.mother': [['mother', ['other', 'herder', 'families', 'cousin']]], 'late.brother': [['brother', ['riders', 'other']]], 'late.friend': [['friend', ['cousin', 'herder', 'chief']]],
  riders: [['cousin', ['other', 'horses', 'families']]], 'cousin.aside': [['cousin', ['brother', 'other']]],
};
/** What a question is about, as the rules see it. Within one room no two questions are about the same thing. */
function about(n: Night, what: string): Ref | null {
  const { R } = n, one: Partial<Record<string, Ref>> = { herder: R.herder, chief: R.chief, captain: R.captain, cousin: R.cousin, other: R.other, spy: R.spy, daughter: R.child, guards: R.captain, horses: 's:silver' };
  const thing: Record<string, Thing> = { shooting: 'herder', brother: 'herder', families: 'families', why: 'families', riders: 'riders' };
  return one[what] ?? matter(n, thing[what] ?? 'herder')?.id ?? null;
}
export const isQuestion = (r: Row): boolean => r.id.startsWith('ask.');
function questions(n: Night, room: Room): Row[] {
  const aside = room.endsWith('.aside') ? 'aside.' : '';
  return (QUESTIONS[room] ?? []).flatMap(([role, list]) => list.flatMap((what) => {
    const key = `${aside}${role}.${what}`, on = about(n, what);
    if (!on || listed(n, 'heard').includes(key) || (what === 'families' && room === 'riders' && !is(n, 'families', 'in', 'watched'))) return [];
    return [{ id: `ask.${key}`, act: speak(n, 'ask', n.R[role], { about: on }), says: `night.ask.${key}`, follows: null, line: `night.asked.${key}`, then: (x: Night) => add(x, 'heard', key) }];
  }));
}

// ------------------------------------------------------------------ rows

const HERDER = `${KIND}.herder`, FAMILIES = `${KIND}.families`, RIDERS = `${KIND}.riders`;
const see = (n: Night, thing: Thing | null, to: PersonId[], venue: 'hall' | 'table', on: Ref | null = null): Act => act({ by: n.me, verb: 'see', to, at: thing ? spot(n, thing) : n.seat, venue, about: on });
const wait = (n: Night, until: number | null): Act => act({ by: n.me, verb: 'wait', at: atNow(n.c), venue: 'hall', until });
/** Where the clock thinks they are, because waiting is done there. */
const atNow = (c: C) => { const at = c.s.slices.time.bodies[c.s.slices.court.leader]?.at; return typeof at === 'string' ? (at.includes('/') ? (at.slice(0, at.indexOf('/')) as typeof at) : at) : (at?.road[1] ?? 'l:nowhere'); };
const alone = (n: Night, thing: Thing | null, role: Role, follows: LineKey = 'night.ask.alone.then'): Row => ({ id: `alone.${role}`, act: see(n, thing, [n.R[role]], 'table'), says: 'night.ask.alone', follows, who: n.R[role] });
const back = (n: Night, thing: Thing, to: PersonId[]): Row => ({ id: 'back', act: see(n, thing, to, 'hall'), says: 'night.ask.back', follows: 'night.ask.back.then' });
const leave = (n: Night, by: Role | null): Row => ({ id: 'leave', act: wait(n, null), says: by ? 'night.do.leave' : 'night.do.leave.done', follows: by ? 'night.do.leave.then' : null, ...(by ? { who: n.R[by] } : {}) });
const set = (word: string, value: string) => (n: Night): void => put(n, word, value);

const atOnce = ({ needs: _, ...r }: Row): Row => r;
const settled = (n: Night, thing: 'herder' | 'families'): boolean => get(n, thing) !== null;
const refused = (n: Night, id: string): boolean => listed(n, 'no').includes(id);
/** Whoever has said no is not asked for the same thing again that night. */
const still = (n: Night, rows: Row[]): Row[] => rows.filter((r) => !refused(n, r.id));

function aboutHerder(n: Night): Row[] {
  const { R, seat } = n, ask = (want: Goal[]): Act => speak(n, 'ask', R.chief, { about: R.herder, want }), row = (id: string, want: Goal[], then: (n: Night) => void): Row => ({ id: `herder.${id}`, act: ask(want), says: `${HERDER}.do.${id}`, follows: `${HERDER}.do.${id}.then`, needs: true, line: `${HERDER}.#.${id}`, then });
  return settled(n, 'herder') ? [] : still(n, [
    row('keep', [goal('stays', R.herder, seat)], set('herder', 'yours')), row('free', [goal('returns', R.herder, seat)], set('herder', 'free')),
    // This is what the chief wanted all along, so nobody has to agree to anything.
    atOnce(row('give', [goal('gets', R.cousin, R.herder)], (x) => { put(x, 'herder', 'theirs'); put(x, 'given', '1'); })),
  ]);
}
function aboutFamilies(n: Night): Row[] {
  const { R, seat } = n, stays = goal('stays', R.elder, seat);
  const row = (id: string, want: Goal[]): Row => ({ id: `families.${id}`, act: speak(n, 'ask', R.captain, { about: R.elder, want }), says: `${FAMILIES}.do.${id}`, follows: `${FAMILIES}.do.${id}.then`, needs: true, line: `${FAMILIES}.#.${id}`, then: set('families', id) });
  return settled(n, 'families') ? [] : still(n, [row('in', [stays]), row('watched', [stays, goal('learns', R.captain, R.elder)]), { ...row('away', [goal('is-away', R.elder, seat)]), plain: true }]);
}
/** They want something for it. Nothing else is on the table until that is answered. */
function price(n: Night): Row[] {
  const [id, what] = [get(n, 'price'), get(n, 'asks')];
  if (!id || !what) return [];
  const { R } = n, role = what.split('.')[0] as Role, who = R[role], thing = id.split('.')[0] as Thing, give = goalOf(n, what);
  return [
    { id: 'price.yes', act: speak(n, 'promise', who, { about: R.herder, give: [give] }), says: 'night.do.asks.yes', follows: 'night.do.asks.yes.then' },
    { id: 'price.no', act: speak(n, 'refuse', who, { about: R.herder }), says: 'night.do.asks.no', follows: `night.do.asks.no.then.${thing}` },
  ];
}
/** What somebody asks for, as a promise that can be kept or broken later. */
function goalOf(n: Night, what: string): Goal {
  const { R } = n;
  const all: Record<string, Goal> = {
    'chief.horses': goal('is-asked', R.herder, 's:silver', { not: true }), 'chief.judge': goal('holds', R.chief, `j:judge@${n.seat}`),
    'captain.tent': goal('holds', R.captain, `j:watch_captain@${n.seat}`), 'captain.men': goal('gets', R.captain, 's:hands', { n: 10 }),
    'cousin.families': goal('gets', R.cousin, R.elder), 'cousin.horses': goal('gets', R.cousin, 's:silver', { n: 9 }), 'cousin.horses-now': goal('gets', R.cousin, 's:silver', { n: 9 }),
    'cousin.herder-away': goal('is-away', R.herder, n.seat), 'cousin.herder-tied': goal('stays', R.herder, n.seat),
  };
  return all[what] ?? goal('is-asked', R[what.split('.')[0] as Role], null);
}

const CAME_FOR = ['one-khan', 'father', 'hunger', 'border', 'steppe', 'later'] as const;
function cameFor(n: Night, id: (typeof CAME_FOR)[number]): Act {
  const { R, me, seat } = n, of = Object.values(n.c.s.slices.rivals.powers), other = of.find((w) => w.head === R.other)?.id ?? 'w:jadaran', foe = of.find((w) => w.id === 'w:tatar')?.id ?? other;
  const give: Record<(typeof CAME_FOR)[number], Goal> = {
    'one-khan': goal('holds', me, other), father: goal('loses', foe, of.find((w) => w.id === foe)?.seat ?? seat), hunger: goal('gets', seat, 's:grain'), border: goal('stays', me, seat), steppe: goal('gets', me, 'h:emperor'), later: goal('is-asked', me, null),
  };
  const to = R.mother, on = 'f:what-for' as const;
  return id === 'later' ? speak(n, 'refuse', to, { about: on }) : speak(n, 'promise', to, { about: on, give: [give[id]] });
}

/** Everything one can do in this room, the decisions first, then whom to speak to alone, then the questions, and last how to leave. */
export function rowsOf(n: Night, room: Room): Row[] {
  const { R } = n, sent = get(n, 'sent'), lamp = matter(n, 'riders'), q = questions(n, room), paid = price(n);
  if (paid.length > 0) return paid;
  switch (room) {
    case 'ten': {
      const go = (thing: 'herder' | 'families', to: PersonId[]): Row[] => (sent === thing ? [] : [{ id: `go.${thing}`, act: see(n, thing, to, 'hall', matter(n, thing)?.id ?? null), says: `night.do.go.${thing}`, follows: `night.do.go.${thing}.then` }]);
      const send = (thing: Thing): Row => ({ id: `send.${thing}`, act: speak(n, 'ask', R.lamp, { about: matter(n, thing)?.id ?? null, want: [goal('comes', R.lamp, spot(n, thing))], venue: 'table', at: n.seat }), says: `night.do.send.${thing}`, follows: thing === 'riders' ? 'night.do.send.riders.then' : 'night.do.send.then', line: `night.sent.${thing}`, then: set('sent', thing) });
      // Whoever is still without an answer, and without anybody on the way there, decides it alone.
      const stay = (): Row => {
        const left = (['herder', 'families'] as const).filter((x) => x !== sent && !settled(n, x)), [first] = left;
        return { id: 'stay', act: wait(n, n.two), says: 'night.do.stay', follows: left.length === 2 ? 'night.do.stay.then' : first ? 'night.do.leave.then' : 'night.do.leave.then.alone', ...(left.length === 1 ? { who: first === 'herder' ? R.chief : R.captain } : {}) };
      };
      return !lamp ? [] : [...go('herder', [R.chief]), ...go('families', [R.captain, R.elder]), ...(sent ? [] : [send('herder'), send('families'), send('riders')]), stay(), ...q];
    }
    case 'chief': return [...aboutHerder(n), alone(n, 'herder', 'chief'), alone(n, 'herder', 'herder'), ...q, leave(n, settled(n, 'herder') ? null : 'chief')];
    case 'chief.aside': {
      const knows = get(n, 'horses') !== null, secret: Row = { id: 'secret', act: speak(n, 'promise', R.chief, { about: R.herder, give: [goal('learns', R.herder, R.chief, { not: true })] }), says: `${HERDER}.do.secret`, follows: `${HERDER}.do.secret.then`, line: `${HERDER}.#.secret`, then: (x) => { put(x, 'horses', 'secret'); if (!settled(x, 'herder')) put(x, 'herder', 'yours'); } };
      const open: Row = { id: 'open', act: speak(n, 'ask', R.chief, { about: R.herder, want: [goal('pays', R.chief, 's:silver')] }), says: `${HERDER}.do.open`, follows: `${HERDER}.do.open.then`, needs: true, plain: true, line: `${HERDER}.#.open`, then: set('horses', 'open') };
      return [...(knows || refused(n, 'open') ? [] : [secret, open]), back(n, 'herder', [R.chief]), ...q];
    }
    case 'herder': {
      const mute = get(n, 'word') !== null || is(n, 'herder', 'free', 'theirs');
      const protect: Row = { id: 'protect', act: speak(n, 'promise', R.herder, { about: R.herder, give: [goal('gets', R.cousin, R.herder, { not: true })] }), says: `${HERDER}.do.protect`, follows: `${HERDER}.do.protect.then`, line: `${HERDER}.#.protect`, then: set('word', 'protect'), ...(settled(n, 'herder') ? {} : { yes: '.yet' }) };
      const tell: Row = { id: 'tell-him', act: speak(n, 'tell', R.herder, { about: R.herder, claims: goal('gets', R.cousin, R.herder) }), says: `${HERDER}.do.tell-him`, follows: `${HERDER}.do.tell-him.then`, line: `${HERDER}.#.tell-him`, then: set('word', 'told') };
      return [...(mute ? [] : [protect, tell]), back(n, 'herder', [R.chief]), ...q];
    }
    case 'families': return [...aboutFamilies(n), alone(n, 'families', 'captain'), alone(n, 'families', 'elder'), ...q, leave(n, settled(n, 'families') ? null : 'captain')];
    case 'captain.aside': return [...aboutFamilies(n), back(n, 'families', [R.captain, R.elder]), ...q];
    case 'elder.aside': {
      const known = get(n, 'spy') !== null;
      const spare: Row = { id: 'spare', act: speak(n, 'promise', R.elder, { about: R.spy, give: [goal('is-shamed', R.spy, null, { not: true })] }), says: `${FAMILIES}.do.spare`, follows: `${FAMILIES}.do.spare.then`, line: `${FAMILIES}.#.spare`, then: set('spy', 'spare') };
      const judge: Row = { id: 'judge', act: speak(n, 'tell', R.elder, { about: R.spy, claims: goal('is-asked', R.spy, null) }), says: `${FAMILIES}.do.judge`, follows: `${FAMILIES}.do.judge.then`, line: `${FAMILIES}.#.judge`, then: set('spy', 'judge') };
      return [...(known ? [alone(n, 'families', 'spy')] : [spare, judge]), back(n, 'families', [R.captain, R.elder]), ...q];
    }
    case 'spy': {
      const stays: Row = { id: 'stays', act: speak(n, 'promise', R.spy, { about: R.spy, give: [goal('stays', R.spy, n.seat)] }), says: `${FAMILIES}.do.stays`, follows: `${FAMILIES}.do.stays.then`, line: `${FAMILIES}.#.stays`, then: set('count', 'stays') };
      const wrong: Row = { id: 'false', act: speak(n, 'order', R.spy, { about: R.spy }), says: `${FAMILIES}.do.false`, follows: `${FAMILIES}.do.false.then`, line: `${FAMILIES}.#.false`, then: set('count', 'false') };
      return [...(get(n, 'count') !== null ? [] : [stays, wrong]), back(n, 'families', [R.captain, R.elder]), ...q];
    }
    case 'two': {
      const talk = (role: Role): Row => ({ id: `talk.${role}`, act: see(n, null, [R[role]], 'table', R[role]), says: `night.do.talk.${role}`, follows: `night.do.talk.${role}.then` });
      return [...(settled(n, 'families') ? [] : [talk('captain')]), talk('mother'), talk('brother'), talk('friend'), talk('chief'), { id: 'sleep', act: wait(n, n.dawn), says: 'night.do.sleep', follows: 'night.do.sleep.then' }];
    }
    case 'late.mother': case 'late.friend': return [...q, leave(n, null)];
    case 'late.captain': return [...aboutFamilies(n), leave(n, settled(n, 'families') ? null : 'captain')];
    case 'late.brother': {
      const yes: Row = { id: 'archers', act: speak(n, 'promise', R.brother, { about: R.brother, give: [goal('gets', R.brother, 's:hands', { n: 30 })] }), says: 'night.late.brother.do.yes', follows: 'night.late.brother.do.yes.then', line: 'night.late.brother.#', then: set('brother', 'archers') };
      const no: Row = { id: 'archers.no', act: speak(n, 'refuse', R.brother, { about: R.brother }), says: 'night.late.brother.do.no', follows: 'night.late.brother.do.no.then', line: 'night.late.brother.#', yes: '.no', then: set('brother', 'alone') };
      return [...(get(n, 'brother') !== null ? [] : [yes, no]), ...q, leave(n, null)];
    }
    case 'late.chief': {
      const theirs = is(n, 'herder', 'theirs') ? '.theirs' : '';
      const yes: Row = { id: 'hundred', act: speak(n, 'promise', R.chief, { about: R.herder, give: [goal('gets', R.cousin, R.herder)] }), says: `night.late.chief.do.yes${theirs}`, follows: `night.late.chief.do.yes${theirs}.then`, line: 'night.late.chief.#', yes: theirs ? '.yes.theirs' : '.yes', then: set('chief', 'hundred') };
      const no: Row = { id: 'hundred.no', act: speak(n, 'refuse', R.chief, { about: R.herder }), says: 'night.late.chief.do.no', follows: 'night.late.chief.do.no.then', line: 'night.late.chief.#', yes: '.no', then: set('chief', 'home') };
      return [...(get(n, 'chief') !== null ? [] : [yes, no]), leave(n, null)];
    }
    case 'riders': case 'cousin.aside': return atDawn(n, room, q);
    case 'asked': return get(n, 'asked') !== 'now' ? [leave(n, null)] : CAME_FOR.map((id) => ({ id: `came-for.${id}`, act: cameFor(n, id), says: `night.came-for.${id}`, follows: `night.came-for.${id}.then`, line: `night.came-for.${id}.#`, yes: '', then: set('asked', id) }));
    case 'visitor': return [leave(n, null)];
  }
}
function atDawn(n: Night, room: 'riders' | 'cousin.aside', q: Row[]): Row[] {
  const { R, seat } = n, theirs = is(n, 'herder', 'theirs'), side = theirs ? '.theirs' : '', kept = is(n, 'families', 'in', 'watched'), hall = room === 'riders';
  const offer = (id: string, give: Goal[]): Row => ({ id: `riders.${id}`, act: speak(n, 'offer', R.cousin, { about: R.herder, give, want: [goal('stays', R.herder, seat)] }), says: `${RIDERS}.do.${id}`, follows: `${RIDERS}.do.${id}.then`, needs: true, line: `${RIDERS}.#.${id}`, then: set('riders', id) });
  if (get(n, 'riders') === null) {
    const give: Row = { id: 'riders.give', act: speak(n, 'promise', R.cousin, { about: R.herder, give: [goal('gets', R.cousin, R.herder)] }), says: `${RIDERS}.do.give${side}`, follows: `${RIDERS}.do.give.then`, line: `${RIDERS}.#.give`, then: set('riders', 'give') };
    const no: Row = { id: 'riders.no', act: speak(n, 'refuse', R.cousin, { about: R.herder }), says: `${RIDERS}.do.no${side}`, follows: `${RIDERS}.do.no${side}.then`, line: `${RIDERS}.#.no`, yes: theirs ? '.theirs' : '.yes', then: set('riders', 'no') };
    const offers = still(n, [offer('horses', [goal('gets', R.cousin, 's:silver', { n: 9 })]), offer('judged', [goal('is-asked', R.herder, seat)])]);
    return hall ? [give, ...offers, no, alone(n, null, 'cousin', 'night.ask.alone.cousin.then'), ...q] : [...offers, { ...back(n, 'riders', [R.cousin]), act: see(n, null, [R.cousin], 'hall') }, ...q];
  }
  if (kept && get(n, 'returned') === null) {
    const give: Row = { id: 'families.back', act: speak(n, 'promise', R.cousin, { about: R.elder, give: [goal('gets', R.cousin, R.elder)] }), says: `${RIDERS}.do.families.give`, follows: `${RIDERS}.do.families.give.then`, line: `${RIDERS}.#.families.give`, yes: '', then: set('returned', 'yes') };
    const no: Row = { id: 'families.stay', act: speak(n, 'refuse', R.cousin, { about: R.elder }), says: `${RIDERS}.do.families.no`, follows: `${RIDERS}.do.families.no.then`, line: `${RIDERS}.#.families.no`, yes: '', then: set('returned', 'no') };
    return [give, no];
  }
  return [leave(n, null)];
}
