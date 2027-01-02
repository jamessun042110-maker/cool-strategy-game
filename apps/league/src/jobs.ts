/** What one core is asked for: a whole reign and what came of it, or two worlds that differ in one thing. Everything here is plain data. */
import type { Content, Int, PartName } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { byRules, campaign, CHANGES, follow, held, isOver, Look, Memory, ownPower, playerCalled, rewinds, stepOf, takenByForce, twins, Watch, world, wouldComeAgain, yearOf, YEAR, type BredRule, type Change, type Step, type Year } from '@holds/robots';
import { diceOf, whole } from '@holds/whole';

/** `mild`: everybody is the same mild person. `strangers`: nobody is anything to anybody. */
export type People = 'mild' | 'strangers';
/** `rewinds`: opens an old copy whenever it matters. */
export interface ReignJob { what: 'reign'; seed: Int; player: string; people?: People; rewinds?: true }
export interface TwinsJob { what: 'twins'; seed: Int; player: string }
export interface StrangersJob { what: 'strangers'; seed: Int; player: string }
/** A reign written down by role, in case it wins. */
export interface WinnerJob { what: 'winner'; seed: Int; player: string }
/** One list of the breeder in one world. */
export interface TrialJob { what: 'trial'; seed: Int; player: 'bred'; list: BredRule[] }
export type Job = ReignJob | TwinsJob | StrangersJob | WinnerJob | TrialJob;

export interface Reigned {
  /** What stood at each midwinter: the first ten in any case, and the later ones as long as the reign lasted. */
  years: Year[];
  /** On the leader's last day, and how many people would come with them again. */
  end: { day: Int; places: Int; households: Int; again: Int };
  /** Thirty years later. This is the score. */
  after: { places: Int; households: Int };
  /** The most places the leader ever held at one time, and how many there are. */
  most: Int;
  of: Int;
  /** The years in which a place was taken by attacking it. */
  forced: Int[];
  acts: Int;
}
export interface Twinned { pairs: { change: Change | 'nothing'; verb: string; seen: Int; further: Int; counts: boolean }[] }
export interface Won { households: Int; steps: Step[] }
export interface Parted { without: string[]; with: string[] }
export type Told = { job: Job; ms: Int; broken: string[] } & ({ ok: true; reign?: Reigned; twins?: Twinned; strangers?: Parted; winner?: Won; households?: Int } | { ok: false; crash: string });

const knob = (id: string, value: Int): Content => ({ ...content, knobs: content.knobs.map((x) => (x.id === id ? { ...x, value } : x)) });
const strange = knob('mind.relations', 0);
export const kernelFor = (stub: readonly PartName[], people?: People) => whole(people === 'strangers' ? strange : content, people === 'mild' ? [...new Set([...stub, 'mind' as const])] : stub, { silent: true });
/** The same for everybody who plays in this world. Robots know the game, so nobody gets the first night. */
export const worldOf = (seed: Int) => world(seed, { rivals: ([0, 1, 2] as const)[seed % 3]! });

async function reign(job: ReignJob, stub: readonly PartName[], broken: string[]): Promise<Reigned> {
  const k = kernelFor(stub, job.people), who = await playerCalled(job.player), watch = new Watch(), years: Year[] = [], forced: Int[] = [];
  let own = null as ReturnType<typeof ownPower>, year = 1, end: Reigned['end'] | null = null, acts = 0, most = 0;
  const { s } = campaign(k, {
    world: worldOf(job.seed), who, after: 30, ...(job.rewinds ? { second: rewinds(k, job.seed) } : {}),
    each(m) {
      watch.look(m);
      if (m.nth === 0) own = ownPower(m.s);
      const now = Math.floor(m.s.slices.time.now / YEAR) + 1, over = isOver(m.s);
      for (; year < now && (!over || year <= 10); year++) years.push({ ...yearOf(m.s, own), year });
      if (end) return;
      acts = m.nth;
      forced.push(...takenByForce(m.made, own, m.s));
      if (m.nth === 0 || m.made.some((f) => f.kind.startsWith('place.'))) most = Math.max(most, held(m.s, own).places);
      if (over) end = { day: Math.floor(m.s.slices.time.now / 1440), ...bare(held(m.s, own)), again: wouldComeAgain(m.s) };
    },
  });
  watch.whole({ s, nth: acts });
  broken.push(...watch.broken.map((b) => `${b.rule}: day ${b.day}, act ${b.act}: ${b.what}`));
  const last = held(s, own);
  return { years, end: end!, after: bare(last), most, of: last.of, forced, acts };
}
const bare = ({ places, households }: { places: Int; households: Int }): { places: Int; households: Int } => ({ places, households });

/** Two years, twelve acts changed one at a time. */
async function twinned(job: TwinsJob, stub: readonly PartName[]): Promise<Twinned> {
  const k = kernelFor(stub), r = campaign(k, { world: worldOf(job.seed), who: await playerCalled(job.player), days: 720 });
  return { pairs: twins(k, r, 4 * CHANGES.length, diceOf(job.seed ^ 0x7317)).map((x) => ({ change: x.change, verb: x.was.verb, seen: x.seen.length, further: x.further.length, counts: x.counts })) };
}

/** Five years with relations and without, by the same acts at the same times: who left, who broke down, and who made it up with whom. */
async function parted(job: StrangersJob, stub: readonly PartName[]): Promise<Parted> {
  const k = kernelFor(stub), where = worldOf(job.seed), r = campaign(k, { world: where, who: await playerCalled(job.player), days: 5 * 360 });
  const [a, b] = [k, kernelFor(stub, 'strangers')].map((x) => {
    const found = new Set<string>();
    // Who stood beside it, and on which day, is no difference.
    const s = follow(x, r, k, (f) => { if ((f.kind === 'left-service' || f.kind === 'broke-down') && f.by) found.add(`${f.kind} ${f.by}`); });
    for (const [who, all] of Object.entries(s.slices.mind.stances)) for (const { about, injuries } of all) if (injuries.some((i) => i.repairedBy !== null)) found.add(`made up ${who} ${about}`);
    return found;
  });
  return { with: [...a!].filter((x) => !b!.has(x)), without: [...b!].filter((x) => !a!.has(x)) };
}

async function won(job: WinnerJob, stub: readonly PartName[]): Promise<Won> {
  const steps: Step[] = [], mem = new Memory(), dice = diceOf(0);
  const { s } = campaign(kernelFor(stub), { world: worldOf(job.seed), who: await playerCalled(job.player), after: 30, each(m) {
    const step = m.v && m.played ? stepOf(new Look(m.v, dice, mem), m.played.act) : null;
    if (step) steps.push(step);
  } });
  return { households: held(s).households, steps };
}

function tried(job: TrialJob, stub: readonly PartName[]): Int {
  let own = null as ReturnType<typeof ownPower>;
  const { s } = campaign(kernelFor(stub), { world: worldOf(job.seed), who: byRules('bred', () => job.list), after: 30, each(m) { if (m.nth === 0) own = ownPower(m.s); } });
  return held(s, own).households;
}

export const doing = (stub: readonly PartName[]) => async (job: Job): Promise<Told> => {
  const from = performance.now(), broken: string[] = [], end = (): Int => Math.round(performance.now() - from);
  try {
    const told = job.what === 'reign' ? { reign: await reign(job, stub, broken) } : job.what === 'twins' ? { twins: await twinned(job, stub) }
      : job.what === 'winner' ? { winner: await won(job, stub) } : job.what === 'trial' ? { households: tried(job, stub) } : { strangers: await parted(job, stub) };
    return { job, ms: end(), broken, ok: true, ...told };
  } catch (e) {
    return { job, ms: end(), broken, ok: false, crash: e instanceof Error ? (e.stack ?? e.message).split('\n').slice(0, 4).join(' | ') : String(e) };
  }
};
