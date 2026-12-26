/**
 * A calendar, facts and news, and nothing else of a kernel: enough to run the ties and the wave on a real country for many years.
 * News goes at foot pace and rests a day, so it needs the days of the way and one more.
 */
import type { Fact, FactId, FactKind, Heard, Kit, MindApi, Minute, NewFact, Outcome, PersonId, PlaceId, Services, State } from '@holds/contracts';
import { ctxOf, kitWith, store } from './state.ts';
import { answers } from '../src/ties/index.ts';
import { wave, type Wave } from '../src/wave.ts';
import { daysBetween, ways } from '../src/ways.ts';

const DAY = 1440;
/** Nobody in the lab reads the rest, so it is not carried about. */
const CARRIED: ReadonlySet<FactKind> = new Set<FactKind>([
  'field.lost', 'field.won', 'place.left', 'place.joined', 'band.arrived', 'band.left', 'person.died', 'person.taken', 'vow.broken', 'vow.made', 'asked', 'post.taken',
  'ruler.named', 'war.called', 'waited', 'raid.done', 'shared', 'work.done', 'place.burned', 'person.married',
]);

export interface Sim {
  s: State;
  land: Wave;
  ask: Services;
  /** Something happens now. Everybody in `seenBy` knows it at once, and the rest of the country hears of it by and by. */
  emit(f: NewFact): FactId;
  /** Does something at a minute. */
  at(minute: Minute, work: () => void): void;
  run(until: Minute): void;
}
export interface Watcher { fact?(f: Fact): void }

export function simOf(s: State, hold: MindApi['hold'], changed: Record<string, number> = {}, watch: Watcher = {}): Sim {
  // Who has heard what, by fact, because the lab asks this a million times.
  const heard = new Map<PersonId, Map<FactId, Heard>>();
  const missing = kitWith({}, changed).ask;
  const ask: Services = { ...missing, mind: { hold } as MindApi, court: { post: missing.court.post, under: missing.court.under, knows: (who: PersonId, id: FactId) => heard.get(who)?.get(id) ?? null } as unknown as Services['court'] };
  const kit: Kit = { ...kitWith({}, changed), ask }, api = answers(kit), land = wave(kit, api), c = ctxOf(s, kit);
  ask.land = api as Services['land'];
  const queue: { at: Minute; seq: number; work: () => void }[] = [];
  let seq = 0;

  const later = (at: Minute, work: () => void): void => {
    const item = { at, seq: seq++, work };
    let low = 0, high = queue.length;
    // The queue runs backwards, so the next item is taken from the end.
    while (low < high) { const mid = (low + high) >> 1; if (queue[mid]!.at > at || (queue[mid]!.at === at && queue[mid]!.seq > item.seq)) low = mid + 1; else high = mid; }
    queue.splice(low, 0, item);
  };
  const keep = (o: Outcome<'land'>): void => {
    for (const f of o.facts) emit(f as NewFact);
    for (const d of o.dues) later(d.at, () => keep(d.what === 'accounts' ? land.accounts(c, d.at) : land.due(d, c)));
  };
  const learn = (who: PersonId, f: Fact, how: Heard['how']): void => {
    let mine = heard.get(who);
    if (!mine) heard.set(who, (mine = new Map()));
    if (mine.has(f.id)) return;
    const h: Heard = { fact: f.id, as: f.data, from: null, at: s.slices.time.now, how };
    mine.set(f.id, h);
    keep(land.news(who, h, c));
  };
  function emit(f: NewFact): FactId {
    const id = store(s, f), fact = s.facts[id]!;
    watch.fact?.(fact);
    keep(land.hear(fact, c));
    for (const who of f.seenBy) learn(who, fact, 'saw');
    if (!CARRIED.has(f.kind) || !f.where) return id;
    const w = ways(s.slices.land);
    for (const place in s.slices.land.places) {
      const days = daysBetween(w, f.where, place as PlaceId);
      if (days >= 99) continue;
      later(f.at + (days === 0 ? 0 : days + 1) * DAY, () => {
        const p = s.slices.land.places[place as PlaceId]!;
        for (const who of new Set([p.holder, p.voice])) if (who) learn(who, fact, 'told');
      });
    }
    return id;
  }
  return {
    s, land, ask, emit, at: later,
    run(until) {
      while (queue.length > 0 && queue[queue.length - 1]!.at <= until) {
        const item = queue.pop()!;
        s.slices.time.now = Math.max(s.slices.time.now, item.at);
        item.work();
      }
      s.slices.time.now = until;
    },
  };
}
