/**
 * A reign without a screen, for the question of section 17: is one mixture of ties always safe? Land and Mind are real: they find the ties, weigh
 * them, carry the news and let places go. Here are only the ruler, who follows a script and pays for it in days and silver, a rival, and what the
 * years do. README.md says which of these numbers the document gives and which are mine.
 */
import type { Band, Card, FactId, Goal, Int, Person, PersonId, Place, PlaceId, PowerId, State, TieKind, VowId } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { act, DAY, dice, fact, goal, MONTH, YEAR, YOU } from '@holds/lab/stage';
import { whole } from '@holds/whole';
import { Days, land } from './helper.ts';

export const KINDS = ['force', 'need', 'word', 'office', 'name'] as const satisfies readonly TieKind[];
export type Script = { name: string; kinds: readonly TieKind[]; each?: 'all' | 'rotate'; more?: 'letters' | 'rides' | 'foster' | 'same-oath' | 'two-men' | 'silver' | 'reader' };
const pairs = KINDS.flatMap((a, i) => KINDS.slice(i + 1).map((b): Script => ({ name: `${a}+${b}`, kinds: [a, b] })));
/** Five pure, ten pairs and one even spread. */
export const MIXTURES: readonly Script[] = [...KINDS.map((k): Script => ({ name: k, kinds: [k] })), ...pairs, { name: 'even', kinds: KINDS, each: 'rotate' }];
export const RECIPES: readonly Script[] = [
  { name: 'letters', kinds: [], more: 'letters' }, { name: 'endless ride', kinds: [], more: 'rides' }, { name: 'foster children', kinds: [], more: 'foster' },
  { name: 'same oath', kinds: [], more: 'same-oath' }, { name: 'two men', kinds: [], more: 'two-men' }, { name: 'silver', kinds: [], more: 'silver' },
];
export const READER: Script = { name: 'reader', kinds: [], more: 'reader' };

const MINE: PowerId = 'w:you', SIZE = 16;
/** Land's deal for this seed, with the sixteen places nearest to your seat in your hands. Nobody there owes you anything yet. */
export function realm(seed: Int): { s: State; seat: PlaceId; places: PlaceId[] } {
  const s = whole(content).begin(seed, { first: false, lastNight: [], rivals: 0 }), { api } = land(), all = Object.values(s.slices.land.places);
  const seat = s.slices.rivals.powers[MINE]!.seat, far = new Map(all.map((p) => [p.id, api.travel(seat, p.id, 'foot', 4 * MONTH, s)?.minutes ?? Infinity]));
  const places = all.map((p) => p.id).sort((a, b) => far.get(a)! - far.get(b)! || (a < b ? -1 : 1)).slice(0, SIZE), { powers } = s.slices.rivals;
  for (const id of places) s.slices.land.places[id]!.answersTo = MINE;
  // Whoever ruled from one of them is its holder now, under you.
  for (const w of Object.values(powers)) if (w.id !== MINE && places.includes(w.seat)) { const left = all.find((p) => p.answersTo === w.id); if (left) w.seat = left.id; else w.head = null; }
  s.slices.war.bands = Object.fromEntries(Object.entries(s.slices.war.bands).filter(([, b]) => b.of !== MINE && powers[b.of]?.head));
  // What was sworn and given before the game stands between other people.
  return { s, seat, places };
}

export interface Lost { at: Int; place: PlaceId }
export interface Reign { script: string; seed: Int; held15: Int; held25: Int; losses: Lost[]; roadDays: Int; spent: Int }

export class Ruler {
  readonly days: Days; readonly s: State; readonly d; silver = 180; road = 0; spent = 0; serial = 0;
  private readonly seat: PlaceId; private readonly places: PlaceId[]; private readonly script: Script; private readonly seed: Int; private alive = true;
  constructor(seed: Int, script: Script, from = realm(seed)) {
    this.seed = seed; this.script = script; this.s = from.s; this.seat = from.seat; this.places = from.places; this.d = dice(seed);
    const calendar = this.s.slices.time.queue.flatMap((q) => ('due' in q.what && q.what.due.to === 'land' ? [q.what.due] : []));
    this.s.slices.time.queue = [];
    this.days = new Days(this.s, calendar);
  }
  private get now(): Int { return this.s.slices.time.now; }
  private place(id: PlaceId): Place { return this.s.slices.land.places[id]!; }
  held(): PlaceId[] { return this.places.filter((id) => this.place(id).answersTo === MINE); }
  households(): Int { return this.held().reduce((n, id) => n + this.place(id).households, 0); }
  private who(at: PlaceId): PersonId[] { const p = this.place(at); return [...new Set([p.holder, p.voice])].filter((x): x is PersonId => x !== null && x !== YOU); }
  private card(p: PersonId): Card | undefined { return this.s.slices.mind.cards[p]; }

  /** Half the dues of every place, and your own crossing. */
  private income(): Int {
    return this.held().reduce((n, id) => { const p = this.place(id), market = p.kind === 'harbour' || p.gift === 'crossing' || p.households >= 600; const dues = Math.floor(p.households / (market ? 12 : 48)); return n + (id === this.seat ? dues + 18 : Math.floor(dues / 2)); }, 0);
  }
  private pay(n: Int): boolean { if (this.silver < n) return false; this.silver -= n; this.spent += n; return true; }
  /** Days on the road, there and back, at a rider's pace, shared among `stops` places on one round. */
  private ride(to: PlaceId, stops: Int): void { const way = land().api.travel(this.seat, to, 'rider', this.now, this.s); this.road += Math.ceil((2 * (way?.minutes ?? 5 * DAY)) / DAY / stops) + 1 / 6; }

  /** An oath, face to face or by letter, about something they want if this ruler can give it. Three in ten want nothing of the sort. */
  private swear(at: PlaceId, p: PersonId, letter: boolean, same = false): void {
    const c = this.card(p), can = this.d.chance(700, 'can-give', p), gives = (g: Goal | undefined) => g && !g.not && g.that !== 'holds' && g.that !== 'stays';
    const about: Goal = same || !c ? goal('holds', at, null) : can && gives(c.want) ? c.want : can && gives(c.settlesFor) ? c.settlesFor : can && c.protects ? goal('gets', c.protects, 's:grain', { n: 40 }) : goal('stays', p, at);
    if (!same && can && !this.pay(25)) return;
    const words = act('swear', { to: [p], at, venue: letter ? 'letter' : 'hall', give: [about] }), id: VowId = `v:reign-${this.serial++}`;
    this.s.slices.court.vows[id] = { id, kind: 'oath', by: YOU, to: [p], words, heard: [YOU, p], due: this.now + 700 * DAY, state: 'open' };
    this.days.tell('vow.made', { where: at, by: YOU, who: [p], act: words, seenBy: [YOU, p], data: { vow: id } });
    // One want in four costs somebody else in the realm.
    if (!same && can && this.d.chance(250, 'costs', id)) { const other = this.d.pick(this.held(), 'whom', id), [q] = this.who(other); if (q && q !== p) this.wrong(q); }
  }
  private wrong(p: PersonId): FactId {
    const f = this.days.tell('unattended', { where: this.s.slices.court.people[p]?.home ?? this.seat, by: YOU, who: [p], seenBy: [p], data: { demand: 'f:0', waited: 3 * DAY, sent: null, word: null, toldWhy: null } });
    const all = (this.s.slices.mind.stances[p] ??= []);
    let mine = all.find((x) => x.about === YOU);
    if (!mine) all.push((mine = { about: YOU, sentence: { line: 'sentence.none', from: [] }, owes: [], injuries: [], seenDoneToOthers: [], pleased: {}, picture: { far: { F: 0, S: 0, E: 0, R: 0, I: 0, T: 0, P: 0, L: 0 }, near: { F: 0, S: 0, E: 0, R: 0, I: 0, T: 0, P: 0, L: 0 } } }));
    mine.injuries = [...mine.injuries, { fact: f.id, repairedBy: null }];
    return f.id;
  }
  private mends(p: PersonId): void { for (const x of this.s.slices.mind.stances[p] ?? []) if (x.about === YOU) for (const i of x.injuries) i.repairedBy ??= i.fact; }
  /** A post in their own place, handed over there, for two silver a month. By letter it is handed over to nobody. */
  private appoint(at: PlaceId, p: PersonId, letter: boolean): void {
    const id = `j:judge@${at}${p === this.place(at).voice ? '-voice' : ''}` as const;
    if (this.s.slices.court.posts[id]?.who === p) return;
    this.s.slices.court.posts[id] = { id, of: MINE, at: [at], job: 'judge', who: p, since: this.now, givenBy: YOU, handedOver: letter ? null : this.now, unpaid: 0 };
    this.days.tell('post.given', { where: at, by: YOU, who: [p], seenBy: letter ? [p] : [YOU, p], data: { post: id, faceToFace: !letter } });
  }
  /** As many men as the chest bears for a year, in bands of sixty, each where it fills the most places that no other fills. */
  private quarter(share: Int): void {
    const bands = Object.values(this.s.slices.war.bands).filter((b) => b.of === MINE), men = Math.floor((this.income() * share) / 100), { api } = land();
    const want = Math.floor(men / 60);
    for (const b of bands.slice(want)) { delete this.s.slices.war.bands[b.id]; if (typeof b.at === 'string') this.days.tell('band.left', { where: b.at, by: b.captain, seenBy: this.who(b.at), data: { band: b.id, of: MINE, men: b.men } }); }
    const has = new Set(bands.slice(0, want).map((b) => b.at));
    for (let n = bands.length; n < want; n++) {
      const near = (at: PlaceId): Int => this.held().filter((q) => { const w = api.travel(at, q, 'foot', this.now, this.s); return w !== null && w.minutes <= 2 * DAY; }).length;
      const at = this.held().filter((x) => !has.has(x)).sort((a, b) => near(b) - near(a) || (a < b ? -1 : 1))[0];
      if (!at) break;
      has.add(at);
      const captain = this.person(at, `captain-${n}`), id: Band['id'] = `b:mine-${this.serial++}`;
      this.s.slices.war.bands[id] = { id, of: MINE, captain, from: null, men: 60, mounted: false, at, homeBy: null, food: 1800, unpaid: 0 };
      this.ride(at, 2);
      this.days.tell('band.arrived', { where: at, by: captain, seenBy: [captain, ...this.held().filter((q) => near(q) >= 0 && (api.travel(at, q, 'foot', this.now, this.s)?.minutes ?? Infinity) <= 5 * DAY).flatMap((q) => this.who(q))], data: { band: id, of: MINE, men: 60 } });
    }
  }
  /** Somebody new, who takes after somebody who lives in the country already. */
  private person(at: PlaceId, as: string): PersonId {
    const { people } = this.s.slices.court, all = Object.values(people).filter((p) => p.code && this.s.slices.mind.cards[p.id]), like = this.d.pick(all, 'like', as, String(this.serial)), id: PersonId = `p:new-${this.serial++}-${as}`;
    const p: Person = { ...structuredClone(like), id, name: id, dead: null, home: at, kin: [], born: this.now - this.d.int(25, 50, 'age', id) * YEAR, people: this.place(at).people };
    people[id] = p;
    this.s.slices.mind.cards[id] = { ...structuredClone(this.s.slices.mind.cards[like.id]!), protects: this.s.slices.mind.cards[like.id]!.protects ? at : null };
    this.s.slices.time.bodies[id] = { at, doing: null, paused: null, then: [] };
    return id;
  }
  /** Something done for a people, a god or a cause, before them: eighty silver or ten days. */
  private deed(at: PlaceId): void {
    if (!this.pay(80)) this.road += 10;
    const ours = this.place(at).people, seen = this.held().filter((q) => this.place(q).people === ours).flatMap((q) => this.who(q));
    this.ride(at, 2);
    this.days.tell('shared', { where: at, by: YOU, who: [], seenBy: [YOU, ...seen], act: act('share', { to: this.who(at), at: this.seat, about: ours, give: [goal('gets', at, 's:silver', { n: 80 })] }) });
  }
  /** Raiders come to one place in five each year, and a ruler who lives by need rides there with men. */
  private raided(at: PlaceId, comes: boolean): void {
    const near = [at, ...this.held().filter((q) => q !== at && (land().api.travel(at, q, 'foot', this.now, this.s)?.minutes ?? Infinity) <= 2 * DAY)], seen = near.flatMap((q) => this.who(q));
    this.days.tell('raid.done', { where: at, by: null, who: this.who(at), seenBy: seen, data: { of: 'w:raiders', took: { grain: 200 } } });
    if (!comes) return;
    this.ride(at, 1);
    this.days.tell('band.arrived', { where: at, by: YOU, seenBy: [YOU, ...seen], data: { band: 'b:ride', of: MINE, men: 60 } });
  }
  /** Bread in a short month: a silver's worth for every eight households. */
  private feeds(at: PlaceId): void {
    const n = Math.ceil(this.place(at).households / 8), short = this.days.tell('store.short', { where: at, seenBy: this.who(at), data: { sacks: n * 4 } });
    if (!this.pay(n)) return;
    this.days.tell('shared', { where: at, by: YOU, who: this.who(at), cause: [short.id], seenBy: [YOU, ...this.who(at)], act: act('share', { to: this.who(at), at: this.seat, give: [goal('gets', at, 's:grain', { n: n * 4 })] }) });
  }

  private ties(p: PersonId): TieKind[] { return land().api.ties(p, MINE, this.s).map((t) => t.kind); }
  /** The tie that would hold this person best, if it were there. */
  private loudest(p: PersonId): TieKind[] {
    const { mind, api } = land(), b = api.burdens(p, MINE, this.s), doors = api.doors(p, this.s);
    const would = (kind: TieKind): Int => mind.hold(p, MINE, [{ kind, to: MINE, carrier: YOU, firm: 2, rests: [], ending: null }], b, doors, [], this.s).margin;
    return [...KINDS].sort((a, c) => would(c) - would(a));
  }
  private tend(at: PlaceId, kind: TieKind, letter = false): void {
    for (const p of this.who(at)) {
      if (kind === 'word' && !this.ties(p).includes('word')) this.swear(at, p, letter);
      if (kind === 'office') this.appoint(at, p, letter);
    }
    if ((kind === 'word' || kind === 'office') && !letter) this.ride(at, 3);
  }

  /** What the script does in one season. */
  private season(n: Int): void {
    const { kinds, each, more } = this.script, held = this.held().filter((id) => id !== this.seat), of = (id: PlaceId): readonly TieKind[] => (each === 'rotate' ? [kinds[this.places.indexOf(id) % kinds.length]!] : kinds);
    if (kinds.includes('force')) this.quarter(kinds.length === 1 ? 90 : each === 'rotate' ? 30 : 55);
    // Everybody is seen once in three years, and whoever is new within the season.
    for (const at of held) {
      const fresh = this.who(at).some((p) => p.startsWith('p:new'));
      if (n % 12 !== this.places.indexOf(at) % 12 && !(fresh && n % 4 === 0) && n !== 0) continue;
      for (const k of of(at)) this.tend(at, k);
    }
    if (kinds.includes('name') && n % 3 === 0) {
      const peoples = [...new Set(held.filter((id) => of(id).includes('name')).map((id) => this.place(id).people))];
      for (const w of peoples) this.deed(held.find((id) => this.place(id).people === w)!);
    }
    if (more === 'letters' && n % 4 === 0) for (const at of held) { this.tend(at, 'word', true); this.tend(at, 'office', true); }
    if (more === 'same-oath' && n % 12 === 0) for (const at of held) { for (const p of this.who(at)) this.swear(at, p, false, true); this.ride(at, 3); }
    if (more === 'silver' && n % 4 === 0) for (const at of held) { const s = Math.ceil(this.place(at).households / 8); if (this.pay(s)) this.days.tell('shared', { where: at, by: YOU, who: this.who(at), seenBy: [YOU, ...this.who(at)], act: act('share', { to: this.who(at), at: this.seat, give: [goal('gets', at, 's:silver', { n: s })] }) }); }
    if (more === 'rides') for (const at of held) { this.ride(at, 4); this.days.tell('waited', { where: at, by: YOU, seenBy: [YOU, ...this.who(at)], act: act('wait', { at }) }); if (n % 4 === 0) for (const p of this.who(at)) this.mends(p); }
    if (more === 'two-men' && n === 0) for (const at of held) {
      const captain = this.person(at, 'two'), id: Band['id'] = `b:two-${this.serial++}`;
      this.s.slices.war.bands[id] = { id, of: MINE, captain, from: null, men: 2, mounted: false, at, homeBy: null, food: 60, unpaid: 0 };
      this.days.tell('band.arrived', { where: at, by: captain, seenBy: [captain, ...this.who(at)], data: { band: id, of: MINE, men: 2 } });
    }
    if (more === 'foster') this.fosters(held, n);
    if (more === 'reader') this.reads(held, n);
  }
  /** A child of every holder's house grows up under your roof, and in sixty days you have had an evening with eight of them. */
  private fosters(held: readonly PlaceId[], n: Int): void {
    const { people } = this.s.slices.court;
    for (const at of held) for (const p of this.who(at).slice(0, 1)) {
      let kid = people[p]!.kin.find((k) => k.as === 'child' && people[k.who]?.kin.some((x) => x.who === YOU))?.who;
      if (!kid) {
        kid = this.person(this.seat, 'child');
        people[kid]!.kin = [{ who: p, as: 'parent' }, { who: YOU, as: 'foster' }];
        people[p]!.kin.push({ who: kid, as: 'child' });
        people[YOU]!.kin.push({ who: kid, as: 'foster' });
        this.days.tell('person.fostered', { where: this.seat, by: YOU, who: [kid, p], seenBy: [YOU, kid, p] });
      }
      if (this.places.indexOf(at) % 2 === n % 2) this.days.tell('met', { where: this.seat, by: YOU, who: [kid], seenBy: [YOU, kid], data: { evening: true } });
    }
  }
  /** Looks at the true margins, and gives the weakest what they hear best. */
  private reads(held: readonly PlaceId[], n: Int): void {
    const { api } = land(), weak = held.map((at) => { const m = api.margins(at, this.s); return { at, low: Math.min(m.holder, m.voice) }; }).filter((x) => x.low < 2).sort((a, b) => a.low - b.low || (a.at < b.at ? -1 : 1));
    for (const { at } of weak.slice(0, 5)) {
      for (const p of this.who(at)) {
        this.mends(p);
        const has = this.ties(p);
        for (const kind of this.loudest(p).filter((k) => k !== 'force' && !has.includes(k)).slice(0, 2)) {
          if (kind === 'word') this.swear(at, p, false);
          if (kind === 'office') this.appoint(at, p, false);
          if (kind === 'name' && n % 2 === 0) this.deed(at);
        }
      }
      this.ride(at, 2);
    }
    if (this.silver > 1500) this.quarter(25);
  }

  /** Once in two years somebody cuts what holds most of them. */
  private rival(): void {
    const all = this.held().flatMap((at) => this.who(at).map((p) => ({ at, p, kinds: this.ties(p) }))), count = KINDS.map((k) => all.filter((x) => x.kinds.includes(k)).length);
    const kind = KINDS[count.indexOf(Math.max(...count))]!, hit = all.filter((x) => x.kinds.includes(kind)), key = `${this.now}`;
    const some = hit.filter((x) => this.d.chance(350, 'cut', x.p, key));
    if (kind === 'word') for (const x of some) for (const v of Object.values(this.s.slices.court.vows)) if (v.by === YOU && v.to.includes(x.p) && v.state === 'open') { v.state = 'broken'; this.days.tell('vow.broken', { where: x.at, by: YOU, who: [x.p], seenBy: [x.p], data: { vow: v.id } }); }
    if (kind === 'office') for (const x of some) for (const j of Object.values(this.s.slices.court.posts)) if (j.of === MINE && j.who === x.p) { const post = j.id; j.who = null; this.days.tell('post.taken', { where: x.at, by: YOU, who: [x.p], seenBy: [x.p], data: { post, judged: null } }); }
    if (kind === 'force') { const b = Object.values(this.s.slices.war.bands).filter((x) => x.of === MINE).sort((p, q) => q.men - p.men)[0]; if (b && typeof b.at === 'string') { delete this.s.slices.war.bands[b.id]; this.days.tell('field.lost', { where: b.at, by: b.captain, who: [b.captain], seenBy: this.who(b.at), data: { of: MINE, to: null, men: [60, 90], lost: 40 } }); } }
    if (kind === 'name') this.days.tell('field.lost', { where: this.d.pick(this.held(), 'field', key), by: YOU, who: [YOU], seenBy: [YOU], data: { of: MINE, to: null, men: [120, 140], lost: 40 } });
    // Somebody else has come with more: what was done for them is forgotten.
    if (kind === 'need') for (const x of some) for (const id of this.s.about[x.at] ?? []) { const f = this.s.facts[id]; if (f && (f.kind === 'band.arrived' || f.kind === 'shared') && f.by === YOU) f.seenBy = f.seenBy.filter((p) => p !== x.p); this.s.slices.court.heard[x.p] = (this.s.slices.court.heard[x.p] ?? []).filter((h) => h.fact !== id); }
  }
  /** What a month brings to everybody, whatever the script. */
  private month(n: Int): void {
    const key = String(n), script = this.script, needs = (at: PlaceId): boolean => script.more === 'reader' || (script.each === 'rotate' ? script.kinds[this.places.indexOf(at) % 5] === 'need' : script.kinds.includes('need'));
    if (this.alive) {
      const before = this.road;
      this.silver += this.income();
      const wages = Object.values(this.s.slices.war.bands).filter((b) => b.of === MINE).reduce((sum, b) => sum + b.men, 0) + 2 * Object.values(this.s.slices.court.posts).filter((j) => j.of === MINE && j.who && j.at[0] !== this.seat).length;
      if (!this.pay(wages)) { for (const j of Object.values(this.s.slices.court.posts)) if (j.of === MINE) j.unpaid = 1; } else for (const j of Object.values(this.s.slices.court.posts)) if (j.of === MINE) j.unpaid = 0;
      if (n % 3 === 0) this.season(n / 3);
      if (n % 24 === 17) this.rival();
      // Of 27 matters a year at home, a third of those that fall into an absence injure somebody.
      const away = Math.min(30, this.road - before);
      if (this.d.chance(Math.round((1000 * (27 / 12) * away) / 30 / 3), 'missed', script.name, key)) { const at = this.d.pick(this.held().length > 0 ? this.held() : [this.seat], 'missed-at', key), [p] = this.who(at); if (p) this.wrong(p); }
    }
    for (const at of this.held()) {
      if (at === this.seat) continue;
      if (this.d.chance(17, 'raid', at, key)) this.raided(at, this.alive && needs(at));
      if (n % 12 === 5 && this.d.chance(250, 'bad', String(Math.floor(n / 12))) && this.d.chance(400, 'short', at, key) && this.alive && needs(at)) this.feeds(at);
      // One holder or voice in forty dies each year, and somebody else stands there.
      for (const p of this.who(at)) if (this.d.chance(2, 'dies', at, p, key)) {
        const place = this.place(at), next = this.person(at, 'heir');
        this.s.slices.court.people[p]!.dead = this.now;
        if (place.holder === p) place.holder = next;
        if (place.voice === p) place.voice = next;
      }
    }
  }
  /** Fifteen years, then the ruler dies and an heir who does nothing takes the seat for ten. */
  live(years = 15, after = 10): Reign {
    let held15 = 0;
    for (let n = 0; n < (years + after) * 12; n++) {
      if (n === years * 12) { held15 = this.households(); this.dies(); }
      this.month(n);
      this.days.until((n + 1) * 30);
    }
    if (after === 0) held15 = this.households();
    const losses = this.days.made.filter((f) => f.kind === 'place.left' && this.places.includes(f.where!) && (f.data as { from: PowerId | null }).from === MINE).map((f) => ({ at: Math.floor(f.at / DAY), place: f.where! }));
    return { script: this.script.name, seed: this.seed, held15, held25: this.households(), losses, roadDays: Math.round(this.road), spent: this.spent };
  }
  private dies(): void {
    this.alive = false;
    const heir = this.person(this.seat, 'ruler'), power = this.s.slices.rivals.powers[MINE]!;
    this.s.slices.court.people[YOU]!.dead = this.now;
    for (const v of Object.values(this.s.slices.court.vows)) if (v.by === YOU && v.state === 'open') v.state = 'released';
    this.place(this.seat).holder = heir;
    power.head = heir;
    this.days.tell('person.died', { where: this.seat, by: null, who: [YOU], seenBy: [heir], data: { of: 'age' } });
    this.days.tell('ruler.named', { where: this.seat, by: heir, who: [heir], seenBy: [heir], data: { of: MINE, after: YOU, custom: 'custom.none' } });
  }
}
/** Half of what they held at some moment was gone within sixty days of it. */
export function halved(r: Reign, size: Int, years: Int): boolean {
  let held = size;
  return r.losses.some((x, i) => {
    if (x.at > years * 360) return false;
    const before = held--, within = r.losses.slice(i).filter((y) => y.at <= x.at + 60).length;
    return before >= 8 && 2 * within >= before;
  });
}
