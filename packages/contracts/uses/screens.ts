/** Screens: one form becomes one act, a list from the View becomes words, and *Stop* works. No verb has code of its own. */
import type { Act, Aim, Form, Gap, Goal, Kernel, Line, Minute, Phrased, Played, Ref, Sentence, State, View, VoiceApi } from '@holds/contracts';

/** What the player has picked so far. A part that is missing was left open. */
export interface Draft {
  to: Act['to'];
  aim?: Aim;
  about?: Ref;
  parts: Partial<Pick<Sentence, Exclude<Gap, 'about'>>>;
  give?: Goal[];
  want?: Goal[];
  /** For `tell`: what you say is so. */
  claims?: Goal;
  /** One of `form.untils`: when a call or a wait ends. */
  until?: Goal | Minute;
}

export function toAct(v: View, form: Form, d: Draft): Act {
  // A form that does not offer the part has one aim, and the sentence has it. A refusal keeps its reason this way.
  const aim = d.aim ?? (form.parts.includes('aim') ? undefined : form.aims[0]);
  const left = form.parts.filter((p): p is Gap => p !== 'aim' && (p === 'about' ? d.about === undefined : d.parts[p] === undefined));
  const say: Sentence | null = aim === undefined ? null : {
    aim, about: d.about ?? null, at: null, by: null, means: { stock: {}, bands: [], people: [] },
    doNot: null, ifThen: null, tellMe: null, why: null, ...d.parts, left,
  };
  return {
    by: v.me.id, verb: form.verb, to: d.to.slice(0, form.upTo ?? 1), venue: form.venue, at: form.at, before: form.seenBy,
    about: d.about ?? null, say, give: d.give ?? [], want: d.want ?? [], until: d.until ?? null, ...(d.claims && { claims: d.claims }),
  };
}
/** Explaining takes time: the price changes as soon as one of three parts is filled. */
export const price = (form: Form, d: Draft): number =>
  d.parts.doNot || d.parts.ifThen || d.parts.why ? form.full ?? form.costs : form.costs;

/** The values for a part, in words that come from Voice. */
export function choices(voice: Pick<VoiceApi, 'phrase'>, v: View, form: Form, part: Gap | 'give' | 'want' | 'claim'): string[] {
  const values: Record<typeof part, readonly Phrased[]> = {
    about: form.about,
    at: v.places.map((p) => p.id),
    by: v.strip.map((p) => p.at),
    means: form.means ? [form.means] : [],
    doNot: form.nots ?? [],
    ifThen: form.goals?.sign ?? [],
    tellMe: ['when-done', 'when-changed', 'on-the-day'],
    why: form.goals?.why ?? [],
    give: form.goals?.give ?? [],
    want: form.goals?.want ?? [],
    claim: form.goals?.claim ?? [],
  };
  return values[part].map((x) => voice.phrase(v, part, x));
}

/** *Why?* opens a line or a name, never nothing. */
export const why = (v: View, l: Line): string => l.because?.text ?? (l.couldSay ?? []).map((who) => v.names[who] ?? 'somebody').join(', ');

/** In the worker. The page may send *Stop* between two days, because the loop waits for one empty timeout. */
export async function run(k: Kernel, s: State, act: Act, show: (v: View) => void, stopped: () => boolean): Promise<Played> {
  const days = k.run(s, act);
  let day = days.next();
  while (!day.done) {
    show(day.value);
    await new Promise((ok) => setTimeout(ok, 0));
    day = days.next(stopped());
  }
  return day.value;
}
