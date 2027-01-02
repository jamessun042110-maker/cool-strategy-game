/**
 * What a campaign felt like, in numbers: the table of docs/plan/time-and-trouble.md, section 11.
 * Both experiments fill in the same `Lived` and read the same table, so the timer model and the real rules can be compared.
 */
export const DAY = 1440, YEAR = 360;

export interface Felt {
  kind: string;
  hurts: 'place' | 'person' | 'word';
  /** Somebody has done something, and does not only ask. */
  deed: boolean;
  opens: number;
  closes: number;
  /** The leader was there before it closed. */
  went?: boolean;
  /** An answer has weeks. It presses only in its last four days. */
  letter?: boolean;
}
export interface Lived {
  years: number;
  demands: Felt[];
  /** Minutes at which the clock stopped while time ran. */
  stops: number[];
  /** How many matters were told at each of them. */
  many?: number[];
  /** Watches played one by one, for each year. */
  watches: number[];
}
export interface Knot { from: number; to: number; demands: Felt[] }

const day = (m: number) => Math.floor(m / DAY);

/**
 * A knot is a window of four days in which at least four demands are open and two of them close. Windows that follow each other with less than
 * two days between them are one knot. Its demands are those open in it, and its length runs from the first day on which three of them are open
 * at once or have just come, to the day the last window begins. A single window is a knot of its own, two to four days long.
 */
export function knots(demands: readonly Felt[], years: number): Knot[] {
  const days = years * YEAR;
  const found: { first: number; last: number }[] = [];
  const sorted = demands.map((f) => (f.letter ? { ...f, opens: Math.max(f.opens, f.closes - 4 * DAY) } : f)).sort((a, b) => a.opens - b.opens);
  for (let d = 0; d < days; d++) {
    const open = sorted.filter((f) => day(f.opens) < d + 4 && day(f.closes) >= d);
    if (open.length < 4 || open.filter((f) => day(f.closes) < d + 4).length < 2) continue;
    const last = found.at(-1);
    if (last && d - last.last <= 2) last.last = d;
    else found.push({ first: d, last: d });
  }
  return found.map(({ first, last }) => {
    const inside = sorted.filter((f) => day(f.opens) < last + 4 && day(f.closes) >= first);
    // The window looks ahead: a knot is felt from the day its second demand is there to the day before only one is left.
    const from = Math.max(first, day(inside.map((f) => f.opens).sort((a, b) => a - b)[1] ?? 0));
    const ends = inside.map((f) => f.closes).sort((a, b) => b - a);
    return { from, to: Math.max(from, Math.min(last + 3, day(ends[1] ?? 0))), demands: inside };
  });
}

/** Three or more stretches of 45 days running in which nothing opened. */
export function dull(demands: readonly Felt[], years: number): boolean {
  const heard = new Set(demands.map((f) => Math.floor(day(f.opens) / 45)));
  let running = 0;
  for (let s = 0; s < (years * YEAR) / 45; s++) {
    running = heard.has(s) ? 0 : running + 1;
    if (running > 2) return true;
  }
  return false;
}

export interface Row { name: string; value: number; pass: boolean; fail: boolean; unit: string }

const share = (n: number, of: number) => (of === 0 ? 0 : (100 * n) / of);
const row = (name: string, value: number, unit: string, pass: (v: number) => boolean, fail: (v: number) => boolean): Row =>
  ({ name, value: Math.round(value * 10) / 10, unit, pass: pass(value), fail: fail(value) });

export function table(lives: readonly Lived[], unshaped?: readonly Lived[]): Row[] {
  const n = lives.length, years = lives.reduce((sum, l) => sum + l.years, 0);
  const all = lives.map((l) => ({ l, knots: knots(l.demands, l.years) }));
  const every = all.flatMap((a) => a.knots), demands = lives.flatMap((l) => l.demands);
  const kinds = new Map<string, number>();
  for (const f of demands) if (f.kind !== 'sky') kinds.set(f.kind, (kinds.get(f.kind) ?? 0) + 1);
  const lone = all.flatMap(({ l, knots: ks }) => l.stops.flatMap((m, i) => (ks.some((k) => day(m) >= k.from && day(m) <= k.to) ? [] : [l.many?.[i] ?? 1]))), outside = lone.length;
  const rows = [
    row('demands a year', demands.length / years, '', () => true, () => false),
    row('demands in days 1 to 60', lives.reduce((s, l) => s + l.demands.filter((f) => day(f.opens) >= 1 && day(f.opens) <= 60).length, 0) / n, '', (v) => v >= 5 && v <= 9, (v) => v < 3),
    row('knots a year', every.length / years, '', (v) => v >= 2 && v <= 3, (v) => v < 1.5 || v > 4),
    row('knots with four to seven demands', share(every.filter((k) => k.demands.length <= 7).length, every.length), '%', (v) => v >= 80, (v) => v < 60),
    row('knots touching place, person and word', share(every.filter((k) => new Set(k.demands.map((f) => f.hurts)).size === 3).length, every.length), '%', (v) => v >= 50, (v) => v < 30),
    row('knots in which they were at every demand', share(every.filter((k) => k.demands.every((f) => f.went)).length, every.length), '%', (v) => v <= 55, (v) => v > 70),
    row('demands where somebody has done something', share(demands.filter((f) => f.deed).length, demands.length), '%', (v) => v >= 50, (v) => v < 35),
    row('campaigns with more than two dull stretches running', share(lives.filter((l) => dull(l.demands, l.years)).length, n), '%', (v) => v <= 5, (v) => v > 15),
    row('knots longer than six days', share(every.filter((k) => k.to - k.from + 1 > 6).length, every.length), '%', (v) => v <= 5, (v) => v > 15),
    row('stops in Run outside knots, a year', outside / years, '', (v) => v >= 12 && v <= 18, (v) => v < 6 || v > 28),
    row('of these, with more than one matter', share(lone.filter((n) => n > 1).length, outside), '%', (v) => v >= 50, () => false),
    row('watches played in watch gear, a year', lives.reduce((s, l) => s + l.watches.reduce((a, b) => a + b, 0), 0) / years, '', (v) => v >= 14 && v <= 30, (v) => v > 45),
    row('largest share of one kind', share(Math.max(0, ...kinds.values()), demands.length), '%', (v) => v <= 8, (v) => v > 15),
  ];
  if (unshaped) {
    const y = unshaped.reduce((sum, l) => sum + l.years, 0);
    rows.splice(3, 0, row('knots a year without shaping', unshaped.reduce((s, l) => s + knots(l.demands, l.years).length, 0) / y, '', (v) => v >= 1.5, (v) => v < 1));
  }
  return rows;
}
export function print(title: string, columns: readonly { name: string; rows: readonly Row[] }[]): void {
  console.log(`\n${title}\n${columns.map((c) => c.name.padStart(12)).join('')}`);
  for (const [i, first] of (columns[0]?.rows ?? []).entries())
    console.log(`${columns.map(({ rows }) => { const r = rows[i] as Row; return `${r.value}${r.unit} ${r.pass ? ' ' : r.fail ? 'X' : '~'}`.padStart(12); }).join('')}   ${first.name}`);
}
