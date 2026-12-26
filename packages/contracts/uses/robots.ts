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

export interface Told { hash: string; acts: Act[]; happened: FactId[] }
/** `play` uses up the state it is given, so a campaign keeps only its acts. `instead` replaces one of them. */
export function campaign(k: Kernel, seed: number, setup: Setup, who: Author, dice: Dice, years: number, instead?: { nth: number; act: Act }): Told {
  let s = k.begin(seed, setup);
  const acts: Act[] = [], happened: FactId[] = [];
  const leader = s.slices.court.leader;
  while (s.slices.time.now < years * 518400) {
    const v = k.view(s, leader);
    if (v.scene.kind === 'end') break;
    const act = instead?.nth === acts.length ? instead.act : who.choose(v, dice);
    const played = k.play(s, act);
    s = played.state;
    acts.push(played.act);
    happened.push(...played.happened);
  }
  return { hash: k.hash(s), acts, happened };
}
/** Does one changed act change anything within a quarter? */
export const twins = (k: Kernel, seed: number, setup: Setup, who: Author, dice: Dice, other: { nth: number; act: Act }): boolean =>
  campaign(k, seed, setup, who, dice, 1).hash !== campaign(k, seed, setup, who, dice, 1, other).hash;
