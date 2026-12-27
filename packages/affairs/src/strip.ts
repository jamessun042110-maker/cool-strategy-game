/** Dates that somebody has named (time-and-trouble.md, section 5). A peg stands where it was said to stand, which need not be right. */
import type { Heard, Peg, PersonId, Ref } from '@holds/contracts';
import { boss, isOpen } from './demand.ts';
import { type C, DAY, nextGathering } from './look.ts';
import { isNight, nightTold } from './night.ts';
import { seatOfLeader } from './out.ts';

function hang(p: Peg, c: C): void { if (p.at > c.s.slices.time.now && !c.mine.pegs.some((x) => x.what === p.what && x.saidBy === p.saidBy)) c.mine.pegs.push(p); }
const says = (who: PersonId | null, at: number, c: C): number => (who && who !== boss(c) ? c.ask.mind.when(who, at, c.s).says : at);

/**
 * What the leader has just heard may hold a date: something that will not wait, a vow, a journey, the day by which somebody wants something. The peg
 * whose `what` is the id of a demand says when it closes, as the leader was told. The clock and the screens go by it, right or wrong.
 */
export function dates(h: Heard, c: C): void {
  const f = c.s.facts[h.fact], { now } = c.s.slices.time;
  if (!f) return;
  const from = h.from ?? f.by, d = c.mine.demands.find((x) => x.id === f.id && isOpen(x));
  if (d) { d.told = Math.max(now + 1, isNight(d) ? nightTold(d) : h.how === 'saw' ? d.closes : says(from, d.closes, c)); hang({ at: d.told, what: d.id, saidBy: from, sure: h.how }, c); return; }
  if (f.kind === 'vow.made') { const v = c.s.slices.court.vows[f.data.vow]; if (v?.due) hang({ at: v.due, what: v.id, saidBy: v.by, sure: 'told' }, c); }
  else if (f.kind === 'set-out' && f.by && f.data.due - f.at > DAY) hang({ at: says(from, f.data.due, c), what: f.by, saidBy: from, sure: h.how === 'saw' ? 'guessed' : 'told' }, c);
  else if (f.kind === 'order.given' && f.by === boss(c) && f.act?.say?.by) hang({ at: f.act.say.by, what: f.act.to[0] as Ref, saidBy: f.act.to[0] ?? null, sure: 'told' }, c);
}
/** Three days after a date has passed the peg falls. The day on which everybody comes is known to everybody two months ahead. */
export function fall(c: C): void {
  const { now } = c.s.slices.time, seat = seatOfLeader(c), next = nextGathering(seat, now, c.dice);
  c.mine.pegs = c.mine.pegs.filter((p) => p.at > now - 3 * DAY).slice(-40);
  if (next - now <= 60 * DAY) hang({ at: next, what: seat, saidBy: null, sure: 'told' }, c);
}
