import type { BandId, FactId, Int, Minute, PersonId, PlaceId, Tie } from '@holds/contracts';
import { DAY } from '../calendar.ts';
import { winteredMen } from '../../usages/tie.ts';
import { daysBetween, ways } from '../ways.ts';
import { recent, years, type Asking } from './asking.ts';

interface Stand { band: BandId; at: PlaceId; men: Int; captain: PersonId; homeBy: Minute | null; fact: FactId | null }

/** The bands of this power where the knower last heard them to be. Beaten men count again once their captain has led them somewhere since. */
export function stands(x: Asking): Stand[] {
  const known = new Map<BandId, Stand | null>(), unheard = new Set<BandId>(), beaten = new Set<PersonId>();
  for (const f of recent(x.s, x.to, years(x, 3), 'band.arrived', 'band.left', 'field.lost')) {
    if (f.kind === 'field.lost') {
      if (f.data.of === x.to && x.knows(f)) for (const who of [f.by, ...f.who]) if (who) beaten.add(who);
      continue;
    }
    const { band, of } = f.data;
    if (of !== x.to || known.has(band)) continue;
    if (!x.knows(f)) { unheard.add(band); continue; }
    const now = x.s.slices.war.bands[band];
    const stays = f.kind === 'band.arrived' && f.where && f.by && !beaten.has(f.by);
    known.set(band, stays ? { band, at: f.where!, men: f.data.men ?? now?.men ?? 0, captain: f.by!, homeBy: now?.homeBy ?? null, fact: f.id } : null);
  }
  for (const id in x.s.slices.war.bands) {
    const b = x.s.slices.war.bands[id as BandId]!;
    if (b.of === x.to && !known.has(b.id) && !unheard.has(b.id) && typeof b.at === 'string' && !beaten.has(b.captain))
      known.set(b.id, { band: b.id, at: b.at, men: b.men, captain: b.captain, homeBy: b.homeBy, fact: null });
  }
  return [...known.values()].filter((b): b is Stand => b !== null).sort((a, b) => (a.band < b.band ? -1 : 1));
}

/** Soldiers who could act here. Men are shared out to the nearest places first, so one band cannot hold ten towns firmly. */
export function force(x: Asking): Tie | null {
  const bands = stands(x);
  if (bands.length === 0) return null;
  const w = ways(x.s.slices.land), need = (households: Int): Int => Math.ceil(households / x.n.housesPerMan);
  const near = bands.map((b) => ({ b, days: daysBetween(w, b.at, x.at.id) })).sort((p, q) => p.days - q.days);
  const tie = (firm: 1 | 2, b: Stand): Tie => ({
    kind: 'force', to: x.to, carrier: b.captain, firm, rests: b.fact ? [b.fact] : [],
    ending: b.homeBy !== null && b.homeBy < x.now + x.n.endingDays * DAY ? b.fact : null,
  });
  /** Is there a man for every eight houses here, once the places that lie nearer have had theirs? */
  const filled = (within: Int): boolean => {
    if (near[0]!.days > within) return false;
    const open = new Map<PlaceId, Int>(), { places } = x.s.slices.land, pairs: { b: Stand; at: PlaceId; days: Int }[] = [];
    for (const id in places) {
      const p = places[id as PlaceId]!;
      if (p.answersTo !== x.to && p.id !== x.at.id) continue;
      open.set(p.id, need(p.households));
      for (const b of bands) { const days = daysBetween(w, b.at, p.id); if (days <= within) pairs.push({ b, at: p.id, days }); }
    }
    pairs.sort((p, q) => p.days - q.days || (p.at < q.at ? -1 : p.at > q.at ? 1 : 0) || (p.b.band < q.b.band ? -1 : 1));
    // Men who have spent a winter there have married there, and only half of them are still the ruler's.
    const theirs = (b: Stand): boolean => { const came = b.fact && x.s.facts[b.fact]?.at, at = places[b.at]; return b.homeBy === null && typeof came === 'number' && at !== undefined && winteredMen(x.s, at, came); };
    const left = new Map(bands.map((b) => [b.band, theirs(b) ? Math.floor(b.men / 2) : b.men]));
    for (const { b, at } of pairs) {
      const men = Math.min(left.get(b.band)!, open.get(at)!);
      left.set(b.band, left.get(b.band)! - men);
      open.set(at, open.get(at)! - men);
    }
    return open.get(x.at.id) === 0;
  };
  return filled(x.n.forceFirmDays) ? tie(2, near[0]!.b) : filled(x.n.forceThinDays) ? tie(1, near[0]!.b) : null;
}
