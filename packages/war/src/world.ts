/** Small questions about the world outside a battle. Nothing in here decides or changes anything. */
import type {
  Act, Band, BandId, Because, Charge, Ctx, Due, Emits, Fact, FactId, FactKind, Form, Int, Json, Minute, NewFact, Outcome, PersonId, Place, PlaceId, Power, PowerId, Sentence, State,
} from '@holds/contracts';

export type S = Readonly<State>;
export type C = Ctx<'war'>;
export type Made = NewFact<Emits['war']>;
export type Out = Outcome<'war'>;
export const BREATH = 30, WATCH = 240, DAY = 1440, DAWN = 360, YEAR = 360 * DAY;

export const nothing = (c: C): Out => ({ mine: c.mine, facts: [], dues: [], acts: [] });
export const also = (...list: Out[]): Out =>
  ({ mine: list[0]!.mine, facts: list.flatMap((x) => x.facts), dues: list.flatMap((x) => x.dues), acts: list.flatMap((x) => x.acts) });
export const due = (what: string, at: Minute, data: Json = null, act?: Act): Due => ({ to: 'war', what, at, data, ...(act ? { act } : {}) });
/** The next 06:00 after this minute. */
export const dawnAfter = (now: Minute): Minute => (Math.floor((now - DAWN) / DAY) + 1) * DAY + DAWN;
export const byId = (a: { id: string }, b: { id: string }): number => (a.id < b.id ? -1 : 1);
export const strongest = (a: Band, b: Band): number => b.men - a.men || byId(a, b);

/** "l:two-ovens/gate" lies in "l:two-ovens". */
export const base = (at: PlaceId): PlaceId => { const cut = at.indexOf('/'); return cut < 0 ? at : (at.slice(0, cut) as PlaceId); };
export const leaderOf = (s: S): PersonId => s.slices.court.leader;
export const alive = (who: PersonId | null, s: S): who is PersonId => who !== null && s.slices.court.people[who]?.dead === null;
export const isFree = (who: PersonId | null, s: S): who is PersonId => alive(who, s) && s.slices.war.taken[who] === undefined;
/** Where somebody is. Null on the road. */
export const placeOf = (who: PersonId, s: S): PlaceId | null => {
  const at = s.slices.time.bodies[who]?.at ?? s.slices.court.people[who]?.home;
  return typeof at === 'string' ? base(at) : null;
};
export function present(at: PlaceId, s: S): PersonId[] {
  const here = base(at), found: PersonId[] = [];
  for (const who in s.slices.time.bodies) if (placeOf(who as PersonId, s) === here && alive(who as PersonId, s)) found.push(who as PersonId);
  return found;
}
export function powerOf(who: PersonId, s: S): Power | null {
  const { powers } = s.slices.rivals;
  for (const id in powers) if (powers[id as PowerId]!.head === who) return powers[id as PowerId]!;
  return null;
}
/** A place that answers to nobody still has people who stand at its gate. */
export const NOBODY: PowerId = 'w:nobody';
export const placeAt = (at: PlaceId, s: S): Place | null => s.slices.land.places[base(at)] ?? null;
/** Whose man somebody is: the power they head, the one whose band they lead, or the one their home answers to. */
export function under(who: PersonId, s: S): PowerId | null {
  const own = powerOf(who, s);
  if (own) return own.id;
  const { bands } = s.slices.war;
  for (const id in bands) if (bands[id as BandId]!.captain === who) return bands[id as BandId]!.of;
  return placeAt(s.slices.court.people[who]?.home ?? 'l:', s)?.answersTo ?? null;
}
export const seatOf = (power: PowerId, s: S): PlaceId | null => s.slices.rivals.powers[power]?.seat ?? null;

export const standsAt = (b: Band): PlaceId | null => (typeof b.at === 'string' ? base(b.at) : null);
export function bandsOf(c: { mine: C['mine'] }, fits: (b: Band) => boolean): Band[] {
  const found: Band[] = [];
  for (const id in c.mine.bands) { const b = c.mine.bands[id as BandId]!; if (fits(b)) found.push(b); }
  return found.sort(byId);
}
/** The band of hands that go along with one person's errand. */
export const withYou = (who: PersonId): BandId => `b:with-${who.slice(2)}`;
/** Everybody under arms who goes with somebody: the bands in the sentence, and the hands of an errand. */
export const bandsIn = (a: Act, c: { mine: C['mine'] }): Band[] => [...new Set([...(a.say?.means.bands ?? []), withYou(a.by)])].flatMap((id) => c.mine.bands[id] ?? []);
export const menIn = (list: readonly { men: Int }[]): Int => list.reduce((n, b) => n + b.men, 0);
/** One hand for each household, less those who are away under arms, or in somebody's hands. */
export function handsAt(place: Place, { bands, captives }: Pick<C['mine'], 'bands' | 'captives'>): Int {
  let away = menIn(captives.filter((x) => x.from === place.id));
  for (const id in bands) { const b = bands[id as BandId]!; if (b.from === place.id) away += b.men; }
  return Math.max(0, place.households - away);
}

const EMPTY: Pick<Sentence, 'about' | 'at' | 'by' | 'means' | 'doNot' | 'ifThen' | 'tellMe' | 'why' | 'left'> =
  { about: null, at: null, by: null, means: { stock: {}, bands: [], people: [] }, doNot: null, ifThen: null, tellMe: null, why: null, left: [] };
export const say = (x: Pick<Sentence, 'aim'> & Partial<Sentence>): Sentence => ({ ...EMPTY, means: { stock: {}, bands: [], people: [] }, left: [], ...x });
export const act = (a: Pick<Act, 'by' | 'verb' | 'at'> & Partial<Act>): Act => ({ to: [], venue: 'hall', before: [], about: null, say: null, give: [], want: [], until: null, ...a });
export const form = (f: Pick<Form, 'verb' | 'at' | 'venue'> & Partial<Form>): Form => ({ to: [], about: [], aims: [], parts: [], costs: 0, full: null, seenBy: [], ...f });
export const why = (line: string, weight: Int, kind: Because[0]['kind'] = 'cannot', fact: FactId | null = null): Because => [{ kind, weight, fact, fn: null, line }];

type Common = Omit<Made, 'kind' | 'data' | 'because'>;
/** What every fact of this minute has in common. Whoever is there sees it. */
export const here = (s: S, where: PlaceId | null, by: PersonId | null, cause: Made['cause'], more: Partial<Common> = {}): Common =>
  ({ at: s.slices.time.now, where: where && base(where), by, who: [], act: null, charges: [], cause, seenBy: where ? present(where, s) : by ? [by] : [], ...more });
export const charge = (fn: Charge['fn'], size: Charge['size'], sign: Charge['sign'], mode: Charge['mode'], on: PersonId[], harm = false): Charge =>
  ({ fn, size, sign, mode, on, ...(harm ? { harm: true as const } : {}) });

/** The facts of these kinds that name somebody or some place, the newest first, no older than `since`. */
export function* lately<K extends FactKind>(s: S, about: PersonId | PlaceId | PowerId, since: Minute, ...kinds: K[]): Generator<Extract<Fact, { kind: K }>> {
  const list = s.about[about] ?? [];
  for (let i = list.length - 1; i >= 0; i--) {
    const f = s.facts[list[i]!];
    if (!f) continue;
    if (f.at < since) return;
    if ((kinds as FactKind[]).includes(f.kind)) yield f as Extract<Fact, { kind: K }>;
  }
}
/** A sentence has been carried out, or it was not possible and here is why. It always names what it answers, or nobody would bring word of it to whoever gave the order. */
export const order = (a: Act, c: C, aim: NonNullable<Act['say']>['aim'], cause: Made['cause'], because?: Because): Made =>
  ({ ...here(c.s, placeOf(a.by, c.s) ?? a.at, a.by, [...new Set([...cause, ...(a.cause ?? [])])], { act: a, seenBy: [a.by] }), kind: because ? 'order.bent' : 'order.done', data: { aim }, ...(because ? { because } : {}) });
/** Whether they set out for this against what they had been told. They have said so when they left, and an order is answered once. */
export function strayed(a: Act, c: C): boolean {
  for (const f of lately(c.s, a.by, c.s.slices.time.now - 60 * DAY, 'order.bent')) if (f.by === a.by && f.act?.at === a.at && f.act.say?.aim === a.say?.aim && f.data.aim !== a.say?.aim && f.cause.some((x) => a.cause?.includes(x))) return true;
  return false;
}

// ------------------------------------------------------------------ words to somebody

/** Where somebody lives: whoever rules, at the seat. */
export const homeOf = (who: PersonId, s: S): PlaceId => powerOf(who, s)?.seat ?? s.slices.court.people[who]?.home ?? 'l:nowhere';
/** To their face if they are there, and else by a rider. Nobody sits down with a leader who is held: what they say is carried to whoever has them. */
export function reach(who: PersonId, to: readonly PersonId[], at: PlaceId, c: C, make: (to: PersonId[]) => Pick<Form, 'verb'> & Partial<Form>): Form[] {
  const talk = who === leaderOf(c.s) ? c.s.slices.affairs.meeting : null, { now } = c.s.slices.time;
  const near = to.filter((p) => (talk ? talk.who.includes(p) : placeOf(p, c.s) === at && who !== leaderOf(c.s))), far = to.filter((p) => placeOf(p, c.s) !== at || (who === leaderOf(c.s) && !isFree(who, c.s)));
  const arrives: NonNullable<Form['arrives']> = {};
  for (const p of far) { const way = c.ask.land.travel(at, placeOf(p, c.s) ?? homeOf(p, c.s), 'rider', now, c.s); if (way) arrives[p] = { value: now + way.minutes, saidBy: null, asOf: now, how: 'guessed' }; }
  const forms: Form[] = [];
  if (near.length > 0) forms.push(form({ venue: talk?.venue ?? 'table', at: talk?.at ?? at, ...make(near) }));
  if (far.length > 0 && !talk) forms.push(form({ venue: 'letter', at, ...make(far), arrives }));
  return forms;
}
