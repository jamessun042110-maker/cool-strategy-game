/**
 * The first half of the rhythm experiment: people are timers. No places, no codes, no facts, only wishes that move when they can.
 *
 *   npm run rhythm:timers -w @holds/affairs -- [--worlds=60] [--open=7] [--answers=70] [--waits=60] [--lasts-to=4]
 *
 * It asks one thing before anything is built on it: do steps that fall where they fall crowd into two or three knots a year by themselves,
 * because harvest is once a year and because people wait until the leader is busy? Shaping comes last and should hardly matter.
 */
import { DAY, YEAR, print, table, type Felt, type Lived } from './measure.ts';

const WATCH = 240, YEARS = 12;
type Kind = { id: string; hurts: Felt['hurts']; months: number[] | null; ways: { star: boolean; deed: boolean }[]; near: boolean; weight: number };
const way = (deed: boolean, star = false) => ({ deed, star });
const k = (id: string, hurts: Felt['hurts'], near: boolean, ways: Kind['ways'], months: number[] | null = null, weight = 3): Kind => ({ id, hurts, months, ways, near, weight });
const [deed, starred, asks, asksWhenBusy] = [way(true), way(true, true), way(false), way(false, true)];

/** The forty kinds of section 14, with nothing left of them but who could have them, when, and whether the first way is a deed. */
const KINDS: Kind[] = [
  k('passed-over', 'person', false, [starred, asks, asksWhenBusy]), k('own-man-in', 'person', false, [starred, asks, asks]),
  k('short-count', 'word', false, [deed, asks, asks], [6, 7, 11]), k('leave-to-go', 'person', false, [starred, asks, starred], [7, 8, 9]),
  k('wants-a-war', 'place', false, [starred, asks, asks], [4, 5, 6]), k('wants-no-war', 'person', false, [starred, asks, asks]),
  k('one-too-many', 'person', false, [deed, asks, asks]), k('successor', 'person', false, [starred, asks, asks]),
  k('debt-due', 'word', false, [starred, asks, asksWhenBusy]), k('no-credit', 'word', false, [deed, asks, asks]),
  k('lower-dues', 'word', true, [starred, asks, asks], [7, 8, 9]), k('wall-of-ours', 'place', true, [starred, asks, asks]),
  k('boundary', 'place', true, [starred, asks, deed], [1, 4, 7]), k('lost-crossing', 'place', true, [deed, asks, asks]),
  k('wrong-holder', 'place', true, [deed, asksWhenBusy, asks]), k('other-lord', 'place', true, [starred, starred, asks]),
  k('guests-out', 'place', true, [deed, asks, asks]), k('empty-land', 'place', true, [starred, asks, asks], [1, 2, 3]),
  k('market-day', 'place', true, [deed, asks, asks]), k('your-doing', 'word', true, [asks, starred, asks]),
  k('house-tie', 'person', false, [asks, asks, deed]), k('against-both', 'person', true, [starred, asks, deed]),
  k('passed-heir', 'person', true, [starred, asks, asks]), k('last-days', 'person', false, [starred, asks]),
  k('fostered', 'person', true, [starred, asks, asks]), k('blood-price', 'word', true, [deed, starred, asks]),
  k('widows-field', 'place', true, [deed, deed, asks]), k('friend-accused', 'person', false, [asks, starred, deed]),
  k('old-oath', 'word', true, [asks, starred, deed]), k('one-more-place', 'place', true, [asks, starred, asks], [4, 5, 6, 7]),
  k('league-maker', 'word', true, [deed, asks, asks]), k('test-you', 'place', true, [starred, deed, asks]),
  k('surety-home', 'person', true, [starred, asks, asks]), k('quiet-back', 'word', true, [asks, asks, asks]),
  k('chief-counts', 'word', true, [deed, deed, deed], [5, 6, 7]), k('exile', 'person', true, [asks, asks, starred]),
  k('hired-band', 'place', true, [starred, asks, asks]), k('herd-road', 'place', true, [starred, asks, asks], [1, 2, 3, 7, 8, 9]),
  k('shrine-share', 'word', true, [deed, deed, asks]), k('corner', 'place', true, [starred, asks, asks], [7, 8, 9, 10, 11]),
];

/** Small, seeded, and only for this file. The rules use the kernel's keyed dice. */
function rolls(seed: number) {
  let a = seed >>> 0;
  const next = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { next, int: (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1)), pick: <T>(of: readonly T[]) => of[Math.floor(next() * of.length)] as T };
}

interface Affair { kind: Kind; way: number; at: number; giveUp: number; moved: boolean }
interface Open extends Felt { away: number; been: boolean }
export type AuthorName = 'waits' | 'goes' | 'sends' | 'fills';
export interface Knobs { open: number; shaped: boolean; prepare: [number, number]; rest: [number, number]; lasts: [number, number]; touches: number;
  /** Days somebody waits for the leader to be busy. */
  waits: number;
  /** In how many of 100 cases somebody whom a deed hurt comes within days with a matter of their own. */
  answers: number;
}

export function live(seed: number, author: AuthorName, o: Knobs): Lived {
  const r = rolls(seed * 7919 + 13), demands: Open[] = [], stops: number[] = [], watches = Array.from({ length: YEARS }, () => 0);
  const month = (m: number) => (Math.floor(m / (30 * DAY)) % 12) + 1;
  const touching = (kind: Kind) => r.next() * 100 < (kind.near ? o.touches : 100);
  let awayUntil = 0, lastKnot = -999, movedThisYear = 0;
  let alive: Open[] = [];

  /** The first day on which a way of this affair can be taken, and until when it waits for the leader to be busy. */
  const plan = (a: Affair, now: number): void => {
    const ready = now + r.int(o.rest[0], o.rest[1]) * DAY;
    let day = ready;
    if (a.kind.months) while (!a.kind.months.includes(month(day))) day += DAY;
    a.at = day + r.int(o.prepare[0], o.prepare[1]) * DAY + r.int(6 * 60, 20 * 60);
    a.giveUp = a.at + o.waits * DAY;
    a.moved = false;
  };
  const born = (now: number): Affair => {
    const month1 = month(now + 40 * DAY);
    const kinds = KINDS.filter((x) => (!x.months || x.months.includes(month1)) && affairs.filter((a) => a.kind === x).length < 2);
    const a: Affair = { kind: r.pick(kinds), way: 0, at: 0, giveUp: 0, moved: false };
    plan(a, now);
    return a;
  };
  const affairs: Affair[] = [];
  for (let i = 0; i < o.open; i++) { const a = born(0); a.at = r.int(3, 75) * DAY + r.int(6 * 60, 20 * 60); a.giveUp = a.at; affairs.push(a); }
  /** Somebody was hurt by a deed and does not wait a month to say so. */
  const answer = (at: number) => { const kind = r.pick(KINDS); if (r.next() * 100 < o.answers) begin(kind, r.next() < 0.5, at + r.int(1, 5) * 2 * WATCH, false); };

  for (let now = 0; now < YEARS * YEAR * DAY; now += WATCH) {
    if (alive.some((d) => d.closes <= now)) alive = alive.filter((d) => d.closes > now);
    const open = alive.filter((d) => d.opens <= now);
    const newMorning = now % DAY === 0;
    if (newMorning && now % (YEAR * DAY) === 0) movedThisYear = 0;
    // The sky, the body and the road: a third of what needs the leader is nobody's plan (a call from above, a fire, a raid).
    if (newMorning && r.next() < 6 / YEAR) begin({ id: 'sky', hurts: r.pick(['place', 'person']), months: null, ways: [deed], near: true, weight: 1 }, true, now);

    // What the leader does decides when others dare.
    const home = now >= awayUntil;
    if (home) {
      const undone = open.filter((d) => !d.been).sort((a, b) => a.closes - b.closes)[0];
      if (author === 'sends' && undone) undone.been = true;
      if (author === 'goes' || author === 'fills') {
        if (undone) { undone.been = true; if (undone.away > 0) awayUntil = now + undone.away * 2 * 480 + WATCH; } else if (author === 'fills' && r.next() < 0.03) awayUntil = now + r.int(1, 3) * 960;
        if (newMorning && Math.floor(now / DAY) % YEAR === 100) awayUntil = now + r.int(10, 24) * DAY;
      }
    }
    const busyNow = awayUntil - now > DAY / 2 || open.filter((d) => d.away === 0 && !d.been).length >= 2;

    if (o.shaped && newMorning) shape(now, open);
    for (const a of affairs) {
      const w = a.kind.ways[a.way] as Kind['ways'][number];
      if (now < a.at) continue;
      if (w.star && !busyNow && now < a.giveUp) continue;
      if (touching(a.kind)) begin(a.kind, w.deed, now + r.int(0, 2) * WATCH);
      a.way++;
      // Half of all steps get somebody what they wanted, or something near it.
      if (a.way >= a.kind.ways.length || r.next() < 0.45) Object.assign(a, born(now)); else plan(a, now);
    }
    // Watches are played one by one only while two dates that others have set lie close together. A journey is one act.
    const dates = open.filter((d) => !d.been).map((d) => d.closes).sort((a, b) => a - b), [first, second] = dates;
    const dense = first !== undefined && second !== undefined && first - now <= 3 * DAY && second - first <= 3 * DAY;
    if (now % DAY >= 360 && now % DAY < 1320 && home && dense) watches[Math.floor(now / DAY / YEAR)]!++;
  }

  function begin(kind: Kind, isDeed: boolean, at: number, first = true) {
    if (first && isDeed) answer(at);
    // Whoever answers a deed stands there and will not stand there for a week.
    const lasts = first ? r.int(o.lasts[0], o.lasts[1]) : r.int(1, 3);
    const d = { kind: kind.id, hurts: kind.hurts, deed: isDeed, opens: at, closes: at + lasts * DAY - r.int(0, 3) * WATCH, away: kind.near ? r.int(0, 3) : 0, been: false };
    demands.push(d);
    alive.push(d);
    // The doorkeeper's sum reaches three points for about half of what comes.
    if (r.next() < 0.5) stops.push(at);
  }
  /** The three rules of section 6. It sees dates and `hurts` and nothing else. */
  function shape(now: number, open: Open[]) {
    if (movedThisYear >= 8) return;
    const ahead = affairs.filter((a) => a.at > now && !a.moved && !(a.kind.ways[a.way] as { star: boolean }).star);
    const within = (n: number) => ahead.filter((a) => a.at < now + n * DAY);
    const soon = within(4).length + open.length;
    if (soon >= 4) lastKnot = now / DAY;
    const move = (a: Affair | undefined, to: number) => { if (a && Math.abs(to - a.at) <= 10 * DAY && to > now + DAY) { a.at = to; a.moved = true; movedThisYear++; } };
    if (soon > 7) return move(within(4).sort((a, b) => b.at - a.at)[0], now + 9 * DAY);
    if (now / DAY - lastKnot > 60 && soon >= 2) {
      const have = new Set(open.map((d) => d.hurts));
      const near = within(14).filter((a) => a.at >= now + 4 * DAY);
      return move(near.find((a) => !have.has(a.kind.hurts)) ?? near[0], now + 3 * DAY);
    }
    const last = demands.at(-1)?.opens ?? 0;
    if (now - last > 35 * DAY && within(10).length === 0) { const next = [...ahead].sort((a, b) => a.at - b.at)[0]; if (next) move(next, next.at - 10 * DAY); }
  }
  return { years: YEARS, demands, stops, watches };
}

export const FIRST: Knobs = { open: 7, shaped: true, prepare: [5, 40], rest: [30, 70], lasts: [1, 4], touches: 45, waits: 60, answers: 70 };

if (process.argv[1]?.endsWith('timers.ts')) {
  const say = (name: string, or: number) => Number(process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? or);
  const worlds = say('worlds', 60), open = say('open', FIRST.open);
  const knobs = { ...FIRST, open, prepare: [say('prepare-from', 5), say('prepare-to', 40)], lasts: [say('lasts-from', 1), say('lasts-to', FIRST.lasts[1])], waits: say('waits', FIRST.waits), answers: say('answers', FIRST.answers) } satisfies Knobs;
  const authors = ['waits', 'goes', 'sends', 'fills'] as const;
  const run = (author: AuthorName, shaped: boolean) => Array.from({ length: worlds }, (_, i) => live(i + 1, author, { ...knobs, shaped }));
  print(`${worlds} worlds of ${YEARS} years, ${open} wishes at work near the leader`, authors.map((a) => ({ name: a, rows: table(run(a, true), run(a, false)) })));
}
