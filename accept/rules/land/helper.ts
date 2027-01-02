/**
 * How Tempo checks Land: its package on the Lab's stage, with a small clock of its own. Written from docs/plan/land-and-rivals.md before anybody
 * here saw a result of Land's own proof. README.md lists what the document leaves open and how it is read here.
 */
import { it } from 'vitest';
import type {
  Ctx, Due, Fact, FactBase, FactData, FactId, FactKind, Int, Kit, LandApi, MindApi, Minute, Outcome, PersonId, PlaceId, State, System,
} from '@holds/contracts';
import { DAY, dice, fact, hear, mind } from '@holds/lab/stage';
import { part } from '@holds/whole';

/** Asleep until somebody asks for it: HOLDS_PROVE=land npx vitest run accept/rules/land */
export const AWAKE = (process.env['HOLDS_PROVE'] ?? '').includes('land');
export const proof: typeof it.skip = AWAKE ? it : it.skip;
/** HOLDS_WORLDS=400 plays the long run of section 17. Without it those tests look at a handful. */
export const WORLDS: Int = Number(process.env['HOLDS_WORLDS'] ?? 0);
export const long: typeof it.skip = AWAKE && WORLDS > 0 ? it : it.skip;

export interface Land { api: LandApi; system: System<'land'>; kit: Kit; mind: MindApi }
let usual: Land | undefined;
/** Land and Mind as they are, each asking the other. War, Court and Voice are the Lab's: they tell what stands in the State. */
export function land(): Land {
  if (usual) return usual;
  const from = mind().kit, ask = { ...from.ask }, kit: Kit = { ...from, ask };
  const its = part('land')(kit);
  ask.land = its.api;
  ask.mind = part('mind')(kit).api;
  return (usual = { ...its, kit, mind: ask.mind });
}
/** What somebody hears of it and when: at once where it happened, otherwise by talk, on foot and with one day of rest at the end (sections 3 and 8). */
const TURNS = ['place.left', 'place.joined', 'field.lost', 'field.won', 'waited', 'vow.broken', 'person.died', 'band.left', 'starved', 'shared', 'post.taken', 'tenth.paid'];

type More<K extends FactKind> = Partial<FactBase> & (K extends keyof FactData ? { data: FactData[K] } : { data?: null });
interface Waiting { at: Minute; seq: Int; due?: Due; news?: { who: PersonId; id: FactId } }
/**
 * A clock on which nothing runs but news and what Land itself put there. `tell` lets something happen now, `until` lets days go by, and `left` is
 * the day, counted from `from`, on which each place has left the ruler.
 */
export class Days {
  readonly s: State; readonly from: Minute; readonly land = land(); readonly made: Fact[] = [];
  private queue: Waiting[] = []; private seq = 0;
  /** `calendar`: what Land has put there already, if it has dealt this country itself. */
  constructor(s: State, calendar: readonly Due[] = []) { this.s = s; this.from = s.slices.time.now; for (const due of calendar) this.queue.push({ at: due.at, seq: this.seq++, due }); }
  get day(): number { return (this.s.slices.time.now - this.from) / DAY; }
  private ctx(): Ctx<'land'> {
    const { s, land: { kit } } = this;
    return { s, mine: s.slices.land, ask: kit.ask, dice: dice(s.seed), content: kit.content, tune: kit.tune, view: () => { throw new Error('Land asks for no View to reckon.'); } };
  }
  private take(o: Outcome<'land'>): void {
    this.s.slices.land = o.mine;
    for (const due of o.dues) if (due.to === 'land') this.queue.push({ at: Math.max(due.at, this.s.slices.time.now), seq: this.seq++, due });
    const ids: FactId[] = [];
    for (const { kind, cause, ...n } of o.facts) {
      const f = fact(this.s, kind, { ...n, cause: cause.map((c) => (typeof c === 'string' ? c : ids[c]!)) } as More<typeof kind>) as Fact;
      ids.push(f.id);
      this.spread(f);
    }
  }
  private spread(f: Fact): void {
    const { s } = this, { now } = s.slices.time;
    this.made.push(f);
    this.take(this.land.system.hear(f, this.ctx()));
    for (const p of f.seenBy) this.reaches(p, f.id);
    if (!f.where || !TURNS.includes(f.kind)) return;
    for (const p of Object.values(s.slices.land.places)) for (const who of new Set([p.holder, p.voice])) {
      if (!who || f.seenBy.includes(who) || p.id === f.where) continue;
      const way = this.land.api.travel(f.where, p.id, 'foot', now, s);
      if (way) this.queue.push({ at: now + way.minutes + DAY, seq: this.seq++, news: { who, id: f.id } });
    }
  }
  private reaches(who: PersonId, id: FactId): void {
    const f = this.s.facts[id] as Fact, h = this.s.slices.court.heard[who]?.find((x) => x.fact === id) ?? hear(this.s, who, f);
    if (this.land.system.news) this.take(this.land.system.news(who, h, this.ctx()));
  }
  /** Something happens now, and Land and everybody who sees it learn of it. */
  tell<K extends FactKind>(kind: K, more: More<K>): Fact {
    const f = fact(this.s, kind, more) as Fact;
    this.spread(f);
    return f;
  }
  /** Something that stands in the State already. */
  hears(f: Fact): Fact { this.spread(f); return f; }
  until(day: number): this {
    const end = this.from + day * DAY, { time } = this.s.slices;
    for (;;) {
      const next = this.queue.sort((a, b) => a.at - b.at || a.seq - b.seq)[0];
      if (!next || next.at > end) break;
      this.queue.shift();
      time.now = next.at;
      if (next.news) this.reaches(next.news.who, next.news.id);
      if (next.due) this.take(this.land.system.due(next.due, this.ctx()));
    }
    time.now = end;
    return this;
  }
  /** Whole days: whatever happens on the morning of day 8 and at its noon is day 8. */
  left(): Partial<Record<PlaceId, number>> {
    return Object.fromEntries(this.made.filter((f) => f.kind === 'place.left').map((f) => [f.where, Math.round((f.at - this.from) / DAY)]));
  }
}
