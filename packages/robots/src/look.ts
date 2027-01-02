/** What a robot sees: its View, and short questions about it. Nothing here looks anywhere else, so no robot knows more than a player could. */
import type { Act, Aim, Dice, Form, Int, KnownPlace, Minute, PersonId, PlaceId, PowerId, Verb, View } from '@holds/contracts';
import { DAY } from './campaign.ts';
import { fit, type Idea } from './hands.ts';

/** What a robot remembers of its own reign: when it last did something, how often, and what it noted. */
export class Memory {
  readonly last = new Map<string, Minute>();
  readonly times = new Map<string, Int>();
  readonly notes = new Map<string, string>();
  /** The last things that took time, the newest first. One of them may have been interrupted. */
  begun: Act[] = [];
  did(act: Act): void { if (act.verb === 'go' || act.verb === 'see' || act.verb === 'share') this.begun = [act, ...this.begun].slice(0, 5); }
}
const base = (at: PlaceId): PlaceId => (at.includes('/') ? (at.slice(0, at.indexOf('/')) as PlaceId) : at);

const meant = (f: Form, a: Act): boolean =>
  f.verb === a.verb && f.at === a.at && f.venue === a.venue && f.aims[0] === a.say?.aim && f.about[0] === (a.about ?? undefined) && a.to.length === f.to.length && a.to.every((p) => f.to.includes(p));

/** What somebody never does, whatever else they do. Such an act is no way to carry out an idea, so the next one is tried. */
export type Never = (a: Act, l: Look) => boolean;

export class Look {
  readonly v: View;
  readonly dice: Dice;
  readonly mem: Memory;
  readonly now: Minute;
  readonly me: PersonId;
  /** The place I stand in, or null on the road. */
  readonly here: PlaceId | null;
  readonly power: PowerId | null;
  /** If nothing else is done, it waits until then at the longest. */
  until: Minute | undefined;
  private readonly never: readonly Never[];
  constructor(v: View, dice: Dice, mem: Memory, never: readonly Never[] = []) {
    this.never = never;
    this.v = v;
    this.dice = dice;
    this.mem = mem;
    this.now = v.now;
    this.me = v.me.id;
    this.here = typeof v.at === 'string' ? base(v.at) : null;
    this.power = v.powers.find((p) => p.head === this.me)?.id ?? null;
  }

  /** The same View for another habit in the same head, which remembers for itself. */
  as(mem: Memory): Look { return new Look(this.v, this.dice, mem, this.never); }

  // ---------------------------------------------------------------- doing

  /** The first form that covers the idea, filled in. Null if there is none, so that ideas can be tried one after the other. */
  do(verb: Verb, idea: Idea = {}): Act | null {
    for (const f of this.v.can) if (f.verb === verb) { const act = this.fit(f, idea); if (act) return act; }
    return null;
  }
  fit(f: Form, idea: Idea): Act | null {
    const act = fit(f, idea, this.me, this.now);
    return act && this.isWilling(act) ? act : null;
  }
  private isWilling(a: Act): boolean { return !this.never.some((n) => n(a, this)); }
  /** Whether marching out for this would be against its nature. */
  wouldGo(aim: Aim): boolean { return this.isWilling({ by: this.me, verb: 'go', to: [], venue: 'road', at: this.seat ?? 'l:nowhere', before: [], about: null, say: { aim } as Act['say'], give: [], want: [], until: null }); }
  /** Goes on with what was interrupted. The game offers it as a form that leaves nothing open, so one with a choice of gifts is a new act. */
  again(): Act | null {
    const kept = this.v.can.find((x) => !x.blocked && x.again)?.again;
    if (kept) return structuredClone(kept);
    const f = this.v.can.find((x) => x.parts.length === 0 && !x.goals && x.costs > 0 && !x.blocked && this.mem.begun.some((a) => meant(x, a)));
    return f ? this.mem.begun.find((a) => meant(f, a))! : null;
  }
  wait(until?: Minute): Act {
    const act = (until === undefined ? null : this.do('wait', { until })) ?? this.do('wait');
    if (!act) throw new Error('Nobody can wait here.');
    return act;
  }
  isDue(days: Int, key: string): boolean { const last = this.mem.last.get(key); return last === undefined || this.now >= last + days * DAY; }
  /** At most once in so many days. It counts only if it could be done. */
  every(days: Int, key: string, act: () => Act | null): Act | null {
    if (!this.isDue(days, key)) return null;
    const done = act();
    if (done) this.did(key);
    return done;
  }
  once(key: string, act: () => Act | null): Act | null { return this.every(1_000_000, key, act); }
  /** The same with each of them, one after the other. */
  each<T extends string>(days: Int, key: string, all: readonly T[], act: (x: T) => Act | null): Act | null {
    for (const x of all) { const done = this.every(days, `${key} ${x}`, () => act(x)); if (done) return done; }
    return null;
  }
  did(key: string): void { this.mem.last.set(key, this.now); this.mem.times.set(key, this.times(key) + 1); }
  times(key: string): Int { return this.mem.times.get(key) ?? 0; }

  // ---------------------------------------------------------------- people

  form(verb: Verb, fits: (f: Form) => boolean = () => true): Form | undefined { return this.v.can.find((f) => f.verb === verb && !f.blocked && fits(f)); }
  get talk() { return this.v.scene.kind === 'meeting' ? this.v.scene : null; }
  /** People here who take orders from me, those with a seat at the table first. */
  get mine(): PersonId[] {
    const to = this.form('order', (f) => f.venue !== 'letter')?.to ?? [], seated = this.v.table.flatMap((x) => (x ? [x.id] : []));
    return [...to].sort((a, b) => Number(seated.includes(b)) - Number(seated.includes(a)));
  }
  /** Everybody here I could sit down with. */
  get company(): PersonId[] { return [...new Set(this.v.can.filter((f) => f.verb === 'see' && this.isHere(f.at) && !f.blocked).flatMap((f) => f.to))]; }
  get door(): PersonId[] { return this.v.door.map((d) => d.who.id); }
  /** Whoever holds or speaks for places that answer to me, but not where I sit. */
  get holders(): PersonId[] { return this.peopleOf(this.places.filter((p) => p.id !== this.seat)); }
  get neighbours(): PersonId[] { return this.peopleOf(this.others); }
  get rulers(): PersonId[] { return this.v.powers.flatMap((p) => (p.head && p.head !== this.me ? [p.head] : [])); }
  private peopleOf(places: readonly KnownPlace[]): PersonId[] {
    return [...new Set(places.flatMap((p) => [p.holder?.value, p.voice?.value]).filter((p): p is PersonId => !!p && p !== this.me))];
  }

  // ---------------------------------------------------------------- places

  isHere(at: PlaceId): boolean { return this.here !== null && base(at) === this.here; }
  place(id: PlaceId): KnownPlace | undefined { return this.v.places.find((p) => p.id === base(id)); }
  get places(): KnownPlace[] { return this.v.places.filter((p) => p.whose.value !== null && p.whose.value === this.power); }
  /** Where I live: the place of mine that I hold myself. */
  get seat(): PlaceId | null { return (this.places.find((p) => p.holder?.value === this.me) ?? this.places[0])?.id ?? null; }
  get home(): boolean { return this.seat !== null && this.here === this.seat; }
  /** What does not answer to me, the nearest first. */
  get others(): KnownPlace[] {
    const from = this.seat ?? this.here, far = (p: KnownPlace): Int => (from ? this.days(from, p.id) : 0);
    return this.v.places.filter((p) => p.whose.value !== this.power).sort((a, b) => far(a) - far(b) || (a.id < b.id ? -1 : 1));
  }
  /** Days on foot by the roads I know. 999: no way. */
  days(from: PlaceId, to: PlaceId): Int { return this.ways(base(from)).get(base(to)) ?? 999; }
  private readonly known = new Map<PlaceId, Map<PlaceId, Int>>();
  private ways(from: PlaceId): Map<PlaceId, Int> {
    const old = this.known.get(from);
    if (old) return old;
    const winter = this.v.date.season === 'winter', far = new Map<PlaceId, Int>([[from, 0]]), open = new Set([from]);
    this.known.set(from, far);
    while (open.size > 0) {
      const at = [...open].reduce((a, b) => (far.get(b)! < far.get(a)! ? b : a));
      open.delete(at);
      for (const r of this.v.roads) {
        const next = r.a === at ? r.b : r.b === at ? r.a : null, days = winter ? r.days.winter : r.days.summer;
        if (next === null || days === null || far.get(at)! + days >= (far.get(next) ?? 999)) continue;
        far.set(next, far.get(at)! + days);
        open.add(next);
      }
    }
    return far;
  }
  /** In the middle of a battle. The evening before is a field too, and there one can still talk, write and give orders. */
  get fights(): boolean { return this.v.scene.kind === 'field' && this.v.scene.phase !== 'eve'; }
  /** Who would stand on the wall, as far as anybody told me: one from every second household, and the guard. */
  strength(p: KnownPlace): Int {
    const bands = this.v.bands.filter((b) => b.whose === p.whose.value && base(b.at.value) === p.id).reduce((n, b) => n + b.men.value, 0);
    return Math.floor((p.households?.value ?? 200) / 2) + Math.max(bands, p.garrisoned.value ? 40 : 0);
  }
  /** How many men it takes to get in: twice as many as stand there, more against a bank and most against stone. */
  enough(p: KnownPlace): Int { return Math.floor((this.strength(p) * [20, 25, 34][p.wall?.value ?? 0]!) / 10); }
  /** My men, here or anywhere. */
  men(at?: PlaceId): Int { return this.v.bands.filter((b) => b.whose === this.power && (!at || base(b.at.value) === at)).reduce((n, b) => n + b.men.value, 0); }
  stock(what: 'grain' | 'silver' | 'hands'): Int { return this.v.stocks[what]?.value ?? 0; }
  /** What the people at my seat eat in a month: four sacks a household. */
  get month(): Int { return 4 * (this.place(this.seat ?? 'l:')?.households?.value ?? 200); }
}
