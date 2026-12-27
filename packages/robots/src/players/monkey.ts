import type { Act, Aim, Form, Int, View } from '@holds/contracts';
import { fillIn } from '@holds/whole/robot';
import { Look, Memory } from '../look.ts';
import type { Player, Robot } from '../player.ts';

/** How often it waits, in a thousand, and what it does more often than anything else. It has another mood every year. */
interface Mood { waits: Int; likes: (f: Form) => boolean }
const HARM: readonly Aim[] = ['take', 'raid', 'burn', 'chase', 'escort', 'cross'];
const MOODS: readonly Mood[] = [
  { waits: 500, likes: () => true },
  { waits: 150, likes: () => true },
  { waits: 850, likes: () => true },
  { waits: 400, likes: (f) => f.verb === 'call' || f.verb === 'threaten' || (f.verb !== 'show' && f.aims.some((a) => HARM.includes(a))) },
  { waits: 300, likes: (f) => f.venue !== 'letter' && ['see', 'ask', 'tell', 'offer', 'promise', 'swear', 'name', 'judge', 'show'].includes(f.verb) },
  { waits: 300, likes: (f) => f.verb === 'go' || f.venue === 'letter' },
];

/** Anything legal. Every kind of act has the same chance, however many forms it has, so that rare verbs are tried as often as common ones. */
export const monkey = (moods: readonly Mood[] = MOODS): Robot => {
  const mem = new Memory();
  let nth = 0;
  return {
    name: 'monkey',
    did: (act) => mem.did(act),
    choose(v: View, dice): Act {
      const key = `${v.now}/${nth++}`, mood = dice.pick(moods, 'mood', String(v.date.year));
      const open = v.can.filter((f) => !f.blocked), waits = open.filter((f) => f.verb === 'wait');
      if (waits.length > 0 && dice.chance(mood.waits, key, 'waits')) return fillIn(dice.pick(waits, key, 'wait'), v.me.id, v.now, dice, key);
      const again = new Look(v, dice, mem).again();
      if (again && dice.chance(500, key, 'again')) return again;
      const liked = open.filter(mood.likes), from = liked.length > 0 && dice.chance(700, key, 'likes') ? liked : open;
      const kinds = [...new Set(from.map((f) => `${f.verb} ${f.venue}`))], kind = dice.pick(kinds, key, 'kind');
      const f = dice.pick(from.filter((x) => `${x.verb} ${x.venue}` === kind), key, 'form'), act = fillIn(f, v.me.id, v.now, dice, key);
      // The form of something interrupted carries the act itself, and only that act goes on with it.
      if ((f as { again?: Act }).again) return act;
      // What the careless leader of the skeleton never says: another thing to do if matters change, and two things given or asked for at once.
      if (act.say?.ifThen) act.say.ifThen.then = dice.pick(f.aims, key, 'then');
      // A letter with several things in it costs a watch. A form without that price is for one thing against one.
      if (f.verb !== 'offer' || f.venue !== 'letter' || f.full !== null) for (const side of ['give', 'want'] as const) {
        const more = (f.goals?.[side] ?? []).filter((g) => !act[side].some((x) => x.that === g.that && x.who === g.who && x.what === g.what));
        if (act[side].length > 0 && more.length > 0 && dice.chance(200, key, side, 'two')) act[side].push(dice.pick(more, key, side, 'second'));
      }
      return act;
    },
  };
};
export const player: Player = { id: 'monkey', says: 'plays anything legal', make: () => monkey() };
