/**
 * The table of PLAN.md, section 8, and one number that the plan asks for beside it. Each question names the reigns it needs in a world, and turns what came of them into numbers.
 * `owner` is the team that answers for the number. Whoever owns it may defend another target, but never leaves the row out.
 */
import type { Int, PartName } from '@holds/contracts';
import { FIXED, WAYS } from '@holds/robots';
import type { Job, People, Reigned, Told } from './jobs.ts';
import { ratio, share, type Finding } from './sums.ts';

/** What a night has brought, by world and player. */
export class Night {
  readonly told: readonly Told[];
  readonly seeds: Int[];
  private readonly reigns = new Map<string, Reigned>();
  constructor(told: readonly Told[]) {
    this.told = told;
    this.seeds = [...new Set(told.map((t) => t.job.seed))].sort((a, b) => a - b);
    for (const t of told) if (t.ok && t.reign && t.job.what === 'reign') this.reigns.set(`${t.job.seed} ${t.job.player} ${t.job.rewinds ? 'rewinds' : t.job.people ?? ''}`, t.reign);
  }
  reign(seed: Int, player: string, how?: People | 'rewinds'): Reigned | undefined { return this.reigns.get(`${seed} ${player} ${how ?? ''}`); }
  /** The worlds in which all of these have reigned to the end. */
  worlds<T>(get: (seed: Int) => (Reigned | undefined)[], make: (all: Reigned[], seed: Int) => T): T[] {
    return this.seeds.flatMap((seed) => { const all = get(seed); return all.length > 0 && all.every((r) => r !== undefined) ? [make(all as Reigned[], seed)] : []; });
  }
}
export interface Question {
  id: string;
  asks: string;
  owner: string;
  /** Without these parts in earnest the number says nothing yet. */
  needs: readonly PartName[];
  jobs: (seed: Int) => Job[];
  read: (n: Night) => Finding[];
}

export const score = (r: Reigned): Int => r.after.households;
const reign = (seed: Int, player: string, people?: People): Job => ({ what: 'reign', seed, player, ...(people ? { people } : {}) });
const RULES: readonly PartName[] = ['court', 'mind', 'land', 'rivals', 'war', 'affairs'];
const BEST = 'attentive';

/** The fixed player with the most households over all worlds of the night. */
export function bestFixed(n: Night): string | null {
  const sums = FIXED.map((id) => ({ id, all: n.worlds((s) => [n.reign(s, id)], ([r]) => score(r!)) })).filter((x) => x.all.length > 0).map(({ id, all }) => ({ id, mean: all.reduce((a, b) => a + b, 0) / all.length }));
  return sums.sort((a, b) => b.mean - a.mean)[0]?.id ?? null;
}
const count = <T>(all: readonly T[], fits: (x: T) => boolean): Int => all.filter(fits).length;

export const QUESTIONS: readonly Question[] = [
  {
    id: 'recipe', asks: 'Is there a recipe?', owner: 'direction', needs: RULES,
    jobs: (s) => [BEST, ...FIXED].map((p) => reign(s, p)),
    read(n) {
      const best = bestFixed(n) ?? 'nobody', pairs = n.worlds((s) => [n.reign(s, BEST), n.reign(s, best)], ([a, b]) => score(a!) > score(b!));
      const all = n.worlds((s) => FIXED.map((p) => n.reign(s, p)), (r) => { const top = Math.max(...r.map(score)); return FIXED.filter((_, i) => score(r[i]!) === top); });
      const alone = FIXED.map((id) => ({ id, won: count(all, (w) => w.length === 1 && w[0] === id) })).sort((a, b) => b.won - a.won)[0]!;
      return [
        share(`Attentive holds more than the best fixed player (${best})`, count(pairs, Boolean), pairs.length, { least: 650 }),
        share(`One habit is better than every other habit in the same world (most often ${alone.id})`, alone.won, all.length, { most: 650 }),
      ];
    },
  },
  {
    id: 'breeder', asks: 'Does the Breeder find one?', owner: 'direction', needs: RULES,
    jobs: (s) => [reign(s, BEST), reign(s, 'bred')],
    read(n) { const all = n.worlds((s) => [n.reign(s, 'bred'), n.reign(s, BEST)], ([a, b]) => score(a!) > score(b!)); return [share('The best list it has bred beats Attentive in worlds it never saw', count(all, Boolean), all.length, { most: 350 })]; },
  },
  {
    id: 'habits', asks: 'Is any habit free?', owner: 'tempo', needs: RULES,
    jobs: (s) => [reign(s, BEST), ...FIXED.filter((p) => p !== 'idle').map((p) => reign(s, `${BEST}+${p}`))],
    read: (n) => FIXED.filter((p) => p !== 'idle').flatMap((id) => {
      const all = n.worlds((s) => [n.reign(s, `${BEST}+${id}`), n.reign(s, BEST)], ([a, b]) => Math.sign(score(a!) - score(b!)));
      return [share(`Attentive that also ${id}: it helps`, count(all, (x) => x > 0), all.length, { most: 650 }), share(`Attentive that also ${id}: it hurts`, count(all, (x) => x < 0), all.length, { least: 200 })];
    }),
  },
  {
    id: 'busywork', asks: 'Does busywork pay?', owner: 'tempo', needs: RULES,
    jobs: (s) => [reign(s, `${BEST}/busy`), reign(s, `${BEST}/half`)],
    read: (n) => [ratio('Every evening filled and any number of letters, against half of them', n.worlds((s) => [n.reign(s, `${BEST}/busy`), n.reign(s, `${BEST}/half`)], ([a, b]) => [score(a!), score(b!)] as const), { most: 1100 })],
  },
  {
    id: 'map', asks: 'Can the map be won?', owner: 'land', needs: ['land', 'rivals', 'war', 'court', 'mind'],
    jobs: (s) => [reign(s, BEST), ...WAYS.map((p) => reign(s, p))],
    read(n) {
      const all = [BEST, ...WAYS].flatMap((p) => n.worlds((s) => [n.reign(s, p)], ([r]) => r!));
      return [
        share('Half of all places at some time, by one of the best robots', count(all, (r) => 2 * r.most >= r.of), all.length, { least: 200 }),
        share('40 of the 48 places at some time', count(all, (r) => 48 * r.most >= 40 * r.of), all.length, { least: 20 }),
        share('Every place at some time', count(all, (r) => r.most === r.of), all.length, { least: 1 }),
      ];
    },
  },
  {
    id: 'conquest', asks: 'Does conquest pay?', owner: 'war', needs: RULES,
    jobs: (s) => [reign(s, BEST), reign(s, `${BEST}/peaceful`)],
    read(n) {
      const held = (r: Reigned): Int => r.years[9]?.households ?? r.end.households;
      const all = n.worlds((s) => [n.reign(s, BEST), n.reign(s, `${BEST}/peaceful`)], ([a, b]) => ({ took: a!.forced.some((y) => y <= 3), more: held(a!) > held(b!) }));
      return [share('It takes a place by force within three years and holds more at year ten than the same robot kept from attacking', count(all, (x) => x.took && x.more), all.length, { least: 233, most: 433 })];
    },
  },
  {
    id: 'force', asks: 'Is plain force ever right?', owner: 'war', needs: RULES,
    jobs: (s) => [reign(s, 'attacks-the-weakest'), reign(s, 'starts-nothing')],
    read(n) {
      const held = (r: Reigned): Int => r.years[4]?.places ?? r.end.places;
      const all = n.worlds((s) => [n.reign(s, 'attacks-the-weakest'), n.reign(s, 'starts-nothing')], ([a, b]) => a!.forced.some((y) => y <= 2) && held(a!) > held(b!));
      return [share('Attacking whoever looks weakest takes a place within two years, and it still shows at year five', count(all, Boolean), all.length, { least: 100, most: 300 })];
    },
  },
  {
    id: 'ways', asks: 'Is one way of rising always best?', owner: 'direction', needs: RULES,
    jobs: (s) => WAYS.map((p) => reign(s, p)),
    read(n) {
      const all = n.worlds((s) => WAYS.map((p) => n.reign(s, p)), (r) => { const top = Math.max(...r.map(score)); return WAYS.filter((_, i) => score(r[i]!) === top); });
      return WAYS.map((id) => share(`${id} is best`, count(all, (w) => w.length === 1 && w[0] === id), all.length, { least: 50, most: 300 }));
    },
  },
  {
    id: 'memorising', asks: 'Does memorising help?', owner: 'world', needs: RULES,
    jobs: (s) => [reign(s, 'copycat'), reign(s, 'idle')],
    read: (n) => [ratio("A winner's acts from another world, against doing nothing", n.worlds((s) => [n.reign(s, 'copycat'), n.reign(s, 'idle')], ([a, b]) => [score(a!), score(b!)] as const), { most: 1100 })],
  },
  {
    id: 'people', asks: 'Do people matter?', owner: 'mind', needs: RULES,
    jobs: (s) => [reign(s, BEST), reign(s, 'starts-nothing'), reign(s, BEST, 'mild'), reign(s, 'starts-nothing', 'mild')],
    read(n) {
      const lead = n.worlds((s) => [n.reign(s, BEST), n.reign(s, 'starts-nothing'), n.reign(s, BEST, 'mild'), n.reign(s, 'starts-nothing', 'mild')], ([a, b, c, d]) => [score(c!) - score(d!), score(a!) - score(b!)] as const);
      return [ratio('What is left of its lead over somebody who starts nothing, once everybody is the same mild person', lead, { most: 667 })];
    },
  },
  {
    id: 'relations', asks: 'Do relations matter?', owner: 'mind', needs: ['court', 'mind', 'affairs'],
    jobs: (s) => [{ what: 'strangers', seed: s, player: s % 2 === 0 ? BEST : 'starts-nothing' }],
    read(n) {
      const all = n.told.flatMap((t) => (t.ok && t.strangers ? [t.strangers] : []));
      return [share('Without relations somebody leaves, breaks down or falls out who else would not, or the other way round, within five years', count(all, (x) => x.with.length + x.without.length > 0), all.length, { least: 500 })];
    },
  },
  {
    id: 'choices', asks: 'Do choices matter?', owner: 'tempo', needs: RULES,
    jobs: (s) => [{ what: 'twins', seed: s, player: [BEST, ...FIXED.filter((p) => p !== 'idle')][s % FIXED.length]! }],
    read(n) {
      const all = n.told.flatMap((t) => (t.ok && t.twins ? t.twins.pairs : []));
      return [
        share('One act changed, and something the player could see differs within 90 days', count(all, (x) => x.seen > 0), all.length, { least: 700 }),
        share('Of these, it reaches somebody or some place that neither act has named', count(all, (x) => x.further > 0), all.length, {}),
      ];
    },
  },
  {
    id: 'history', asks: 'Does knowing history help?', owner: 'world', needs: RULES,
    jobs: (s) => [reign(s, 'as-if-rome'), reign(s, BEST)],
    read(n) { const all = n.worlds((s) => [n.reign(s, 'as-if-rome'), n.reign(s, BEST)], ([a, b]) => Math.sign(score(a!) - score(b!))); return [share('A robot that treats this as Rome holds more than one that does not', count(all, (x) => x > 0), all.length, { most: 500 })]; },
  },
  {
    id: 'copies', asks: 'What is an old copy worth?', owner: 'direction', needs: RULES,
    // It costs as much as ten reigns, so one world in four has to do.
    jobs: (s) => [reign(s, BEST), ...(s % 4 === 0 ? [{ what: 'reign', seed: s, player: BEST, rewinds: true } as const] : [])],
    read: (n) => [ratio('Attentive that tries one serious act in six weeks three times, against itself', n.worlds((s) => [n.reign(s, BEST, 'rewinds'), n.reign(s, BEST)], ([a, b]) => [score(a!), score(b!)] as const), {})],
  },
];
