/** A ruler sits down to think, agrees on something with their council, lets it be prepared and has it done. */
import type { Act, Aim, Because, Due, Fact, FactData, FactKind, Heard, Int, Json, LineKey, Minute, Mood, NewFact, PersonId, PlaceId, Power, PowerId, Ref, Sentence } from '@holds/contracts';
import { base, DAY, due, headed, join, nothing, SEASON, sentence, YEAR, type C, type Out } from '../half.ts';
import { ride } from '../league/claims.ts';
import { convene } from '../league/convene.ts';
import { waits } from '../league/house.ts';
import { knows, lately } from '../league/words.ts';
import { asked, callOf, consent, GOES, legal, letterOf, liking, orderOf, showOf } from './council.ts';
import { tryOut, ways } from './forward.ts';
import { daysTo, look, table, tryOf, type Known } from './know.ts';
import { ABROAD, atHome, carrierOf, isNext, KINDS, LETTER, plans, same, type Kind, type Plan } from './make.ts';
import { best, search } from './search.ts';

const APART = 20 * DAY, MOST = 8, KEEP = 6, CARRIED = 120 * DAY, PATIENCE = 40 * DAY, SHY = 180 * DAY, LATE = 25;
/** After so many turns in a year a ruler sits down only for the season and for news. After so long away they come home, whatever keeps them. A siege is given some days more than its day. */
const BUSY = 4, AWAY = 15 * DAY, MARCH = 20 * DAY;
/** What can be noticed, how many days before the blow, and where: at the seat, in their last place on the way, in the next one after it, or at the place it is about. With an aim, only for that one. */
const SIGNS: Record<Kind, [line: LineKey, before: Int, where: 'seat' | 'own' | 'way' | 'there', aim?: Aim][]> = {
  take: [['sign.rival.take.hay', 13, 'way'], ['sign.rival.take.smith', 11, 'seat']],
  raid: [['sign.rival.raid.horses', 11, 'seat'], ['sign.rival.raid.herds', 10, 'own']],
  shut: [['sign.rival.shut.toll', 12, 'there'], ['sign.rival.shut.boats', 10, 'there']],
  win: [['sign.rival.win.envoy', 10, 'there']],
  open: [['sign.rival.open.letter', 10, 'there'], ['sign.rival.open.band', 10, 'way']],
  marry: [['sign.rival.marry.cloth', 12, 'seat'], ['sign.rival.marry.daughter', 10, 'seat']],
  // The guest and the scout are noticed when they come.
  shelter: [],
  need: [['sign.rival.need.carts', 2, 'way', 'feed'], ['sign.rival.need.patrol', 10, 'way', 'guard']],
  league: [['sign.rival.league.envoys', 10, 'seat']],
  peace: [['sign.rival.peace.surety', 10, 'there']],
  mend: [['sign.rival.mend.timber', 2, 'seat', 'build']],
  holder: [['sign.rival.holder.inspector', 10, 'there']],
  wait: [],
};
/** After the call or the letter has gone out, the same plan waits for the answer. */
const CALLED = '.called', ASKED = '.asked';
const kindOf = (b: NonNullable<Mood['begun']>): Kind => KINDS.find((x) => b.kind.startsWith(x))!;

const moodOf = (w: Power, c: C): Mood => {
  const all = (c.mine.moods ??= {}), old = all[w.id];
  if (old && old.head === w.head) return old;
  c.mine.plans[w.id] = [];
  return (all[w.id] = { head: w.head!, turns: [], overruled: null, begun: null, scouted: null });
};
/** What a ruler has decided stands first. Behind it stands what their council has talked them out of, and until when they do not bring it up again. */
const decided = (w: Power, c: C): Sentence | undefined => c.mine.plans[w.id]?.find((x) => !x.doNot);
const dropped = (w: Power, c: C): Sentence[] => (c.mine.plans[w.id] ?? []).filter((x) => x.doNot && x.by !== null && x.by > c.s.slices.time.now);
const decide = (w: Power, say: Sentence | null, c: C): void => { c.mine.plans[w.id] = [...(say ? [say] : []), ...dropped(w, c)]; };
const drop = (w: Power, say: Sentence, c: C): void => { (c.mine.plans[w.id] ??= []).push({ ...say, by: c.s.slices.time.now + SHY, doNot: { aim: say.aim, about: say.about } }); };
const forget = (w: Power, m: Mood, c: C): void => { m.begun = null; decide(w, null, c); };

/** A ruler who was not in the deal, or a new one in an old house: they sit down each season like any other. */
export function begins(id: PowerId, c: C): Out {
  const w = c.mine.powers[id];
  if (!w?.head || w.head === c.s.slices.court.leader) return nothing(c);
  moodOf(w, c);
  return waits<Due['data']>(c, 'turn').includes(id) ? nothing(c) : { ...nothing(c), dues: [due('turn', c.s.slices.time.now + SEASON, id)] };
}
/** The first turns fall on different days of the first season. */
export function firstTurns(c: C): Due[] {
  const leader = c.s.slices.court.leader, today = Math.floor(c.s.slices.time.now / DAY);
  return Object.values(c.mine.powers).filter((w) => w.head && w.id !== 'w:you' && w.head !== leader)
    .map((w) => due('turn', (today + c.dice.int(5, 85, 'turn', w.id)) * DAY + 600, w.id));
}
const far = (w: Power, c: C): boolean => {
  const you = headed(c.mine.powers, c.s.slices.court.leader);
  return you !== null && (daysTo(c, w.seat, you.seat, c.s.slices.time.now) ?? 99) > 10;
};
/** Where somebody is who has nothing in hand. */
const idles = (who: PersonId, c: C): PlaceId | null => { const b = c.s.slices.time.bodies[who]; return b && typeof b.at === 'string' && !b.doing && b.then.length === 0 && c.s.slices.court.people[who]?.dead === null && !c.s.slices.war.taken[who] ? base(b.at) : null; };
const atSeat = (w: Power, c: C): boolean => { const at = c.s.slices.time.bodies[w.head!]?.at; return typeof at === 'string' && base(at) === w.seat; };
/** Whoever has stayed away too long rides to the seat, and those of the table who are with them ride too. So a ruler whose town has fallen goes on from the next one. */
function rides(w: Power, since: Minute, c: C): Act[] {
  const at = idles(w.head!, c);
  return at && !w.claims && c.s.slices.time.now - since >= AWAY ? [w.head!, ...w.council].filter((p) => idles(p, c) === at).map((p) => ride(p, w.seat, null)) : [];
}

export function onDue(d: Due, c: C): Out {
  const { now } = c.s.slices.time, x = d.data as string | { who: string; since?: Minute; agreed?: Minute; line?: LineKey; where?: PlaceId }, id = (typeof x === 'string' ? x : x.who) as PowerId, w = c.mine.powers[id];
  const again = d.what === 'turn' ? [due('turn', now + (w && far(w, c) ? 2 : 1) * SEASON, id)] : [];
  // Between a funeral and the next ruler nobody plans, and neither does whoever has a claim and no land.
  if (!w || !w.head || w.head === c.s.slices.court.leader || !Object.values(c.s.slices.land.places).some((p) => p.answersTo === w.id)) return { ...nothing(c), dues: w ? again : [] };
  const m = moodOf(w, c), last = m.turns.at(-1) ?? -YEAR;
  if (d.what === 'turn' || d.what === 'turn.now') {
    const since = typeof x === 'string' ? now : (x.since ?? now), lately = m.turns.filter((t) => t > now - YEAR).length;
    if (last >= since && d.what === 'turn.now') return nothing(c);
    if (now - last < APART) return { ...nothing(c), dues: d.what === 'turn' ? again : [due('turn.now', last + APART, { who: id, since })] };
    if (lately >= MOST || c.s.slices.war.taken[w.head]) return { ...nothing(c), dues: again };
    // On the road there is no table to put anything on. They think about it as soon as they are home, and look once every five days whether they are. After the reign nobody rides any more.
    if (!atSeat(w, c)) {
      const over = c.s.slices.chronicle.end !== null, looks = waits<{ who: PowerId }>(c, 'turn.now').some((y) => y.who === id);
      return { ...nothing(c), acts: over ? [] : rides(w, since, c), dues: over || looks ? again : [...again, due('turn.now', now + 5 * DAY, { who: id, since })] };
    }
    const k = look(c, w);
    return join(c, [{ ...nothing(c), dues: again }, k ? think(w, m, k, c) : undefined]);
  }
  const b = m.begun;
  if (!b || typeof x === 'string' || b.agreed !== x.agreed || b.on === null) return nothing(c);
  if (d.what === 'show.sign') return { ...nothing(c), facts: [sign(c, x.where!, x.line!, b.rests)] };
  return d.what === 'blow' ? blow(w, m, c) : nothing(c);
}

type Rated = Plan & { because: Because };
/** What has been agreed on, as it looks today. Null: it cannot be done any more. */
function again(old: Pick<Plan, 'kind' | 'say'>, k: Known, c: C): Plan | null {
  for (const i of ABROAD.has(old.kind) ? k.seats.values() : k.near) { const idea = typeof i === 'string' ? k.of(i) : i, p = idea && plans(old.kind, idea, k, c).find((x) => same(x, old)); if (p) return p; }
  return null;
}
/** The best plans a ruler can see, tried forward and as they like them, the best first. `stood` is the one agreed on before. */
export function weigh(k: Known, c: C, keep: Int, stood: Plan | null, not: (p: Plan) => boolean = () => false): Rated[] {
  const { plans: list, wants } = search(k, c, keep, not), apart = ways(k, c);
  if (stood && !list.some((p) => same(p, stood))) list.push(stood);
  return list.map((p) => { const l = liking(p, k, c); return { ...p, points: tryOut(p, wants, k, c, apart) + l.points, because: l.because }; }).sort(best);
}
/** Look, want, search, try forward, ask. */
function think(w: Power, m: Mood, k: Known, c: C): Out {
  const { now } = k;
  c.mine.beliefs[w.id] = table(k.places);
  m.turns = [...m.turns.filter((t) => t > now - YEAR), now];
  // Somebody is out doing it. Until they are back, or have been away too long, there is nothing to decide. The dead do not come back, and a day that went by unused does not either.
  const b = m.begun, out: Out[] = [];
  if (b && b.on === null && !isGone(b.carrier, b.agreed, k, c) && now < Math.max(b.agreed + CARRIED, (decided(w, c)?.by ?? 0) + MARCH)) return nothing(c);
  if (b && (b.on === null || b.on < now)) forget(w, m, c);
  out.push(home(w, k, c));
  const say = decided(w, c), old = m.begun && say ? { kind: kindOf(m.begun), say } : null;
  const shy = dropped(w, c), rated = weigh(k, c, far(w, c) ? 3 : KEEP, old && again(old, k, c), (p) => shy.some((x) => x.aim === p.say.aim && x.about === p.say.about));
  if (old) {
    const still = rated.find((p) => same(p, old));
    if (still && rated[0]!.points - still.points < 8 * c.tune('rivals.better')) return join(c, out);
    forget(w, m, c);
  }
  let hurt: Rated | null = null;
  const no: Rated[] = [];
  for (const first of rated) {
    const quiet = first.kind === 'wait', { p, says } = quiet ? { p: first, says: null } : marches(first, k, c) ?? agree(first, k, c);
    if (!says || says.yes) {
      // Once a year a ruler does it against their council, if the others offer so much less. Nobody can be made to carry it.
      const force = hurt && hurt.points - p.points >= 8 * c.tune('rivals.better') && (m.overruled === null || m.overruled < now - YEAR) ? hurt : null;
      if (force) m.overruled = now;
      for (const x of no) if (x !== force) drop(w, x.say, c);
      out.push(quiet && !force ? wait(p, w, m, k, c) : join(c, [commit(force ?? p, w, m, k, c), counts(force ?? p, m, k, c)]));
      break;
    }
    const against = says.carries ? says.no[0]! : says.carrier;
    no.push(first);
    if (first === rated[0]) {
      if (says.carries) hurt = first;
      out.push({ ...nothing(c), facts: [sign(c, w.seat, 'sign.rival.council', p.rests, against.because, against.by)] });
    }
  }
  return join(c, out);
}
/** Nobody calls others to a prize their own captain will not march for. They are asked first. */
function marches(p: Rated, k: Known, c: C): ReturnType<typeof agree> | null {
  const at = p.kind === 'league' ? p.say.at : null, say = at && sentence({ aim: 'take', about: at, at, means: { stock: {}, bands: atHome(k).bands, people: [] } }), carrier = say && carrierOf(say, k, c);
  if (!say || !carrier) return null;
  const says = consent({ ...p, kind: 'take', at: at!, say, carrier }, k, c);
  return says.carries ? null : { p, says: { ...says, yes: false } };
}
/** They have heard that whoever has it in hand is dead or taken. */
const isGone = (who: PersonId, since: Minute, k: Known, c: C): boolean => k.dead(who) || [...lately(c, who, since)].some((f) => f.kind === 'person.taken' && f.who.includes(who) && knows(c, k.head, f));
/** Whoever has the job is asked first. If they will not do it and it takes no captain, the others at the table are asked in turn. */
function agree(p: Rated, k: Known, c: C): { p: Rated; says: ReturnType<typeof consent> } {
  const says = consent(p, k, c);
  if (says.carries || LETTER[p.kind] || p.say.means.bands.length > 0) return { p, says };
  for (const carrier of others(p, k)) { const next = { ...p, carrier }, x = consent(next, k, c); if (x.yes) return { p: next, says: x }; }
  return { p, says };
}
const others = (p: Plan, k: Known): PersonId[] => k.power.council.filter((x) => x !== p.carrier && k.here.includes(x) && x !== p.say.about && !p.say.means.people.includes(x));

/** Agreed. Whoever sits at the table has seen it, and it cannot be prepared without anybody noticing. */
function commit(p: Rated, w: Power, m: Mood, k: Known, c: C): Out {
  const { now } = c.s.slices.time, on = now + p.ready * DAY, present = k.power.council.filter((x) => k.here.includes(x)), shown = present.length > 0 ? legal(k.v, showOf(p, k, present)) : null;
  m.begun = { kind: p.kind, carrier: p.carrier, agreed: now, on, rests: p.rests };
  decide(w, { ...p.say, by: on, why: p.rests[0] ?? null }, c);
  const way = c.ask.land.travel(w.seat, p.at, 'foot', now, c.s)?.via ?? [], abroad = way.findIndex((x) => x !== w.seat && k.of(x)?.whose !== w.id), where = { seat: w.seat, own: way[(abroad < 0 ? way.length : abroad) - 1] ?? w.seat, way: way[abroad] ?? w.seat, there: p.at };
  const dues = SIGNS[p.kind].filter(([, , , aim]) => !aim || aim === p.say.aim).map(([line, before, at]) => due('show.sign', Math.max(now, on - before * DAY), { who: w.id, agreed: now, line, where: where[at] }));
  return { ...nothing(c), acts: shown ? [shown] : [], dues: [...dues, due('blow', on, { who: w.id, agreed: now })] };
}
/** Nothing is worth doing now. They send somebody to look where it matters, if anybody will go, and not more often than every sixty days. */
function wait(p: Plan, w: Power, m: Mood, k: Known, c: C): Out {
  decide(w, p.say, c);
  return scout(p, [], m, k, c);
}
/** Who stands at a neighbour's gate is worth knowing whatever else they do. Somebody rides who is not needed for the plan, once the table has risen. */
function counts(busy: Plan, m: Mood, k: Known, c: C): Out {
  const at = [...k.seats.values()].flatMap((x) => k.of(x) ?? []).filter((i) => !i.counted && isNext(k, i, c) && (k.tried.get(tryOf('find-out', i.id)) ?? -YEAR) <= k.now - YEAR).sort((a, b) => a.days! - b.days! || (a.id < b.id ? -1 : 1))[0], p = at && plans('wait', at, k, c)[0];
  const { acts } = p ? scout(p, [busy.carrier, ...busy.say.means.people], m, k, c) : nothing(c);
  return { ...nothing(c), dues: acts.map((act) => due('scout.goes', k.now + 60, act as unknown as Json)) };
}
function scout(p: Plan, not: readonly PersonId[], m: Mood, k: Known, c: C): Out {
  if (m.scouted !== null && m.scouted > k.now - 60 * DAY) return nothing(c);
  const carrier = [p.carrier, ...others(p, k)].find((x) => !not.includes(x) && GOES.has(c.ask.mind.decide(x, orderOf({ ...p, carrier: x }, k), c.s).does)), order = carrier && legal(k.v, orderOf({ ...p, carrier }, k));
  if (!order) return nothing(c);
  m.scouted = k.now;
  return { ...nothing(c), acts: [order] };
}
/** A band that stands in a place which holds without it is wanted at home, and so is one that stands where nothing is theirs. Whoever of the table was left somewhere comes home too. */
function home(w: Power, k: Known, c: C): Out {
  const out = nothing(c), { bands } = c.s.slices.war, { places } = c.s.slices.land;
  for (const t of k.troops) {
    const band = bands[t.id as `b:${string}`], i = t.at ? k.of(t.at) : undefined;
    if (!band || band.of !== w.id || band.from !== null || band.captain === k.head || !i || i.id === w.seat || (i.whose === w.id && i.ties.filter((x) => x.kind !== 'force').length <= i.burdens)) continue;
    const say = sentence({ aim: 'come-back', about: w.seat, at: w.seat, means: { stock: {}, bands: [band.id], people: [] } });
    const told = (k.tried.get(tryOf('come-back', w.seat)) ?? -YEAR) > k.now - 60 * DAY, order = told ? null : legal(k.v, { by: k.head, verb: 'order', to: [band.captain], venue: 'letter', at: w.seat, before: [], about: w.seat, say, give: [], want: [], until: null, cause: i.rests });
    // Without words for a letter to them, or without a rider, the captain does it unasked, and so does whoever has named a price for it and been left without an answer.
    if (order) out.acts.push(order); else if (idles(band.captain, c) === i.id) out.acts.push({ ...ride(band.captain, w.seat, null), about: w.seat, say });
  }
  for (const p of w.council) { const at = idles(p, c); if (at && at !== w.seat && places[at]?.holder !== p && base(c.s.slices.court.people[p]!.home) === w.seat) out.acts.push(ride(p, w.seat, null)); }
  return out;
}

/** The day has come. What the plan rests on is looked at once more, and then it is said to whoever does it. */
function blow(w: Power, m: Mood, c: C): Out {
  const { now } = c.s.slices.time, b = m.begun!, kind = kindOf(b), say = decided(w, c), called = b.kind.endsWith(CALLED), letter = b.kind.endsWith(ASKED);
  const over = (): Out => { forget(w, m, c); return { ...nothing(c), dues: [due('turn.now', now, w.id)] }; };
  const later = (days: Int): Out => { b.on = now + days * DAY; return { ...nothing(c), dues: [due('blow', b.on, { who: w.id, agreed: b.agreed })] }; };
  // What could not be said for so long is not prepared again at once.
  const wait = (): Out => { if (now - b.agreed <= PATIENCE) return later(5); forget(w, m, c); if (say) drop(w, say, c); return nothing(c); };
  if (!atSeat(w, c)) return wait();
  // Whoever has said yes at night waits for men at the gate. The gate need not be stormed.
  const k = look(c, w), now_ = k && say ? (letter ? opened(say, k, c) : again({ kind, say }, { ...k, called }, c)) : null;
  if (!k || !now_) return over();
  // Whoever has agreed to do it does it, if they are still there.
  const p = now_.say.means.bands.length === 0 && !LETTER[kind] && k.here.includes(b.carrier) ? { ...now_, carrier: b.carrier } : now_;
  if (p.call) {
    // Whoever commands a league calls its members too, and gives all of them the same day.
    const own = c.ask.war.wouldCome(w.id, p.say, c.s).map((x) => x.who), led = k.leads(p.at), all = led.length > 0 ? legal(k.v, callOf({ ...p, say: { ...p.say, by: now + LATE * DAY } }, k, [...own, ...led])) : null, call = all ?? legal(k.v, callOf(p, k, own));
    if (!call) return wait();
    b.kind += CALLED;
    return { ...later(LATE), acts: [call] };
  }
  if (kind === 'league') { const out = convene(c, w, p.say); if (out.acts.length === 0) return wait(); forget(w, m, c); return out; }
  if (kind === 'peace' || (kind === 'open' && !letter)) {
    const i = k.of(p.at)!, to = kind === 'peace' ? k.heads.get(p.say.about as PowerId) : i.voice ?? i.holder, offer = to && legal(k.v, letterOf(p, k, to));
    if (!offer) return wait();
    if (kind === 'peace') { forget(w, m, c); return { ...nothing(c), acts: [offer] }; }
    b.kind += ASKED;
    b.carrier = to;
    b.on = null;
    return { ...nothing(c), acts: [offer] };
  }
  const order = asked(p, k, c).with ?? legal(k.v, orderOf(p, k));
  if (!order) return wait();
  Object.assign(b, { kind, on: null, carrier: p.carrier });
  decide(w, { ...p.say, why: b.rests[0] ?? null }, c);
  return { ...nothing(c), acts: [order] };
}
/** The same place, once somebody inside has promised to open: a march instead of a storm, with all who are at home and under their captain. */
function opened(say: Sentence, k: Known, c: C): Plan | null {
  const i = say.at && k.of(say.at), p = i ? plans('open', i, { ...k, tried: new Map() }, c)[0] : undefined;
  if (!p) return null;
  const march: Sentence = { ...p.say, aim: 'take', means: { ...p.say.means, bands: atHome(k).bands } }, carrier = march.means.bands.length > 0 ? carrierOf(march, k, c) : null;
  return carrier ? { ...p, say: march, carrier } : null;
}

/** News after which nobody waits for the season: a death, a door, an attack, a loss. */
const WAKES: ReadonlySet<FactKind> = new Set<FactKind>(['person.died', 'place.left', 'place.joined', 'place.burned', 'field.lost', 'raid.done', 'enemy-in-sight', 'war.called', 'ruler.named', 'claim.made', 'league.made', 'league.ended']);
const ANSWERS: ReadonlySet<FactKind> = new Set<FactKind>(['order.done', 'order.bent', 'answered', 'mustered']);
export function onNews(who: PersonId, h: Heard, f: Fact, c: C): Out {
  if (!WAKES.has(f.kind) && !ANSWERS.has(f.kind)) return nothing(c);
  const w = headed(c.mine.powers, who), { now } = c.s.slices.time;
  if (!w || who === c.s.slices.court.leader) return nothing(c);
  const m = moodOf(w, c), b = m.begun, wake = (): Out => ({ ...nothing(c), dues: [due('turn.now', Math.max(now, (m.turns.at(-1) ?? -YEAR) + APART), { who: w.id, since: now })] });
  if (WAKES.has(f.kind)) return isOwn(f, w, c) ? nothing(c) : wake();
  const say = decided(w, c);
  if (!b || !say) return nothing(c);
  // The men have come together: it need not wait for the day.
  if (f.kind === 'mustered') return f.by === who && b.kind.endsWith(CALLED) && b.on !== null ? blow(w, m, c) : nothing(c);
  if (b.on !== null || f.by !== b.carrier || f.act?.say?.aim !== say.aim || !alike(f.act.say.about, say.about)) return nothing(c);
  if (f.kind === 'answered') {
    // They go by what they have heard. Whoever writes yes and means no writes yes.
    const { does } = (h.as ?? f.data) as FactData['answered'], yes = GOES.has(does);
    if (yes && b.kind.endsWith(ASKED)) return f.act.verb === 'offer' ? blow(w, m, c) : nothing(c);
    if (yes) return nothing(c);
    forget(w, m, c);
    return wake();
  }
  // It is done. In a year with much in it the next thing waits for the season.
  forget(w, m, c);
  return m.turns.filter((t) => t > now - YEAR).length < BUSY ? wake() : nothing(c);
}
/** Whoever has done it need not think about it. A death, a defeat and a league are news to everybody. */
function isOwn(f: Fact, w: Power, c: C): boolean {
  if (['person.died', 'field.lost', 'ruler.named', 'league.made', 'claim.made'].includes(f.kind)) return false;
  if ((f.kind === 'place.left' || f.kind === 'place.joined') && f.data.from !== w.id && f.data.to === w.id) return true;
  if ((f.kind === 'raid.done' || f.kind === 'enemy-in-sight') && f.data.of === w.id) return true;
  return f.by !== null && (f.by === w.head || w.council.includes(f.by) || Object.values(c.s.slices.war.bands).some((x) => x.of === w.id && x.captain === f.by));
}

const alike = (a: Ref | null, b: Ref | null): boolean => a === b || (!!a?.startsWith('l:') && !!b?.startsWith('l:') && base(a as PlaceId) === base(b as PlaceId));

/** Something that can be noticed, for everybody who is there. */
export function sign(c: C, where: PlaceId, line: LineKey, cause: readonly string[], because?: Because, by: PersonId | null = null): NewFact<'sign'> {
  const { bodies, now } = c.s.slices.time, { people } = c.s.slices.court;
  const seenBy = (Object.keys(bodies) as PersonId[]).filter((p) => { const at = bodies[p]!.at; return typeof at === 'string' && base(at) === where && people[p]?.dead === null; });
  return { kind: 'sign', at: now, where, by, who: [], act: null, charges: [], cause: cause.filter((id) => c.s.facts[id as Fact['id']]) as Fact['id'][], ...(because ? { because } : {}), seenBy, data: { line } };
}
