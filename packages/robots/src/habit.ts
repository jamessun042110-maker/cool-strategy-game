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
  field: (l: Look): Act | null => (l.v.scene.kind === 'field' ? l.do('stand') ?? l.wait() : null),
  /** On the road it goes on, whoever has called out to it. */
  onward: (l: Look): Act | null => (l.here === null ? l.again() : null),
  door: (l: Look): Act | null => (l.door[0] ? l.do('see', { to: l.door[0] }) : null),
  posts: (l: Look): Act | null => l.every(30, 'post', () => l.do('appoint')),
  bread: (l: Look): Act | null => (l.v.date.month === 6 && l.stock('grain') > 2 * l.month ? l.every(25, 'bread', () => l.do('share', { give: { what: 's:grain', n: l.month } })) : null),
  home: (l: Look): Act | null => (l.here && l.seat && !l.home ? l.do('go', { at: l.seat }) : null),
} satisfies Record<string, Habit>;
export type Duty = keyof typeof DUTIES;
/** A new sitting begins whenever somebody has been seen, so the number of visits is part of the key. */
const asked = (l: Look, who: PersonId): string => `asked ${who} ${l.times('see')}`;

/** `without`: duties that would undo the habit. `never`: acts that would, also for whoever takes the habit on beside others of their own. */
export function plays(id: string, says: string, habit: Habit, { without = [], never = [] }: { without?: readonly Duty[]; never?: readonly Never[] } = {}): Player {
  const duties = (Object.keys(DUTIES) as Duty[]).filter((d) => !without.includes(d));
  return {
    id, says, habit, without, never,
    make(): Robot {
      const mem = new Memory();
      return {
        name: id,
        did: (act) => mem.did(act),
        choose(v, dice) {
          const l = new Look(v, dice, mem, never);
          let act = habit(l);
          for (const d of duties) act ??= DUTIES[d](l);
          act ??= l.wait();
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
/** The next one of a list each time, for as long as the key is used. */
export const next = <T>(l: Look, key: string, all: readonly T[]): T | undefined => all[l.times(key) % Math.max(1, all.length)];
/** Everybody who can be called, for something. */
export function call(l: Look, about: Ref, aim: Aim, days = 60): Act | null {
  const f = l.form('call', (x) => x.about.includes(about) && x.aims.includes(aim));
  return f ? l.every(days, 'call', () => l.do('call', { to: f.to.slice(0, f.upTo ?? 1), about, aim })) : null;
}
/** Marches there with everybody who is here, once they are enough. */
export function march(l: Look, to: Ref & `l:${string}`, aim: Aim, enough: number): Act | null {
  if (!l.here || l.men(l.here) <= enough) return null;
  return l.every(20, `march ${to}`, () => l.do('go', { at: to, about: to, aim, bands: 'all' }));
}
