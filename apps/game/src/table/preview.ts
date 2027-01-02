/** What you could answer and what you could ask, each as one whole thing to press. */
import type { Act, Form, Line, PersonId, View } from '@holds/contracts';
import { begin, lacks, toAct } from '../game/draft.ts';
import type { Draft } from '../game/types.ts';
import { plain } from '../plainly.ts';
import { spoken } from '../read.ts';
import { repliesTo } from './reply.ts';

/** `says`: what you do, in the page's words. Without it the sentence itself stands there and one press says it. */
export interface Answer { form: Form | null; act: Act; says: string | null; whole: string; follows: string | null }

/** The form an act was made from. */
const formOf = (v: View, a: Act): Form | undefined => v.can.find((f) => f.verb === a.verb && f.venue === a.venue && f.at === a.at && !f.blocked && a.to.every((p) => f.to.includes(p)) && (a.about === null || f.about.length === 0 || f.about.includes(a.about)));
/** Somebody is asked something and nothing else. Whoever asks for something to be done has given an answer. */
export const isQuestion = (a: Answer): boolean => a.act.verb === 'ask' && a.act.want.length === 0 && a.says !== null;
/** What comes of it if somebody goes there under arms. It is said before anything is sent. */
export const warningOf = (f: Form | null | undefined, a: Act): string | null => f?.warns?.find((w) => [a.at, a.about, a.say?.about].includes(w.at))?.line.text ?? null;
/** The answers the rules offer, or else the plain yes and no to what was asked last. */
export function answersOf(v: View, line: Line | undefined, such: (a: Act) => boolean = () => true): Answer[] {
  const given = (plain(v).answers ?? []).filter((a) => such(a.act)).map((a): Answer => ({ form: formOf(v, a.act) ?? null, act: a.act, says: a.says.text || null, whole: a.says.text ? '' : spoken(v, a.act) ?? '', follows: a.follows?.text ?? null }));
  return given.length > 0 ? given : repliesTo(v, line).map((r) => ({ form: r.form, act: r.act, says: null, whole: r.says, follows: null }));
}
/** A sentence that lies there filled in, from an act that could be said as it is. */
export function draftOf(a: Act): Partial<Draft> {
  const { aim, about, left: _, ...parts } = a.say ?? { aim: undefined, about: null, left: [] };
  return {
    to: a.to, ...(a.about ?? about ? { about: (a.about ?? about)! } : {}), ...(aim ? { aim } : {}), ...(a.give.length > 0 ? { give: a.give } : {}), ...(a.want.length > 0 || a.verb === 'judge' ? { want: a.want } : {}), ...(a.claims ? { claims: a.claims } : {}), ...(a.until ? { until: a.until } : {}),
    parts: Object.fromEntries(Object.entries(parts).filter(([p, x]) => x !== null && !(p === 'means' && a.say && !Object.values(a.say.means.stock).some(Boolean) && a.say.means.bands.length + a.say.means.people.length === 0))) as Draft['parts'],
  };
}
/** Everything one of them can be asked about, each as the whole question. */
export const questionsOf = (v: View, form: Form, who: readonly PersonId[]): Answer[] => form.about.flatMap((about): Answer[] => {
  const d = begin(form, { about, ...(who.length === 1 ? { to: [...who] } : {}) });
  if (lacks(form, d) !== null || d.about === undefined) return [];
  const act = toAct(v, form, d), whole = spoken(v, act);
  return whole ? [{ form, act, says: null, whole, follows: null }] : [];
});
/** One thing that could be said with a form, in real words: the first of everything there is to choose from. */
export function exampleOf(v: View, form: Form, who: readonly PersonId[]): string | null {
  if (form.blocked || ['see', 'go', 'wait', 'seat', 'call'].includes(form.verb)) return null;
  const { give, want, claim } = form.goals ?? {};
  const d = begin(form, {
    ...(who.length === 1 && form.to.includes(who[0]!) ? { to: [...who] } : form.to[0] ? { to: [form.to[0]] } : {}), ...(form.about[0] ? { about: form.about[0] } : {}), ...(form.aims[0] && form.parts.includes('aim') ? { aim: form.aims[0] } : {}),
    ...(give?.[0] ? { give: [give[0]] } : {}), ...(want?.[0] && (form.verb !== 'judge' || !give?.[0]) ? { want: [want[0]] } : {}), ...(claim?.[0] ? { claims: claim[0] } : {}),
  });
  return lacks(form, d) === null ? spoken(v, toAct(v, form, d)) : null;
}
