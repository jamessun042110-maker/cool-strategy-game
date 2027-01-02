/**
 * The last five who came to a ruler: how they came, and how they have fared since. Whoever has to decide whether to open the gate compares them, as
 * far as the news has reached them. Nothing about it is stored: it is read from what happened, and after three years nobody goes by it any more.
 */
import type { Fact, FactId, Int, Minute, PersonId, PlaceId, PowerId } from '@holds/contracts';
import { DAY, YEAR } from '../half.ts';
import { bowIn, type K } from './bows.ts';
import { asKnown, lately } from './words.ts';

export interface Won {
  who: PersonId;
  of: PowerId;
  at: Minute;
  /** Before they were asked, when they were asked, when they saw the army, after they had held out, or by storm. */
  how: 'first' | 'asked' | 'army' | 'held' | 'storm';
  /** A season later. Null: it is too early to say. */
  fared: 'well' | 'badly' | null;
  facts: FactId[];
}
const LAST = 5, SEASON = 90 * DAY, WAR = 90 * DAY, ASKED = 180 * DAY, HELP = 45 * DAY, BACK = 3 * YEAR;
/** How many of the newest facts about a power are looked through. A great ruler is in thousands of them. */
const LOOKS = 4000;

export function came(c: K, to: PowerId, knower: PersonId): Won[] {
  const found: Won[] = [], weight: Int[] = [], { powers } = c.s.slices.rivals, { now } = c.s.slices.time;
  let n = 0;
  for (const f of lately(c, to, now - BACK)) {
    if (n++ > LOOKS || (found.length === LAST && found[LAST - 1]!.at - f.at >= SEASON)) break;
    // Whoever takes an oath brings the land over without leaving anybody first.
    const whole = f.kind === 'yielded' && f.data.place === null && f.data.to === to, place = (f.kind === 'place.left' || f.kind === 'place.joined') && f.data.to === to && f.data.from !== to ? f.data : null;
    if (!whole && !place) continue;
    const who = f.by ?? f.who[0] ?? (place?.from ? powers[place.from]?.head : null), of = whole ? powerNamed(f) : place!.from ?? to;
    // Nobody is won who only follows their own ruler, and several lands of one realm in one season are one story.
    const story = found.findIndex((x) => x.of === of && of !== to && x.at - f.at < SEASON);
    if (!who || !of || who === knower || found.some((x, i) => x.who === who && i !== story) || (found.length === LAST && story < 0) || asKnown(c, knower, f) === null) continue;
    // A ruler can give in anywhere, in somebody else's hall too. What counts is what happened at their own.
    const home = powers[of]?.seat ?? null, seat = whole ? home ?? f.where : f.where ?? home, how = cameHow(c, f, who, of, to, seat, knower), then = fared(c, who, seat, to, f.at, knower);
    const won: Won = { who, of, at: f.at, how: how.how, fared: now - f.at < SEASON && then.fared !== 'badly' ? null : then.fared, facts: [f.id, ...how.facts, ...then.facts].slice(0, 4) }, heavy = RANK[how.how] + (seat === home ? LAST : 0);
    // The chief tells the story of his people, and not the village that followed him ten days later.
    if (story < 0) { found.push(won); weight.push(heavy); } else if (heavy > weight[story]!) { found[story] = won; weight[story] = heavy; }
  }
  return found;
}
const powerNamed = (f: Fact): PowerId | null => (f.act?.about?.startsWith('w:') ? (f.act.about as PowerId) : null);

/** What lay before it: a fight, a siege, an army in sight, a letter, or nothing. */
function cameHow(c: K, f: Fact, who: PersonId, of: PowerId, to: PowerId, seat: PlaceId | null, knower: PersonId): { how: Won['how']; facts: FactId[] } {
  let how: Won['how'] = 'first', fact: FactId | null = null;
  const at = (next: Won['how'], id: FactId): void => { if (RANK[next] > RANK[how]) { how = next; fact = id; } };
  for (const r of [seat, of, who]) for (const x of r ? lately(c, r, f.at - ASKED) : []) {
    if (x.at > f.at || x.id === f.id) continue;
    const near = x.at >= f.at - WAR;
    if (near && x.kind === 'field.won' && x.data.of === to && (x.data.over === of || x.data.over === null) && x.where === seat) at('storm', x.id);
    else if (near && (x.kind === 'field.won' || x.kind === 'field.lost') && x.data.of === (x.kind === 'field.won' ? to : of) && (x.kind === 'field.won' ? x.data.over : x.data.to) === (x.kind === 'field.won' ? of : to)) at('held', x.id);
    else if (near && x.kind === 'siege.set' && x.where === seat && x.data?.of === to) at(f.at - x.at > 3 * DAY ? 'held' : 'army', x.id);
    else if (near && (x.kind === 'enemy-in-sight' || x.kind === 'band.arrived') && x.data.of === to && x.where === seat) at('army', x.id);
    else if (x.kind === 'asked' && x.act && x.act.by !== who && x.act.to.includes(who) && c.s.slices.rivals.powers[to]?.head === x.act.by && (bowIn(c, x.act, who) !== null || x.act.want.some((g) => g.that === 'gets' && g.who === to))) at('asked', x.id);
  }
  return { how, facts: fact && asKnown(c, knower, c.s.facts[fact]!) ? [fact] : [] };
}
const RANK: Record<Won['how'], Int> = { first: 0, asked: 1, army: 2, held: 3, storm: 4 };

/** Whether they live and are free, still lead somebody, and whether their people were left in peace or helped when somebody came for them, as far as somebody has heard. */
function fared(c: K, who: PersonId, seat: PlaceId | null, to: PowerId, since: Minute, knower: PersonId): { fared: 'well' | 'badly'; facts: FactId[] } {
  const { powers } = c.s.slices.rivals, { places } = c.s.slices.land, { people } = c.s.slices.court, bad: FactId[] = [];
  const harm = (f: Fact): boolean =>
    (f.who.includes(who) && ((f.kind === 'person.died' && f.data.of === 'violence') || (f.kind === 'person.taken' && f.data.by === to)))
    || (f.where === seat && ((f.kind === 'place.burned' && by(c, f) === to) || (f.kind === 'raid.done' && f.data.of === to)));
  for (const r of [who, seat]) for (const f of r ? lately(c, r, since) : []) if (f.at - since <= 2 * YEAR && (harm(f) || alone(c, f, who, seat, to, knower)) && asKnown(c, knower, f)) bad.push(f.id);
  // Somebody who died in their bed has fared well. Somebody who leads nobody any more has not, if one has heard how it came.
  const leads = people[who]?.dead !== null || Object.values(powers).some((w) => w.head === who && Object.values(places).some((p) => p.answersTo === w.id)) || Object.values(places).some((p) => p.holder === who || p.voice === who)
    || Object.values(c.s.slices.court.posts).some((p) => p.who === who) || Object.values(c.s.slices.war.bands).some((b) => b.captain === who);
  if (!leads && bad.length === 0) for (const r of [who, seat]) for (const f of r ? lately(c, r, since + 1) : []) if (DOWN.has(f.kind) && asKnown(c, knower, f)) bad.push(f.id);
  return { fared: bad.length > 0 ? 'badly' : 'well', facts: bad.slice(0, 1) };
}
/** Somebody else came for them, and whoever they had come over to did nothing about it that anybody has heard of. */
function alone(c: K, f: Fact, who: PersonId, seat: PlaceId | null, to: PowerId, knower: PersonId): boolean {
  const foe = f.kind === 'raid.done' || f.kind === 'siege.set' ? (f.where === seat ? f.data?.of : null) : f.kind === 'place.burned' ? (f.where === seat ? by(c, f) : null) : f.kind === 'person.taken' && f.who.includes(who) ? f.data.by : null;
  if (!foe || foe === to || c.s.slices.time.now - f.at < HELP) return false;
  for (const x of lately(c, to, f.at)) if (x.at - f.at <= HELP && asKnown(c, knower, x) && ((x.kind === 'band.arrived' && x.data.of === to && x.where === seat) || (x.kind === 'raid.done' && x.data.of === to && c.s.slices.land.places[x.where!]?.answersTo === foe)
    || ((x.kind === 'field.won' || x.kind === 'field.lost') && [x.data.of, x.kind === 'field.won' ? x.data.over : x.data.to].every((w) => w === to || w === foe)))) return false;
  return true;
}
const DOWN: ReadonlySet<Fact['kind']> = new Set(['judged', 'post.taken', 'post.given', 'ruler.named', 'place.held', 'person.taken']);
const by = (c: K, f: Fact): PowerId | null => Object.values(c.s.slices.rivals.powers).find((w) => w.head !== null && w.head === f.by)?.id ?? null;

/** 1: whoever came early did clearly better than whoever held out. -1: coming early did not pay. 0: nothing to go by. */
export function early(won: readonly Won[]): { n: -1 | 0 | 1; fact: FactId | null } {
  const mean = (hows: readonly Won['how'][]): Int[] => won.filter((x) => hows.includes(x.how) && x.fared !== null).map((x) => (x.fared === 'well' ? 1 : -1)), sum = (x: readonly Int[]): Int => x.reduce((a, b) => a + b, 0);
  const first = mean(['first', 'asked']), late = mean(['held', 'storm']), one = (well: boolean): FactId | null => won.find((x) => ['first', 'asked'].includes(x.how) && x.fared === (well ? 'well' : 'badly'))?.facts[0] ?? null;
  if (first.length === 0) return { n: 0, fact: null };
  if (sum(first) < 0) return { n: -1, fact: one(false) };
  return late.length > 0 && sum(first) > 0 && sum(late) < 0 ? { n: 1, fact: one(true) } : { n: 0, fact: null };
}
