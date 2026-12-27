/** What the child has sewn beside a picture: the thing that stands for whoever in the house was really behind it. She has it from the kitchen, and is right three times in four. */
import type { Fact, Line, PersonId, VoiceApi } from '@holds/contracts';
import { alive, homeOf, leaderOf, type C, type S } from './look.ts';

/** The names of the motifs in content/motifs/margin. */
export const OBJECTS = [
  'apple', 'ball', 'basket', 'bean-pod', 'bell', 'belt', 'bent-nail', 'boot', 'broom', 'bucket', 'cheese', 'comb', 'cup', 'doll', 'egg', 'empty-bowl', 'feather', 'fishhook', 'half-loaf', 'hood',
  'jar-with-crack', 'jug', 'key', 'knife', 'ladle', 'lamp', 'leek', 'loaf', 'mitten', 'needle-and-thread', 'onion', 'pear', 'peg', 'pin', 'pot', 'rope', 'shears', 'shoe', 'sieve', 'spindle', 'spoon', 'stool',
  'three-legged-pan', 'tooth', 'two-spoons', 'wedge', 'whistle',
] as const;

/** Everybody in the house has a thing, dealt once and kept, so that a player can learn whose spoon it is. */
export function objectOf(who: PersonId, c: C): string {
  const dealt = (c.mine.objects ??= {});
  if (dealt[who]) return dealt[who];
  const used = new Set(Object.values(dealt)), free = OBJECTS.filter((x) => !used.has(x));
  return (dealt[who] = c.dice.pick(free.length > 0 ? free : OBJECTS, 'object', who));
}

/** `behind`: the deed and what led to it, the deed first. Whoever stands in the picture anyway is no gossip. */
export function gossip(behind: readonly Fact[], cast: readonly PersonId[], c: C): string | null {
  const { s, mine } = c, leader = leaderOf(s);
  if (mine.child === mine.sewer || !alive(mine.child, s)) return null;
  const inHouse = (p: PersonId | null): p is PersonId => !!p && p !== leader && p !== mine.child && !cast.includes(p) && alive(p, s) && homeOf(p, s) === homeOf(leader, s);
  const really = behind.map((f) => f.by).find(inHouse);
  if (!really) return null;
  const key = behind[0]!.id, others = s.slices.court.seats.filter((p) => inHouse(p) && p !== really) as PersonId[];
  return objectOf(others.length === 0 || c.dice.chance(750, 'gossip', key) ? really : c.dice.pick(others, 'gossip', key, 'whom'), c);
}

/** If somebody touches the thing, the child says whose it is, and not one word about what it means. */
export function whose(thing: string | null, s: S, voice: Pick<VoiceApi, 'text'>): Line | null {
  const { objects = {}, child } = s.slices.chronicle, who = (Object.keys(objects) as PersonId[]).find((p) => objects[p] === thing), at = s.slices.time.now, key = 'margin.whose';
  if (!thing || !who) return null;
  const text = voice.text({ at, who: child, key, slots: { who }, fact: null, because: null }, s);
  return /^\(|\{/.test(text) ? null : { who: child, text, key, fact: null, at };
}
