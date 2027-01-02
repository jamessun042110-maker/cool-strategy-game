/**
 * How each ruler came to what they have, and what holds every one of their places to them. Every ruler has gone one of the nine ways, a great one two of them.
 * Nobody who answers to a ruler begins with nothing: whoever the ruler's way has given no firm tie has a post, a marriage or an oath with something still owed.
 */
import type { Act, Animal, Casting, Ctx, Goal, Int, PersonId, Place, PlaceId, Post, PowerId } from '@holds/contracts';
import { DAY } from '../calendar.ts';
import type { Country, Realm } from '../region/realms.ts';
import type { TieNumbers } from '../ties/asking.ts';
import { need, nextTo } from '../ties/need.ts';
import { daysBetween, ways } from '../ways.ts';
import { act, ago, goal, once, type Old, type Past } from './past.ts';

export const WAYS = ['conqueror', 'shield', 'gate', 'sharer', 'arbiter', 'loyal-hand', 'voice', 'settler', 'broker'] as const;
export type Way = (typeof WAYS)[number];
export type Roll = (low: Int, high: Int, ...key: (string | Int)[]) => Int;

export interface Table {
  c: Ctx<'land'>;
  country: Country;
  past: Past;
  roll: Roll;
  n: TieNumbers;
  cast: Casting[];
  /** Somebody of another trade or of the ruler's own house, who lives in the place beside its holder and its voice. */
  third: Record<PlaceId, PersonId>;
  /** How many days ago each place came to the ruler it has now. */
  since: Partial<Record<PlaceId, Int>>;
  ways: Partial<Record<PowerId, Way[]>>;
  /** The real country, where people give animals and not grain or silver, and where the next land is twice as far. */
  herds?: true;
}
/** A present to a whole place. On the steppe one animal in so many tents, in sheep or in what else is worth as much. */
const SHEEP: Record<Animal, Int> = { sheep: 1, cattle: 6, horses: 7 };

const Y = 360;
/** Posts older than this bind firmly for as long as they are paid. */
const LONG = 7 * Y + 60;
const two = (p: Place): PersonId[] => once([p.holder, p.voice]);

export class Ruler {
  readonly t: Table;
  readonly r: Realm;
  readonly head: PersonId;
  readonly seat: Place;
  /** All places but the seat, the nearest first. */
  readonly places: Place[];
  /** Everybody who is held firmly already. */
  readonly held = new Set<PersonId>();
  private posts: Int;
  private houses: Int;
  private owed: Int;
  constructor(t: Table, r: Realm, not: readonly PlaceId[] = []) {
    this.t = t;
    this.r = r;
    const w = ways(t.c.mine);
    this.seat = t.c.mine.places[r.seat]!;
    this.head = this.seat.holder!;
    this.places = r.places.filter((id) => id !== r.seat && !not.includes(id)).map((id) => t.c.mine.places[id]!)
      .sort((a, b) => daysBetween(w, r.seat, a.id) - daysBetween(w, r.seat, b.id) || (a.id < b.id ? -1 : 1));
    [this.posts, this.houses, this.owed] = r.size === 'great' ? [6, 3, 2] : [2, 1, 1];
  }
  roll(low: Int, high: Int, ...key: (string | Int)[]): Int { return this.t.roll(low, high, this.r.id, ...key); }
  folk(places: readonly Place[]): PersonId[] { return once(places.flatMap((p) => [p.holder, p.voice, this.t.third[p.id]])); }
  others(p: Place): PersonId[] { return two(p).filter((who) => who !== this.head); }
  bare(p: Place): PersonId[] { return this.others(p).filter((who) => !this.held.has(who)); }
  /** They have been with this ruler for so many days at least. */
  private settled(places: readonly Place[], days: Int): void { for (const p of places) this.t.since[p.id] ??= this.roll(days, 12 * Y, 'since', p.id); }
  hold(places: readonly Place[]): void { for (const p of places) for (const who of two(p)) this.held.add(who); }

  // ---------------------------------------------------------------- one tie for one person

  post(p: Place, who: PersonId, days: Int, by: PersonId | null = this.head): void {
    const job = who === p.voice ? (p.kind === 'shrine' ? 'priest' : 'judge') : p.kind === 'fort' ? 'watch_captain' : p.kind === 'harbour' || p.gift === 'crossing' ? 'tollmaster' : p.gift === 'horses' ? 'horse_master' : 'steward';
    const post: Post['id'] = `j:${job}@${p.id}`;
    this.t.past.add(ago(days), 'post.given', { where: p.id, by, who: [who], data: { post, faceToFace: true }, seenBy: once([by], this.folk([p])) });
    this.held.add(who);
  }
  /** Somebody of the ruler's house has married them and lives there. It holds everybody of their own house as well. */
  marriage(p: Place, who: PersonId, days: Int, ...after: Old[]): void {
    const { t, head } = this, spouse = t.third[p.id]!, person = t.cast.find((x) => x.id === spouse)!;
    Object.assign(person, { people: this.seat.people, kinOf: { who: head, as: this.roll(0, 1, 'house', p.id) === 0 ? 'child' : 'sibling' } } satisfies Partial<Casting>);
    t.past.add(ago(days, 11), 'person.married', { where: p.id, by: spouse, who: [spouse, who], seenBy: once([head], this.folk([p])) }, ...after);
    this.held.add(who);
    for (const x of this.others(p)) if (t.cast.some((y) => (y.id === x && y.kinOf?.who === who) || (y.id === who && y.kinOf?.who === x))) this.held.add(x);
  }
  oath(p: Place, who: PersonId, days: Int, give: Goal, until: Act['until'], ...after: Old[]): Old {
    const words = act({ by: this.head, verb: 'swear', at: p.id, to: [who], give: [give], want: [goal('stays', who, this.r.id)], until });
    return this.t.past.add(ago(days, 12), 'vow.made', { where: p.id, by: this.head, who: [who], act: words, data: { vow: `v:${until === null ? 'old' : 'owed'}-${who.slice(2)}` }, seenBy: once([this.head], this.folk([p])) }, ...after);
  }
  /** Something is still to come, within two years of the oath, and until then they wait for it. */
  owedOath(p: Place, who: PersonId, days: Int, ...after: Old[]): Old {
    const by = this.roll(Math.max(150, 330 - days), 2 * Y - days - 10, 'owed', who), grain = this.roll(0, 1, 'owed-what', who) === 0;
    this.held.add(who);
    return this.oath(p, who, days, this.t.herds ? this.animals(p, 5, who) : goal('gets', p.id, grain ? 's:grain' : 's:silver', Math.ceil(p.households / (grain ? 4 : 16))), by * DAY, ...after);
  }
  /** What is worth a sheep for every so many tents of a place: sheep or horses, and a round number of them. */
  private animals(p: Place, tents: Int, ...key: string[]): Goal {
    const a: Animal = this.roll(0, 1, 'animals', p.id, ...key) === 0 ? 'sheep' : 'horses', n = Math.max(1, Math.round(p.households / (tents * SHEEP[a])));
    return goal('gets', p.id, `s:${a}`, n > 20 ? Math.round(n / 10) * 10 : n);
  }

  // ---------------------------------------------------------------- the nine ways

  /** Where they fought: before a place that answers to nobody, or before their own gate. */
  private abroad(nth: Int): Place {
    const there = this.t.herds && this.neighbours(12)[nth % 2];
    if (there) return this.t.c.mine.places[there.seat]!;
    const w = ways(this.t.c.mine), far = (p: Place): Int => daysBetween(w, this.seat.id, p.id);
    const free = Object.values(this.t.c.mine.places).filter((p) => p.answersTo === null && far(p) <= 8).sort((a, b) => far(a) - far(b) || (a.id < b.id ? -1 : 1));
    return free[nth % Math.max(1, free.length)] ?? this.seat;
  }
  /** Rulers within so many days who have nothing to do with this one, the nearest first. */
  neighbours(days: Int): Realm[] {
    const w = ways(this.t.c.mine), { r } = this, far = (o: Realm): Int => Math.min(...o.places.flatMap((q) => r.places.map((p) => daysBetween(w, q, p))));
    return this.t.country.realms.filter((o) => o.id !== r.id && o.size !== 'you' && o.under !== r.id && r.under !== o.id && far(o) <= days).sort((a, b) => far(a) - far(b) || (a.id < b.id ? -1 : 1));
  }
  /** Two fields in three years, with men from these places in the line. */
  conqueror(places: Place[]): void {
    const { t, head, r } = this, who = this.folk(places), mine = r.size === 'great' ? this.roll(500, 1000, 'men') : this.roll(140, 380, 'men');
    for (const [i, days] of [this.roll(700, 900, 'field-1'), this.roll(150, 480, 'field-2')].entries()) {
      const at = this.abroad(i), foe = Math.floor((mine * this.roll(80, 125, 'foe', i)) / 100);
      const call = t.past.add(ago(days + 14), 'war.called', {
        where: this.seat.id, by: head, who: once(places.map((p) => p.holder)), seenBy: [head, ...who],
        act: act({ by: head, verb: 'call', at: this.seat.id, to: once(places.map((p) => p.holder)), about: at.id }),
      });
      t.past.add(ago(days, 15), 'field.won', { where: at.id, by: head, who, data: { of: r.id, over: null, men: [mine, foe], lost: Math.floor(mine / 12) }, seenBy: [head, ...who] }, call);
    }
    this.settled(places, 950);
    this.hold(places);
  }
  /** Raiders came last year, and this ruler came after them. */
  shield(places: Place[]): void {
    const { t, head, r } = this, open = new Set(places), raiders = t.country.moving.map((m): PowerId => `w:${m.people.slice(2)}`);
    for (const p of places) {
      if (!open.has(p)) continue;
      const near = nextTo(t.c.s, p.id), helped = places.filter((q) => near.includes(q.id)), days = this.roll(150, 300, 'raid', p.id), men = this.roll(40, 90, 'came', p.id);
      const of = (this.t.herds ? this.neighbours(16)[0]?.id : raiders[this.roll(0, raiders.length, 'raiders', p.id)]) ?? null, band = { band: `b:old-${p.id.slice(2)}`, of: r.id, men } as const, who = this.folk(helped);
      const raid = t.past.add(ago(days, 4), 'raid.done', { where: p.id, who: two(p), data: { of, took: { [this.t.herds ? 'horses' : 'grain']: this.roll(40, 120, 'took', p.id) } }, seenBy: this.folk([p]) });
      const came = t.past.add(ago(days - this.roll(2, 8, 'help', p.id), 17), 'band.arrived', { where: p.id, by: head, who, data: band, seenBy: [head, ...who] }, raid);
      t.past.add(ago(days - this.roll(16, 28, 'home', p.id), 7), 'band.left', { where: p.id, by: head, who, data: band, seenBy: [head, ...who] }, came);
      helped.forEach((q) => open.delete(q));
    }
    this.hold(places);
  }
  /** They took something from somebody else and shared it out at home. */
  sharer(places: Place[]): void {
    const { t, head, r } = this, w = ways(t.c.mine), days = this.roll(150, 320, 'share'), near = (p: Place): Int => Math.min(...r.places.map((id) => daysBetween(w, id, p.id)));
    const mine = (p: Place): boolean => p.answersTo === r.id || (t.herds === true && p.answersTo === 'w:you') || p.id === t.country.start || p.id === t.country.near[1] || (p.answersTo !== null && (p.answersTo === r.under || t.country.realms.some((o) => o.id === p.answersTo && o.under === r.id)));
    const robbed = Object.values(t.c.mine.places).filter((p) => !mine(p)).sort((a, b) => near(a) - near(b) || (a.id < b.id ? -1 : 1))[0]!;
    const { herds } = t, what = herds ? 's:horses' as const : 's:silver' as const;
    const gave = new Map(places.map((p) => [p, Math.ceil(p.households / (herds ? 50 : 8)) + this.roll(2, 12, 'share', p.id)])), silver = 2 * [...gave.values()].reduce((sum, x) => sum + x, 0);
    const raid = t.past.add(ago(days + 12, 5), 'raid.done', { where: robbed.id, by: head, who: two(robbed), data: { of: r.id, took: { [herds ? 'horses' : 'silver']: silver } }, seenBy: once([head], this.folk([robbed])) });
    for (const [p, much] of gave) this.gives(p, days - this.roll(0, 8, 'cart', p.id), goal('gets', p.id, what, much), raid);
    this.hold(places);
  }
  private gives(p: Place, days: Int, give: Goal, after: Old, about: Act['about'] = null, seenBy: PersonId[] = this.folk([p])): Old {
    const words = act({ by: this.head, verb: 'share', at: this.seat.id, to: two(p), about, give: [give] });
    return this.t.past.add(ago(days, 10), 'shared', { where: p.id, by: this.head, who: two(p), act: words, seenBy: once([this.head], seenBy) }, after);
  }
  /** Two deeds for one people: a field won in its name, and silver for all of it, before its own eyes. It holds nobody of another people. */
  voice(places: Place[]): void {
    const { t, head, r } = this, count = (people: string): Int => places.filter((p) => p.people === people).length;
    const people = [...new Set(places.map((p) => p.people))].sort((a, b) => count(b) - count(a) || (a < b ? -1 : 1))[0]!, theirs = places.filter((p) => p.people === people), who = this.folk(theirs);
    const days = this.roll(650, 900, 'cause'), men = this.roll(150, 420, 'cause-men'), foe = Math.floor((men * this.roll(90, 130, 'cause-foe')) / 100), at = this.abroad(0);
    const say = { aim: 'take' as const, about: people, at: at.id, by: null, means: { stock: {}, bands: [], people: [] }, doNot: null, ifThen: null, tellMe: null, why: null, left: [] };
    const call = t.past.add(ago(days + 20), 'war.called', { where: this.seat.id, by: head, who: [], act: act({ by: head, verb: 'call', at: this.seat.id, about: people, say }), seenBy: [head, ...who] });
    const won = t.past.add(ago(days, 14), 'field.won', { where: at.id, by: head, who, data: { of: r.id, over: null, men: [men, foe], lost: Math.floor(men / 10) }, seenBy: [head, ...who] }, call);
    this.gives(theirs[theirs.length - 1]!, this.roll(130, 500, 'feast'), goal('gets', theirs[theirs.length - 1]!.id, t.herds ? 's:sheep' : 's:silver', this.roll(85, 120, 'feast-cost')), won, people, who);
    this.settled(theirs, 950);
    this.hold(theirs);
  }
  /** Their larders were empty last winter, and the carts came. */
  settler(places: Place[]): void {
    for (const p of places) {
      const days = this.roll(50, 110, 'short', p.id), sacks = Math.floor(p.households / 2);
      const short = this.t.past.add(ago(days, 20), 'store.short', { where: p.id, data: { sacks }, seenBy: this.folk([p]) });
      this.gives(p, days - this.roll(3, 12, 'carts', p.id), this.t.herds ? goal('gets', p.id, 's:sheep', Math.ceil(p.households / 8) + this.roll(4, 20, 'more', p.id)) : goal('gets', p.id, 's:grain', sacks + this.roll(4, 20, 'more', p.id)), short);
    }
    this.hold(places);
  }
  /** They judged a quarrel here, and swore to see it through. */
  arbiter(places: Place[]): void {
    for (const p of places.slice(0, this.r.size === 'great' ? 4 : 3)) {
      const days = this.roll(90, 420, 'verdict', p.id), who = this.others(p);
      const verdict = this.t.past.add(ago(days, 10), 'judged', { where: p.id, by: this.head, who, act: act({ by: this.head, verb: 'judge', at: p.id, to: who }), seenBy: once([this.head], this.folk([p])) });
      for (const x of who) this.owedOath(p, x, days, verdict);
    }
  }
  /** The way to market leads through their gate. Nothing had to happen for that. */
  gate(places: Place[]): void { this.hold(places.filter((p) => this.passage(p) === 2)); }
  passage(p: Place): Int {
    const { c, n } = this.t, x = { s: c.s, n, now: 0, who: p.holder!, person: undefined, at: p, to: this.r.id, power: undefined, head: null, knows: () => false };
    return need(x)?.firm ?? 0;
  }

  go(way: Way, places: Place[]): void {
    if (places.length === 0) return;
    if (way === 'broker' || way === 'loyal-hand') return;
    this[way](places);
  }

  /** Whoever is still held by nothing. `way` says what this ruler would think of first. */
  rest(way: Way): void {
    const { t } = this;
    for (const p of this.places) for (const who of this.bare(p)) {
      if (this.held.has(who)) continue;
      const long = t.since[p.id] === undefined || t.since[p.id]! >= LONG + 130, single = t.cast.find((x) => x.id === t.third[p.id])?.kinOf?.who !== this.head;
      const first = this.roll(1, 10, 'rest', who);
      // You have been khan for three days and have married nobody into anybody's house. To some you owe what you said when they lifted you, and the others came for the oath alone.
      if (t.herds && this.r.size === 'you') { if (first >= 7) this.owedOath(p, who, t.since[p.id] ?? 3); continue; }
      const wed = this.houses > 0 && single && (way === 'broker' ? first <= 8 : first <= 3), owes = this.owed > 0 && first >= (way === 'arbiter' ? 4 : 9);
      if (wed || (!long && single && this.houses > -2)) {
        const days = t.since[p.id] ??= this.roll(500, 12 * Y, 'since', p.id);
        this.houses--;
        this.marriage(p, who, this.roll(200, days - 20, 'wedding', p.id));
      } else if (owes || !long || this.posts < -2) {
        this.owed--;
        this.owedOath(p, who, this.roll(60, 400, 'oath', who));
      } else {
        t.since[p.id] ??= this.roll(LONG + 130, 14 * Y, 'since', p.id);
        this.posts--;
        this.post(p, who, this.roll(LONG, t.since[p.id]! - 20, 'post', who));
      }
    }
  }

  /** The day each place came in, from whom, and who swore then. Whoever has lost it lives and is free, and somebody there remembers. */
  came(): void {
    const { t, r } = this, w = ways(t.c.mine);
    for (const p of this.places) {
      const days = (t.since[p.id] ??= this.roll(500, 12 * Y, 'since', p.id)), at = ago(days, 10);
      const lords = t.country.realms.filter((o) => o.id !== r.id && o.size !== 'you' && o.under !== r.id && r.under !== o.id && o.places.some((q) => daysBetween(w, q, p.id) <= (t.herds ? 8 : 4)));
      const lord = days < 10 * Y - 30 && lords.length > 0 && this.roll(1, 10, 'lord', p.id) <= 4 ? lords[this.roll(0, lords.length - 1, 'which-lord', p.id)]! : null;
      const fact = { where: p.id, by: p.holder, who: two(p), data: { from: lord?.id ?? null, to: r.id }, seenBy: once([this.head], this.folk([p])) };
      const came = lord ? t.past.add(at, 'place.left', fact) : t.past.add(at, 'place.joined', fact);
      for (const who of this.others(p)) if (this.roll(1, 10, 'swore', who) <= 2) this.oath(p, who, days, goal('holds', who, p.id), null, came);
      // More than custom was taken here last autumn.
      if (this.roll(1, 9, 'more', p.id) === 1) {
        const due = t.herds ? Math.floor((p.households * 29) / 10) : Math.floor((p.households * 66) / 20);
        t.past.add(ago(121, 18), 'tenth.paid', { where: p.id, by: p.holder, who: two(p), data: { to: r.id, sacks: Math.floor((due * 3) / 2), due }, seenBy: once([this.head], this.folk([p])) }, came);
      }
    }
  }
}
