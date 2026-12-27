/**
 * A calendar, facts and news, and nothing else of a kernel: enough to run the ties and the wave on a real country for many years.
 * News goes at foot pace and rests a day, so it needs the days of the way and one more.
 * All that happens later is a line in a list and never a function, so a world can be copied in the middle of a year and run twice.
 */
import type { Due, Fact, FactId, FactKind, Heard, Kit, MindApi, Minute, NewFact, Outcome, PersonId, PlaceId, Services, State } from '@holds/contracts';
import { ctxOf, kitWith, store } from './state.ts';
import { answers } from '../src/ties/index.ts';
import { wave, type Wave } from '../src/wave.ts';
import { daysBetween, ways } from '../src/ways.ts';

const DAY = 1440;
/** Nobody in the lab reckons on the rest or looks it up by who has heard it, so it is not carried about. */
const CARRIED: ReadonlySet<FactKind> = new Set<FactKind>([
  'field.lost', 'field.won', 'place.left', 'place.joined', 'band.arrived', 'band.left', 'person.died', 'person.taken', 'vow.broken', 'asked', 'post.taken',
  'ruler.named', 'claim.made', 'war.called', 'waited', 'raid.done', 'place.burned', 'person.married',
]);

export interface Item { at: Minute; seq: number; what: string; data: unknown }
export interface Data { s: State; queue: Item[]; seq: number; heard: Map<PersonId, Map<FactId, Heard>> }
export interface Sim {
  data: Data;
  s: State;
  land: Wave;
  ask: Services;
  /** Something happens now. Everybody in `seenBy` knows it at once, and the rest of the country hears of it by and by. */
  emit(f: NewFact): FactId;
  later(at: Minute, what: string, data?: unknown): void;
  run(until: Minute): void;
}
export interface Setup {
  changed?: Record<string, number>;
  /** What else can come due, by name. */
  on?: Record<string, (data: never, sim: Sim) => void>;
  saw?: (f: Fact, sim: Sim) => void;
  /** Whose news matters. Everybody's, if it is left out. */
  listens?: (at: PlaceId, s: State) => boolean;
}
export const fresh = (s: State): Data => ({ s, queue: [], seq: 0, heard: new Map() });
export const copy = (d: Data): Data => structuredClone(d);

export function simOf(data: Data, hold: MindApi['hold'], { changed = {}, on = {}, saw, listens }: Setup = {}): Sim {
  const { s, heard, queue } = data, base = kitWith({}, changed);
  const ask: Services = { ...base.ask, mind: { hold } as MindApi, court: { post: base.ask.court.post, under: base.ask.court.under, knows: (who: PersonId, id: FactId) => heard.get(who)?.get(id) ?? null } as unknown as Services['court'] };
  const kit: Kit = { ...base, ask }, api = answers(kit), land = wave(kit, api), c = ctxOf(s, kit);
  ask.land = api as Services['land'];

  const later = (at: Minute, what: string, about: unknown = null): void => {
    const item: Item = { at, seq: data.seq++, what, data: about };
    let low = 0, high = queue.length;
    // The list runs backwards, so the next item is taken from its end.
    while (low < high) { const mid = (low + high) >> 1; if (queue[mid]!.at > at || (queue[mid]!.at === at && queue[mid]!.seq > item.seq)) low = mid + 1; else high = mid; }
    queue.splice(low, 0, item);
  };
  const keep = (o: Outcome<'land'>): void => {
    for (const f of o.facts) emit(f as NewFact);
    for (const d of o.dues) later(d.at, 'due', d);
  };
  const hears = (who: PersonId): boolean => { const { places } = s.slices.land; for (const id in places) { const p = places[id as PlaceId]!; if ((p.holder === who || p.voice === who) && listens!(p.id, s)) return true; } return false; };
  const learn = (who: PersonId, f: Fact, how: Heard['how']): void => {
    let mine = heard.get(who);
    if (!mine) heard.set(who, (mine = new Map()));
    if (mine.has(f.id)) return;
    const h: Heard = { fact: f.id, as: f.data, from: null, at: s.slices.time.now, how };
    mine.set(f.id, h);
    if (!listens || hears(who)) keep(land.news(who, h, c));
  };
  function emit(f: NewFact): FactId {
    const id = store(s, f), fact = s.facts[id]!;
    saw?.(fact, sim);
    keep(land.hear(fact, c));
    for (const who of f.seenBy) learn(who, fact, 'saw');
    if (!CARRIED.has(f.kind) || !f.where) return id;
    const w = ways(s.slices.land);
    for (const place in s.slices.land.places) {
      const days = daysBetween(w, f.where, place as PlaceId);
      if (days < 99 && (!listens || listens(place as PlaceId, s))) later(f.at + (days === 0 ? 0 : days + 1) * DAY, 'news', { at: place, fact: id });
    }
    return id;
  }
  const own: Record<string, (d: never) => void> = {
    due: (d: Due) => { if (!listens || listens((d.data as { at: PlaceId }).at, s)) keep(land.due(d, c)); },
    accounts: () => {
      const places = Object.fromEntries(Object.entries(s.slices.land.places).filter(([id]) => !listens || listens(id as PlaceId, s)));
      const { dues } = land.accounts({ ...c, mine: { ...c.mine, places } }, s.slices.time.now);
      for (const d of dues) later(d.at, 'due', d);
    },
    news: ({ at, fact }: { at: PlaceId; fact: FactId }) => {
      const p = s.slices.land.places[at]!;
      for (const who of new Set([p.holder, p.voice])) if (who) learn(who, s.facts[fact]!, 'told');
    },
  };
  const sim: Sim = {
    data, s, land, ask, emit, later,
    run(until) {
      while (queue.length > 0 && queue[queue.length - 1]!.at <= until) {
        const item = queue.pop()!;
        s.slices.time.now = Math.max(s.slices.time.now, item.at);
        const work = on[item.what] ?? own[item.what];
        if (!work) throw new Error(`Nothing answers for ${item.what}.`);
        work(item.data as never, sim);
      }
      s.slices.time.now = until;
    },
  };
  return sim;
}
