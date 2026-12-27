/** A ruler sits down to think, agrees on something with their council, lets it be prepared and has it done. */
import type { Aim, Because, Due, Fact, FactKind, Int, LineKey, Minute, Mood, NewFact, PersonId, PlaceId, Power, PowerId, Ref, Sentence } from '@holds/contracts';
import { base, DAY, due, headed, join, nothing, SEASON, sentence, YEAR, type C, type Out } from '../half.ts';
import { convene } from '../league/convene.ts';
import { agreed, callOf, consent, legal, letterOf, liking, orderOf, showOf } from './council.ts';
import { tryOut, ways } from './forward.ts';
import { daysTo, look, table, type Known } from './know.ts';
import { ABROAD, KINDS, plans, same, type Kind, type Plan } from './make.ts';
import { best, search } from './search.ts';

const APART = 20 * DAY, MOST = 8, KEEP = 6, CARRIED = 120 * DAY, PATIENCE = 60 * DAY, SHY = 180 * DAY, LATE = 25;
/** What can be noticed, how many days before the blow, and where: at the seat, on the way, or at the place it is about. With an aim, only for that one. */
const SIGNS: Record<Kind, [line: LineKey, before: Int, where: 'seat' | 'way' | 'there', aim?: Aim][]> = {
  take: [['sign.rival.take.hay', 13, 'way'], ['sign.rival.take.smith', 11, 'seat']],
  raid: [['sign.rival.raid.horses', 11, 'seat'], ['sign.rival.raid.herds', 10, 'way']],
  shut: [['sign.rival.shut.toll', 12, 'there'], ['sign.rival.shut.boats', 10, 'there']],
  win: [['sign.rival.win.envoy', 10, 'there']],
  open: [['sign.rival.open.letter', 10, 'there'], ['sign.rival.open.band', 10, 'way']],
  marry: [['sign.rival.marry.cloth', 12, 'seat'], ['sign.rival.marry.daughter', 10, 'seat']],
  shelter: [['sign.rival.guest', 10, 'seat']],
  need: [['sign.rival.need.carts', 2, 'way', 'feed'], ['sign.rival.need.patrol', 10, 'way', 'guard']],
  league: [['sign.rival.league.envoys', 10, 'seat']],
  peace: [['sign.rival.peace.surety', 10, 'there']],
  mend: [['sign.rival.mend.timber', 2, 'seat', 'build']],
  holder: [['sign.rival.holder.inspector', 10, 'there']],
  wait: [['sign.rival.wait.stranger', 0, 'there']],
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

/** The first turns fall on different days of the first season. */
export function firstTurns(c: C): Due[] {
  const leader = c.s.slices.court.leader;
  return Object.values(c.mine.powers).filter((w) => w.head && w.id !== 'w:you' && w.head !== leader)
    .map((w) => due('turn', c.dice.int(5, 85, 'turn', w.id) * DAY + 600, w.id));
}
const far = (w: Power, c: C): boolean => {
  const you = headed(c.mine.powers, c.s.slices.court.leader);
  return you !== null && (daysTo(c, w.seat, you.seat, c.s.slices.time.now) ?? 99) > 10;
};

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
    const k = look(c, w);
    // On the road there is no table to put anything on. They think about it as soon as they are home.
    if (!k?.home) return { ...nothing(c), dues: [...again, due('turn.now', now + 5 * DAY, { who: id, since })] };
    return join(c, [{ ...nothing(c), dues: again }, think(w, m, k, c)]);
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
  // Somebody is out doing it. Until they are back, or have been away too long, there is nothing to decide.
  if (m.begun && m.begun.on === null && now - m.begun.agreed < CARRIED) return nothing(c);
  if (m.begun?.on === null) forget(w, m, c);
  const out: Out[] = [home(k, c)], say = decided(w, c), old = m.begun && say ? { kind: kindOf(m.begun), say } : null;
  const shy = dropped(w, c), rated = weigh(k, c, far(w, c) ? 3 : KEEP, old && again(old, k, c), (p) => shy.some((x) => x.aim === p.say.aim && x.about === p.say.about));
  if (old) {
    const still = rated.find((p) => same(p, old));
    if (still && rated[0]!.points - still.points < 8 * c.tune('rivals.better')) return join(c, out);
    forget(w, m, c);
  }
  let hurt: Rated | null = null;
  for (const p of rated) {
    if (p.kind === 'wait') { out.push(wait(p, w, m, k, c)); break; }
    const says = consent(p, k, c);
    if (says.yes) {
      // Once a year a ruler does it against their council, if the others offer so much less. Nobody can be made to carry it.
      const force = hurt && hurt.points - p.points >= 8 * c.tune('rivals.better') && (m.overruled === null || m.overruled < now - YEAR);
      if (force) m.overruled = now;
      out.push(commit(force ? hurt! : p, w, m, k, c));
      break;
    }
    const against = says.carries ? says.no[0]! : says.carrier;
    drop(w, p.say, c);
    if (p === rated[0]) {
      if (says.carries) hurt = p;
      out.push({ ...nothing(c), facts: [sign(c, w.seat, 'sign.rival.council', p.rests, against.because, against.by)] });
    }
  }
  return join(c, out);
}

/** Agreed. Whoever sits at the table has seen it, and it cannot be prepared without anybody noticing. */
function commit(p: Rated, w: Power, m: Mood, k: Known, c: C): Out {
  const { now } = c.s.slices.time, on = now + p.ready * DAY, shown = legal(k.v, showOf(p, k, k.power.council.filter((x) => c.s.slices.court.people[x]?.dead === null)));
  m.begun = { kind: p.kind, carrier: p.carrier, agreed: now, on, rests: p.rests };
  decide(w, { ...p.say, by: on, why: p.rests[0] ?? null }, c);
  const way = c.ask.land.travel(w.seat, p.at, 'foot', now, c.s)?.via ?? [], where = { seat: w.seat, way: way.find((x) => k.of(x)?.whose !== w.id) ?? w.seat, there: p.at };
  const dues = SIGNS[p.kind].filter(([, , , aim]) => !aim || aim === p.say.aim).map(([line, before, at]) => due('show.sign', Math.max(now, on - before * DAY), { who: w.id, agreed: now, line, where: where[at] }));
  return { ...nothing(c), acts: shown ? [shown] : [], dues: [...dues, due('blow', on, { who: w.id, agreed: now })] };
}
/** Nothing is worth doing now. They send somebody to look where it matters, and not more often than every sixty days. */
function wait(p: Plan | undefined, w: Power, m: Mood, k: Known, c: C): Out {
  decide(w, p?.say ?? null, c);
  if (!p || (m.scouted !== null && m.scouted > k.now - 60 * DAY)) return nothing(c);
  const order = legal(k.v, orderOf(p, k));
  if (!order) return nothing(c);
  m.scouted = k.now;
  return { ...nothing(c), acts: [order], facts: SIGNS.wait.map(([line]) => sign(c, w.seat, line, p.rests)) };
}
/** A band that stands in a place which holds without it is wanted at home. */
function home(k: Known, c: C): Out {
  const out = nothing(c);
  for (const t of k.troops) {
    const band = c.s.slices.war.bands[t.id as `b:${string}`], i = t.at ? k.of(t.at) : undefined;
    if (!band || band.of !== k.power.id || band.from !== null || band.captain === k.head || !i || i.id === k.power.seat || i.whose !== k.power.id || i.ties.filter((x) => x.kind !== 'force').length <= i.burdens) continue;
    const say = sentence({ aim: 'come-back', about: k.power.seat, at: k.power.seat, means: { stock: {}, bands: [band.id], people: [] } });
    const order = legal(k.v, { by: k.head, verb: 'order', to: [band.captain], venue: 'letter', at: k.power.seat, before: [], about: k.power.seat, say, give: [], want: [], until: null, cause: i.rests });
    if (order) out.acts.push(order);
  }
  return out;
}

/** The day has come. What the plan rests on is looked at once more, and then it is said to whoever does it. */
function blow(w: Power, m: Mood, c: C): Out {
  const { now } = c.s.slices.time, b = m.begun!, kind = kindOf(b), say = decided(w, c), k = look(c, w), called = b.kind.endsWith(CALLED), asked = b.kind.endsWith(ASKED);
  // Whoever has said yes at night waits for men at the gate. The gate need not be stormed.
  const p = k && say ? (asked ? opened(say, k, c) : again({ kind, say }, { ...k, called }, c)) : null;
  const over = (): Out => { forget(w, m, c); return { ...nothing(c), dues: [due('turn.now', now, w.id)] }; };
  const later = (days: Int): Out => { b.on = now + days * DAY; return { ...nothing(c), dues: [due('blow', b.on, { who: w.id, agreed: b.agreed })] }; };
  const wait = (): Out => { if (now - b.agreed <= PATIENCE) return later(3); forget(w, m, c); return nothing(c); };
  if (!k?.home) return wait();
  if (!p) return over();
  if (p.call) {
    const call = legal(k.v, callOf(p, k, c.ask.war.wouldCome(w.id, p.say, c.s).map((x) => x.who)));
    if (!call) return wait();
    b.kind += CALLED;
    return { ...later(LATE), acts: [call] };
  }
  if (kind === 'league') { const out = convene(c, w, p.say); if (out.acts.length === 0) return wait(); forget(w, m, c); return out; }
  if (kind === 'peace' || (kind === 'open' && !asked)) {
    const i = k.of(p.at)!, to = kind === 'peace' ? k.heads.get(p.say.about as PowerId) : i.voice ?? i.holder, letter = to && legal(k.v, letterOf(p, k, to));
    if (!letter) return wait();
    if (kind === 'peace') { forget(w, m, c); return { ...nothing(c), acts: [letter] }; }
    b.kind += ASKED;
    b.carrier = to;
    b.on = null;
    return { ...nothing(c), acts: [letter] };
  }
  const order = legal(k.v, agreed(p, k, c)) ?? legal(k.v, orderOf(p, k));
  if (!order) return wait();
  b.on = null;
  b.carrier = p.carrier;
  decide(w, { ...decided(w, c)!, aim: p.say.aim }, c);
  return { ...nothing(c), acts: [order] };
}
/** The same place, once somebody inside has promised to open: a march instead of a storm. */
function opened(say: Sentence, k: Known, c: C): Plan | null {
  const i = say.at && k.of(say.at), p = i ? plans('open', i, { ...k, tried: new Map() }, c)[0] : undefined;
  return p ? { ...p, say: { ...p.say, aim: 'take' } } : null;
}

/** News after which nobody waits for the season: a death, a door, an attack, a loss. */
const WAKES: ReadonlySet<FactKind> = new Set<FactKind>(['person.died', 'place.left', 'place.joined', 'place.burned', 'field.lost', 'raid.done', 'enemy-in-sight', 'war.called', 'ruler.named', 'claim.made', 'league.made', 'league.ended']);
const ANSWERS: ReadonlySet<FactKind> = new Set<FactKind>(['order.done', 'order.bent', 'answered', 'mustered']);
export function onNews(who: PersonId, f: Fact, c: C): Out {
  if (!WAKES.has(f.kind) && !ANSWERS.has(f.kind)) return nothing(c);
  const w = headed(c.mine.powers, who), { now } = c.s.slices.time;
  if (!w || who === c.s.slices.court.leader) return nothing(c);
  const m = moodOf(w, c), b = m.begun, wake = (): Out => ({ ...nothing(c), dues: [due('turn.now', Math.max(now, (m.turns.at(-1) ?? -YEAR) + APART), { who: w.id, since: now })] });
  if (WAKES.has(f.kind)) return wake();
  const say = decided(w, c);
  if (!b || !say) return nothing(c);
  // The men have come together: it need not wait for the day.
  if (f.kind === 'mustered') return f.by === who && b.kind.endsWith(CALLED) && b.on !== null ? blow(w, m, c) : nothing(c);
  if (b.on !== null || f.by !== b.carrier || f.act?.say?.aim !== say.aim || !alike(f.act.say.about, say.about)) return nothing(c);
  if (f.kind === 'answered' && b.kind.endsWith(ASKED) && ['as-you-would', 'own-way', 'usual'].includes(f.data.does)) return blow(w, m, c);
  if (f.kind === 'answered' && !['refuses', 'stalls', 'leaves', 'asks-for'].includes(f.data.does)) return nothing(c);
  forget(w, m, c);
  return wake();
}

const alike = (a: Ref | null, b: Ref | null): boolean => a === b || (!!a?.startsWith('l:') && !!b?.startsWith('l:') && base(a as PlaceId) === base(b as PlaceId));

/** Something that can be noticed, for everybody who is there. */
function sign(c: C, where: PlaceId, line: LineKey, cause: readonly string[], because?: Because, by: PersonId | null = null): NewFact<'sign'> {
  const { bodies, now } = c.s.slices.time, { people } = c.s.slices.court;
  const seenBy = (Object.keys(bodies) as PersonId[]).filter((p) => { const at = bodies[p]!.at; return typeof at === 'string' && base(at) === where && people[p]?.dead === null; });
  return { kind: 'sign', at: now, where, by, who: [], act: null, charges: [], cause: cause.filter((id) => c.s.facts[id as Fact['id']]) as Fact['id'][], ...(because ? { because } : {}), seenBy, data: { line } };
}
