/**
 * A small country and a small clock, so that affairs can be run without any screen and before anybody else's part is there. Court, Land and War are
 * a few lines each here and answer by dice. It is no second kernel: the rules never import it, and what it finds is asked again on the real one.
 */
import type {
  Act, Affair, Card, Content, Ctx, Dice, Due, Fact, FactId, FactKind, Goal, Heard, Minute, NewFact, Outcome, Person, PersonId, Place, PlaceId, Post, Power, PowerId, Ref, Road, Services, State, Stance, System,
} from '@holds/contracts';
import { empty } from '../src/index.ts';
import { base, byId, DAY, near, powerOf, whereIs, YEAR } from '../src/look.ts';

export function dice(seed: number): Dice {
  const hash = (key: readonly string[]): number => {
    let h = 2166136261 ^ Math.imul(seed + 1, 0x9e3779b1);
    for (const part of key) { for (let i = 0; i < part.length; i++) h = Math.imul(h ^ part.charCodeAt(i), 16777619); h = Math.imul(h ^ 31, 16777619); }
    h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
    return h >>> 0;
  };
  return {
    chance: (perMille, ...key) => hash(key) % 1000 < perMille,
    pick: (from, ...key) => from[hash(key) % from.length] as (typeof from)[number],
    int: (low, high, ...key) => low + (hash(key) % (high - low + 1)),
  };
}
const letters = ['D', 'C', 'N', 'H'] as const;
const goal = (that: Goal['that'], who: Ref, what: Ref | null, not?: boolean): Goal => ({ that, who, what, ...(not ? { not: true as const } : {}) });

/** Forty-eight places on a crooked grid, eight powers, and about a hundred and sixty people with a life of their own. */
export function country(seed: number): State {
  const d = dice(seed), places: Record<PlaceId, Place> = {}, roads: Road[] = [], people: Record<PersonId, Person> = {}, posts: Record<string, Post> = {};
  const cards: Record<PersonId, Card> = {}, stances: Record<PersonId, Stance[]> = {}, powers: Record<PowerId, Power> = {}, bands: State['slices']['war']['bands'] = {};
  const at = (x: number, y: number): PlaceId => `l:${x}-${y}`;
  const person = (id: string, home: PlaceId, age: number, kin: Person['kin'] = []): PersonId => {
    const p = `p:${id}` as PersonId, born = -(age * YEAR) - d.int(0, YEAR - 1, 'born', id);
    people[p] = { id: p, name: `n.${id}`, sex: d.chance(500, 'sex', id) ? 'f' : 'm', people: `n:${d.int(1, 4, 'people', home)}`, born, dead: null, home, kin, code: null, skill: {}, honesty: 3, courage: d.int(1, 5, 'courage', id) };
    for (const k of kin) people[k.who]?.kin.push({ who: p, as: k.as === 'parent' ? 'child' : k.as === 'child' ? 'parent' : k.as });
    return p;
  };
  const post = (job: string, of: PowerId, where: PlaceId, who: PersonId | null, since: number): void => {
    const id = `j:${job}@${where}` as const;
    posts[id] = { id, of, at: [where], job, who, since, givenBy: null, handedOver: since, unpaid: 0 };
  };
  const seats: PlaceId[] = [at(3, 2), at(0, 0), at(7, 0), at(0, 5), at(7, 5), at(4, 5), at(5, 0), at(1, 3)];
  for (let y = 0; y < 6; y++) for (let x = 0; x < 8; x++) {
    const id = at(x, y);
    let owner = 0, least = 99;
    seats.forEach((s, i) => { const [sx, sy] = s.slice(2).split('-').map(Number) as [number, number], far = Math.abs(sx - x) + Math.abs(sy - y) + (i === 0 ? 1 : 0); if (far < least) { least = far; owner = i; } });
    const h = d.int(40, 500, 'households', id);
    places[id] = {
      id, name: `n.${id}`, people: `n:${d.int(1, 4, 'people', id)}`, x: x * 100, y: y * 100, kind: 'town', households: seats.includes(id) ? 600 : h, larder: 12, stock: { grain: h * 4, silver: Math.floor(h / 4), hands: Math.floor(h / 5) },
      wall: d.chance(250, 'wall', id) ? 1 : 0, gift: d.chance(200, 'crossing', id) ? 'crossing' : null, holder: null, voice: null, answersTo: `w:${owner}`, works: [],
    };
    if (x > 0 && !d.chance(150, 'no-road', id, 'w')) roads.push({ id: `r:${id.slice(2)}w`, a: at(x - 1, y), b: id, kind: 'road', days: { summer: d.int(1, 2, 'days', id, 'w'), winter: 3 } });
    if (y > 0 && !d.chance(150, 'no-road', id, 'n')) roads.push({ id: `r:${id.slice(2)}n`, a: at(x, y - 1), b: id, kind: 'track', days: { summer: d.int(1, 3, 'days', id, 'n'), winter: 4 } });
  }
  seats.forEach((seat, i) => {
    const w = `w:${i}` as PowerId, head = person(`head-${i}`, seat, d.int(28, 60, 'age', seat));
    const heir = person(`heir-${i}`, seat, d.int(18, 24, 'heir', seat), [{ who: head, as: 'parent' }]), elder = person(`elder-${i}`, seat, d.int(26, 30, 'elder', seat), [{ who: head, as: 'parent' }]);
    powers[w] = { id: w, name: `n.${w}`, head, seat, council: [], heir, under: i > 0 && i < 5 && d.chance(250, 'under', w) ? `w:${i + 1}` : i === 0 ? 'w:1' : null, custom: 'c' };
    people[heir]?.kin.push({ who: elder, as: 'sibling' }); people[elder]?.kin.push({ who: heir, as: 'sibling' });
    const jobs = i === 0 ? ['steward', 'watch_captain', 'priest', 'factor', 'horse_master'] : ['steward', 'watch_captain', 'priest'];
    for (const job of jobs) {
      const abroad = d.chance(350, 'abroad', w, job), home = abroad ? at(d.int(0, 7, 'hx', w, job), d.int(0, 5, 'hy', w, job)) : seat;
      const who = person(`${job}-${i}`, home, d.int(24, 66, 'age', w, job));
      post(job, w, seat, who, -d.int(30, 1500, 'since', w, job) * DAY);
      if (d.chance(500, 'kin', w, job)) person(`${job}-${i}-kin`, seat, d.int(17, 30, 'kin-age', w, job), [{ who, as: 'parent' }]);
      if (job === 'watch_captain') bands[`b:guard-${i}`] = { id: `b:guard-${i}`, of: w, captain: who, from: null, men: 60, mounted: false, at: i > 0 && d.chance(500, 'garrison', w) ? seat : seat, homeBy: null, food: 900, unpaid: d.int(0, 2, 'unpaid', w) };
      powers[w].council.push(who);
    }
    post(i === 0 ? 'tollmaster' : 'factor', w, seat, null, 0);
    if (i === 0) for (const x of ['lamp', 'groom', 'cook', 'clerk']) person(x, seat, d.int(20, 60, 'age', x));
  });
  for (const place of Object.values(places)) {
    if (seats.includes(place.id)) { place.holder = powers[place.answersTo as PowerId]?.head ?? null; place.voice = place.holder; continue; }
    const key = place.id.slice(2), holder = person(`h-${key}`, place.id, d.int(25, 65, 'age', place.id));
    place.holder = holder; place.voice = d.chance(700, 'voice', place.id) ? holder : person(`v-${key}`, place.id, d.int(30, 70, 'v-age', place.id));
    if (d.chance(600, 'heir', place.id)) person(`c-${key}`, d.chance(250, 'surety', place.id) ? (powers[place.answersTo as PowerId]?.seat as PlaceId) : place.id, d.int(12, 30, 'c-age', place.id), [{ who: holder, as: 'parent' }]);
    if (d.chance(350, 'spouse', place.id)) { const s = person(`s-${key}`, place.id, d.int(25, 60, 's-age', place.id), [{ who: holder, as: 'spouse' }]); if (d.chance(300, 'widow', place.id)) (people[s] as Person).dead = -d.int(20, 400, 'died', place.id) * DAY; }
    if (d.chance(130, 'garrison', place.id)) bands[`b:g-${key}`] = { id: `b:g-${key}`, of: place.answersTo as PowerId, captain: `p:watch_captain-${(place.answersTo as string).slice(2)}` as PersonId, from: powers[place.answersTo as PowerId]?.seat ?? null, men: 20, mounted: false, at: place.id, homeBy: null, food: 100, unpaid: 0 };
  }
  const leader = 'p:head-0' as PersonId, all = (Object.keys(people) as PersonId[]).sort(byId);
  for (const me of all) {
    if (me === leader || people[me]?.dead !== null) continue;
    const p = people[me] as Person, home = base(p.home), kin = p.kin.map((k) => k.who), w = places[home]?.answersTo as PowerId;
    const roll = (n: number, what: string) => d.int(0, n - 1, what, me), lord = powers[w]?.head as PersonId, someone = all[roll(all.length, 'someone')] as PersonId;
    const wants: Goal[] = [goal('holds', me, home), goal('gets', me, `j:steward@${powers[w]?.seat as PlaceId}`), goal('returns', kin[0] ?? me, home), goal('is-asked', me, w), goal('pays', lord, me), goal('gets', me, 's:silver'), goal('marries', me, null), goal('holds', home, null)];
    cards[me] = {
      want: wants[roll(8, 'want')] as Goal, settlesFor: wants[roll(8, 'settles')] as Goal, fear: [goal('loses', me, home), goal('dies', kin[0] ?? me, null), goal('is-shamed', me, lord), goal('loses', me, `j:steward@${powers[w]?.seat as PlaceId}`)][roll(4, 'fear')] as Goal,
      line: goal('dies', kin[0] ?? me, null), protects: d.chance(500, 'protects', me) ? home : (kin[0] ?? null), believesWrongly: null, elsewhere: [], ownDate: null, talksTo: [someone], trusts: kin.slice(0, 1), caresFor: kin, watches: [lord],
      rolls: { pro: 0, con: 0, silence: 0 }, goodLeader: 0, cannotRespect: 0,
    };
    stances[me] = [];
    const picture = { far: {}, near: {} } as Stance['picture'], blank = { sentence: { line: 'x', from: [] }, seenDoneToOthers: [], picture, pleased: {} };
    if (d.chance(220, 'injured', me)) stances[me].push({ ...blank, about: d.chance(400, 'by-lord', me) ? lord : someone, owes: [], injuries: [{ fact: `f:old-${me.slice(2)}`, repairedBy: null }] });
    if (d.chance(150, 'owes', me)) stances[me].push({ ...blank, about: all[roll(all.length, 'lender')] as PersonId, owes: [{ fact: `f:old-${me.slice(2)}`, size: 2 }], injuries: [] });
    stances[me] = stances[me].filter((x) => x.about !== me);
  }
  const facts: State['facts'] = {}, about: State['about'] = {};
  for (const me of Object.keys(stances) as PersonId[]) for (const x of stances[me] ?? []) for (const id of [...x.injuries.map((i) => i.fact), ...x.owes.map((i) => i.fact)]) {
    facts[id] = { id, kind: 'judged', at: -d.int(10, 300, 'old', id) * DAY, where: people[me]?.home ?? null, by: x.about, who: [me], act: null, data: null, charges: [], cause: [], seenBy: [me, x.about] };
    (about[me] ??= []).push(id); (about[x.about] ??= []).push(id);
  }
  const vows: State['slices']['court']['vows'] = {};
  for (const me of all) if (d.chance(60, 'oath', me) && me !== leader) vows[`v:${me.slice(2)}`] = { id: `v:${me.slice(2)}`, kind: 'oath', by: me, to: [`p:head-${d.int(1, 7, 'to', me)}`], words: {} as Act, heard: [], due: null, state: 'open' };
  const bodies: State['slices']['time']['bodies'] = {};
  for (const me of all) bodies[me] = { at: (posts && Object.values(posts).find((j) => j.who === me)?.at[0]) || (people[me] as Person).home, doing: null, paused: null, then: [] };
  return {
    v: 1, seed, facts, about, ext: {},
    slices: {
      time: { now: 0, seq: 0, gear: 'run', nightsAwake: 0, evening: 0, bodies, queue: [] },
      court: { leader, people, posts, seats: ['p:steward-0', 'p:watch_captain-0', 'p:priest-0', 'p:factor-0', 'p:horse_master-0', null, null], doorkeeper: 'p:lamp', heard: {}, vows, riders: {} },
      mind: { cards, stances, silences: {}, inner: {}, landed: {}, pairs: {} },
      land: { places, roads, usages: [], rounds: { 'n:4': [at(2, 2), at(5, 3), at(2, 2), at(6, 4)] }, kept: {}, sky: [] },
      rivals: { powers, beliefs: {}, plans: {} }, war: { bands, field: null, sieges: [], calls: [], captives: [], taken: {} }, affairs: empty(), chronicle: {} as never, voice: { said: [] },
    },
  };
}

const SAYS: Partial<Record<Act['verb'], FactKind>> = {
  ask: 'asked', offer: 'asked', tell: 'said', show: 'shown', order: 'order.given', promise: 'vow.made', swear: 'vow.made', threaten: 'vow.made', refuse: 'said', name: 'named', call: 'war.called', judge: 'judged',
  appoint: 'post.given', dismiss: 'post.taken', share: 'shared', seat: 'seat.moved', yield: 'said',
};
export interface Options { knobs?: Record<string, number>; content: Content; sky?: boolean }
type Item = { at: Minute; lane: number; seq: number; run: () => void };

/** The small clock. `play` begins one act for the leader and returns when something needs them. */
export class Little {
  s: State; readonly c: Ctx<'affairs'>; readonly stops: number[] = []; readonly many: number[] = []; watches = 0;
  private readonly sys: System<'affairs'>; private readonly queue: Item[] = []; private seq = 0; private id = 0; private woke = false;
  private readonly ear = new Map<PersonId, Map<FactId, Heard>>(); private readonly d: Dice;
  readonly count = new Map<string, number>();
  constructor(seed: number, sys: System<'affairs'>, o: Options) {
    this.s = country(seed); this.sys = sys; this.d = dice(seed * 7919 + 13);
    const { s, d } = this, knobs = new Map(o.content.knobs.map((k) => [k.id, k.value])), memo = new Map<string, PlaceId[]>();
    const minutes = (a: PlaceId, b: PlaceId): number | null => { if (a === b) return 0; for (let n = 1; n <= 24; n += n < 8 ? 1 : 4) if (near(a, n, s, memo).includes(b)) return n * 480; return null; };
    const ask = {
      mind: {
        own: (_w: PersonId, _s: State, could?: Act[]) => (could && could.length > 0 ? { does: could[d.int(0, 3, 'own', String(s.slices.time.now), could[0]?.by ?? '') % could.length] as Act, because: [{ kind: 'want', weight: 1, fact: null, fn: null, line: 'x' }] } : null),
        wake: (door: PersonId, h: Heard) => ({ wake: d.chance(700, 'wake', h.fact), tellBy: s.slices.time.now + d.pick([7, 10, 15, 21], 'tell', door) * DAY, because: [{ kind: 'door', weight: 1, fact: h.fact, fn: null, line: 'x' }] }),
        when: (_w: PersonId, due: number) => ({ says: due, because: [] }), charge: (a: Act) => this.charge(a), contact: () => 0, pace: () => 100,
        manner: (who: PersonId) => ({ letter: d.pick(letters, 'letter', who) }), decide: () => ({ does: 'stalls' }),
      },
      land: {
        travel: (from: PlaceId | { road: [PlaceId, PlaceId] }, to: PlaceId, how: string) => { const m = minutes(typeof from === 'string' ? base(from) : from.road[1], base(to)); return m === null ? null : { minutes: how === 'rider' ? m : m * 3, via: [] }; },
        burdens: (who: PersonId) => (d.chance(300, 'burden', who, String(Math.floor(s.slices.time.now / (90 * DAY)))) ? ['f:tax'] : []), ties: () => [], doors: () => [], margins: () => ({ holder: 0, voice: 0 }),
      },
      court: {
        knows: (who: PersonId, id: FactId) => this.ear.get(who)?.get(id) ?? (s.facts[id]?.seenBy.includes(who) ? { fact: id, as: null, from: null, at: 0, how: 'saw' } : null),
        under: (roof: PlaceId) => { const seen: PersonId[] = []; for (const [p, x] of Object.entries(s.slices.court.people)) if (x.dead === null && base(x.home) === base(roof)) seen.push(p as PersonId); return seen.sort((a, b) => (a === 'p:lamp' ? -1 : b === 'p:lamp' ? 1 : byId(a, b))); },
        post: (who: PersonId) => { const own: Post[] = [], all = s.slices.court.posts; for (const id in all) if (all[id as Post['id']]?.who === who) own.push(all[id as Post['id']] as Post); return own; }, face: () => ({}),
      },
      war: {}, voice: {},
    } as unknown as Services;
    this.c = { s, mine: s.slices.affairs, ask, dice: d, content: o.content, tune: (id) => { const v = o.knobs?.[id] ?? knobs.get(id); if (v === undefined) throw new Error(`No knob "${id}".`); return v; }, view: () => { throw new Error('No view here.'); } };
    const begun = sys.begin({ first: false, lastNight: [], rivals: 0 }, this.c, []);
    for (const [who, at] of Object.entries((begun as { here?: Record<string, PlaceId> }).here ?? {})) { const b = this.s.slices.time.bodies[who as PersonId]; if (b) b.at = at; }
    this.keep(begun);
    if (o.sky !== false) this.at(DAY, 3, () => this.sky());
  }
  get now(): number { return this.s.slices.time.now; }
  get leader(): PersonId { return this.s.slices.court.leader; }
  private at(at: Minute, lane: number, run: () => void): void { this.queue.push({ at: Math.max(at, this.now), lane, seq: this.seq++, run }); this.up(this.queue.length - 1); }
  private less(a: Item, b: Item): boolean { return a.at !== b.at ? a.at < b.at : a.lane !== b.lane ? a.lane < b.lane : a.seq < b.seq; }
  private up(i: number): void { const q = this.queue; while (i > 0) { const p = (i - 1) >> 1; if (!this.less(q[i] as Item, q[p] as Item)) return; [q[i], q[p]] = [q[p] as Item, q[i] as Item]; i = p; } }
  private pop(): Item {
    const q = this.queue, first = q[0] as Item, last = q.pop() as Item;
    if (q.length > 0) { q[0] = last; for (let i = 0; ;) { let m = i; for (const j of [2 * i + 1, 2 * i + 2]) if (j < q.length && this.less(q[j] as Item, q[m] as Item)) m = j; if (m === i) break; [q[i], q[m]] = [q[m] as Item, q[i] as Item]; i = m; } }
    return first;
  }

  // -------------------------------------------------------------- facts and news
  private todo: Fact[] = []; private news: [PersonId, Heard][] = []; private acts: Act[] = []; private busy = false;
  fact(kind: FactKind, m: Partial<Fact>): FactId {
    const id = `f:${++this.id}` as FactId;
    const f = { id, kind, at: this.now, where: null, by: null, who: [], act: null, data: null, charges: [], cause: [], seenBy: [], ...m } as unknown as Fact;
    this.s.facts[id] = f; this.todo.push(f);
    for (const ref of new Set([f.by, f.where && base(f.where), ...f.who, ...(f.act?.to ?? []), f.act?.about].filter((x): x is Ref => !!x && 'plw'.includes(x.slice(0, 1))))) (this.s.about[ref] ??= []).push(id);
    this.count.set(kind, (this.count.get(kind) ?? 0) + 1);
    for (const x of f.charges) if (x.harm && f.by && kind !== 'person.died' && kind !== 'unattended') for (const who of x.on) {
      const all = (this.s.slices.mind.stances[who] ??= []), one = all.find((y) => y.about === f.by) ?? all[all.push({ about: f.by, sentence: { line: 'x', from: [] }, owes: [], injuries: [], seenDoneToOthers: [], picture: {} as never, pleased: {} }) - 1];
      one?.injuries.push({ fact: id, repairedBy: null });
      if (one && one.injuries.length > 3) one.injuries.shift();
    }
    return id;
  }
  private keep(x: Outcome<'affairs'>): void {
    const ids: FactId[] = [];
    for (const f of x.facts as NewFact[]) ids.push(this.fact(f.kind, { ...(f as unknown as Partial<Fact>), cause: f.cause.map((n) => (typeof n === 'number' ? (ids[n] as FactId) : n)) }));
    for (const due of x.dues) this.at(due.at, due.what.startsWith('arrive.') ? 1 : due.what.startsWith('door.') ? 4 : 3, () => this.keep(this.sys.due(due as Due, this.c)));
    this.acts.push(...x.acts);
    this.settle();
  }
  tell(who: PersonId, id: FactId, from: PersonId | null, how: Heard['how'] = 'told'): void {
    const own = this.ear.get(who) ?? this.ear.set(who, new Map()).get(who) as Map<FactId, Heard>;
    if (own.has(id) || this.s.slices.court.people[who]?.dead !== null) return;
    const h = { fact: id, as: this.s.facts[id]?.data ?? null, from, at: this.now, how };
    own.set(id, h); this.news.push([who, h]);
    const list = (this.s.slices.court.heard[who] ??= []);
    list.push(h);
    if (list.length > 120) list.splice(0, 60);
  }
  private settle(): void {
    if (this.busy) return;
    this.busy = true;
    while (this.todo.length + this.news.length + this.acts.length > 0) {
      const f = this.todo.shift();
      if (f) {
        for (const who of f.seenBy) this.tell(who, f.id, null, 'saw');
        if (['wake', 'told', 'told-late', 'met'].includes(f.kind) && f.seenBy.includes(this.leader)) for (const id of f.cause) this.tell(this.leader, id, f.by);
        if (f.kind === 'wake') { this.woke = true; if (this.gearRun) { this.stops.push(this.now); this.many.push(f.cause.filter((x) => !['sign', 'told-late'].includes(this.s.facts[x]?.kind ?? '')).length); } }
        this.spread(f); this.keepOne(this.sys.hear(f, this.c)); continue;
      }
      const n = this.news.shift();
      if (n) { this.keepOne(this.sys.news?.(n[0], n[1], this.c)); continue; }
      const a = this.acts.shift();
      if (a) this.begin(a);
    }
    this.busy = false;
  }
  private keepOne(x: Outcome<'affairs'> | undefined): void {
    if (!x) return;
    const was = this.busy; this.busy = true; this.keep(x); this.busy = was;
  }
  private gearRun = false;
  /** News travels to those it concerns: to the holder and the ruler of the place, to whoever was named, and to the leader's own door. */
  private spread(f: Fact): void {
    if (['wake', 'held', 'told', 'told-late', 'met', 'waited', 'sign', 'cannot'].includes(f.kind) || !f.where) return;
    const { places } = this.s.slices.land, { powers } = this.s.slices.rivals, here = base(f.where), seat = powers['w:0']?.seat as PlaceId, to = new Set<PersonId>();
    const land = places[here];
    for (const p of [land?.holder, land?.answersTo ? powers[land.answersTo]?.head : null, ...f.who, ...(f.act?.to ?? [])]) if (p) to.add(p);
    if (f.kind === 'set-out' || f.kind === 'war.called') for (const p of Object.values(places)) if (p.holder) to.add(p.holder);
    for (const p of [...to]) if (p === this.leader) { to.delete(p); if (this.home) to.add('p:lamp'); else to.add('p:lamp'); }
    // A yard hears everything, and so does the next village.
    if (['raid.done', 'fire', 'person.died', 'place.left', 'store.short', 'person.married', 'place.burned', 'order.done', 'came', 'stock.drawn', 'post.given'].includes(f.kind) && (this.touching(f) || land?.answersTo === 'w:0')) {
      for (const p of this.present(seat)) to.add(p);
      if (f.kind !== 'came') for (const x of near(here, 3, this.s, this.close)) { const p = places[x]?.holder; if (p) to.add(p); }
    }
    for (const p of to) {
      if (p === this.leader) continue;
      const there = p === 'p:lamp' ? seat : whereIs(p, this.s), way = there ? this.c.ask.land.travel(here, there, 'rider', this.now, this.s) : null;
      if (way) this.at(this.now + way.minutes, 1, () => { this.tell(p, f.id, f.by); this.settle(); });
    }
  }
  private readonly close = new Map<string, PlaceId[]>();
  private touching(f: Fact): boolean { return !!f.act && ((f.act.by !== this.leader && f.act.want.length > 0 && powerOf(f.act.by, this.c) === 'w:0' && ['came', 'order.done', 'stock.drawn', 'raid.done'].includes(f.kind)) || f.act.to.includes(this.leader) || (f.act.about !== null && this.s.slices.land.places[f.act.about as PlaceId]?.answersTo === 'w:0')); }
  get home(): boolean { const b = this.s.slices.time.bodies[this.leader]; return b?.at === 'l:3-2'; }

  /** Whom a deed takes something from: whoever holds the place, has the thing, or answers for the person. A few lines of the table in people.md. */
  charge(a: Act): Fact['charges'] {
    const s = this.s.slices, aim = a.say?.aim ?? '', at = s.land.places[base(a.at)], about = a.about;
    const on = ['take', 'raid', 'burn', 'collect', 'hold', 'chase'].includes(aim) ? [at?.holder] : aim === 'bring' && about?.startsWith('p:') ? [at?.holder, about as PersonId] : aim === 'govern' && about?.startsWith('j:') ? [s.court.posts[about as `j:${string}`]?.who]
      : ['refuse', 'threaten', 'name'].includes(a.verb) ? a.to : [];
    const hit = on.filter((x): x is PersonId => !!x && x !== a.by);
    return hit.length > 0 ? [{ fn: 'F', size: 2, sign: -1, mode: 'pressed', on: hit, harm: true }] : [];
  }

  // -------------------------------------------------------------- acts
  private present(at: PlaceId): PersonId[] {
    const found: PersonId[] = [];
    for (const [p, b] of Object.entries(this.s.slices.time.bodies)) if (typeof b.at === 'string' && base(b.at) === base(at) && this.s.slices.court.people[p as PersonId]?.dead === null && p !== this.leader) found.push(p as PersonId);
    return found;
  }
  begin(a: Act): void {
    const b = this.s.slices.time.bodies[a.by], who = this.s.slices.court.people[a.by];
    if (!b || who?.dead !== null || (b.doing && a.by !== this.leader)) { this.fact('cannot', { by: a.by, act: a, cause: a.cause ?? [], seenBy: [a.by] }); return; }
    const here = typeof b.at === 'string' ? base(b.at) : b.at.road[1], away = a.venue !== 'letter' && base(a.at) !== here;
    const way = away || a.venue === 'letter' ? this.c.ask.land.travel(here, a.venue === 'letter' ? (whereIs(a.to[0] as PersonId, this.s) ?? here) : base(a.at), 'rider', this.now, this.s) : { minutes: 0 };
    if (!way) { this.fact('cannot', { by: a.by, act: a, cause: a.cause ?? [], seenBy: [a.by] }); return; }
    if (!away) { if (a.venue === 'letter') this.at(this.now + way.minutes, 1, () => { this.does(a, null); this.settle(); }); else this.does(a, here); return; }
    b.doing = { act: a, began: this.now, ends: this.now + way.minutes }; b.at = { road: [here, base(a.at)], left: this.now, due: this.now + way.minutes };
    this.fact('set-out', { by: a.by, where: here, act: a, data: { to: base(a.at), due: this.now + way.minutes } as never, cause: a.cause ?? [], seenBy: this.present(here) });
    this.at(this.now + way.minutes, 1, () => {
      b.at = base(a.at); b.doing = null;
      this.fact('came', { by: a.by, where: base(a.at), act: a, data: { from: here } as never, cause: a.cause ?? [], seenBy: [a.by, ...this.present(a.at)] });
      this.settle(); this.does(a, base(a.at)); this.settle();
      if (a.by !== this.leader && who.home !== base(a.at) && !a.to.includes(this.leader) && a.say) this.at(this.now + DAY, 2, () => { if (!b.doing) this.begin({ ...a, verb: 'go', to: [], say: null, want: [], about: base(who.home), at: base(who.home), venue: 'road' }); this.settle(); });
    });
  }
  /** What the owner of a verb or an aim would answer, by dice. */
  private does(a: Act, here: PlaceId | null): void {
    const key = [String(this.now), a.by, a.verb], cause = a.cause ?? [], say = a.say, seen = [a.by, ...(here ? this.present(here) : a.to.filter((x) => x !== this.leader))], s = this.s.slices;
    if (a.verb === 'see') { this.keepOne(this.sys.act?.see?.(a, this.c)); return; }
    if (a.verb === 'go') {
      if (!say) return;
      if (say.aim === 'open' || say.aim === 'hold' || say.aim === 'guard' || say.aim === 'wake-me' || say.aim === 'keep-from-me') { this.keepOne(this.sys.aim?.[say.aim]?.(a, this.c)); return; }
      const ok = this.d.chance(600, 'works', ...key), place = here ? s.land.places[here] : undefined;
      if (ok && say.aim === 'bring' && say.about?.startsWith('p:')) { const x = s.time.bodies[say.about as PersonId], home = s.court.people[a.by]?.home; if (x && home) x.at = base(home); }
      if (ok && say.aim === 'take' && place && base(place.id) === place.id && !place.id.endsWith('3-2')) { place.holder = a.by; }
      if (say.aim === 'raid') this.fact('raid.done', { by: a.by, where: here, act: a, data: { of: null, took: { grain: 40 } } as never, cause, seenBy: seen });
      if (say.aim === 'collect' && here) this.fact('stock.drawn', { by: a.by, where: here, act: a, data: { from: here, stock: 'grain', n: 40, to: null } as never, cause, seenBy: seen });
      this.fact(ok ? 'order.done' : 'order.bent', { by: a.by, where: here, act: a, data: { aim: say.aim } as never, charges: this.charge(a), cause, seenBy: seen });
      return;
    }
    const kind = SAYS[a.verb] ?? 'said', id = this.fact(kind, { by: a.by, where: here ?? base(a.at), who: a.to, act: a, data: (kind === 'vow.made' ? { vow: 'v:x' } : null) as never, charges: this.charge(a), cause, seenBy: a.to.includes(this.leader) && this.c.mine.meeting?.who.includes(a.by) ? [...seen, this.leader] : seen });
    for (const x of a.to) {
      if (x === this.leader) { if (!here) this.tell('p:lamp', id, a.by); continue; }
      if (a.by === this.leader && !here) this.tell(x, id, a.by);
      if (['ask', 'offer', 'order'].includes(a.verb)) this.at(this.now, 1, () => {
        const does = this.d.pick(['as-you-would', 'as-you-would', 'own-way', 'stalls', 'refuses', 'refuses', 'says-yes-does-little'] as const, 'decides', x, ...key), yes = does === 'as-you-would' || does === 'own-way';
        this.fact('answered', { by: x, where: here ?? whereIs(x, this.s), act: a, data: { does, asksFor: null } as never, cause: [id], seenBy: [x, a.by] });
        if (yes && a.by === this.leader && a.say) this.begin({ ...a, by: x, to: [], verb: 'go', venue: 'road', at: (a.say.at ?? a.at), about: a.say.about, before: [], want: [], cause: [id] });
        if (yes && a.want[0]) this.grant(a.want[0], id);
        this.settle();
      });
    }
  }
  /** Somebody has said yes: some wishes come true by that alone. */
  grant(g: Goal, cause: FactId): void {
    const s = this.s.slices, { who, what } = g;
    if ((g.that === 'gets' || g.that === 'holds') && what?.startsWith('j:') && s.court.posts[what as `j:${string}`]) { (s.court.posts[what as `j:${string}`] as Post).who = who as PersonId; this.fact('post.given', { by: this.leader, where: s.court.posts[what as `j:${string}`]?.at[0] ?? null, who: [who as PersonId], data: { post: what, faceToFace: true } as never, cause: [cause], seenBy: [who as PersonId] }); }
    else if (g.that === 'loses' && what?.startsWith('j:') && s.court.posts[what as `j:${string}`]) (s.court.posts[what as `j:${string}`] as Post).who = null;
    else if (g.that === 'marries' && what) { s.court.people[who as PersonId]?.kin.push({ who: what as PersonId, as: 'spouse' }); s.court.people[what as PersonId]?.kin.push({ who: who as PersonId, as: 'spouse' }); this.fact('person.married', { who: [who as PersonId, what as PersonId], where: s.court.people[who as PersonId]?.home ?? null, cause: [cause] }); }
    else if (g.that === 'pays') this.fact('shared', { by: who as PersonId, where: whereIs(who as PersonId, this.s), who: [what as PersonId], cause: [cause] });
    else if (g.that === 'gets' && what?.startsWith('l:')) { const p = s.land.places[base(what as PlaceId)]; if (p && who.startsWith('p:') && p.id !== 'l:3-2') p.holder = who as PersonId; }
    else if (g.that === 'returns' && who.startsWith('p:')) { const b = s.time.bodies[who as PersonId]; if (b && what && !b.doing) b.at = base(what as PlaceId); }
  }
  /** What comes from others in this country: raids, fires, thin stores, deaths. */
  private sky(): void {
    const { places } = this.s.slices.land, t = String(Math.floor(this.now / DAY));
    this.at(this.now + DAY, 3, () => this.sky());
    if (this.d.chance(25, 'sky', t)) {
      const p = this.d.pick(Object.values(places), 'where', t), kind = this.d.pick(['raid.done', 'store.short', 'fire', 'place.left', 'quarrel'] as const, 'what', t);
      const by = kind === 'raid.done' ? this.d.pick(Object.values(this.s.slices.rivals.powers).filter((w) => w.id !== p.answersTo), 'raider', t).head : null;
      const data = kind === 'raid.done' ? { of: null, took: { grain: 60 } } : kind === 'store.short' ? { sacks: 100 } : kind === 'place.left' ? { from: p.answersTo, to: null } : null;
      const on = p.holder ? [p.holder] : [];
      this.fact(kind, { by, where: p.id, who: on, data: data as never, charges: [{ fn: 'F', size: 2, sign: -1, mode: 'pressed', on, harm: true }], seenBy: [...on, ...this.present(p.id)] });
    }
    if (this.d.chance(12, 'death', t)) this.dies(this.d.pick((Object.keys(this.s.slices.mind.cards) as PersonId[]).filter((x) => this.s.slices.court.people[x]?.dead === null), 'dies', t));
    this.settle();
  }
  private dies(who: PersonId): void {
    const s = this.s.slices, p = s.court.people[who];
    if (!p || p.dead !== null) return;
    p.dead = this.now; delete s.mind.cards[who];
    for (const j of Object.values(s.court.posts)) if (j.who === who) j.who = null;
    const next = p.kin.map((k) => k.who).find((x) => s.court.people[x]?.dead === null && x !== this.leader);
    for (const l of Object.values(s.land.places)) { if (l.holder === who) l.holder = next ?? null; if (l.voice === who) l.voice = next ?? l.holder; }
    for (const w of Object.values(s.rivals.powers)) { if (w.head === who) w.head = w.heir !== who ? w.heir : (next ?? null); w.council = w.council.filter((x) => x !== who); if (w.heir === who) w.heir = next ?? null; }
    this.fact('person.died', { who: [who], where: base(p.home), data: { of: 'illness' } as never, charges: [{ fn: 'R', size: 3, sign: -1, mode: 'pressed', on: p.kin.map((k) => k.who) }], seenBy: this.present(p.home) });
  }

  // -------------------------------------------------------------- the leader
  private mark(): void { const g = this.gear(); this.s.slices.time.gear = g; this.gearRun = g === 'run'; }
  /** One act, and the clock runs until something needs the leader or the time is over. */
  play(a: Act, until: Minute): void {
    const b = this.s.slices.time.bodies[this.leader];
    if (!b || this.s.slices.court.people[this.leader]?.dead !== null) return;
    this.woke = false; this.mark();
    if (a.verb === 'wait') { if (this.c.mine.meeting) { this.keep(this.sys.due({ at: this.now, to: 'affairs', what: 'door.close', data: null }, this.c)); } b.doing = { act: a, began: this.now, ends: until }; }
    else { if (a.verb === 'see') { b.doing = { act: a, began: this.now, ends: until }; } this.begin(a); this.settle(); }
    const goes = a.verb === 'go';
    while (!this.woke && (this.now < until || (goes && b.doing))) {
      const next = this.queue[0];
      if (!next || (!goes && next.at > until)) { this.s.slices.time.now = until; break; }
      const item = this.pop(); this.s.slices.time.now = item.at; this.mark(); item.run(); this.settle();
      if (this.c.mine.meeting && a.verb === 'wait') break;
    }
    if (b.doing && !goes) b.doing = null;
    this.gearRun = false;
  }
  /** Section 4, as far as this country knows it: two dates close together, somebody known to be at the door, or something that has just come. */
  gear(): 'run' | 'watch' {
    const open = this.c.mine.demands.filter((x) => (x.state === 'open' || x.state === 'sent') && x.closes > this.now && this.ear.get(this.leader)?.has(x.id)).map((x) => x.closes).sort((a, b) => a - b);
    const near = open.some((at, i) => at - this.now <= 3 * DAY && (open[i + 1] ?? 1e12) - at <= 3 * DAY);
    return near || this.c.mine.waiting.some((x) => this.ear.get(this.leader)?.has(x.about as FactId)) ? 'watch' : 'run';
  }
  affair(id: string | null): Affair | undefined { return id ? this.c.mine.open[id as `a:${string}`] : undefined; }
}
