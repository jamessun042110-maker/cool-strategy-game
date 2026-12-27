/** Loose stones: rare things that the state of the world sets loose, never a date (time-and-trouble.md, section 6). World writes them. */
import type { FactKind, NewFact, Stone } from '@holds/contracts';
import { isTrue } from './goals.ts';
import { type C, DAY, YEAR } from './look.ts';
import { due, type Out, seatOfLeader } from './out.ts';
import { boss } from './demand.ts';

/** On the first of a month at most one goes. What has gone never comes again in this reign. */
export function loosen(c: C, o: Out): void {
  const { now } = c.s.slices.time, gone = c.mine.stones ?? [], look = { s: c.s, ask: c.ask, since: now - YEAR };
  const ripe = c.content.stones.filter((x) => !gone.includes(x.id) && now >= (x.after ?? 0) * DAY && x.when.every((g) => isTrue(g, look)));
  if (ripe.length === 0 || !c.dice.chance(250, 'stone', String(Math.floor(now / (30 * DAY))))) return;
  const x = c.dice.pick(ripe, 'which-stone', String(now)), at = now + c.dice.int(10, 40, 'stone-days', x.id) * DAY;
  c.mine.stones = [...gone, x.id];
  x.signs.forEach((line, i) => due(o, now + Math.floor(((at - now) * (i + 1)) / (x.signs.length + 1)), 'stone.sign', { id: x.id, line }));
  due(o, at, 'stone.goes', x.id);
}
const where = (x: Stone, c: C) => (x.about.startsWith('l:') ? (x.about as `l:${string}`) : seatOfLeader(c));
export function stone(id: string, line: string | null, c: C, o: Out): void {
  const x = c.content.stones.find((y) => y.id === id);
  if (!x) return;
  const seen = [boss(c)];
  const f = line ? { kind: 'sign' as FactKind, data: { line } } : { kind: x.makes as FactKind, data: null };
  const cause = (c.s.about[where(x, c)] ?? []).slice(-1);
  o.facts.push({ ...f, at: c.s.slices.time.now, where: where(x, c), by: null, who: [], act: null, charges: [], cause, seenBy: seen } as unknown as NewFact<'sign'>);
}
