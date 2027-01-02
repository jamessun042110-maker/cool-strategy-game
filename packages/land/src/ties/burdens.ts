import type { Fact, FactId, FactOf, Int } from '@holds/contracts';
import { DAY, YEAR } from '../calendar.ts';
import { askedWater, countSmokes, fortyDays, ironOutside, notice, openGate } from '../../usages/burden.ts';
import { keeps } from '../../usages/common.ts';
import { winteredMen } from '../../usages/tie.ts';
import { recent, years, type Asking } from './asking.ts';
import { watches } from './doors.ts';
import { source } from './need.ts';

/** A wrong is not remembered for longer than this. */
const WRONG_YEARS = 5;
/**
 * What this ruler did to them before the game began. Mind reads only what happens from the first minute on, so these weigh here, until the ruler has made them
 * good. `counted`: another rule has weighed this fact already.
 */
function wrongs(x: Asking, counted: (f: Fact) => boolean): FactId[] {
  const { s, head, who } = x, since = years(x, WRONG_YEARS), old = new Map<FactId, Fact>();
  if (!head) return [];
  const doers = (f: Fact): (string | null | undefined)[] => [f.by, ...f.cause.map((c) => s.facts[c]?.by)];
  for (const ref of [x.at.id, who]) for (const id of s.about[ref] ?? []) {
    const f = s.facts[id];
    if (f && f.at >= 0) break;
    if (f && f.at >= since && doers(f).includes(head) && f.charges.some((c) => c.harm && c.on.includes(who)) && x.knows(f)) old.set(id, f);
  }
  if (old.size === 0) return [];
  // What the ruler has judged, given or kept since, for this wrong or about whoever did it.
  const good = [x.at.id, who].flatMap((ref) => recent(s, ref, 0, 'judged', 'shared', 'vow.kept')).filter((f) => f.by === head && x.knows(f));
  const mended = (f: Fact): boolean => {
    const did = [...doers(f), ...(f.kind === 'judged' ? [...f.who, f.act?.about] : [])].filter((p) => p && p !== head && p !== who);
    return good.some((m) => m.cause.includes(f.id) || m.act?.about === f.id || (m.kind === 'judged' && [...m.who, m.act?.about].some((p) => did.includes(p))));
  };
  // One wrong counts once, however many facts tell of it, and it is made good for all of them.
  const first = (f: Fact): FactId => { const before = f.cause.map((c) => old.get(c)).find((c) => c !== undefined); return before ? first(before) : f.id; };
  const over = new Set([...old.values()].filter((f) => counted(f) || mended(f)).map(first));
  return [...new Set([...old.values()].map(first))].filter((id) => !over.has(id));
}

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
  const ware = (f: FactOf<'tenth.paid'>): (typeof drawn)['grain'] => drawn[f.act?.say?.about === 's:silver' ? 'silver' : 'grain'];
  for (const f of here) {
    if (f.kind === 'tenth.paid' && f.data.to === x.to) {
      const of = ware(f);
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
    else if (since && since.at < now - x.n.quarteredDays * DAY && !winteredMen(s, at, since.at)) {
      got.push(since.id);
      if (keeps(s, at.people, 'open-gate') && openGate(s, at)) got.push(since.id);
    }
  }

  // They went hungry while the ruler's store was shut.
  const short = here.find((f) => f.kind === 'store.short');
  const seat = x.power && s.slices.land.places[x.power.seat];
  if (short && short.kind === 'store.short' && seat && seat.id !== at.id && seat.stock.grain >= short.data.sacks
    && !here.some((f) => f.kind === 'shared' && Math.abs(f.at - short.at) <= 31 * DAY && source(f) !== at.id)) got.push(short.id);
  // What only some peoples mind.
  const ours = x.person?.people;
  if (ours && s.slices.land.usages.length > 0) {
    if (keeps(s, ours, 'notice')) got.push(...notice(s, ours, x.to, head, x.knows));
    if (keeps(s, ours, 'count-smokes') && at.voice === x.who) got.push(...countSmokes(s, at, x.to));
    if (keeps(s, ours, 'forty-days')) got.push(...fortyDays(s, [at.id, ...watches(s, at.id, x.n.doorDays)], x.to, x.knows));
    if (keeps(s, ours, 'asked-water')) got.push(...askedWater(s, ours, x.to, x.knows));
    if (keeps(s, at.people, 'iron-outside')) got.push(...ironOutside(s, at, x.to, head));
  }
  // What Mind holds as an injury weighs or heals there, and every payment of a year in which too much was drawn is a part of that.
  const felt = new Set((s.slices.mind.stances[x.who] ?? []).flatMap((o) => o.injuries.map((i) => i.fact)));
  got.push(...wrongs(x, (f) => felt.has(f.id) || got.includes(f.id) || (f.kind === 'tenth.paid' && f.at >= year && f.data.to === x.to && ware(f).n > ware(f).due)));
  return [...wounds, ...got.filter((f) => !wounds.includes(f))];
}
