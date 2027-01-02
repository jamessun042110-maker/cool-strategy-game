/** What an attentive player notices about single people: how they answered, in whose words, and when they last had an evening. Only from lines on the screen. */
import type { Aim, Fn, Int, Line, Minute, PersonId } from '@holds/contracts';
import { DAY } from './campaign.ts';
import type { Look } from './look.ts';

/** One person, as far as the robot has got to know them. */
export interface Known {
  yes: Int;
  no: Int;
  /** They have asked for something, and nothing has come of it yet. */
  asks: boolean;
  /** Something weighs on them or was done to them. */
  sore: Minute | null;
  /** What they speak of when they say why, and how. A line sounds otherwise when somebody is at home in a matter than when it wears them out. */
  strong: Set<Fn>;
  weak: Set<Fn>;
}
const nobody = (): Known => ({ yes: 0, no: 0, asks: false, sore: null, strong: new Set(), weak: new Set() });

/** Kept between two looks, because a line is on the screen for a while and counts once. */
export class Acquaintance {
  private readonly people = new Map<PersonId, Known>();
  private readonly read = new Set<string>();
  of(who: PersonId): Known { let k = this.people.get(who); if (!k) this.people.set(who, (k = nobody())); return k; }
  look(l: Look): void {
    const { v } = l, said = v.scene.kind === 'meeting' ? v.scene.said : [];
    for (const line of [...v.meanwhile, ...said]) this.hear(line, l.now);
    for (const p of v.people) for (const line of p.heard) this.hear({ ...line, who: p.who.id }, l.now);
  }
  private hear(line: Line, now: Minute): void {
    const id = `${line.fact ?? line.at} ${line.key}`;
    if (!line.who || this.read.has(id)) return;
    this.read.add(id);
    // Only the key of the line that is shown. Its reason may be known more exactly than the words on the screen say.
    const k = this.of(line.who), { key } = line, answer = /^answer\.([a-z-]+)/.exec(key)?.[1];
    if (answer === 'as-you-would' || answer === 'usual' || answer === 'own-way') k.yes++;
    if (answer === 'refuses' || answer === 'stalls' || answer === 'leaves' || answer === 'says-yes-does-little') k.no++;
    if (answer) k.asks = answer === 'asks-for';
    if (/broke-down|because\.(injury|load|broken-word|sentence-bad)/.test(key)) k.sore = line.at ?? now;
    for (const [, fn, place] of key.matchAll(/\.([FSERITPL])([1-8])/g)) (Number(place) <= 2 ? k.strong : Number(place) >= 7 ? k.weak : new Set()).add(fn as Fn);
  }
}

/** What a task is made of. Whoever is at home in it does it well and gladly. */
const OF: Partial<Record<Aim, Fn>> = {
  take: 'F', hold: 'F', guard: 'F', raid: 'F', chase: 'F', escort: 'F', feed: 'S', settle: 'S', 'win-over': 'R', marry: 'R', 'find-out': 'I', open: 'I', cross: 'I',
  build: 'P', collect: 'P', spend: 'P', bring: 'P', count: 'L', govern: 'L',
};
/** Who of these should go, the best first. Nobody goes twice in ten days while somebody else could. */
export function suited(l: Look, a: Acquaintance, aim: Aim, from: readonly PersonId[]): PersonId[] {
  const fn = OF[aim], worth = (p: PersonId): Int => {
    const k = a.of(p), last = l.mem.last.get(`sent ${p}`);
    return 2 * k.yes - 3 * k.no + (fn && k.strong.has(fn) ? 6 : 0) - (fn && k.weak.has(fn) ? 9 : 0) - (k.sore !== null && l.now - k.sore < 40 * DAY ? 5 : 0) - (last !== undefined && l.now - last < 10 * DAY ? 8 : 0);
  };
  return [...from].sort((p, q) => worth(q) - worth(p) || (p < q ? -1 : 1));
}
/** Who should have the next evening: whoever something weighs on, whoever asked in vain, and whoever has waited longest. Nobody twice in a month. */
export function company(l: Look, a: Acquaintance): PersonId | null {
  const heavy = new Set([...l.holders, ...l.neighbours, ...l.v.table.flatMap((x) => (x ? [x.id] : []))]);
  const worth = (p: PersonId): Int => {
    const k = a.of(p), days = Math.min(120, Math.floor((l.now - (l.mem.last.get(`evening ${p}`) ?? -200 * DAY)) / DAY));
    return days < 30 ? -1 : days + (k.sore !== null && l.now - k.sore < 60 * DAY ? 80 : 0) + (k.asks ? 50 : 0) + 15 * k.no + (heavy.has(p) ? 60 : 0);
  };
  return l.company.map((p) => [p, worth(p)] as const).filter(([, n]) => n > 0).sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1))[0]?.[0] ?? null;
}
