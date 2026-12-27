/** Robots: the monkey, a campaign without a screen, and the same world twice with one act changed. */
import type { Act, Author, Dice, FactId, Form, Kernel, Setup, View } from '@holds/contracts';

/** Anything legal. A form says everything an act needs. */
export function anyAct(v: View, form: Form, dice: Dice): Act {
  const at = String(v.now);
  const about = form.about.length > 0 ? dice.pick(form.about, 'about', at) : null;
  const aim = form.aims.length > 0 ? dice.pick(form.aims, 'aim', at) : null;
  return {
    by: v.me.id, verb: form.verb, to: form.to.slice(0, form.upTo ?? 1), venue: form.venue, at: form.at, before: form.seenBy, about,
    say: aim && {
      aim, about, at: null, by: null, means: { stock: {}, bands: [], people: [] }, doNot: null, ifThen: null, tellMe: null, why: null,
      left: form.parts.filter((p) => p !== 'aim' && p !== 'about'),
    },
    give: form.goals?.give?.slice(0, 1) ?? [], want: form.goals?.want?.slice(0, 1) ?? [], until: form.untils?.[0] ?? null,
  };
}
export const monkey: Author = {
  name: 'monkey',
  choose: (v, dice) => anyAct(v, dice.pick(v.can.filter((f) => !f.blocked), 'monkey', String(v.now), String(v.can.length)), dice),
};

export interface Told { hash: string; acts: Act[]; made: FactId[] }
/**
 * `play` uses up the state it is given, so a campaign keeps only its acts, as the kernel gave them back. A player that wants to go on with what
 * was interrupted sends in the same act again, so it hears what it really did.
 */
export function campaign(k: Kernel, seed: number, setup: Setup, who: Author & { did?(act: Act): void }, dice: Dice, years: number): Told {
  let s = k.begin(seed, setup);
  const acts: Act[] = [], made: FactId[] = [];
  while (s.slices.chronicle.end === null && s.slices.time.now < years * 518400) {
    const seen = s.slices.time.seq, leader = s.slices.court.leader, played = k.play(s, who.choose(k.view(s, leader), dice));
    s = played.state;
    acts.push(played.act);
    who.did?.(played.act);
    // Everything that happened anywhere: facts are numbered by `time.seq`, together with the calendar, so there are gaps.
    for (let n = seen; n < s.slices.time.seq; n++) if (s.facts[`f:${n}`]) made.push(`f:${n}`);
  }
  return { hash: k.hash(s), acts, made };
}
/** What the leader has heard after these acts. The acts are played as they are, and one that can no longer be done only leaves a `cannot`. */
export function heardAfter(k: Kernel, seed: number, setup: Setup, acts: readonly Act[]): string[] {
  let s = k.begin(seed, setup);
  for (const act of acts) s = k.play(s, { ...act }).state;
  return (s.slices.court.heard[s.slices.court.leader] ?? []).map((h) => `${s.facts[h.fact]?.kind} ${s.facts[h.fact]?.where}`).sort();
}
/** The same world twice, with one act changed: is there anything the player could see that differs? */
export const twins = (k: Kernel, seed: number, setup: Setup, acts: readonly Act[], other: { nth: number; act: Act }): boolean =>
  heardAfter(k, seed, setup, acts).join() !== heardAfter(k, seed, setup, acts.map((a, i) => (i === other.nth ? other.act : a))).join();
