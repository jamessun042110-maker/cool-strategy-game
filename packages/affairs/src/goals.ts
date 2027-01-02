/**
 * Is this so? Every wish, need and condition of the forty kinds is a `Goal`, and each sort of goal has one row here.
 * A row is named by the word and the first letters of `who` and `what`: "holds p l" is a person holding a place.
 * `test/content.test.ts` refuses a content file with a goal that has no row, because nothing could ever make it true.
 */
import type { BandId, Goal, PersonId, PlaceId, PowerId, PostId, PeopleId, Ref, RoadId, VowId } from '@holds/contracts';
import { ageOf, alive, base, DAY, happened, headed, type Look, onRoad, spotOf, whereIs, YEAR } from './look.ts';

type Row = (who: never, what: never, l: Look, n: number | undefined) => boolean;
const w = (r: string): PowerId => r as PowerId;

const place = (l: PlaceId, k: Look) => k.s.slices.land.places[base(l)];
const injuredBy = (who: PersonId, by: PersonId, k: Look): boolean =>
  (k.s.slices.mind.stances[who] ?? []).some((x) => x.about === by && x.injuries.some((i) => i.repairedBy === null));
export const works: Record<string, string> = { bridge: 'bridge', granary: 'granary', wall: 'stone-wall', bank: 'bank' };

/** A bridge, a bank or the like stands there. Some towns had a wall before anybody here was born. */
export const stands = (l: PlaceId, k: Pick<Look, 's'>): boolean => {
  const here = k.s.slices.land.places[base(l)], what = works[spotOf(l)];
  return !!here && !!what && (here.works.some((x) => x.what === what && x.left === 0) || (what === 'stone-wall' && here.wall === 2) || (what === 'bank' && here.wall > 0));
};
/** A field belongs to whoever holds the town until somebody else keeps it. Anything else at a spot has to be there first. */
function holdsPlace(who: PersonId, l: PlaceId, k: Look): boolean {
  const here = place(l, k), spot = spotOf(l);
  if (!here) return false;
  if (spot) {
    const kept = k.s.slices.affairs.spots[l];
    if (kept) return kept.by === who;
    if (works[spot]) return stands(l, k) && here.holder === who;
    return spot === 'field' && here.holder === who;
  }
  const own = headed(who, k.s);
  return here.holder === who || (own !== null && here.answersTo === own);
}
const atWar = (a: PowerId, b: PowerId, k: Look): boolean => {
  const called = happened(a, ['war.called', 'war.over', 'mustered'], { s: k.s, since: k.s.slices.time.now - YEAR }, (f) => f.kind === 'war.over' || f.act?.about === b || f.who.some((x) => headed(x, k.s) === b));
  return called !== null && called.kind !== 'war.over';
};
const treaty = (a: PersonId | null, b: PersonId | null, k: Look): boolean =>
  !!a && !!b && Object.values(k.s.slices.court.vows).some((v) => v.state === 'open' && (v.kind === 'treaty' || v.kind === 'oath') && ((v.by === a && v.to.includes(b)) || (v.by === b && v.to.includes(a))));
/** Nobody has called a war against it, and it was not raided within two years or has a wall by now. */
function safe(l: PlaceId, k: Look): boolean {
  const here = place(l, k);
  if (!here) return false;
  if (here.answersTo && Object.keys(k.s.slices.rivals.powers).some((x) => x !== here.answersTo && atWar(w(x), here.answersTo as PowerId, k))) return false;
  return here.wall > 0 || happened(l, ['raid.done', 'siege.set', 'enemy-in-sight'], { s: k.s, since: k.s.slices.time.now - 2 * YEAR }) === null;
}

const holds: Record<string, Row> = {
  'p l': (who: PersonId, l: PlaceId, k) => holdsPlace(who, l, k),
  'p j': (who: PersonId, j: PostId, k) => (j === 'j:$any' ? k.ask.court.post(who, k.s).length > 0 : k.s.slices.court.posts[j]?.who === who),
  'p b': (who: PersonId, b: BandId, k) => k.s.slices.war.bands[b]?.captain === who,
  'p v': (who: PersonId, v: VowId, k) => { const x = k.s.slices.court.vows[v]; return x?.state === 'open' && x.by === who; },
  'p w': (who: PersonId, x: PowerId, k) => { const own = k.s.slices.rivals.powers[x]; return own?.head === who; },
  'p s': (who: PersonId, _s: Ref, k) => happened(who, ['stock.drawn', 'shared'], k, (f) => f.by === who) !== null,
  /** Rest, a seat at the leader's table, nobody's orders. */
  'p t': (who: PersonId, t: Ref, k) => (t === 't:seat' ? k.s.slices.court.seats.includes(who) : t === 't:rest' ? (k.s.slices.mind.inner[who]?.load ?? 0) <= 3 : t === 't:freedom' && k.ask.court.post(who, k.s).length === 0),
  'b s': (b: BandId, _s: Ref, k) => (k.s.slices.war.bands[b]?.unpaid ?? 0) === 0,
  'l -': (l: PlaceId, _none: null, k) => (works[spotOf(l)] ? stands(l, k) : safe(l, k)),
  'l s': (l: PlaceId, s: Ref, k, n) => (place(l, k)?.stock[s.slice(2) as 'grain'] ?? 0) >= (n ?? 1),
  'w p': (x: PowerId, who: PersonId, k) => { const own = headed(who, k.s); return own !== null && k.s.slices.rivals.powers[own]?.under === x; },
  'n l': (n: PeopleId, l: PlaceId, k) => happened(l, ['moved-house', 'place.joined'], k, (f) => f.kind !== 'moved-house' || f.data.to === base(l)) !== null && (place(l, k)?.households ?? 0) > 0 && !!n,
} satisfies Record<string, Row>;

const ROWS: Record<string, Row> = {
  ...Object.fromEntries(Object.entries(holds).flatMap(([k, row]) => [[`holds ${k}`, row], [`gets ${k}`, row]])),
  /** To inherit is to stand next, or to have it already. */
  'gets p w': (who: PersonId, x: PowerId, k) => { const own = k.s.slices.rivals.powers[x]; return own?.heir === who || own?.head === who; },
  'loses p l': (who: PersonId, l: PlaceId, k) => !holdsPlace(who, l, k),
  'loses p j': (who: PersonId, j: PostId, k) => k.s.slices.court.posts[j]?.who !== who,
  'loses p v': (_who: PersonId, v: VowId, k) => k.s.slices.court.vows[v]?.state !== 'open',

  'dies p -': (who: PersonId, _none: null, k) => !alive(who, k.s),
  'dies p p': (who: PersonId, by: PersonId, k) => happened(who, ['person.died'], { s: k.s, since: k.s.slices.time.now - 3 * YEAR }, (f) => f.by === by) !== null,
  'dies p t': (who: PersonId, _health: Ref, k) => {
    if (!alive(who, k.s)) return false;
    for (const id of [...(k.s.about[who] ?? [])].reverse()) {
      const f = k.s.facts[id];
      if (!f || f.at < k.s.slices.time.now - 90 * DAY) return false;
      if (f.kind === 'body.well') return false;
      if (f.kind.startsWith('body.')) return true;
    }
    return false;
  },

  'returns p l': (who: PersonId, l: PlaceId, k) => whereIs(who, k.s) === base(l) && !onRoad(who, k.s),
  'returns s l': (s: Ref, l: PlaceId, k) => happened(base(l), ['stock.drawn'], k, (f) => f.kind === 'stock.drawn' && f.data.to === base(l) && `s:${f.data.stock}` === s) !== null,

  'stays p -': (who: PersonId, _none: null, k, n) => alive(who, k.s) && ageOf(who, k.s) * 360 >= (n ?? 0),
  'stays p j': (who: PersonId, j: PostId, k, n) => { const x = k.s.slices.court.posts[j]; return x?.who === who && k.s.slices.time.now - x.since >= (n ?? 0) * DAY; },
  'stays p l': (who: PersonId, l: PlaceId, k) => { const own = headed(who, k.s); return alive(who, k.s) && (whereIs(who, k.s) === base(l) || (own !== null && place(l, k)?.answersTo === own)); },
  'stays p p': (who: PersonId, by: PersonId, k) => alive(who, k.s) && alive(by, k.s) && whereIs(who, k.s) === whereIs(by, k.s),
  'stays p w': (who: PersonId, x: PowerId, k) => { const here = whereIs(who, k.s); return alive(who, k.s) && !!here && place(here, k)?.answersTo === x; },
  'stays b l': (b: BandId, l: PlaceId, k) => { const x = k.s.slices.war.bands[b]; return typeof x?.at === 'string' && base(x.at) === base(l); },
  'stays l w': (l: PlaceId, x: PowerId, k) => place(l, k)?.answersTo === x,
  'is-away b l': (b: BandId, l: PlaceId, k) => { const x = k.s.slices.war.bands[b]; return !x || typeof x.at !== 'string' || base(x.at) !== base(l); },
  'is-away p l': (who: PersonId, l: PlaceId, k) => whereIs(who, k.s) !== base(l),
  /** What everybody can see. What one person has heard of it stands in busy.ts, and steps wait for that. */
  'is-away p -': (who: PersonId, _none: null, k) => { const seat = seatOr(who, k); return seat !== null && whereIs(who, k.s) !== seat; },

  'is-asked p -': (who: PersonId, _none: null, k) => happened(who, ['asked', 'named', 'judged'], k, (x) => x.by !== who && x.who.includes(who)) !== null,
  'is-asked p l': (who: PersonId, l: PlaceId, k) => place(l, k)?.voice === who,
  'is-asked p n': (who: PersonId, n: PeopleId, k) => {
    const me = k.s.slices.court.people[who], here = me && place(me.home, k);
    return me?.people === n && !!here && (here.voice === who || here.holder === who);
  },
  'is-asked p p': (who: PersonId, child: PersonId, k) => (k.s.slices.court.people[child]?.kin ?? []).some((x) => x.who === who && x.as !== 'spouse'),
  'is-asked p b': (who: PersonId, _b: BandId, k) => happened(who, ['order.given', 'war.called'], k, (f) => f.by !== who && f.act?.to.includes(who) === true) !== null,
  'is-asked p f': (who: PersonId, f: Ref, k) => happened(who, ['asked', 'named', 'judged'], k, (x) => x.by !== who && (x.act?.about === f || x.who.includes(who))) !== null,
  'is-asked p w': (who: PersonId, x: PowerId, k) => k.s.slices.rivals.powers[x]?.council.includes(who) === true
    || happened(who, ['asked', 'vow.made'], k, (f) => f.by !== null && f.by !== who && f.act?.to.includes(who) === true && (headed(f.by, k.s) === x || f.act.about === x)) !== null,

  'is-shamed p p': (who: PersonId, by: PersonId, k) => injuredBy(who, by, k),
  'is-shamed p w': (who: PersonId, x: PowerId, k) => {
    const head = k.s.slices.rivals.powers[x]?.head;
    return (!!head && head !== who && injuredBy(who, head, k)) || (k.s.slices.land.places[whereIs(who, k.s) ?? 'l:'] !== undefined && k.ask.land.burdens(who, x, k.s).length > 0);
  },

  'learns p f': (who: PersonId, f: Ref, k) => k.ask.court.knows(who, f as `f:${string}`, k.s) !== null,
  'learns p p': (who: PersonId, of: PersonId, k) => happened(who, ['answered', 'vow.made', 'order.done', 'band.arrived', 'unattended'], k, (f) => f.by === of || (f.act?.to.includes(who) === true && f.by !== who)) !== null,

  'marries p -': (who: PersonId, _none: null, k) => (k.s.slices.court.people[who]?.kin ?? []).some((x) => x.as === 'spouse' && alive(x.who, k.s)),
  'marries p p': (who: PersonId, other: PersonId, k) => (k.s.slices.court.people[who]?.kin ?? []).some((x) => x.as === 'spouse' && x.who === other),

  'moves n l': (n: PeopleId, l: PlaceId, k) => (k.s.slices.land.rounds[n]?.includes(base(l)) ?? false)
    || happened(base(l), ['moved-house'], { s: k.s, since: k.s.slices.time.now - YEAR }, (f) => f.kind === 'moved-house' && f.data.to === base(l)) !== null,
  'moves w w': (a: PowerId, b: PowerId, k) => atWar(a, b, k) || atWar(b, a, k),

  'pays b -': (b: BandId, _none: null, k) => (k.s.slices.war.bands[b]?.unpaid ?? 0) === 0,
  'pays p b': (_who: PersonId, b: BandId, k) => (k.s.slices.war.bands[b]?.unpaid ?? 0) === 0,
  'pays l s': (l: PlaceId, _s: Ref, k) => {
    const last = happened(base(l), ['tenth.paid', 'vow.made'], k);
    return !(last?.kind === 'tenth.paid' && last.data.sacks < last.data.due) && !(last?.kind === 'vow.made' && last.by !== place(l, k)?.holder);
  },
  /** Somebody pays another by handing something over, by a judgement, or by keeping their word. Whoever owes nothing finds no `p:$lender`. */
  'pays p p': (who: PersonId, to: PersonId, k) => happened(who, ['shared', 'stock.drawn', 'judged', 'vow.kept'], k, (f) => f.who.includes(to) || f.act?.to.includes(to) === true) !== null,
  'pays p s': (who: PersonId, s: Ref, k, n) => happened(who, ['stock.drawn', 'mustered', 'vow.kept'], k, (f) => f.kind !== 'stock.drawn' || (`s:${f.data.stock}` === s && f.data.n >= (n ?? 1))) !== null,

  'comes w l': (x: PowerId, l: PlaceId, k) => {
    const mine = place(l, k)?.answersTo;
    if (treaty(k.s.slices.rivals.powers[x]?.head ?? null, mine ? (k.s.slices.rivals.powers[mine]?.head ?? null) : null, k)) return false;
    return happened(base(l), ['raid.done', 'siege.set', 'enemy-in-sight', 'band.arrived'], { s: k.s, since: k.s.slices.time.now - 2 * YEAR }, (f) => f.by !== null && headed(f.by, k.s) !== mine) !== null || (mine ? atWar(x, mine, k) : false);
  },
  'comes r l': (_r: RoadId, l: PlaceId, k) => happened(base(l), ['work.done', 'vow.made'], k) !== null,
  'comes n l': (_n: PeopleId, l: PlaceId, k) => happened(base(l), ['vow.made', 'order.done'], k) !== null,
};
const seatOr = (who: PersonId, k: Look): PlaceId | null => {
  const own = headed(who, k.s);
  return own ? (k.s.slices.rivals.powers[own]?.seat ?? null) : (k.s.slices.court.people[who]?.home ?? null);
};

export const rowOf = (g: Goal): string => `${g.that} ${g.who.slice(0, 1)} ${g.what ? g.what.slice(0, 1) : '-'}`;
export const known = (g: Goal): boolean => Object.hasOwn(ROWS, rowOf(g));
/** A goal nobody has a row for is not so, and neither is its opposite: nobody waits for it for ever. */
export function isTrue(g: Goal, l: Look): boolean {
  const row = ROWS[rowOf(g)];
  if (!row) return false;
  return row(g.who as never, g.what as never, l, g.n) !== (g.not === true);
}
