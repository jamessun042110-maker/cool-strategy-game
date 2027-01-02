/** The report about an order is made, and one part of it is left out: the worst of what they filled in themselves. */
import type { Card, Fact, Gap, PersonId, Sentence, Silence } from '@holds/contracts';
import { leans, silence as natural } from '../shs/rules.ts';
import { cardOf, codeOf, DAY, type S } from '../who.ts';
import { forbids } from '../person/fill.ts';

/** In this order something they did shows in what they filled in. */
const SHOWS: readonly Gap[] = ['means', 'at', 'about', 'doNot', 'by', 'ifThen'];

/** The order of this person that a report answers. */
export const answers = (who: PersonId, f: Fact, from: PersonId, s: S): Fact | null =>
  ((f.kind === 'order.done' || f.kind === 'order.bent') && f.by === who && f.act?.say
    ? f.cause.map((id) => s.facts[id]).find((x) => x?.kind === 'order.given' && x.by === from && !!x.act?.say && x.who.includes(who)) : undefined) ?? null;

/** What else they did for the same order: borrowed, promised, hurt somebody. */
const beside = (who: PersonId, order: Fact, s: S): Fact[] =>
  (s.about[who] ?? []).slice(-60).map((id) => s.facts[id]).filter((x): x is Fact => !!x && x.by === who && x.at >= order.at && !!x.act?.cause?.includes(order.id));

export function leftOut(who: PersonId, f: Fact, from: PersonId, s: S): Silence | null {
  const order = answers(who, f, from, s), c = codeOf(who, s), told = order?.act?.say, did = f.act?.say;
  if (!order || !c || !told || !did) return null;
  const card = cardOf(who, s), honesty = s.slices.court.people[who]?.honesty ?? 3, all = beside(who, order, s), theirs = SHOWS.filter((gap) => told.left.includes(gap) && is(did, gap));
  const first = theirs[0] ?? null, hurt = (x: Fact): boolean => x.charges.some((y) => y.harm && y.on.some((z) => z !== who)), does = all.find((x) => x.kind === 'answered')?.data as { does?: string } | undefined;
  let part: Gap | null = null, worse = false, because: Silence['because'] = 'self';
  const words = all.some((x) => x.kind === 'vow.made' && !!x.act && x.act.give.length > 0);
  if ([f, ...all].some((x) => x.act && forbids(told, x.act, false)) || (words && told.doNot?.aim === 'promise')) { part = 'doNot'; worse = true; }
  else if ([f, ...all].some(hurt)) part = first;
  else if (words) part = 'means';
  else if (served(card, theirs, did, f)) { part = served(card, theirs, did, f); because = 'purpose'; }
  // Half a day later than they had said or been told.
  else if (did.by !== null && f.at - did.by >= DAY / 2) part = 'by';
  // Whoever said yes and meant no leaves out how little it was. Whoever said it gladly knows of nothing.
  else if (f.kind === 'order.bent' || (does?.does === 'says-yes-does-little' && !glad(all))) part = first;
  if (!part) return null;
  let rung = worse || (honesty < 2 && because === 'purpose') ? 3 : 2;
  if (leans(c, 'bad_news') >= 2) rung--;
  if (natural(c, card.rolls.silence).startsLower > 0) rung++;
  return rung < 2 ? null : { fact: f.id, about: from, rung: Math.min(rung, honesty > 3 ? 3 : 4) as Silence['rung'], because, part };
}
const glad = (all: readonly Fact[]): boolean => all.some((x) => x.kind === 'answered' && x.because?.[0]?.kind === 'habit' && x.because[0].weight === 1);
const is = (say: Sentence, gap: Gap): boolean => (gap === 'means' ? say.means.bands.length + say.means.people.length + Object.keys(say.means.stock).length > 0 : gap !== 'why' && say[gap] !== null);
/** The part they turned to their own good. */
function served({ want, ownDate }: Card, theirs: readonly Gap[], did: Sentence, f: Fact): Gap | null {
  if (theirs.includes('means') && want.what && Object.keys(did.means.stock).some((x) => want.what === `s:${x}`)) return 'means';
  const at = theirs.find((gap) => (gap === 'about' || gap === 'at') && !!did[gap] && (did[gap] === want.what || did[gap] === want.who));
  // Done long before their own day, it has not served that day.
  return at ?? (theirs.includes('by') && ownDate && did.by === ownDate.at && f.at > ownDate.at - 5 * DAY ? 'by' : null);
}
