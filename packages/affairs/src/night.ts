/**
 * The first night (time-and-trouble.md, section 9). Three matters are dealt, one that comes to you at dawn and two that close at 02:00. Each is an
 * affair of somebody with a name, so whatever you do about it goes on by the same rules as everything after it.
 */
import type { Act, Affair, Demand, Fact, FactId, FirstNight, Form, Json, Meeting, PersonId, PlaceId, Ref, Setup } from '@holds/contracts';
import { isDeed, toAct } from './act.ts';
import { assign, boss, isOpen, knows } from './demand.ts';
import { atHome, keeper, wake } from './door.ts';
import { act, ageOf, alive, base, byId, type C, DAY, grown, headed, near, WATCH, whereIs } from './look.ts';
import { enter } from './meeting.ts';
import { due, fact, type Out, seatOfLeader } from './out.ts';
import { put, putGoal, type Roles } from './roles.ts';
import { KIND, nightOf } from './night/keep.ts';
import { shotForms } from './night/show.ts';
import { busyThere, dealShot, hour } from './night/shot.ts';

export const OPENS = 22 * 60, TWO = DAY + 2 * 60, DAWN = DAY + 6 * 60;
const NIGHT = 'night.';
export const isNight = (x: { kind: string } | { say?: string } | undefined): boolean => !!x && (('kind' in x ? x.kind : x.say) ?? '').startsWith(NIGHT);
const mine = (c: C): Affair[] => Object.values(c.mine.open).filter((a) => isNight(a) && a.kind !== KIND);
const rowOf = (a: Affair, c: C): FirstNight => c.content.firstNight.find((n) => NIGHT + n.id === a.kind) as FirstNight;
/** Whether the lamp-bearer has said what is waiting. */
const toldAll = (c: C): boolean => c.mine.demands.some(isNight);

// ------------------------------------------------------------------ who is who

type Find = (c: C, seat: PlaceId, r: Roles) => (PersonId | null | undefined)[];
const posted = (job: string, c: C): PersonId[] => { const own = headed(boss(c), c.s); return Object.values(c.s.slices.court.posts).filter((j) => j.job === job && j.of === own && j.who).map((j) => j.who as PersonId); };
const others = (seat: PlaceId, days: number, c: C): PlaceId[] => { const own = headed(boss(c), c.s); return near(seat, days, c.s).filter((x) => c.s.slices.land.places[x]?.answersTo !== own); };
const spouse = (who: PersonId, c: C): PersonId | undefined => c.s.slices.court.people[who]?.kin.find((k) => k.as === 'spouse' && alive(k.who, c.s))?.who;
const living = (seat: PlaceId, c: C): PersonId[] => (Object.keys(c.s.slices.court.people) as PersonId[]).filter((x) => base(c.s.slices.court.people[x]!.home) === seat && grown(x, c.s)).sort(byId);
const placeOf = (at: PlaceId, c: C) => c.s.slices.land.places[at];
/** People Court always deals at the seat come by their id, and everybody else by what they are. Whoever stands first is taken if they are free. */
const FIND: Record<string, Find> = {
  'p:$captain': (c) => posted('watch_captain', c),
  'p:$upper': (c) => [heads(c)[0]],
  'p:$lower': (c) => [heads(c)[1]],
  'p:$nephew': () => ['p:heir-upper', 'p:heir-lower'],
  'p:$eldest': () => ['p:mate-lower', 'p:horse-master', 'p:works'],
  'p:$clerk': (c) => [...posted('tollmaster', c), ...posted('works', c), ...posted('horse_master', c)],
  'p:$boats': (c) => [...posted('factor', c), 'p:head-lower'],
  'p:$healer': (c) => [...posted('healer', c), 'p:healer'],
  'p:$ill': (c, seat) => ['p:mate-upper' as const, 'p:mate-lower' as const, ...living(seat, c)].filter((x) => alive(x, c.s) && spouse(x, c)),
  'p:$husband': (c, _seat, r) => [spouse(r['p:$ill'] as PersonId, c)],
  'p:$sister': (c, seat) => ['p:sewer', ...living(seat, c).filter((x) => ageOf(x, c.s) > 50)],
  'p:$caught': (c, seat) => ['p:stranger', ...others(seat, 6, c).flatMap((x) => living(x, c)).filter((x) => c.ask.court.post(x, c.s).length === 0 && !holds(x, c))],
  'p:$taken': (c, seat) => others(seat, 6, c).flatMap((x) => living(x, c)).filter((x) => !holds(x, c)),
  'p:$rider': (c, seat) => { const all = [seat, ...others(seat, 9, c)], own = headed(boss(c), c.s); return Object.values(c.s.slices.war.bands).filter((b) => b.of !== own && typeof b.at === 'string' && all.includes(base(b.at))).sort((a, b) => all.indexOf(base(a.at as PlaceId)) - all.indexOf(base(b.at as PlaceId)) || byId(a.id, b.id)).map((b) => b.captain); },
  'p:$claims': (c, seat) => others(seat, 6, c).map((x) => placeOf(x, c)?.holder),
  'p:$brother': (c, seat) => others(seat, 4, c).filter((x) => placeOf(x, c)?.holder !== placeOf(x, c)?.voice).map((x) => placeOf(x, c)?.voice),
  'p:$lender': (c, seat) => { const all = others(seat, 12, c); return [...all.flatMap((x) => living(x, c)).filter((x) => c.ask.court.post(x, c.s).some((j) => ['factor', 'steward', 'tollmaster'].includes(j.job))), ...all.filter((x) => (placeOf(x, c)?.households ?? 0) >= 250).map((x) => placeOf(x, c)?.voice)]; },
  'p:$envoy': (c, seat) => {
    const { powers } = c.s.slices.rivals, own = headed(boss(c), c.s), over = own ? powers[own]?.under : null, size = (w: string): number => Object.values(c.s.slices.land.places).filter((p) => p.answersTo === w).length;
    const all = Object.values(powers).filter((w) => w.id !== own).sort((a, b) => Number(b.id === over) - Number(a.id === over) || size(b.id) - size(a.id) || byId(a.id, b.id)).slice(0, 3);
    return [...all.flatMap((w) => [...w.council, w.heir]).filter((x) => x !== null), ...others(seat, 12, c).flatMap((x) => living(x, c)).filter((x) => !holds(x, c))];
  },
};
/** The lines about them say he or she, because the matter does. */
const SEX: Record<string, 'f' | 'm'> = { 'p:$lender': 'm', 'p:$claims': 'm', 'p:$nephew': 'm', 'p:$caught': 'm', 'p:$taken': 'm', 'p:$sister': 'f' };
const holds = (who: PersonId, c: C): boolean => headed(who, c.s) !== null || Object.values(c.s.slices.land.places).some((p) => p.holder === who || p.voice === who);

/** Finds somebody for each role of this matter who has no part in another one. Null: it cannot be dealt here. */
function cast(n: FirstNight, seat: PlaceId, busy: ReadonlySet<PersonId>, c: C): Roles | null {
  const r: Roles = { 'l:$seat': seat, 'p:$leader': boss(c) }, used = new Set(busy), local = living(seat, c);
  const near1 = others(seat, 6, c)[0] ?? near(seat, 9, c.s)[0];
  if (near1) r['l:$near'] = near1;
  const roles = [...new Set([...n.who.map((g) => g.who as string), ...n.ways.map((w) => w.about ?? '').filter((x) => x.startsWith('p:$'))])];
  for (const role of roles) {
    const found = FIND[role]?.(c, seat, r) ?? [], outside = ['p:$taken', 'p:$rider', 'p:$claims', 'p:$brother', 'p:$lender', 'p:$envoy'].includes(role) || role === 'p:$husband';
    const who = [...found, ...(outside ? [] : local)].find((x): x is PersonId => !!x && !used.has(x) && grown(x, c.s) && (!SEX[role] || c.s.slices.court.people[x]?.sex === SEX[role]));
    if (!who) return null;
    r[role] = who;
    used.add(who);
  }
  const of = r[n.who[0]!.who as string] as PersonId, home = base(c.s.slices.court.people[of]!.home);
  r['p:$me'] = of; r['l:$home'] = home; r['l:$burning'] = home;
  return r;
}
/** Everybody who stands there, whoever speaks first. */
const people = (a: Affair, c: C): PersonId[] => rowOf(a, c).who.map((g) => put(g.who, (a.roles ?? {}) as Roles)).filter((x): x is PersonId => !!x && alive(x as PersonId, c.s));
const spot = (a: Affair, c: C): PlaceId => put(rowOf(a, c).who[0]!.what as Ref, (a.roles ?? {}) as Roles) as PlaceId;

// ------------------------------------------------------------------ the deal

/** One at dawn and two at 02:00. A place, a person and a word are touched once each, and at least one comes from outside. */
export function legal(all: readonly FirstNight[], last: readonly string[]): FirstNight[][] {
  // The browser remembers the lines by which they were told, so both ways of naming one count.
  const open = all.filter((n) => !last.includes(n.id) && !last.includes(n.say)), early = open.filter((n) => n.closes === '02:00');
  return open.filter((n) => n.closes === 'dawn').flatMap((dawn) => early.flatMap((a, i) => early.slice(i + 1).map((b) => [dawn, a, b])))
    .filter((d) => new Set(d.map((n) => n.hurts)).size === 3 && d.some((n) => n.outside));
}
/** Hands back where people are who are not at home that night. */
export function dealNight(setup: Setup, c: C, o: Out): Partial<Record<PersonId, PlaceId>> {
  // The country that exists has a night of its own.
  if (c.content.sheets?.some((x) => x.begins)) return dealShot(setup, c, o) ?? {};
  const seat = seatOfLeader(c), left = legal(c.content.firstNight, setup.lastNight), here: Partial<Record<PersonId, PlaceId>> = {}, lamp = keeper(c);
  while (left.length > 0) {
    const [d] = left.splice(c.dice.int(0, left.length - 1, 'night', String(left.length)), 1) as [FirstNight[]];
    const busy = new Set<PersonId>([boss(c), ...(lamp ? [lamp] : [])]), all: { n: FirstNight; r: Roles }[] = [];
    for (const n of d) { const r = cast(n, seat, busy, c); if (!r) break; all.push({ n, r }); for (const x of Object.values(r)) if (x?.startsWith('p:')) busy.add(x as PersonId); }
    if (all.length < d.length) continue;
    for (const { n, r } of all) {
      const wish = putGoal(n.wants, r), of = r['p:$me'] as PersonId;
      if (!wish) continue;
      const a: Affair = { id: `a:${OPENS}.night-${n.id}`, kind: NIGHT + n.id, of, inCharge: null, wish, next: null, notBefore: OPENS, needs: [], signs: [], since: null, moved: OPENS, tried: [], roles: r };
      c.mine.open[a.id] = a;
      for (const x of people(a, c)) if (base(c.s.slices.court.people[x]!.home) !== seat) here[x] = spot(a, c);
      c.mine.spots[spot(a, c)] = { is: n.id === 'shut-gate' ? 'shut' : 'open', by: of, since: OPENS };
    }
    due(o, OPENS, 'night.opens', { again: setup.lastNight.length > 0 });
    due(o, DAWN, 'night.dawn', null);
    due(o, DAY + 14 * 60, 'night.after', null);
    due(o, 4 * DAY + 10 * 60, 'night.free', null);
    return here;
  }
  return here;
}
/** How the last one went, and who said that it is you. A bier needs a body, and whoever took the silver left none to lend or to count. */
export function frame(c: C): { how: string; by: string } {
  const has = (id: string) => mine(c).some((a) => a.kind === `night.${id}`), silver = has('lender') || has('two-keys');
  const all = has('bier') ? ['stabbed', 'fever'] : ['drowned', 'stabbed', 'fever', 'upriver', ...(silver ? [] : ['left'])];
  return { how: c.dice.pick(all, 'night', 'how'), by: c.dice.pick(['families', 'guard'], 'night', 'by') };
}

/** Those who are somewhere in the town that night, and not in the hall. */
export const elsewhere = (c: C): Set<PersonId> => { const n = nightOf(c); return n ? new Set(busyThere(n)) : hidden(c); };
const hidden = (c: C): Set<PersonId> => new Set(c.s.slices.time.now >= DAWN ? [] : mine(c).filter((a) => c.mine.demands.some((d) => d.from === a.id && isOpen(d))).flatMap((a) => people(a, c)));

// ------------------------------------------------------------------ 22:00

/** Somebody hammers on the door. Whoever has played before is not told the same thing again. */
function knocks(again: boolean, c: C, o: Out): void {
  const lamp = keeper(c), leader = boss(c), at = seatOfLeader(c);
  if (!lamp || !atHome(c)) { tellAll(c, o, true); return; }
  c.mine.meeting = { venue: 'hall', at, who: [lamp], breath: 0, patience: { [lamp]: 5 }, said: [], opened: false };
  const n = fact(o, c, 'sign', { where: at, by: lamp, data: { line: again ? 'night.door.again' : 'night.door' }, cause: [], seenBy: [lamp, leader] });
  wake([], null, undefined, c, o, [n]);
  due(o, OPENS + 30, 'night.tells', null);
}
export const knocking = (c: C): boolean => c.mine.meeting?.venue === 'hall' && c.s.slices.time.now < OPENS + 60 && c.mine.meeting.who[0] === keeper(c) && !toldAll(c) && mine(c).length > 0;
/** The name is asked for as long as nothing else has been said. */
const naming = (c: C): boolean => c.mine.meeting?.venue === 'table' && c.s.slices.time.now < TWO && c.mine.meeting.who[0] === keeper(c) && !toldAll(c) && mine(c).length > 0;
/** The door is open: a lamp, one face, how the last one went, and a question. */
export function opensDoor(a: Act, c: C, o: Out): void {
  const m = c.mine.meeting, leader = boss(c), lamp = m?.who[0], { how, by } = frame(c);
  if (!m || !lamp) return;
  m.venue = 'table'; m.opened = true; m.said = [];
  fact(o, c, 'met', { where: m.at, by: leader, who: [lamp], act: a, data: { evening: false }, cause: [], seenBy: [leader, lamp] });
  for (const line of [`night.frame.${how}`, `night.chosen.${by}`, 'night.name']) fact(o, c, 'sign', { where: m.at, by: lamp, data: { line }, cause: [], seenBy: [lamp, leader] });
}
/** Everything that waits, all at once. Whoever has not given a name by now is told all the same. */
function tellAll(c: C, o: Out, stops: boolean): void {
  if (toldAll(c)) return;
  const lamp = keeper(c), leader = boss(c), told = mine(c).map((a) => {
    const n = rowOf(a, c), at = spot(a, c);
    return fact(o, c, 'sign', { where: at, by: a.of, who: people(a, c).slice(1), data: { line: n.say }, because: [{ kind: 'order', weight: 1, fact: null, fn: null, line: `night.${n.id}.why` }], cause: [], seenBy: [lamp ?? leader] });
  });
  if (told.length > 0) { if (stops || !lamp) wake([], lamp, undefined, c, o, told); else fact(o, c, 'told', { where: seatOfLeader(c), by: lamp, who: [leader], data: null, cause: told, seenBy: [leader, lamp] }); }
}

/** What is said that night, and what comes of it. */
export function nightHears(f: Fact, c: C, o: Out): void {
  if (f.kind === 'sign' && f.data.line.startsWith(NIGHT)) {
    const a = mine(c).find((x) => rowOf(x, c).say === f.data.line);
    if (a) opensNight(f, a, c, o); else if (c.mine.meeting) c.mine.meeting.said.push(f.id);
    return;
  }
  if (f.at > 5 * DAY || f.by !== boss(c)) return;
  if (f.kind === 'named' && f.act?.about === boss(c) && !toldAll(c)) { c.mine.meeting = null; tellAll(c, o, false); return; }
  // Whoever knows them says what those people want, as they see it.
  if (f.kind === 'met' && f.act?.about && f.at >= TWO && f.at < DAWN) {
    const d = c.mine.demands.find((x) => x.id === f.act?.about && isNight(x)), who = f.who[0], want = d?.who ? c.s.slices.mind.cards[d.who]?.want : undefined;
    if (d?.who && who && who !== d.who && want) o.acts.push(act({ by: who, verb: 'tell', to: [boss(c)], at: f.where as PlaceId, venue: f.act.venue, about: d.who, claims: want }));
  }
  // Whoever is let go does not wait to be told twice.
  if (f.kind === 'judged') for (const x of f.act?.to ?? []) if (f.act?.want.some((g) => g.who === x && (g.that === 'returns' || g.that === 'is-away')) && mine(c).some((a) => held(x, a))) {
    const m = c.mine.meeting;
    if (m) { m.who = m.who.filter((y) => y !== x); if (m.who.length === 0) due(o, f.at, 'door.close', null); }
    homeward(x, c, o);
  }
}
function opensNight(f: Fact, a: Affair, c: C, o: Out): void {
  const n = rowOf(a, c), first = n.ways[0];
  if (c.mine.demands.some((d) => d.id === f.id)) return;
  const d: Demand = {
    id: f.id, from: a.id, who: a.of, at: spot(a, c), about: a.wish.what && !a.wish.what.startsWith('s:') ? a.wish.what : a.of, hurts: n.hurts, opens: f.at, closes: n.closes === 'dawn' ? DAWN + WATCH : TWO, told: null, nearest: null, state: 'open', say: n.say,
  };
  c.mine.demands.push(d);
  a.next = first ? toAct(a, first, a.of, c) : null; a.way = 0; a.moved = a.notBefore = f.at; a.signed = true;
  if (n.closes !== 'dawn') due(o, TWO - 60, 'demand.last', d.id);
  due(o, d.closes, 'demand.close', d.id);
  assign(c);
}
/** The minute that was named. Nobody reckons in days that night. */
export const nightTold = (d: Demand): number => Math.min(d.closes, DAWN);

/** What they came for, said in the room. The lamp-bearer has only told what it is about. */
export function speaksUp(d: Demand, c: C, o: Out): void {
  const a = d.from ? c.mine.open[d.from] : undefined, way = a && rowOf(a, c)?.ways.find((w) => w.verb !== 'go');
  const says = a && isNight(a) && way ? toAct(a, way, a.of, c) : null, m = c.mine.meeting;
  if (says && m) o.acts.push({ ...says, at: m.at, venue: m.venue });
}
/** Nobody came and nobody was sent, so they do it. */
export function goesOn(d: Demand, c: C, o: Out): void {
  const a = d.from ? c.mine.open[d.from] : undefined, way = a && isNight(a) ? rowOf(a, c).ways.findIndex((w) => w.verb === 'go') : -1;
  const deed = a && way >= 0 ? toAct(a, rowOf(a, c).ways[way]!, a.of, c) : null;
  if (!a || !deed || !isDeed(deed)) return;
  a.next = deed; a.way = way; a.moved = a.notBefore = c.s.slices.time.now;
  o.acts.push(deed);
  due(o, a.moved + c.tune('affairs.look') * DAY, 'affair.look', { id: a.id, at: a.moved });
}

// ------------------------------------------------------------------ 02:00, dawn and after

const BEHIND: Record<string, number> = { 'far-bank': 40, chair: 30, lender: 12, unpaid: 45 };
const FAMILY: Record<string, number> = { 'as-you-would': 50, 'own-way': 30, usual: 30, 'asks-for': 10, 'says-yes-does-little': 10 };
const heads = (c: C): PersonId[] => { const seat = seatOfLeader(c); return [placeOf(seat, c)?.voice ?? 'p:head-upper', 'p:head-lower' as PersonId].filter((x, i, all): x is PersonId => x !== boss(c) && alive(x as PersonId, c.s) && whereIs(x as PersonId, c.s) === seat && all.indexOf(x) === i); };
/** The families who said that night that they would stand there, and how many come with each. */
function won(c: C): { who: PersonId; men: number }[] {
  return heads(c).flatMap((who) => {
    const ids = c.s.about[who] ?? [], f = [...ids].reverse().map((id) => c.s.facts[id as FactId]).find((x) => x?.kind === 'answered' && x.by === who && x.at >= OPENS && x.at < DAWN && x.act?.about === 's:hands' && x.act.by === boss(c));
    const men = f?.kind === 'answered' ? (FAMILY[f.data.does] ?? 0) : 0;
    return men > 0 ? [{ who, men }] : [];
  });
}
/** They come at first light whatever has happened, with everybody behind them, and you with whoever the night has left you. */
function dawn(c: C, o: Out): void {
  const d = c.mine.demands.find((x) => isNight(x) && isOpen(x) && x.closes > DAWN), lamp = keeper(c), leader = boss(c);
  for (const at of Object.keys(c.mine.spots) as PlaceId[]) if (!at.endsWith('/gate') && c.mine.spots[at]!.since === OPENS) delete c.mine.spots[at];
  if (!d?.who || !alive(d.who, c.s) || !atHome(c)) return;
  c.mine.meeting = null;
  enter([d.who], true, c, o);
  const m = c.mine.meeting as Meeting | null;
  if (!m) return;
  m.at = seatOfLeader(c);
  m.behind = [{ of: d.who, who: null, men: BEHIND[(d.say ?? '').split('.')[1] ?? ''] ?? 10 }, ...(lamp ? [{ of: leader, who: lamp, men: 1 }] : []), ...won(c).map((x) => ({ of: leader, ...x }))];
  wake([d.id], lamp, undefined, c, o);
  speaksUp(d, c, o);
}
const homeward = (who: PersonId, c: C, o: Out): void => {
  const home = c.s.slices.court.people[who]?.home;
  if (home && alive(who, c.s) && base(home) !== whereIs(who, c.s) && !c.s.slices.time.bodies[who]?.doing && !c.mine.meeting?.who.includes(who)) o.acts.push(act({ by: who, verb: 'go', at: base(home), venue: 'road', about: base(home) }));
};
const wasMet = (d: Demand, c: C): boolean => (c.s.about[boss(c)] ?? []).some((id) => { const f = c.s.facts[id as FactId]; return f?.kind === 'met' && f.cause.includes(d.id); });
/** 14:00. Whoever you left waiting walks in, and asks for nothing. All others from outside go home. */
function after(c: C, o: Out): void {
  const left = c.mine.demands.filter((d) => isNight(d) && d.state === 'past' && d.closes === TWO && d.who && alive(d.who, c.s) && whereIs(d.who, c.s) === seatOfLeader(c) && !wasMet(d, c));
  for (const d of left) if (!c.mine.waiting.some((x) => x.who === d.who)) c.mine.waiting.push({ who: d.who as PersonId, since: DAY + 14 * 60, about: d.id });
  const [first] = left;
  if (first?.who && atHome(c) && !c.mine.meeting) { enter([first.who], false, c, o); wake([first.id], keeper(c), undefined, c, o); }
  for (const a of mine(c)) for (const x of people(a, c)) if (!held(x, a) && !left.some((d) => d.who === x)) homeward(x, c, o);
}
const held = (who: PersonId, a: Affair): boolean => who === a.roles?.['p:$caught'] || who === a.roles?.['p:$taken'];
/** Nobody is kept for ever without a word about it. */
function free(c: C, o: Out): void { for (const a of mine(c)) for (const x of people(a, c)) homeward(x, c, o); }

export function nightComes(what: string, given: Json, c: C, o: Out): void {
  if (what.startsWith(KIND)) { hour(what, c, o); return; }
  switch (what) {
    case 'night.opens': knocks((given as { again?: boolean } | null)?.again === true, c, o); break;
    case 'night.tells': if (!toldAll(c)) { if (c.mine.meeting) { c.mine.meeting = null; } tellAll(c, o, true); } break;
    case 'night.dawn': dawn(c, o); break;
    case 'night.after': after(c, o); break;
    case 'night.free': free(c, o); break;
    default: throw new Error(`Tempo has no due "${what}".`);
  }
}

// ------------------------------------------------------------------ what one can do

type Make = (f: Pick<Form, 'verb' | 'at' | 'venue'> & Partial<Form>) => Form;
export function nightForms(c: C, form: Make): Form[] {
  const { now } = c.s.slices.time, m = c.mine.meeting, me = boss(c), seat = seatOfLeader(c), list: Form[] = [];
  if (nightOf(c)) return shotForms(c, form);
  if (now >= 5 * DAY || mine(c).length === 0) return list;
  if (knocking(c)) return [form({ verb: 'see', at: seat, venue: 'table', to: [m!.who[0]!] })];
  if (naming(c)) return [form({ verb: 'name', at: seat, venue: 'table', to: [m!.who[0]!], about: [me] })];
  // Whoever is held is one door away.
  if (m) {
    for (const a of mine(c)) if (spot(a, c) === m.at) {
      const x = people(a, c).find((p) => held(p, a));
      if (!x || whereIs(x, c.s) !== seat) continue;
      if (!m.who.includes(x)) list.push(form({ verb: 'see', at: m.at, venue: 'table', to: [x] }));
      const home = c.s.slices.court.people[x]!.home;
      if (m.who.includes(x) || m.who.includes(a.of)) list.push(form({ verb: 'judge', at: m.at, venue: m.venue, to: [x], about: c.mine.demands.filter((d) => d.from === a.id).map((d) => d.id), goals: { want: [{ that: 'returns', who: x, what: base(home) }, { that: 'is-away', who: x, what: seat }, { that: 'dies', who: x, what: null }] } }));
    }
    return list;
  }
  if (!atHome(c) || now >= DAWN) return list;
  if (now < TWO) for (const d of c.mine.demands) {
    const a = d.from ? c.mine.open[d.from] : undefined;
    if (a && isNight(d) && isOpen(d) && knows(me, d.id, c) && (d.closes === TWO)) list.push(form({ verb: 'see', at: d.at, venue: 'hall', to: people(a, c).filter((x) => !held(x, a)), upTo: 6, about: [d.id] }));
  }
  if (now >= TWO) {
    const coming = (x: Demand) => isNight(x) && isOpen(x) && x.closes > DAWN, d = c.mine.demands.find(coming), lamp = keeper(c), say = (key: string, who: PersonId) => ({ who: lamp, key, fact: d?.id ?? null, at: now, text: c.ask.voice.text({ at: now, who: lamp, key, slots: { who }, fact: d?.id ?? null, because: null }, c.s) });
    const busy = new Set<PersonId>(mine(c).flatMap((a) => people(a, c)));
    const knower = [...posted('factor', c), ...posted('steward', c), 'p:head-lower' as PersonId].find((x) => alive(x, c.s) && whereIs(x, c.s) === seat && !busy.has(x) && x !== lamp);
    if (d && knower) list.push(form({ verb: 'see', at: seat, venue: 'table', to: [knower], about: [d.id], also: [say('night.offer.knows', knower)] }));
    for (const x of heads(c)) if (d && x !== d.who) list.push(form({ verb: 'see', at: c.s.slices.court.people[x]!.home, venue: 'table', to: [x], about: ['s:hands'], also: [say('night.offer.family', x)] }));
  }
  return list;
}
