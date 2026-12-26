/** Dates that somebody has named (time-and-trouble.md, section 5). A peg stands where it was said to stand, which need not be right. */
import type { Heard, Peg, PersonId, Ref } from '@holds/contracts';
import { boss } from './demand.ts';
import { type C, DAY } from './look.ts';

function hang(p: Peg, c: C): void { if (p.at > c.s.slices.time.now && !c.mine.pegs.some((x) => x.what === p.what && x.saidBy === p.saidBy)) c.mine.pegs.push(p); }
const says = (who: PersonId | null, at: number, c: C): number => (who && who !== boss(c) ? c.ask.mind.when(who, at, c.s).says : at);

/** What the leader has just heard may hold a date: a vow, a journey, the time by which somebody wants something. */
export function dates(h: Heard, c: C): void {
  const f = c.s.facts[h.fact];
  if (!f) return;
  const from = h.from ?? f.by;
  if (f.kind === 'vow.made') { const v = c.s.slices.court.vows[f.data.vow]; if (v?.due) hang({ at: v.due, what: v.id, saidBy: v.by, sure: 'told' }, c); }
  else if (f.kind === 'set-out' && f.by && f.data.due - f.at > DAY) hang({ at: says(from, f.data.due, c), what: f.by, saidBy: from, sure: h.how === 'saw' ? 'guessed' : 'told' }, c);
  else if (f.kind === 'order.given' && f.by === boss(c) && f.act?.say?.by) hang({ at: f.act.say.by, what: f.act.to[0] as Ref, saidBy: f.act.to[0] ?? null, sure: 'told' }, c);
}
/** Three days after a date has passed the peg falls. */
export function fall(c: C): void { c.mine.pegs = c.mine.pegs.filter((p) => p.at > c.s.slices.time.now - 3 * DAY).slice(-40); }
