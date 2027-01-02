/**
 * The night of the shot (opening.md, section 2): three matters at ten o'clock, one talk at two, somebody at the door at dawn, and the question what you want
 * to do as khan. rooms.ts says what one can do, and this file what happens: who agrees, what goes on without the leader, and who comes next.
 */
import type { Act, Decision, Demand, Fact, FactId, Goal, Meeting, PersonId, PlaceId, Setup, Venue } from '@holds/contracts';
import { boss } from '../demand.ts';
import { atHome, wake } from '../door.ts';
import { act, alive, base, type C, DAY, whereIs } from '../look.ts';
import { due, fact, type Out, seatOfLeader } from '../out.ts';
import { add, get, goal, is, KIND, listed, matter, type Night, nightOf, over, put, roleOf, says, SPOT, spot, type Thing, THINGS } from './keep.ts';
import { jobsLater } from './jobs.ts';
import { type Room, roomOf, type Row, rowsOf } from './rooms.ts';
import { castOf } from './who.ts';

// ------------------------------------------------------------------ the deal

/** Hands back where people are who are somewhere else than at home that night. Null: it cannot be told here, because nobody is there to play it. */
export function dealShot(setup: Setup, c: C, o: Out): Partial<Record<PersonId, PlaceId>> | null {
  const seat = seatOfLeader(c), R = castOf(seat, c), { now } = c.s.slices.time, people = c.s.slices.court.people;
  if (!R) return null;
  c.mine.open[`a:${now}.night`] = {
    id: `a:${now}.night`, kind: KIND, of: R.cousin, inCharge: null, wish: goal('gets', R.other, R.herder), next: null, notBefore: now, needs: [], since: null, moved: now, tried: [],
    signs: setup.first ? [] : ['again=1'], roles: { ...R },
  };
  for (const thing of THINGS) c.mine.spots[`${seat}/${SPOT[thing]}` as PlaceId] = { is: 'watched', by: thing === 'herder' ? R.chief : thing === 'families' ? R.captain : R.cousin, since: now };
  for (const [after, what] of [[0, 'opens'], [4 * 60, 'two'], [8 * 60, 'dawn'], [16 * 60, 'after'], [DAY, 'end']] as const) due(o, now + after, `night.shot.${what}`, null);
  const here: [PersonId, Thing][] = [[R.cousin, 'riders'], [R.elder, 'families'], [R.spy, 'families']];
  return Object.fromEntries(here.filter(([x]) => base(people[x]!.home) !== seat).map(([x, thing]) => [x, `${seat}/${SPOT[thing]}`]));
}
/** Whoever has a part in it is not to be found at home before dawn. */
export const busyThere = (n: Night): PersonId[] => (n.c.s.slices.time.now >= n.dawn ? [] : [n.R.chief, n.R.herder, n.R.child, n.R.captain, n.R.elder, n.R.spy, n.R.cousin]);

// ------------------------------------------------------------------ who sits there

const FIRST: Partial<Record<Room, readonly [who: 'chief' | 'herder' | 'captain' | 'elder' | 'spy', line: string][]>> = {
  chief: [['chief', 'herder.here.chief']], 'chief.aside': [['chief', 'herder.aside.chief']], herder: [['herder', 'herder.aside.herder']],
  families: [['captain', 'families.here.captain'], ['elder', 'families.here.elder']], 'captain.aside': [['captain', 'families.aside.captain']], 'elder.aside': [['elder', 'families.aside.elder']], spy: [['spy', 'families.aside.spy']],
};
function sit(n: Night, o: Out, at: PlaceId, venue: Venue, who: PersonId[], opened: boolean, a: Act | null = null): void {
  const { c, me } = n, here = who.filter((x) => alive(x, c.s)), was = c.mine.meeting;
  c.mine.meeting = { venue, at, who: here, breath: was?.breath ?? 0, patience: Object.fromEntries(here.map((x) => [x, 20])), said: [], opened: was?.opened ?? opened };
  put(n, 'came', null);
  const d = THINGS.map((x) => matter(n, x)).filter((x): x is Demand => !!x && (x.at === at || x.who === here[0]) && x.state === 'open');
  fact(o, c, 'met', { where: at, by: me, who: here, act: a, data: { evening: false }, charges: a ? c.ask.mind.charge(a, c.s) : [], cause: d.map((x) => x.id), seenBy: [me, ...here] });
  for (const x of d) { x.state = 'went'; add(n, 'met', x.say!.split('.')[2]!); }
}
/** The leader goes to somebody, or takes one of them aside. */
export function sees(a: Act, n: Night, o: Out): boolean {
  const from = roomOf(n), row = from && rowsOf(n, from).find((r) => same(r.act, a));
  if (!row) return false;
  const { c, R } = n, told = get(n, 'came');
  sit(n, o, a.at, a.venue, a.to, true, a);
  const room = roomOf(n);
  if (row.id === 'back') { put(n, 'came', told); if (room === 'riders') stands(n); }
  if (room?.startsWith('late.')) {
    const role = room.slice(5) as 'chief' | 'friend', side = role === 'chief' ? (is(n, 'herder', 'theirs') ? '.theirs' : is(n, 'herder', 'free') ? '.free' : '') : '';
    says(n, o, a.to[0]!, `night.late.${role}.here${side}`);
    if (role === 'friend') put(n, 'friend', 'ten');
  } else if (room === 'cousin.aside') says(n, o, R.cousin, `${KIND}.riders.aside.cousin`);
  else if (room === 'riders') { if (get(n, 'riders') === null) says(n, o, R.cousin, herKey(n)); }
  else for (const [who, line] of (room && FIRST[room]) ?? []) if (row.id === 'back' ? !done(n, room === 'chief' ? 'herder' : 'families') : !listed(n, 'told').includes(room!)) says(n, o, R[who], `${KIND}.${line}`);
  if (room && row.id.startsWith('alone.')) add(n, 'told', room);
  c.mine.waiting = c.mine.waiting.filter((x) => !a.to.includes(x.who));
  return true;
}
const done = (n: Night, thing: 'herder' | 'families'): boolean => get(n, thing) !== null;

// ------------------------------------------------------------------ what is said, and what comes of it

const sameGoals = (a: readonly Goal[], b: readonly Goal[]): boolean => a.length === b.length && a.every((g, i) => { const h = b[i]!; return g.that === h.that && g.who === h.who && g.what === h.what && g.not === h.not && g.n === h.n; });
export const same = (a: Act, b: Act): boolean => a.verb === b.verb && a.at === b.at && a.about === b.about && a.to.length === b.to.length && a.to.every((x, i) => x === b.to[i]) && (a.verb !== 'see' || a.venue === b.venue)
  && sameGoals(a.give, b.give) && sameGoals(a.want, b.want) && sameGoals(a.claims ? [a.claims] : [], b.claims ? [b.claims] : []);

/** Those lines that have a second version, because something else is already so. */
const OTHERWISE = new Set(['answer.give.yes.families', 'answer.horses.no.theirs', 'came.give.yes.families', 'came.give.yes.free', 'came.horses.yes.theirs', 'came.horses.no.theirs', 'came.judged.yes.theirs', 'came.judged.no.theirs'].map((x) => `${KIND}.riders.${x}`));
function version(n: Night, key: string): string {
  const now = [is(n, 'was', 'theirs') ? '.theirs' : '', is(n, 'was', 'free') ? '.free' : '', is(n, 'families', 'in', 'watched') ? '.families' : ''];
  return [...now.filter((x) => x !== '').map((x) => key + x), key].find((x) => x === key || OTHERWISE.has(x))!;
}
type How = 'yes' | 'no' | 'asks';
function comes(n: Night, r: Row, how: How, o: Out, by: PersonId): void {
  const answer = r.line?.replace('#', 'answer'), two = r.line?.includes('#'), tail = how === 'yes' ? (r.yes ?? '.yes') : `.${how}`, thing = r.id.split('.')[0], give = r.id === 'riders.give';
  put(n, 'was', get(n, 'herder'));
  put(n, 'came', null);
  if (how === 'yes') r.then?.(n); else if (how === 'no') add(n, 'no', r.id);
  if (!answer) return;
  // What they say to a promise whose other half nobody knows yet is the same: only what has happened differs.
  const spoken = r.id === 'protect' || r.id === 'hundred' ? '.yes' : tail;
  if (n.c.mine.meeting) says(n, o, by, version(n, two ? answer + spoken : answer)); else put(n, 'came', answer);
  if (r.id.startsWith('came-for.')) put(n, 'came', 'night.came-for.came');
  else if (two) put(n, 'came', version(n, r.line!.replace('#', 'came') + tail));
  if (how !== 'yes') return;
  if (['herder', 'families'].includes(thing!) && r.id.split('.').length === 2 && done(n, thing as 'herder')) over1(n, thing as Thing);
  if (r.id === 'secret') over1(n, 'herder');
  if (thing !== 'riders') return;
  over1(n, 'riders');
  if (give && is(n, 'word', 'protect')) add(n, 'came', `${KIND}.riders.came.broken.herder`);
  if (!give && is(n, 'chief', 'hundred')) { add(n, 'came', `${KIND}.riders.came.broken.chief`); stands(n); }
  if (give) put(n, 'herder', 'theirs'); else if (r.id !== 'riders.no' && is(n, 'herder', 'theirs')) put(n, 'herder', 'yours');
  if (r.id === 'riders.judged') put(n, 'judging', String(Math.floor(n.opens / DAY) + 7));
  if (is(n, 'families', 'in', 'watched') && get(n, 'returned') === null) says(n, o, n.R.cousin, `${KIND}.riders.here.families`);
  else if (is(n, 'families', 'outside')) says(n, o, n.R.cousin, `${KIND}.riders.here.families.outside`);
}
/** It is settled, one way or the other, and nobody waits for it any more. */
function over1(n: Night, thing: Thing): void { const d = matter(n, thing); if (d) { d.closes = Math.min(d.closes, n.c.s.slices.time.now); d.state = d.state === 'open' ? 'past' : d.state; } }

const YES: readonly Decision['does'][] = ['as-you-would', 'own-way', 'usual', 'says-yes-does-little'];
/** What they want for it. Whoever has a secret wants silence, and otherwise it is what their post needs. */
function wants(n: Night, r: Row): string | null {
  const role = roleOf(n, r.act.to[0]), left = (list: string[]): string | null => list.find((x) => !listed(n, 'paid').includes(x)) ?? null;
  if (role === 'chief') return left(get(n, 'horses') === null ? ['chief.horses', 'chief.judge'] : ['chief.judge']);
  if (role === 'captain') return left([n.c.dice.pick(['captain.tent', 'captain.men'], 'night', 'captain')]);
  if (role === 'cousin') return left([...(is(n, 'families', 'in', 'watched') ? ['cousin.families'] : []), ...(r.id === 'riders.judged' ? ['cousin.herder-tied', 'cousin.horses-now'] : ['cousin.herder-away', 'cousin.horses'])]);
  return null;
}
function answered(n: Night, r: Row, does: Decision['does'], o: Out, by: PersonId): void {
  const price = r.plain ? null : wants(n, r);
  if (YES.includes(does) || (r.id === 'riders.horses' && is(n, 'seen', '1') && does !== 'refuses')) { comes(n, r, 'yes', o, by); return; }
  if (price && (does === 'asks-for' || does === 'stalls')) { put(n, 'price', r.id); put(n, 'asks', price); comes(n, r, 'asks', o, by); return; }
  comes(n, r, 'no', o, by);
}

/** What the leader says in a room of this night, and what comes back. True: it belongs to the night and to nothing else. */
export function takes(f: Fact, c: C, o: Out): boolean {
  const n = nightOf(c);
  if (!n || over(n)) return false;
  if (f.kind === 'sign') return hears(f, n, o);
  const last = get(n, 'last');
  // Nobody speaks for them twice: what they say stands in the lines of the night.
  if (f.kind === 'answered' && f.by !== n.me && last && f.cause.includes(last as FactId)) {
    const room = roomOf(n), row = is(n, 'waits', f.by ?? '') ? room && rowsOf(n, room).find((r) => r.needs && f.act && same(r.act, f.act)) : null;
    put(n, 'waits', null);
    if (row && f.by) answered(n, row, f.data.does, o, f.by);
    return true;
  }
  if (f.by !== n.me || !f.act || f.act.by !== n.me || f.act.verb === 'see' || f.act.verb === 'wait' || f.act.venue === 'letter') return false;
  const room = roomOf(n), row = room && rowsOf(n, room).find((r) => same(r.act, f.act!)), by = f.act.to[0];
  if (!row || !by) return false;
  put(n, 'last', f.id);
  if (c.mine.meeting) c.mine.meeting.breath++;
  if (row.needs) { put(n, 'waits', by); return true; }
  if (row.id === 'price.yes' || row.id === 'price.no') pays(n, row.id === 'price.yes', o, by); else comes(n, row, 'yes', o, by);
  return true;
}
/** They named a price, and the leader has answered. */
function pays(n: Night, yes: boolean, o: Out, by: PersonId): void {
  const id = get(n, 'price')!, what = get(n, 'asks')!;
  put(n, 'price', null);
  const room = roomOf(n), r = room && rowsOf(n, room).find((x) => x.id === id);
  if (!r) return;
  if (yes) { add(n, 'paid', what); comes(n, { ...r, line: '' }, 'yes', o, by); if (what === 'cousin.families') put(n, 'returned', 'yes'); } else comes(n, { ...r, line: '' }, 'no', o, by);
  put(n, 'came', `night.do.asks.came.${yes ? 'yes' : 'no'}`);
}

// ------------------------------------------------------------------ the hours

function hears(f: Extract<Fact, { kind: 'sign' }>, n: Night, o: Out): boolean {
  const { line } = f.data, thing = THINGS.find((x) => line === `${KIND}.${x}.say`), { c, R } = n;
  if (!line.startsWith('night.')) return false;
  if (!thing) { c.mine.meeting?.said.push(f.id); return true; }
  const about = thing === 'herder' ? R.herder : thing === 'families' ? spot(n, 'families') : R.cousin;
  c.mine.demands.push({
    id: f.id, from: n.a.id, who: thing === 'herder' ? R.chief : thing === 'families' ? R.elder : R.cousin, at: spot(n, thing), about, hurts: thing === 'herder' ? 'person' : thing === 'families' ? 'place' : 'word',
    opens: f.at, closes: thing === 'riders' ? n.dawn + 4 * 60 : n.two, told: null, nearest: null, state: 'open', say: line,
  });
  c.mine.pegs.push({ at: thing === 'riders' ? n.dawn : n.two, what: f.id, saidBy: R.lamp, sure: 'told' });
  void o;
  return true;
}
const herKey = (n: Night): string => { const h = get(n, 'herder') ?? 'chief'; return `${KIND}.riders.here.cousin.${h}${h === 'theirs' && is(n, 'given', '1') ? '.given' : ''}`; };

function opens(n: Night, o: Out): void {
  const { c, R } = n;
  const told = THINGS.map((x) => fact(o, c, 'sign', { where: spot(n, x), by: x === 'herder' ? R.chief : x === 'families' ? R.captain : R.cousin, data: { line: `${KIND}.${x}.say` }, cause: [], seenBy: [R.lamp, n.me] }));
  put(n, 'woken', is(n, 'again', '1') ? 'night.door.again' : 'night.door');
  wake([], R.lamp, undefined, c, o, told);
}
/** Whoever was sent decides in the leader's name, as the person they are, and others can still say no to them. */
function lampDecides(n: Night, thing: 'herder' | 'families'): string {
  const { c, R } = n, by = R.lamp, to = thing === 'herder' ? R.chief : R.captain, at = spot(n, thing);
  n.c.mine.meeting = { venue: 'hall', at, who: thing === 'herder' ? [R.chief] : [R.captain, R.elder], breath: 0, patience: {}, said: [], opened: false };
  const room: Room = thing === 'herder' ? 'chief' : 'families', rows = rowsOf(n, room).filter((r) => r.id.startsWith(`${thing}.`)), could = rows.map((r) => ({ ...r.act, by, at }));
  c.mine.meeting = null;
  const own = c.ask.mind.own(by, c.s, could)?.does, mine = own && could.findIndex((x) => sameGoals(x.want, own.want)), row = rows[mine !== undefined && mine >= 0 ? mine : c.dice.int(0, rows.length - 1, 'night', 'lamp', thing)]!;
  const id = row.id.split('.')[1]!, does = id === 'give' || id === 'away' ? 'usual' : c.ask.mind.decide(to, { ...row.act, by, at }, c.s).does;
  return ['refuses', 'leaves'].includes(does) ? 'nothing' : id;
}
/** Two at night. Where nobody was, others have decided, and whoever was sent is back. */
function two(n: Night, o: Out): void {
  const { c, R } = n, sent = get(n, 'sent'), news: string[] = [], put1 = (key: string): void => { news.push(key); };
  c.mine.meeting = null;
  put(n, 'price', null);
  if (sent === 'herder' || sent === 'families') {
    if (!done(n, sent)) {
      const id = lampDecides(n, sent);
      put(n, sent, id === 'nothing' ? (sent === 'herder' ? 'chief' : 'outside') : sent === 'families' ? id : { keep: 'yours', free: 'free', give: 'theirs' }[id]!);
      put1(`${KIND}.${sent}.back.${id}`);
      if (id === 'in') put(n, 'sheep', '10');
    }
  }
  const met = listed(n, 'met'), said = (thing: string): boolean => listed(n, 'no').some((x) => x.startsWith(`${thing}.`) && !x.endsWith('.give') && !x.endsWith('.away'));
  const left = (thing: 'herder' | 'families', becomes: string): void => {
    if (done(n, thing)) return;
    put(n, thing, becomes);
    if (said(thing)) put1(`${KIND}.${thing}.left.refused`); else { put1(`${KIND}.${thing}.left`); if (!met.includes(thing)) put1(`${KIND}.${thing}.left.why`); }
  };
  left('herder', 'theirs');
  if (sent === 'riders') { news.unshift(`${KIND}.riders.back.seen${is(n, 'herder', 'theirs') ? '.theirs' : ''}`); put(n, 'seen', '1'); }
  left('families', 'away');
  over1(n, 'herder');
  if (!is(n, 'families', 'outside')) over1(n, 'families');
  put(n, 'woken', news[0] ?? 'night.two');
  put(n, 'came', news.slice(1).join(',') || null);
  const told = news.map((line) => says(n, o, line.includes('.back.') ? R.lamp : null, line, [R.lamp]));
  wake([], R.lamp, undefined, c, o, told.length > 0 ? told : [says(n, o, R.lamp, 'night.two')]);
}
/** Who stands behind whom. */
function stands(n: Night): void {
  const m = n.c.mine.meeting, { R, me } = n, behind: NonNullable<Meeting['behind']> = [{ of: R.cousin, who: null, men: 40 }];
  if (get(n, 'brother') !== null) behind.push({ of: me, who: R.brother, men: is(n, 'brother', 'archers') ? 30 : 1 });
  if (is(n, 'friend', 'ten')) behind.push({ of: me, who: R.friend, men: 10 });
  if (is(n, 'chief', 'hundred') && !listed(n, 'came').some((x) => x.endsWith('broken.chief'))) behind.push({ of: me, who: R.chief, men: 100 });
  if (m) m.behind = behind;
}
function dawn(n: Night, o: Out): void {
  const { c, R } = n;
  c.mine.meeting = null;
  put(n, 'woken', null);
  for (const thing of THINGS) delete c.mine.spots[spot(n, thing)];
  if (!atHome(c) || !alive(R.cousin, c.s)) { rides(n, o); return; }
  sit(n, o, n.seat, 'hall', [R.cousin], false);
  stands(n);
  wake([], R.lamp, undefined, c, o, [says(n, o, R.cousin, herKey(n))]);
}
const sends = (who: PersonId, at: PlaceId, n: Night, o: Out): void => { if (alive(who, n.c.s) && whereIs(who, n.c.s) !== base(at) && !n.c.s.slices.time.bodies[who]?.doing) o.acts.push(act({ by: who, verb: 'go', at: base(at), venue: 'road', about: base(at) })); };
const homeOf = (who: PersonId, n: Night): PlaceId => base(n.c.s.slices.court.people[who]!.home);
/** They ride home, with the man they came for or without him. Whoever has said nothing has said no. */
function rides(n: Night, o: Out): void {
  const { R } = n;
  if (get(n, 'riders') === null) put(n, 'riders', is(n, 'herder', 'theirs') ? 'give' : 'no');
  if (is(n, 'families', 'in', 'watched') && get(n, 'returned') === null) put(n, 'returned', 'no');
  over1(n, 'riders');
  if (is(n, 'riders', 'give')) put(n, 'herder', 'theirs');
  put(n, 'gone', '1');
  sends(R.cousin, homeOf(R.other, n), n, o);
  if (is(n, 'herder', 'theirs')) sends(R.herder, homeOf(R.other, n), n, o);
  if (gone(n)) sends(R.spy, homeOf(R.spy, n), n, o);
}
/** The families are back with their old chief. The old woman comes once more to say so, and then she goes too. */
const gone = (n: Night): boolean => is(n, 'families', 'away') || is(n, 'returned', 'yes');
/** What was promised that night, said once more before everybody. Most people have forgotten half of it by then. */
function promised(n: Night): [line: string, to: PersonId[]][] {
  const all: string[] = [
    ...(is(n, 'word', 'protect') ? ['herder'] : []), ...(is(n, 'horses', 'secret') ? ['secret'] : []), ...(is(n, 'spy', 'spare') ? ['spare'] : []), ...(is(n, 'brother', 'archers') ? ['archers'] : []),
    ...(is(n, 'chief', 'hundred') ? ['give'] : []),
  ], paid = listed(n, 'paid').map((x): [string, PersonId[]] => ['night.promised.asks', [n.R[x.split('.')[0] as 'chief']]]);
  return [...['head', ...(all.length + paid.length > 0 ? all : ['none'])].map((x): [string, PersonId[]] => [`night.promised.${x}`, []]), ...paid];
}
/** Somebody has gone, and somebody else has something to say. True: they sit there already. */
export function next(was: Meeting, c: C, o: Out): boolean {
  const n = nightOf(c);
  if (!n || over(n)) return false;
  put(n, 'came', null);
  if (get(n, 'asked') === 'now') { put(n, 'asked', 'later'); return false; }
  if (get(n, 'visitor') !== null) { put(n, 'visitor', null); return false; }
  if (!was.who.includes(n.R.cousin) || get(n, 'gone') !== null || c.s.slices.time.now < n.dawn) return false;
  rides(n, o);
  if (!alive(n.R.mother, c.s) || get(n, 'asked') !== null) return false;
  put(n, 'asked', 'now');
  sit(n, o, n.seat, 'hall', [n.R.mother], false);
  for (const [line, who] of promised(n)) says(n, o, n.R.lamp, line, [], who);
  wake([], null, undefined, c, o, [says(n, o, n.R.mother, 'night.asked')]);
  return true;
}
/** Two in the afternoon. One of those whom it was about comes and asks for nothing: first the one whom the leader has not seen. */
function after(n: Night, o: Out): void {
  const { c, R } = n, met = listed(n, 'met'), seen = (x: string): boolean => met.includes(x), h = get(n, 'herder') ?? 'chief', f = is(n, 'returned', 'yes') ? 'returned' : (get(n, 'families') ?? 'away');
  const ofHerder: [PersonId, string] = [h === 'theirs' ? R.child : R.herder, `${KIND}.herder.after.${h}`], ofFamilies: [PersonId, string] = [R.elder, `${KIND}.families.after.${get(n, 'spy') ?? f}`];
  const [who, line] = seen('herder') && !seen('families') ? ofFamilies : ofHerder;
  if (!atHome(c) || c.mine.meeting || !alive(who, c.s) || whereIs(who, c.s) !== n.seat) return;
  put(n, 'visitor', line);
  sit(n, o, n.seat, 'hall', [who], false);
  wake([], R.lamp, undefined, c, o, [says(n, o, who, line)]);
}
export function hour(what: string, c: C, o: Out): void {
  const n = nightOf(c);
  if (!n || c.s.slices.chronicle.end || !alive(boss(c), c.s)) return;
  switch (what) {
    case 'night.shot.opens': opens(n, o); break;
    case 'night.shot.two': two(n, o); break;
    case 'night.shot.dawn': dawn(n, o); break;
    case 'night.shot.after': after(n, o); break;
    case 'night.shot.end': if (gone(n)) sends(n.R.elder, homeOf(n.R.elder, n), n, o); jobsLater(listed(n, 'paid'), is(n, 'brother', 'archers'), c, o); delete c.mine.open[n.a.id]; break;
    default: throw new Error(`Tempo has no due "${what}".`);
  }
}
