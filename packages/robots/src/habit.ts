/** A fixed player is one habit. Whatever the habit has nothing to say about, somebody sensible and without ideas takes care of. */
import type { Act, Aim, PersonId, Ref } from '@holds/contracts';
import { Look, Memory, type Never } from './look.ts';
import type { Player, Robot } from './player.ts';

/** Null: this is not its business now. */
export type Habit = (l: Look) => Act | null;

/** Hears whoever comes, asks them one thing, fills an empty post, shares out before the harvest if the store can bear it, and goes home. It starts nothing. */
export const DUTIES = {
  /** One question to each of them, about what brought them here if there is a word for it, and then they may go. */
  talk: (l: Look): Act | null => {
    if (!l.talk) return null;
    const who = l.talk.who.find((p) => !l.mem.last.has(asked(l, p)));
    if (!who || l.talk.leaving) return l.wait();
    l.did(asked(l, who));
    const matter = l.v.matters.map((m) => m.about).find((x) => l.form('ask', (f) => f.about.includes(x)));
    return l.do('ask', { to: who, ...(matter ? { about: matter } : {}) }) ?? l.wait();
  },
  /** Stands from breath to breath, and goes through the evening before in steps of an hour. A wait without an end would sleep through the battle. */
  field: (l: Look): Act | null => (l.v.scene.kind !== 'field' ? null : l.do('stand') ?? l.wait(l.now + (l.fights ? 30 : 60))),
  door: (l: Look): Act | null => (l.door[0] ? l.do('see', { to: l.door[0] }) : null),
  posts: (l: Look): Act | null => l.every(30, 'post', () => l.do('appoint')),
  bread: (l: Look): Act | null => (l.v.date.month === 6 && l.stock('grain') > 2 * l.month ? l.every(25, 'bread', () => l.do('share', { give: { what: 's:grain', n: l.month } })) : null),
  home: (l: Look): Act | null => (l.here && l.seat && !l.home ? l.do('go', { at: l.seat }) : null),
} satisfies Record<string, Habit>;
export type Duty = keyof typeof DUTIES;
/** A new sitting begins whenever somebody has been seen, so the number of visits is part of the key. */
const asked = (l: Look, who: PersonId): string => `asked ${who} ${l.times('see')}`;

/** `without`: duties that would undo the habit. `never`: acts that would, also for whoever takes the habit on beside others of their own. `field`: what it does in a battle. Everything else has to wait until that is over. */
export function plays(id: string, says: string, habit: Habit, { without = [], never = [], alone, field }: { without?: readonly Duty[]; never?: readonly Never[]; alone?: Habit; field?: Habit } = {}): Player {
  const duties = (Object.keys(DUTIES) as Duty[]).filter((d) => !without.includes(d));
  return {
    id, says, habit, without, never, ...(alone ? { alone } : {}), ...(field ? { field } : {}),
    make(): Robot {
      const mem = new Memory();
      return {
        name: id,
        choose(v, dice) {
          const l = new Look(v, dice, mem, never);
          // Somebody came in between. What was begun is finished first, or a call to arms would be heard by nobody.
          let act = l.fights ? field?.(l) ?? null : (l.talk ? null : l.again()) ?? alone?.(l) ?? habit(l);
          for (const d of duties) act ??= DUTIES[d](l);
          act ??= l.wait(l.until);
          if (act.verb === 'see') l.did('see');
          return act;
        },
      };
    },
  };
}

/** Things a leader without a plan would have done, for habits that are about how something is asked and not about what. */
export function chores(l: Look): { aim: Aim; about: Ref }[] {
  const near = l.others.slice(0, 3), mine = l.places.filter((p) => p.id !== l.seat);
  return [
    ...near.map((p) => ({ aim: 'find-out' as const, about: p.id })),
    ...near.filter((p) => p.whose.value === null).map((p) => ({ aim: 'win-over' as const, about: p.id })),
    ...mine.map((p) => ({ aim: 'collect' as const, about: p.id })),
    ...(l.seat ? [{ aim: 'guard' as const, about: l.seat }, { aim: 'build' as const, about: l.seat }] : []),
  ];
}
/** The next one of a list each time, at most once in so many days. What cannot be done now is passed over, so that it does not stand in the way of the rest. */
export function inTurn<T>(l: Look, days: number, key: string, all: readonly T[], act: (x: T, nth: number) => Act | null): Act | null {
  return l.every(days, key, () => {
    const from = Number(l.mem.notes.get(`next ${key}`) ?? 0);
    for (let n = from; n < from + all.length; n++) { const done = act(all[n % all.length]!, n); if (done) { l.mem.notes.set(`next ${key}`, String(n + 1)); return done; } }
    return null;
  });
}
/**
 * Two habits in one head. Each remembers for itself, and they take turns at who may speak first, or one that always has something to do would leave the
 * other no turn at all. The lent one never just waits, because then the other could not go on.
 */
export function both(own: Habit, lent: Habit): Habit {
  const heads = new WeakMap<Memory, { mem: Memory; first: 'own' | 'lent' }>();
  return (l) => {
    let head = heads.get(l.mem);
    if (!head) heads.set(l.mem, (head = { mem: new Memory(), first: 'lent' }));
    head.mem.times.set('see', l.times('see'));
    const theirs = l.as(head.mem), say = { own: () => own(l), lent: () => { const act = lent(theirs); return act?.verb === 'wait' && !l.talk ? null : act; } };
    for (const who of head.first === 'lent' ? (['lent', 'own'] as const) : (['own', 'lent'] as const)) {
      const act = say[who]();
      if (act) { head.first = who === 'lent' ? 'own' : 'lent'; return act; }
    }
    if (theirs.until !== undefined) l.until = Math.min(l.until ?? Infinity, theirs.until);
    return null;
  };
}
/** Everybody who can be called, for something. */
export function call(l: Look, about: Ref, aim: Aim, days = 60): Act | null {
  const f = l.form('call', (x) => x.about.includes(about) && x.aims.includes(aim));
  return f ? l.every(days, 'call', () => l.do('call', { to: f.to.slice(0, f.upTo ?? 1), about, aim })) : null;
}
/** Marches there with everybody who is here, once they are enough. Nobody says when those who were called have all come, so it looks every day for ten days. */
export function march(l: Look, to: Ref & `l:${string}`, aim: Aim, enough: number): Act | null {
  const ready = l.form('go', (f) => f.at === to && f.aims.includes(aim))?.means?.bands ?? [], men = l.v.bands.reduce((n, b) => n + (ready.includes(b.id) ? b.men.value : 0), 0);
  if (men <= enough) { if (l.here && !l.isDue(10, 'call')) l.until = l.now + 1440; return null; }
  return l.every(20, `march ${to}`, () => l.do('go', { at: to, about: to, aim, bands: 'all' }));
}
