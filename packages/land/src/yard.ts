/**
 * A move against the ruler in their own town: docs/plan/land-and-rivals.md, section 19. The voice can count. From the day it has had enough it looks every morning
 * at six who would stand with whom, and stands up in the yard on the first one on which it has more people. At ten they are counted again, because riders come and
 * go during the watch. Whoever has more people there then has the town, unless the voice has thought better of it.
 */
import type { Act, Ctx, Due, FactId, Hold, Int, Kit, LandApi, Minute, NewFact, Outcome, PersonId, Place, PlaceId, Power, PowerId, State, Verb } from '@holds/contracts';
import { DAY, YEAR } from './calendar.ts';
import { recent } from './ties/asking.ts';
import { homeOf, townOf, travel } from './travel.ts';

type C = Ctx<'land'>;
type Out = Outcome<'land'>;
type Thinks = (who: PersonId, p: Place, news: FactId | null) => Hold | null;
/** What stands on the calendar for a voice that has had enough. `since`: the day on which it had. `yes`: the first morning on which another ruler's word was there. */
interface Turned { who: PersonId; at: PlaceId; of: PowerId; news: FactId | null; since: Minute; yes?: Minute }
export const WATCH = 240;
const DAWN = 360, SEASON = 90 * DAY;
const GIVES: ReadonlySet<Verb> = new Set<Verb>(['offer', 'promise', 'swear']);

/** The end of the watch that begins at the next six in the morning. */
export const yardAt = (now: Minute): Minute => Math.floor((now + DAY - DAWN) / DAY) * DAY + DAWN + WATCH;

/** Somebody leaves for the seat of a ruler. */
export const rides = (by: PersonId, at: PlaceId, hold: Hold): Act =>
  ({ by, verb: 'go', to: [], venue: 'road', at, before: [], about: null, say: null, give: [], want: [], until: null, cause: hold.because[0].fact ? [hold.because[0].fact] : [] });

/** Of the doors, the one toward which this person's margin is best, and the nearest if there is nobody to ask. `w:own:` means that the place stands alone. */
export function bestDoor(kit: Kit, api: Pick<LandApi, 'ties'>, who: PersonId | null, doors: readonly PowerId[], s: Readonly<State>): PowerId | null {
  let door = doors[0] ?? null, best = -99;
  if (doors.length > 1 && who) for (const d of doors) {
    const margin = d.startsWith('w:own:') ? 0 : kit.ask.mind.hold(who, d, api.ties(who, d, s), [], [], [], s).margin;
    if (margin > best) { best = margin; door = d; }
  }
  return door;
}

/** The rulers who have given the voice their word, without the one it would leave: an oath or a promise that stands, or what they offered or swore within a year. */
export function sworn(s: Readonly<State>, voice: PersonId, ruler: PowerId): Power[] {
  const { vows, people } = s.slices.court, { powers } = s.slices.rivals, open = Object.values(vows).filter((v) => (v.kind === 'oath' || v.kind === 'promise') && v.state === 'open' && v.to.includes(voice));
  // A word that was broken or taken back is none any more.
  const said = recent(s, voice, s.slices.time.now - YEAR, 'asked', 'vow.made').filter((f) => f.act !== null && GIVES.has(f.act.verb) && f.act.to.includes(voice)
    && !(f.kind === 'vow.made' && ['broken', 'released'].includes(vows[f.data.vow]?.state ?? 'open')));
  // An offer may be carried by somebody else. Then it goes back to the head's order, as it does for a door.
  const gave = (head: PersonId): boolean => open.some((v) => v.by === head) || said.some((f) => f.act!.by === head || f.cause.some((c) => { const o = s.facts[c]; return o?.kind === 'order.given' && o.by === head; }));
  return Object.values(powers).filter((w) => w.id !== ruler && w.head !== null && people[w.head]?.dead === null && gave(w.head)).sort((a, b) => (a.id < b.id ? -1 : 1));
}

/**
 * Hands in the yard. With the voice stand its own people, as many for each family at the ruler's table that thinks the same, and the riders of whoever gave it
 * their word, if they are there or less than a day away. Behind the ruler stand the guard, if it is at home, and the other families.
 */
export function hands(c: C, p: Place, power: PowerId, voice: PersonId, thinks: (who: PersonId) => Hold | null, family: Int): { voice: Int; ruler: Int } {
  const { rivals, court, war, time } = c.s.slices, head = rivals.powers[power]!.head, got = { voice: family, ruler: 0 }, friends = sworn(c.s, voice, power).map((w) => w.id);
  for (const id in war.bands) {
    const b = war.bands[id as `b:${string}`]!;
    if (b.of === power && typeof b.at === 'string' && townOf(b.at) === p.id) got.ruler += b.men;
    if (friends.includes(b.of) && (travel(b.at, p.id, 'rider', time.now, c.s)?.minutes ?? DAY) < DAY) got.voice += b.men;
  }
  const table = new Set(Object.values(court.posts).flatMap((j) => (j.of === power && j.who && j.who !== voice && j.who !== head && homeOf(c.s, j.who) === p.id && court.people[j.who]!.dead === null ? [j.who] : [])));
  for (const who of table) got[(thinks(who)?.margin ?? 0) < 0 ? 'voice' : 'ruler'] += family;
  return got;
}

/** How it stands now. Null: it is over, because the voice wants it no longer, or because somebody else rules, holds or speaks for the place by now. */
function look(d: Due, c: C, kit: Kit, thinks: Thinks): { p: Place; power: Power; hold: Hold; wins: boolean } | null {
  const { who, at, of, news: heard } = d.data as unknown as Turned, p = c.mine.places[at], power = c.s.slices.rivals.powers[of], news = heard && c.s.facts[heard] ? heard : null;
  if (!p || !power?.head || p.voice !== who || p.answersTo !== of || p.holder !== power.head) return null;
  const hold = thinks(who, p, news);
  if (!hold || hold.margin >= 0) return null;
  const there = hands(c, p, of, who, (x) => thinks(x, p, null), kit.tune('land.yardHands'));
  return { p, power, hold, wins: there.voice > there.ruler };
}
const nothing = (c: C): Out => ({ mine: c.mine, facts: [], dues: [], acts: [] });
/** What moved them: the news that turned them, or else what weighs most with them now. */
const causeOf = (d: Due, c: C, hold: Hold): FactId[] => { const { news } = d.data as unknown as Turned, id = news && c.s.facts[news] ? news : hold.because[0].fact; return id ? [id] : []; };

/** One more morning. They stand up if they would win with those who are there now. Otherwise they wait for the next one, and nobody hears of it. */
export function morning(d: Due, c: C, kit: Kit, thinks: Thinks): Out {
  const turned = d.data as unknown as Turned, { who, since } = turned, x = look(d, c, kit, thinks), out = nothing(c), next = d.at + DAY;
  // Where somebody has stood in the yard, nobody does it again for a season.
  if (!x || recent(c.s, x.p.id, d.at - SEASON, 'office').length > 0) return out;
  if (!x.wins) {
    // Their patience runs from the first yes, if there is one. Otherwise a slow letter would eat up their time.
    const yes = turned.yes ?? (sworn(c.s, who, x.power.id).length > 0 ? d.at : undefined), data = (yes === undefined ? turned : { ...turned, yes }) as unknown as Due['data'];
    return next >= (yes ?? since) + kit.tune('land.yardPatience') * DAY ? out : { ...out, dues: [{ ...d, data, at: next }] };
  }
  const office = { kind: 'office', at: d.at, where: x.p.id, by: who, who: [x.p.holder!], act: null, data: null, charges: [], cause: causeOf(d, c, x.hold), because: x.hold.because, seenBy: [x.p.holder!, who] } satisfies NewFact<'office'>;
  return { ...out, facts: [office], dues: [{ ...d, at: d.at + WATCH, what: 'yard' }] };
}

/** Somebody who has gone is not asked when a new voice is looked for, although they have not been gone long enough to live elsewhere. */
const without = (c: C, who: PersonId): C => ({ ...c, ask: { ...c.ask, court: { ...c.ask.court, under: (roof, s) => c.ask.court.under(roof, s).filter((x) => x !== who) } } });

/** What the watch in the yard has come to. `speaks` says who follows a voice: whoever of its house lives there holds the town from now on, or else the voice itself. */
export function yard(d: Due, c: C, kit: Kit, api: Pick<LandApi, 'ties' | 'doors'>, thinks: Thinks, speaks: (p: Place, after: PersonId, c: C) => PersonId | null): Out {
  const { who, of } = d.data as unknown as Turned, x = look(d, c, kit, thinks), out = nothing(c), { powers } = c.s.slices.rivals;
  if (!x) return out;
  const { p, power, hold, wins } = x, friends = sworn(c.s, who, of), ruler = p.holder!;
  // Whoever gave them their word takes the town in, if they are a door at all.
  const door = friends.length > 0 ? bestDoor(kit, api, who, api.doors(who, c.s).filter((w) => friends.some((f) => f.id === w)), c.s) : null;
  const fact = { at: d.at, where: p.id, by: who, who: [ruler, who], act: null, charges: [], cause: causeOf(d, c, hold), seenBy: c.ask.court.under(p.id, c.s), because: hold.because };
  if (!wins) {
    const to = door ? powers[door] : friends[0];
    p.voice = speaks(p, who, without(c, who));
    // The one who has gone stands first, because the map goes back over it like over every change of voice.
    return { ...out, facts: [{ ...fact, kind: 'place.split', who: [who, ruler], data: null }], acts: to ? [rides(who, to.seat, hold)] : [] };
  }
  const to = door ?? (power.under && powers[power.under]?.head ? power.under : null), data = { from: of, to }, next = speaks({ ...p, holder: who }, who, c);
  p.holder = next && c.s.slices.court.people[who]?.kin.some((k) => k.who === next) ? next : who;
  p.answersTo = to;
  return { ...out, facts: [{ ...fact, kind: 'place.left', data }, ...(to ? [{ ...fact, kind: 'place.joined' as const, data, cause: [...fact.cause, 0] }] : [])] };
}
