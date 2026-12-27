/**
 * The order comes back in two hands. Whoever reports lays your sentence open again: your words as you said them, and in the gaps you left the words
 * of whoever filled them, in the thread of their clothes. What was done otherwise is sewn through. What they keep back stands under a dashed line.
 */
import type { CSSProperties } from 'react';
import type { Form, Line, PersonId, View } from '@holds/contracts';
import { drawn, sewn, threadUnder } from '../draw.ts';
import { inTwoHands, speech } from '../read.ts';
import { face, onDay, typeset } from '../say.ts';
import { HANDS } from '../words.ts';
import { doIt } from './bits.tsx';

/** Their thread, and the same darkened until it can be read on birch. */
export function dyeOf(v: View, who: PersonId | null): CSSProperties {
  const f = who && face(v, who), thread = (f && drawn.threads(f)['cloth-a']) || sewn.palette.clay;
  let ink: string = thread;
  for (let n = 0; n < 24 && sewn.contrast(ink, sewn.palette.birch) < 4.6; n++) ink = sewn.shade(ink, -12);
  return { '--dye-ink': ink, '--closed': threadUnder(thread, 'closed'), '--broken': threadUnder(thread, 'broken') } as CSSProperties;
}
/** The question that goes back to whoever reported, about what they reported. */
const askBack = (v: View, line: Line): Form | undefined => v.can.find((f) => f.verb === 'ask' && !f.blocked && line.who !== null && f.to.includes(line.who) && line.fact !== null && f.about.includes(line.fact));

export function Hands({ v, line }: { v: View; line: Line | undefined }) {
  const order = line?.order;
  if (!line || !order) return null;
  const they = (line.who && face(v, line.who)?.they) || 'she', ask = askBack(v, line), hands = inTwoHands(v, order);
  // What stands in your own sentence and got no word shows there. What does not stand in it gets a line of its own.
  const unsaid = hands.some((x) => x.how === 'unsaid'), mine = speech(v, order.given).map((x): string | null | undefined => x.piece), kept = order.silent.filter((p) => !mine.includes(p));
  const say = (says: string) => (ask ? <button type="button" onClick={() => doIt(v, ask, { to: [line.who!], about: line.fact! })}>{says}</button> : says);
  return (
    <section className="hands" aria-label={HANDS.heading(they)} style={dyeOf(v, line.who)}>
      <header><span>{HANDS.heading(they)}</span>{order.at !== undefined && <span>{HANDS.said(onDay(v, order.at))}</span>}</header>
      <p className="both">{hands.map((x, i) => (x.how === 'yours' || x.how === 'done' || x.how === 'unsaid' ? <span key={i} className={x.how === 'yours' ? undefined : x.how}>{typeset(x.text)}</span>
        : x.how === 'crossed' ? <del key={i}>{typeset(x.text)}</del> : <ins key={i}><i className="unseen">{HANDS.theirs(they)} </i>{typeset(x.text)}</ins>))}</p>
      {!order.did && <p className="kept">{HANDS.nothing}</p>}
      {unsaid && <p className="kept">{say(HANDS.unsaid(they))}</p>}
      {kept.map((p) => <p className="kept" key={p}><i className="gap" aria-hidden="true" />{say(HANDS.silent(HANDS.kept[p] ?? HANDS.kept.aim!, they))}</p>)}
    </section>
  );
}
