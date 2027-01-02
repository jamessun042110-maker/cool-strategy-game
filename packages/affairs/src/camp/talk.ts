/**
 * What happens in a matter of the camp (city.md, section 6): it comes up, both are heard, somebody decides, and it comes back three times, on the same
 * evening, after a month and after a year or more. Whoever says nothing has left it to somebody whose name they know.
 */
import type { Act, Fact, FactId, PersonId } from '@holds/contracts';
import { boss } from '../demand.ts';
import { atHome, keeper, wake } from '../door.ts';
import { act, alive, base, type C, DAY, monthOf, onRoad, whereIs } from '../look.ts';
import { add, get, goal, is, nightOf, put } from '../night/keep.ts';
import { same } from '../night/shot.ts';
import { due, fact, type Out, seatOfLeader } from '../out.ts';
import { present } from '../step.ts';
import { type Case, casesOf, castOf, customOf, isCamp, line, ruled, waiting } from './book.ts';
import { hearing, roomOf, type Row, rowsOf, SIDES } from './rooms.ts';
import { type Matter, MATTERS, type Part } from './table.ts';

const LOOK = 5 * DAY, EVENING = 20 * 60;

// ------------------------------------------------------------------ it comes up

/** In a country that exists. The first ten days belong to what the first night has left behind. */
export function begins(c: C, o: Out): void { if (c.content.sheets?.some((x) => x.begins)) due(o, c.s.slices.time.now + 10 * DAY + 11 * 60, 'camp.look', null); }

/** Every five days: does something in the camp need the khan now? About four times in a quiet season it does. */
function look(c: C, o: Out): void {
  const { now } = c.s.slices.time, all = casesOf(c), last = all.at(-1);
  due(o, now + LOOK, 'camp.look', null);
  if (!atHome(c) || c.mine.meeting || nightOf(c) || c.s.slices.war.field || waiting(c).length > 0 || (last && now - last.a.moved < c.tune('camp.apart') * DAY)) return;
  // Land finds out who wants the same thing. What has passed one of the six gates and is a matter somebody has written comes before anything dealt here.
  const found = Object.values(c.s.slices.land.city?.disputes ?? {}).filter((i) => i.gate > 0 && i.at === seatOfLeader(c) && i.until > now && i.sides.length === 2 && !all.some((x) => get(x, 'dispute') === i.id));
  for (const i of found) {
    const m = MATTERS.find((x) => x.id === i.kind), R = m && castOf(m, c), [one, other] = i.sides.map((x) => x.who);
    if (!m || !R || !one || !other || [one, other].includes(R.who)) continue;
    arises(m, { ...R, one, other }, c, o, i.id);
    return;
  }
  const month = monthOf(now), had = new Set(all.filter((x) => now - x.a.moved < 720 * DAY).map((x) => x.m.id));
  const could = MATTERS.filter((m) => (m.months.length === 0 || m.months.includes(month)) && !had.has(m.id)).map((m) => ({ m, R: castOf(m, c) })).filter((x): x is { m: Matter; R: Record<Part, PersonId> } => x.R !== null);
  // What belongs to this time of the year comes before what could come up at any time.
  const now1 = could.filter((x) => x.m.months.length > 0), from = now1.length > 0 ? now1 : could;
  if (from.length === 0 || !c.dice.chance(c.tune('camp.chance') * 10, 'camp', 'look', String(now))) return;
  const { m, R } = c.dice.pick(from, 'camp', 'which', String(now));
  arises(m, R, c, o);
}
export function arises(m: Matter, R: Record<Part, PersonId>, c: C, o: Out, dispute: string | null = null): void {
  const { now } = c.s.slices.time, id = `a:${now}.camp` as const, me = boss(c), habit = customOf(c), known = habit && m.answers.find((x) => x.habit === habit);
  c.mine.open[id] = { id, kind: `camp.${m.id}`, of: R.one, inCharge: null, wish: goal('is-asked', R.one, null), next: null, notBefore: now + m.days * DAY, needs: [], since: null, moved: now, tried: [], signs: dispute ? [`dispute=${dispute}`] : [], roles: { ...R } };
  const x = casesOf(c).find((y) => y.a.id === id)!, by = keeper(c);
  // Three like rulings are a custom, and then it is settled in the khan's name and told in one line. Who is asked about a war or an heir is another matter.
  if (known && m.gate !== 3 && c.dice.chance(500, 'camp', 'custom', id)) {
    settle(x, known.id, 'custom', null, o);
    fact(o, c, 'sign', { where: x.seat, by, who: [R.one, R.other], data: { line: `camp.custom.${habit}` }, cause: [], seenBy: [me, ...(by ? [by] : []), R.one, R.other] });
    return;
  }
  // Whoever comes over from another ruler has to get here first, and until then nobody knows of it.
  if (whereIs(R.one, c.s) !== x.seat) { o.acts.push(act({ by: R.one, verb: 'go', at: x.seat, venue: 'road', about: x.seat })); due(o, now + 20 * DAY, 'camp.lost', id); return; }
  opens(x, o);
}
/** Somebody says it to the leader, and from now on the days count. */
function opens(x: Case, o: Out): void {
  const { c, m, R, me } = x, { now } = c.s.slices.time, by = keeper(c);
  x.a.notBefore = now + m.days * DAY; x.a.moved = now;
  put(x, 'here', '1');
  const n = fact(o, c, 'sign', { where: x.seat, by: R.who, who: [R.one, R.other], data: { line: line(x, 'opens') }, cause: [], seenBy: [me, R.who] });
  due(o, x.a.notBefore, 'camp.ends', x.a.id);
  wake([], by, undefined, c, o, [n]);
}
/** They are here, often in the middle of the night. */
function arrived(f: Fact, c: C, o: Out): void { for (const x of casesOf(c)) if (x.R.one === f.by && get(x, 'here') === null && ruled(x) === null && !onRoad(x.R.one, c.s) && whereIs(x.R.one, c.s) === x.seat) opens(x, o); }
const TAIL = '.opens';
/** True: it was one of our lines, and nobody else has to think about it. */
function hears(f: Extract<Fact, { kind: 'sign' }>, c: C): boolean {
  if (!isCamp(f.data.line)) return false;
  if (!f.data.line.endsWith(TAIL)) {
    const on = casesOf(c).find((y) => get(y, 'sits') === '1');
    c.mine.meeting?.said.push(f.id);
    // What they have said and what was seen stays on the table until it is decided.
    if (on && c.mine.meeting) add(on, 'known', f.id);
    return true;
  }
  const x = casesOf(c).find((y) => y.f === null && ruled(y) === null && line(y, 'opens') === f.data.line);
  if (!x) return true;
  put(x, 'news', f.id);
  c.mine.demands.push({ id: f.id, from: x.a.id, who: x.R.who, at: x.seat, about: x.R.one, hurts: x.m.gate === 3 ? 'place' : x.m.gate === 5 ? 'person' : 'word', opens: f.at, closes: x.until, told: f.at, nearest: null, state: 'open', say: f.data.line });
  c.mine.pegs.push({ at: x.until, what: f.id, saidBy: x.R.who, sure: 'told' });
  return true;
}

// ------------------------------------------------------------------ who sits there

function says(x: Case, o: Out, by: PersonId | null, tail: string): void {
  const m = x.c.mine.meeting;
  fact(o, x.c, 'sign', { where: m?.at ?? x.seat, by, data: { line: tail.startsWith('camp.') ? tail : line(x, tail) }, cause: x.f ? [x.f] : [], seenBy: [x.me, ...(m?.who ?? [])] });
}
function sit(x: Case, a: Act, o: Out): void {
  const { c, me } = x, was = c.mine.meeting;
  for (const y of casesOf(c)) put(y, 'sits', null);
  put(x, 'sits', '1');
  c.mine.meeting = { venue: a.venue, at: a.at, who: [...a.to], breath: was?.breath ?? 0, patience: Object.fromEntries(a.to.map((p) => [p, 20])), said: [], opened: was?.opened ?? true };
  c.mine.waiting = c.mine.waiting.filter((w) => !a.to.includes(w.who));
  const d = c.mine.demands.find((y) => y.id === x.f);
  if (d?.state === 'open') d.state = 'went';
  fact(o, c, 'met', { where: a.at, by: me, who: a.to, act: a, data: { evening: false }, charges: c.ask.mind.charge(a, c.s), cause: x.f ? [x.f] : [], seenBy: [me, ...a.to, ...(a.venue === 'hall' ? present(a.at, c) : [])] });
}
/** The leader lets them come in, takes one of them aside, or goes with them to look. */
export function campSees(a: Act, c: C, o: Out): boolean {
  const on = roomOf(c), rows: Row[] = on ? rowsOf(on.x, on.room) : c.mine.meeting ? [] : waiting(c).map(hearing), row = rows.find((r) => r.act.verb === 'see' && same(r.act, a)), x = on?.x ?? waiting(c).find((y) => y.f === a.about);
  if (!row || !x) return false;
  sit(x, a, o);
  const [what, which] = row.id.split('.') as [string, string | undefined];
  if (what === 'hear') { const again = is(x, 'heard', '1'); put(x, 'heard', '1'); if (!again) for (const s of SIDES) says(x, o, x.R[s], s); }
  if (what === 'aside') { add(x, 'aside', which!); says(x, o, x.R[which as 'one'], `alone.${which}`); }
  if (what === 'look') { add(x, 'seen', which!); says(x, o, null, `seen.${Number(which) + 1}`); }
  return true;
}

// ------------------------------------------------------------------ what is decided

/** What the leader says while they sit there. True: nobody else answers it. */
export function campTakes(f: Fact, c: C, o: Out): boolean {
  if (f.kind === 'sign') return hears(f, c);
  if (f.kind === 'came') { arrived(f, c, o); return false; }
  const on = roomOf(c);
  if (!on || !f.act || f.act.by !== on.x.me) return false;
  const { x, room } = on, row = rowsOf(x, room).find((r) => r.act.verb !== 'see' && r.act.verb !== 'wait' && same(r.act, f.act!));
  // They have said it already, and nobody says it a second time for them.
  if (f.kind === 'answered' && f.by !== x.me && get(x, 'last') && f.cause.includes(get(x, 'last') as FactId)) return true;
  if (!row || f.by !== x.me) return false;
  const [what, which] = row.id.split('.') as [string, string];
  put(x, 'last', f.id);
  if (what === 'enough') { add(x, 'enough', which); says(x, o, x.R[which as 'one'], `enough.${which}`); return true; }
  if (what === 'rule') settle(x, which, 'me', f.id, o);
  return true;
}
function settle(x: Case, answer: string, by: 'me' | 'custom' | 'falls', cause: FactId | null, o: Out): void {
  const { c } = x, { now } = c.s.slices.time, evening = Math.floor(now / DAY) * DAY + EVENING, d = c.mine.demands.find((y) => y.id === x.f);
  put(x, 'ruled', answer); put(x, 'by', by); put(x, 'sits', null);
  if (cause) put(x, 'fact', cause);
  if (d) { d.closes = Math.min(d.closes, now); if (d.state === 'open') d.state = 'past'; }
  c.mine.pegs = c.mine.pegs.filter((p) => p.what !== x.f);
  // Whoever was sent away rides home. Whoever swore before everybody has sworn.
  const wants = x.m.answers.find((y) => y.id === answer)?.want ?? [], guest = c.s.slices.court.people[x.R.one]?.home;
  if (wants.includes('one is-away seat') && guest && base(guest) !== x.seat) o.acts.push(act({ by: x.R.one, verb: 'go', at: base(guest), venue: 'road', about: base(guest), cause: cause ? [cause] : [] }));
  // In the same night, in a month, and after a year or two, when somebody says it back to you.
  due(o, evening > now ? evening : now + 60, 'camp.evening', x.a.id);
  due(o, now + 30 * DAY, 'camp.month', x.a.id);
  due(o, now + (360 + c.dice.int(0, 300, 'camp', 'year', x.a.id)) * DAY, 'camp.year', x.a.id);
}
/** Nobody has heard a word from the leader. It goes its way, and both of them remember who was not there. */
function ends(x: Case, o: Out): void {
  const { c, m, me, R } = x, { now } = c.s.slices.time;
  if (ruled(x) !== null || x.until > now) return;
  // It does not end while they sit there.
  if (is(x, 'sits', '1') && c.mine.meeting) { x.a.notBefore = now + 240; due(o, x.a.notBefore, 'camp.ends', x.a.id); return; }
  settle(x, 'left', 'falls', null, o);
  const sides = SIDES.map((s) => R[s]).filter((p) => p !== (m.falls ? R[m.falls] : null) && alive(p, c.s)), seen = atHome(c) ? [me] : [];
  if (x.f) fact(o, c, 'unattended', {
    where: x.seat, by: me, who: sides, data: { demand: x.f, waited: m.days * DAY, sent: null, word: null, toldWhy: null },
    charges: sides.length > 0 ? [{ fn: 'T', size: 2, sign: 1, mode: 'asked', on: sides, act: 'kept_waiting', harm: true }] : [], cause: [x.f], seenBy: sides,
  });
  fact(o, c, 'sign', { where: x.seat, by: R.who, who: [R.one, R.other], data: { line: line(x, 'left') }, cause: x.f ? [x.f] : [], seenBy: [...seen, R.who] });
}
/** What one can see of it later. Whoever is away hears it from somebody when they are back. */
function after(x: Case, when: 'evening' | 'month' | 'year', o: Out): void {
  const { c, me, R } = x, by = get(x, 'by'), answer = ruled(x)!, cause = [get(x, 'fact') ?? x.f].filter((f): f is FactId => f !== null);
  if (when === 'evening' && (by !== 'me' || !atHome(c))) return;
  if (answer === 'left' && when !== 'month') return;
  // The last one is said by somebody, and the other two are what one sees in passing.
  const from = when === 'year' && alive(R.who, c.s) ? R.who : null, tail = answer === 'enough' ? `camp.enough.${when}` : line(x, `do.${answer}.${when}`);
  fact(o, c, 'sign', { where: x.seat, by: from, who: [R.one, R.other], data: { line: answer === 'left' ? line(x, 'left.month') : tail }, cause, seenBy: [me, ...(from ? [from] : [])] });
}

export function campHour(what: string, id: string | null, c: C, o: Out): void {
  if (c.s.slices.chronicle.end || !alive(boss(c), c.s)) return;
  if (what === 'camp.look') { look(c, o); return; }
  const x = casesOf(c).find((y) => y.a.id === id);
  if (!x) return;
  switch (what) {
    case 'camp.ends': ends(x, o); break;
    case 'camp.lost': if (get(x, 'here') === null) delete c.mine.open[x.a.id]; break;
    case 'camp.evening': after(x, 'evening', o); break;
    case 'camp.month': after(x, 'month', o); break;
    case 'camp.year': after(x, 'year', o); break;
    default: throw new Error(`Tempo has no due "${what}".`);
  }
}
/** They have gone. Whatever was not decided waits until its day. */
export function campCloses(c: C): void { for (const x of casesOf(c)) put(x, 'sits', null); }
