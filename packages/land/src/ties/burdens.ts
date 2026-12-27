import type { FactId, Int } from '@holds/contracts';
import { DAY, YEAR } from '../calendar.ts';
import { recent, years, type Asking } from './asking.ts';
import { source } from './need.ts';

/** What they hold against this power, one fact each. The same fact twice when it weighs twice. */
export function burdens(x: Asking): FactId[] {
  const got: FactId[] = [], { s, at, now, head } = x, year = now - YEAR + 1;
  const here = recent(s, at.id, year, 'tenth.paid', 'store.short', 'stock.drawn', 'shared');

  // One fact counts once. What they were hurt by weighs two already, and it is not a burden besides.
  const open = (whom: string | null): FactId[] => (s.slices.mind.stances[x.who] ?? []).find((o) => o.about === whom)?.injuries.filter((i) => !i.repairedBy).map((i) => i.fact) ?? [];
  const wounds = [...open(head).slice(-x.n.injuriesMost), ...(at.voice === x.who && at.holder !== x.who && at.holder !== head ? open(at.holder).slice(-1) : [])];

  // More than custom was drawn, or a host ate here.
  const drawn = { grain: { n: 0, due: 0, last: null as FactId | null }, silver: { n: 0, due: 0, last: null as FactId | null } };
  let eaten: FactId | null = null;
  const armed = new Set(Object.values(s.slices.war.bands).filter((b) => b.of === x.to).map((b) => b.captain));
  for (const f of here) {
    if (f.kind === 'tenth.paid' && f.data.to === x.to) {
      const of = drawn[f.act?.say?.about === 's:silver' ? 'silver' : 'grain'];
      of.n += f.data.sacks;
      of.due = Math.max(of.due, f.data.due);
      of.last ??= f.id;
    }
    if (f.kind === 'stock.drawn' && f.data.from === at.id && f.data.stock === 'grain' && f.by && armed.has(f.by) && f.act?.say?.aim !== 'collect' && at.id !== x.power?.seat) eaten ??= f.id;
  }
  const over = (times: Int): FactId | null => [drawn.grain, drawn.silver].find((d) => d.n > times * d.due)?.last ?? null;
  for (const times of [1, 2]) { const f = over(times); if (f) got.push(f); }
  if (eaten) got.push(eaten);

  // An old lord who is alive and free and has not sworn to this ruler.
  const { powers } = s.slices.rivals, { people, vows } = s.slices.court;
  const kept = s.slices.land.kept[at.id] ?? [];
  for (let i = kept.length - 1; i >= 0; i--) {
    const f = s.facts[kept[i]!];
    if (!f) continue;
    if (f.at < years(x, x.n.oldLordYears)) break;
    const from = f.kind === 'place.left' ? f.data.from : null, lord = from && from !== x.to ? powers[from]?.head : null;
    if (!from || !lord || people[lord]?.dead !== null || s.slices.war.taken[lord]) continue;
    const sworn = powers[from]!.under === x.to || Object.values(vows).some((v) => v.kind === 'oath' && v.state === 'open' && v.by === lord && head !== null && v.to.includes(head));
    if (!sworn) { got.push(f.id); break; }
  }

  // Called twice in a year, or kept under arms past the day they were promised.
  const calls = head ? recent(s, head, year, 'war.called').filter((f) => f.by === head && (at.holder === null || f.who.includes(at.holder)) && x.knows(f)) : [];
  if (calls.length > 1) got.push(calls[0]!.id);
  for (const b of Object.values(s.slices.war.bands)) {
    if (b.of !== x.to || typeof b.at !== 'string') continue;
    const late = b.from === at.id && b.homeBy !== null && b.homeBy < now && b.at !== at.id;
    // Strangers under their roofs for a year.
    const since = b.from === null && b.at === at.id && at.id !== x.power?.seat ? recent(s, at.id, years(x, 3), 'band.arrived').find((f) => f.data.band === b.id) : undefined;
    if (late) { const f = recent(s, b.captain, years(x, 1), 'band.arrived', 'band.left')[0]; if (f) got.push(f.id); }
    else if (since && since.at < now - x.n.quarteredDays * DAY) got.push(since.id);
  }

  // They went hungry while the ruler's store was shut.
  const short = here.find((f) => f.kind === 'store.short');
  const seat = x.power && s.slices.land.places[x.power.seat];
  if (short && short.kind === 'store.short' && seat && seat.id !== at.id && seat.stock.grain >= short.data.sacks
    && !here.some((f) => f.kind === 'shared' && Math.abs(f.at - short.at) <= 31 * DAY && source(f) !== at.id)) got.push(short.id);
  return [...wounds, ...got.filter((f) => !wounds.includes(f))];
}
