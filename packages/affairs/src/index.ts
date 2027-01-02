/** Tempo: what people are up to, what reaches the leader, and when (docs/plan/time-and-trouble.md). */
import type { Act, AnswersAim, Due, Fact, FactId, FactKind, Heard, Json, Make, Outcome, PersonId, Ref, Slices, System } from '@holds/contracts';
import { isHostile } from './act.ts';
import { birth, seasonOf, theirDay } from './birth.ts';
import { affairOf, answer, assign, boss, canBeSeen, charge, close as closeDemand, forget, isLetter, isOpen, lastWatch, LOOKS, theirs, touches, went } from './demand.ts';
import { again, alone, arrives, askedAlone, atHome, doorSign, found, handOver, pass, tell } from './door.ts';
import { deal } from './deal.ts';
import { base, type C, DAY, day, isPerson, isPlace, powerOf, rollOf } from './look.ts';
import { dealNight, nightComes, nightHears } from './night.ts';
import { breath, close as closeMeeting, see } from './meeting.ts';
import { due, fact, type Out, out, seatOfLeader } from './out.ts';
import { shape } from './shape.ts';
import { begins as campBegins, campHour, campTakes } from './camp/talk.ts';
import { isCamp } from './camp/book.ts';
import { JOBS, jobsEnd, jobsOpen, jobsTake } from './night/jobs.ts';
import { KIND } from './night/keep.ts';
import { takes } from './night/shot.ts';
import { begun, carrier, check, isBusyNews, isCarriedOut, isStep, plan, present, result, set, showSign, take } from './step.ts';
import { loosen, stone } from './stones.ts';
import { dates, fall } from './strip.ts';
import { begins, given, orphaned } from './undertaking.ts';
import { can, NAMED } from './can.ts';
import { view } from './view.ts';

const done = (c: C, o: Out): Outcome<'affairs'> => ({ mine: c.mine, ...o });

/** 06:00. */
function morning(c: C, o: Out): void {
  const { now } = c.s.slices.time, today = day(now);
  due(o, now + DAY, 'affair.day', null);
  for (const a of Object.values(c.mine.open)) if (a.kind !== KIND && a.kind !== JOBS && !isCamp(a.kind)) check(a, c, o);
  for (const me of (Object.keys(c.s.slices.mind.cards) as PersonId[]).sort()) if (theirDay(me, today, c)) birth(me, c, o);
  if (today % 30 === 0) loosen(c, o);
  rhythm(c, o);
  // Whoever lives here sees for themselves how many people stand at the door.
  for (const a of Object.values(c.mine.open)) if (a.patientUntil && now >= a.notBefore) take(a, c, o);
  forget(c); fall(c); handOver(c, o); assign(c); again(c, o);
}
/** The one place that may move a step. It sees dates and what they would touch, nothing else. */
function rhythm(c: C, o: Out): void {
  const { now } = c.s.slices.time, year = (c.mine.moves ?? []).filter((m) => m.at > now - 360 * DAY);
  if (c.tune('shape.on') === 0 || year.length >= c.tune('shape.a-year')) return;
  const ahead = Object.values(c.mine.open).filter((a) => a.next && !begun(a)).flatMap((a) => {
    const t = a.next && touches(a.next, c);
    return t ? [{ id: a.id, at: a.notBefore, hurts: t.hurts, fixed: a.signed === true || a.shifted === true || a.patientUntil !== undefined }] : [];
  });
  // An answer to a letter presses only towards the end.
  const known = c.mine.demands.map((d) => ({ opens: isLetter(d, c) ? Math.max(d.opens, d.closes - 4 * DAY) : d.opens, closes: d.closes, hurts: d.hurts }));
  const move = shape(now, known, ahead, c.tune('shape.far'));
  const a = move && c.mine.open[move.id as `a:${string}`];
  if (!move || !a) return;
  const kind = c.content.affairs.find((k) => k.id === a.kind);
  if (kind?.season && !kind.season.includes(seasonOf(move.to))) return;
  c.mine.moves = [...(c.mine.moves ?? []), { affair: a.id, at: now, from: a.notBefore, to: move.to }];
  a.shifted = true; a.notBefore = move.to;
  set(a, c, o);
}

/** Bad news for them, or for somebody or something they care for. Whoever is hurt by a deed does not wait for their own day of the month. */
function hurt(me: PersonId, f: Fact, c: C): boolean {
  const life = c.s.slices.mind.cards[me];
  if (!life || f.by === me) return false;
  const dear = new Set<string>([me, ...life.caresFor, ...(life.protects ? [life.protects] : [])]);
  if (f.charges.some((x) => (x.harm || x.mode === 'pressed') && x.on.some((p) => dear.has(p)))) return true;
  const home = f.where && c.s.slices.land.places[base(f.where)]?.holder === me;
  return (['raid.done', 'place.burned', 'person.taken', 'post.taken', 'vow.broken', 'person.died'].includes(f.kind) && (home || f.who.some((p) => dear.has(p))))
    || (f.kind === 'order.given' && f.act?.by === boss(c) && f.act.want.some((g) => isPlace(g.what) && c.s.slices.land.places[base(g.what)]?.holder === me));
}

const DEEDS: readonly FactKind[] = [
  'raid.done', 'place.burned', 'person.taken', 'person.died', 'post.taken', 'post.given', 'place.left', 'place.joined', 'stock.drawn', 'order.done', 'order.bent', 'vow.broken', 'fire', 'store.short', 'war.called',
  'person.married', 'judged', 'named', 'came', 'unattended', 'quarrel', 'siege.set', 'tie.ending', 'field.lost', 'field.won', 'ruler.named', 'league.made',
];
/**
 * One thing happens, and several people want something because of it. Whoever was hurt does not wait for their own day of the month. Whoever only
 * hears of it may begin something in which whoever did it, or where it was done, has a part. This, and no timer, is what crowds demands together.
 */
function stir(me: PersonId, f: Fact, c: C, o: Out): void {
  if (!DEEDS.includes(f.kind) || !c.s.slices.mind.cards[me] || f.by === me || (f.kind === 'came' && !isHostile(f.act))) return;
  const sore = hurt(me, f, c), near = (f.act !== null && touches(f.act, c) !== null) || theirs(f.where, c) || f.who.some((x) => theirs(x, c));
  if (!sore && !near) return;
  // Nobody knows the new ruler yet. In the first two months most of them wait and see.
  const early = c.s.slices.time.now < 60 * DAY ? c.tune('affairs.early') : 100;
  if (!c.dice.chance(Math.floor(c.tune(sore ? 'affairs.soon' : 'affairs.stirred') * early / 10), 'soon', me, rollOf(f)) || (sore && hurry(me, f, c, o))) return;
  const power = f.by && powerOf(f.by, { s: c.s, ask: c.ask }), parties = new Set<Ref>([f.by, f.where && base(f.where), f.act?.about, power, ...f.who].filter((x): x is Ref => !!x && x !== me));
  birth(me, c, o, { since: f.id, soon: true, parties, ...(sore ? {} : { heard: true as const }) });
}
/** Somebody who has had enough: what they were preparing against the same person, or for the same thing, they do now, and this is why. */
function hurry(me: PersonId, f: Fact, c: C, o: Out): boolean {
  const { now } = c.s.slices.time, hit = [f.by, f.where && base(f.where), f.act?.about, f.act?.by].filter((x) => x && x !== me);
  const a = Object.values(c.mine.open).find((x) => carrier(x) === me && !begun(x) && x.kind !== 'undertaking' && Object.values(x.roles ?? {}).some((r) => r && r !== me && hit.includes(r)));
  if (!a || isCarriedOut(a, c)) return false;
  if (!a.next) plan(a, c, o, { soon: true });
  else if (a.notBefore > now + 4 * DAY || a.patientUntil) { delete a.patientUntil; a.since = f.id; a.moved = now; a.notBefore = now + c.dice.int(1, c.tune('affairs.soon-most'), 'hurry', a.id, rollOf(f)) * DAY; set(a, c, o); }
  return true;
}

function heard(f: Fact, c: C, o: Out): void {
  const leader = boss(c);
  if (takes(f, c, o) || jobsTake(f, c, o) || campTakes(f, c, o)) return;
  breath(f, c, o);
  nightHears(f, c, o);
  if (f.kind === 'sign') { if (f.data.line.startsWith('sign.held.')) for (const x of c.mine.held) if (f.cause.includes(x.news) && !x.signs.includes(f.id)) x.signs.push(f.id); return; }
  begins(f, c, o);
  const a = affairOf(f, c);
  if (a && isStep(a, f.act)) {
    if (f.kind === 'cannot') result(a, 'no', f, c, o);
    else if (f.kind === 'answered') result(a, ['refuses', 'leaves'].includes(f.data.does) ? 'no' : 'wait', f, c, o);
    else if (f.kind === 'order.done' || f.kind === 'order.bent') result(a, 'done', f, c, o);
    else result(a, 'wait', f, c, o);
  }
  if (f.by === leader) {
    given(f, c, o); answer(f, c, o); askedAlone(f, c, o);
    if (f.kind === 'came' && atHome(c)) again(c, o);
    // To have been there is to have looked into it, or to have sat down with somebody. Riding through is neither.
    if ((f.kind === 'came' || f.kind === 'order.done') && LOOKS.includes(f.act?.say?.aim ?? '')) for (const d of c.mine.demands) if (isPlace(f.where) && base(d.at) === base(f.where) && canBeSeen(d, c)) went(d, c, o);
  }
  if (f.kind === 'set-out' && f.by) c.mine.waiting = c.mine.waiting.filter((x) => x.who !== f.by || !c.mine.demands.some((d) => d.id === x.about && d.who === x.who));
  if (['post.given', 'post.taken', 'person.died', 'left-service'].includes(f.kind)) { orphaned(c); handOver(c, o); }
}

function told(who: PersonId, h: Heard, c: C, o: Out): void {
  const f = c.s.facts[h.fact];
  if (!f) return;
  arrives(who, h, c, o);
  if (who === boss(c)) { dates(h, c); return; }
  for (const a of Object.values(c.mine.open)) if (a.patientUntil && carrier(a) === who && !begun(a) && a.needs.some((g) => isPerson(g.who) && isBusyNews(f, g.who, c))) take(a, c, o);
  stir(who, f, c, o);
}

type Data = { [key: string]: Json };
function comes(d: Due, c: C, o: Out): void {
  const x = (d.data ?? {}) as Data, a = c.mine.open[x['id'] as `a:${string}`], id = d.data as FactId;
  switch (d.what) {
    case 'affair.day': morning(c, o); break;
    case 'affair.think': if (a && !a.next && a.moved === x['at']) plan(a, c, o); break;
    case 'affair.sign': if (a && a.notBefore === x['at']) showSign(a, c, o); break;
    case 'affair.step': if (a && a.notBefore === x['at']) take(a, c, o); break;
    case 'affair.look': if (a && begun(a) && a.moved === x['at']) result(a, 'no', null, c, o); break;
    case 'demand.last': lastWatch(id, c, o); break;
    case 'demand.close': closeDemand(id, c, o); break;
    case 'demand.charge': charge(id, c, o); break;
    case 'door.sign': doorSign(x['news'] as FactId, x['n'] as number, c, o); break;
    case 'door.tell': if (c.mine.held.some((h) => h.news === x['news'] && h.since === x['since'])) tell(x['news'] as FactId, c, o, true); break;
    case 'door.pass': pass(c, o); break;
    case 'door.both': alone(id, c, o); break;
    case 'door.close': closeMeeting(c, o, x['since'] as number | undefined); break;
    case 'arrive.door': found(id, c, o); break;
    case 'stone.sign': stone(x['id'] as string, x['line'] as string, c, o); break;
    case 'stone.goes': stone(d.data as string, null, c, o); break;
    case 'night.jobs.opens': jobsOpen(c, o); break;
    case 'night.jobs.ends': jobsEnd(c); break;
    case 'camp.look': case 'camp.ends': case 'camp.lost': case 'camp.evening': case 'camp.month': case 'camp.year': campHour(d.what, d.data as string | null, c, o); break;
    default: if (!d.what.startsWith('night.')) throw new Error(`Tempo has no due "${d.what}".`); nightComes(d.what, d.data, c, o);
  }
}

/** Told to open, hold or guard a spot, or to wake somebody for something. It stays so until somebody says otherwise. */
type Aims = { [K in AnswersAim['affairs']]: (a: Act, c: C) => Outcome<'affairs'> };
function carried(aim: AnswersAim['affairs']): (a: Act, c: C) => Outcome<'affairs'> {
  return (a, c) => {
    const o = out(), { now } = c.s.slices.time, say = a.say, cause = a.cause ?? [], seen = present(a.at, c);
    if (aim === 'wake-me' || aim === 'keep-from-me') {
      // Three words about oneself, one's own seat or any news at all would switch the door off, so no such word counts.
      const about = say?.about && ![boss(c), seatOfLeader(c)].includes(say.about as PersonId) ? say.about : null, kind = about?.startsWith('f:') ? c.s.facts[about as FactId]?.kind : undefined;
      const like = kind && NAMED.includes(kind) ? kind : undefined;
      const word = like ? { does: aim === 'wake-me' ? 'wake' as const : 'hold' as const, about: null, kind: like } : about && !kind ? { does: aim === 'wake-me' ? 'wake' as const : 'hold' as const, about, kind: null } : null;
      if (word) c.mine.standing = [...c.mine.standing.filter((w) => w.about !== word.about || w.kind !== word.kind), word].slice(-3);
    } else {
      c.mine.spots[(isPlace(say?.about) ? say.about : a.at)] = { is: aim === 'open' ? 'open' : aim === 'hold' ? 'shut' : 'watched', by: a.by, since: now };
      if (aim === 'open') fact(o, c, 'gate.opened', { where: a.at, by: a.by, data: null, act: a, cause, seenBy: [a.by, ...seen] });
    }
    fact(o, c, 'order.done', { where: a.at, by: a.by, who: a.to, act: a, data: { aim }, cause, seenBy: [a.by, ...seen] });
    return done(c, o);
  };
}
const aim: Aims = { open: carried('open'), hold: carried('hold'), guard: carried('guard'), 'wake-me': carried('wake-me'), 'keep-from-me': carried('keep-from-me') };

export const empty = (): Slices['affairs'] => ({ open: {}, pegs: [], demands: [], held: [], standing: [], meeting: null, waiting: [], spots: {}, ended: [], moves: [], stones: [] });

const affairs: System<'affairs'> = {
  owns: 'affairs',
  begin(setup, c) { const o = out(); Object.assign(c.mine, { ...empty(), ...c.mine }); deal(setup, c, o); due(o, 6 * 60 + DAY, 'affair.day', null); campBegins(c, o); const here = dealNight(setup, c, o); return { ...done(c, o), here }; },
  due(d, c) { const o = out(); comes(d, c, o); return done(c, o); },
  hear(f, c) { const o = out(); heard(f, c, o); return done(c, o); },
  news(who, h, c) { const o = out(); told(who, h, c, o); return done(c, o); },
  act: { see(a, c) { const o = out(); see(a, c, o); return done(c, o); } },
  aim, see: view, can,
};
export const make: Make<'affairs'> | null = () => ({ system: affairs });
