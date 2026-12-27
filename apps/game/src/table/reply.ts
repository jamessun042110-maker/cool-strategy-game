/**
 * Somebody has asked you something, and you answer. A line names what it is about (`Line.fact`), and every form that is about the same thing and
 * goes to whoever spoke is an answer to it. Each is one whole sentence and one press, because nobody builds a sentence to say yes.
 */
import type { Act, Form, Goal, Line, PersonId, View } from '@holds/contracts';
import { begin, lacks, toAct } from '../game/draft.ts';
import type { Draft } from '../game/types.ts';
import { spoken } from '../read.ts';

export interface Reply { form: Form; act: Act; says: string }
/** A question, a price somebody names for a yes, or a letter that wants something. */
export const asks = (l: Line): boolean => /\?["\u201D']?$/.test(l.text.trim()) || /^(?:answer\.asks-for|letter|demand)\./.test(l.key);

/** In a letter the question may stand anywhere: whatever was asked last still waits. */
export const lastAsked = (lines: readonly Line[], from: PersonId | null): Line | undefined => [...lines].reverse().find((l) => l.who === from && l.fact && asks(l));

const SAYS = new Set<Form['verb']>(['promise', 'swear', 'refuse', 'tell', 'yield']);
/** What a doorkeeper hears when they ask whether they did right. */
const STANDING = new Set(['wake-me', 'keep-from-me']);
const MOST = 6;

export function repliesTo(v: View, l: Line | null | undefined): Reply[] {
  const about = l?.fact, who = l?.who;
  if (!l || !about || !who || who === v.me.id || !asks(l)) return [];
  const out = v.can.flatMap((form): Reply[] => {
    if (form.blocked || !form.about.includes(about) || !form.to.includes(who)) return [];
    const { give, claim } = form.goals ?? {}, to = (form.upTo ?? 1) >= form.to.length ? form.to : [who];
    const tries: Partial<Draft>[] = form.verb === 'order' ? form.aims.filter((a) => STANDING.has(a)).map((aim) => ({ aim }))
      : !SAYS.has(form.verb) ? []
      : claim?.length ? claim.map((claims) => ({ claims }))
      : give?.length ? give.map((g: Goal) => ({ give: [g] }))
      : [{}];
    return tries.flatMap((t) => {
      const d = begin(form, { to, about, ...t });
      if (lacks(form, d) !== null) return [];
      const act = toAct(v, form, d), says = spoken(v, act);
      return says ? [{ form, act, says }] : [];
    });
  });
  // Yes comes before no, and what is only told comes last.
  const rank = (r: Reply) => ['promise', 'swear', 'order', 'yield', 'tell', 'refuse'].indexOf(r.act.verb);
  return out.length > MOST + 2 ? [] : out.sort((a, b) => rank(a) - rank(b));
}
