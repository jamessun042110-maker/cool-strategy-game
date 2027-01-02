/** The nightly table judges everybody else's work, so its own arithmetic and its words are checked by hand here. */
import { describe, expect, it } from 'vitest';
import { canPlay, FIXED, playerCalled, players, campaign, rewinds, world, type Reign } from '@holds/robots';
import { content } from '@holds/contracts/content';
import { copy, diceOf, PARTS, whole } from '@holds/whole';
import { begin, breed, duel, FAR } from '../src/breed.ts';
import { Words } from '../src/crowd.ts';
import { againstTheBest, Night, QUESTIONS } from '../src/questions.ts';
import { BEYOND, ratio, share, shareIn, verdict, worst } from '../src/sums.ts';
import { asText, claim, telling, type Row } from '../src/table.ts';
import { doing, type Job, type Reigned, type Told } from '../src/jobs.ts';

const reigned = (households: number, more: Partial<Reigned> = {}): Reigned => ({
  years: [], end: { day: 7000, places: 1, households, again: 0 }, after: { places: 1, households }, most: 1, of: 48, forced: [], acts: 1, ...more,
});
const told = (seed: number, player: string, reign: Reigned): Told => ({ job: { what: 'reign', seed, player }, ms: 1, broken: [], ok: true, reign });

describe('the arithmetic of the table', () => {
  it('gives the interval that the books give', () => {
    // Wilson, 95 per cent, 8 of 10 and 0 of 20: worked out by hand.
    expect(share('', 8, 10, {})).toMatchObject({ value: 800, low: 490, high: 943 });
    expect(share('', 0, 20, {})).toMatchObject({ value: 0, low: 0, high: 161 });
  });
  it('says yes or no only when the whole interval does', () => {
    expect(verdict(share('', 160, 200, { least: 650 }))).toBe('holds');
    expect(verdict(share('', 100, 200, { least: 650 }))).toBe('does not hold');
    expect(verdict(share('', 130, 200, { least: 650 }))).toBe('too close to say');
    expect(verdict(share('', 19, 19, { least: 650 }))).toBe('too few to say');
    expect(verdict(share('', 0, 0, { least: 650 }))).toBe('too few to say');
    expect(worst([share('', 160, 200, { least: 650 }), share('', 160, 200, { most: 650 })])).toBe('does not hold');
  });
  it('divides sums and not worlds, and is surer with more of them', () => {
    const few = ratio('', Array.from({ length: 20 }, (_, i) => [100 + 40 * (i % 2), 100] as const), { most: 1100 }), many = ratio('', Array.from({ length: 400 }, (_, i) => [100 + 40 * (i % 2), 100] as const), { most: 1100 });
    expect(few.value).toBe(1200);
    expect(many.high - many.low).toBeLessThan(few.high - few.low);
    expect(verdict(many)).toBe('does not hold');
  });
  it('has an answer for something against nothing, and none for two that are both below it', () => {
    const all = (a: number, b: number) => ratio('', Array.from({ length: 200 }, () => [a, b] as const), { most: 1100 });
    expect([all(5000, 0).value, verdict(all(5000, 0))]).toEqual([BEYOND, 'does not hold']);
    expect([all(0, 0).value, verdict(all(0, 0))]).toEqual([1000, 'holds']);
    expect([all(-5, 100).value, verdict(all(-5, 100))]).toEqual([-50, 'holds']);
    expect([all(-5, -10).value, verdict(all(-5, -10))]).toEqual([null, 'too few to say']);
  });
  it('counts worlds, however often something is counted in one', () => {
    // Two reigns with twelve pairs each prove nothing, and forty of them less than 480 reigns if the pairs of one reign go together.
    expect(verdict(shareIn('', [[12, 12], [12, 12]], { least: 700 }))).toBe('too few to say');
    const together = shareIn('', Array.from({ length: 40 }, (_, i) => [i % 2 === 0 ? 12 : 0, 12] as const), {}), apart = shareIn('', Array.from({ length: 40 }, (_, i) => [5 + 2 * (i % 2), 12] as const), {});
    expect([together.value, together.of, together.counted]).toEqual([500, 40, 480]);
    expect(together).toMatchObject({ low: share('', 20, 40, {}).low, high: share('', 20, 40, {}).high });
    expect(apart.high - apart.low).toBeLessThan((together.high - together.low) / 3);
    expect(shareIn('', Array.from({ length: 40 }, () => [1, 1] as const), {})).toMatchObject({ low: share('', 40, 40, {}).low, high: 1000 });
  });
  it('takes once for enough where the plan says once', () => {
    expect(verdict(shareIn('', [[0, 10], ...Array.from({ length: 300 }, () => [0, 10] as const), [1, 10]], { once: true }))).toBe('holds');
    expect(verdict(shareIn('', Array.from({ length: 300 }, () => [0, 10] as const), { once: true }))).toBe('too few to say');
  });
});

describe('the questions', () => {
  it('are the thirteen of the plan and the worth of an old copy, and each has an owner and players', () => {
    expect(QUESTIONS.map((q) => q.id)).toEqual(['recipe', 'breeder', 'habits', 'busywork', 'map', 'conquest', 'force', 'ways', 'memorising', 'people', 'relations', 'choices', 'history', 'copies']);
    for (const q of QUESTIONS) { expect(q.owner).toMatch(/^[a-z]+$/); expect(q.jobs(1).length, q.id).toBeGreaterThan(0); expect(() => q.read(new Night([]))).not.toThrow(); }
  });
  it('find a recipe where there is one', () => {
    const night = (best: (seed: number) => string): Night => new Night(Array.from({ length: 60 }, (_, seed) => [told(seed, 'attentive', reigned(500)), ...FIXED.map((p) => told(seed, p, reigned(p === best(seed) ? 900 : 100)))]).flat());
    const recipe = QUESTIONS[0]!;
    expect(worst(recipe.read(night(() => 'digs-in')))).toBe('does not hold');
    expect(worst(recipe.read(night((seed) => FIXED[seed % FIXED.length]!)))).toBe('holds');
  });
  it('take for the best whoever beats Attentive most often, and not whoever had one lucky world or stayed away from the poor ones', () => {
    const night = Array.from({ length: 200 }, (_, seed) => [
      told(seed, 'attentive', reigned(500)), told(seed, 'hoards-grain', reigned(seed % 4 === 0 ? 10_000 : 0)), told(seed, 'digs-in', reigned(600)), ...(seed === 0 ? [told(seed, 'idle', reigned(20_000))] : []),
    ]).flat();
    expect(againstTheBest(new Night(night))).toEqual({ best: ['digs-in'], won: 0, of: 200 });
  });
  it('do not pick the best in the worlds it is judged in', () => {
    // Twenty-four who are all beaten in 70 of 100 worlds by nothing but luck. Picked and judged in the same worlds, the luckiest looks better than that.
    const dice = diceOf(3), seen = Array.from({ length: 30 }, (_, night) => {
      const { won, of } = againstTheBest(new Night(Array.from({ length: 60 }, (_x, seed) => [told(seed, 'attentive', reigned(500)), ...FIXED.map((p) => told(seed, p, reigned(dice.int(0, 99, String(night), String(seed), p) < 70 ? 100 : 900)))]).flat()));
      return won / of;
    });
    expect(Math.abs(seen.reduce((a, b) => a + b, 0) / seen.length - 0.7)).toBeLessThan(0.03);
  });
  it('ask of year ten also those who died before it, and add no habit that is none', () => {
    const years = (n: number) => Array.from({ length: 10 }, (_, i) => ({ year: i + 1, places: 1, households: i < 4 ? 900 : n, grain: 0, silver: 0 }));
    const night = new Night(Array.from({ length: 60 }, (_, seed) => [told(seed, 'attentive', reigned(0, { years: years(0), forced: [2], end: { day: 1300, places: 3, households: 900, again: 0 } })), told(seed, 'attentive/peaceful', reigned(800, { years: years(800) }))]).flat());
    expect(QUESTIONS.find((q) => q.id === 'conquest')!.read(night)[0]!.value).toBe(0);
    expect(QUESTIONS.find((q) => q.id === 'habits')!.jobs(1).map((j) => j.player)).not.toContain('attentive+starts-nothing');
  });
  it('get every midwinter up to the tenth, whenever the leader dies, and the most that was held on any day', async () => {
    const t = await doing(PARTS)({ what: 'reign', seed: 1, player: 'attacks-the-weakest' });
    if (!t.ok || !t.reign) throw new Error('It did not reign.');
    expect(t.reign.years.map((y) => y.year)).toEqual(t.reign.years.map((_, i) => i + 1));
    expect(t.reign.years.length).toBeGreaterThanOrEqual(Math.max(10, Math.floor(t.reign.end.day / 360)));
    expect(t.reign.most).toBeGreaterThanOrEqual(Math.max(...t.reign.years.slice(0, Math.floor(t.reign.end.day / 360)).map((y) => y.places)));
  }, 60_000);
  it('leave out a world in which somebody is missing', () => {
    const n = new Night([told(1, 'attentive', reigned(5)), told(2, 'attentive', reigned(5)), told(2, 'idle', reigned(3))]);
    expect(n.worlds((s) => [n.reign(s, 'attentive'), n.reign(s, 'idle')], () => 1)).toHaveLength(1);
  });
});

describe('the page', () => {
  const row: Row = { id: 'x', asks: 'Is it so?', owner: 'mind', stubs: [], missing: [], findings: [share('It is so', 160, 200, { least: 650 })] };
  it('never gives a verdict on stand-ins, or on nobody', () => {
    expect(claim(row)).toBe('holds');
    expect(claim({ ...row, stubs: ['war'] })).toBe('not yet: war is a stand-in');
    expect(claim({ ...row, missing: ['attentive'] })).toBe('not yet: nobody plays attentive');
    expect(claim({ ...row, findings: [share('It is so', 160, 200, {})] })).toBe('no target, only to know');
  });
  it('names question, number, target, verdict and owner in one line', () => {
    const text = asText({ date: '2026-12-27', first: 7, worlds: 200, played: 400, minutes: 3, note: ['The breeder rests.'], rows: [row], crashed: [], broken: [{ job: { what: 'reign', seed: 7, player: 'idle' }, broken: ['the dead do nothing: day 3'] }] });
    expect(text).toContain('| Is it so? | 80 % (73.9 % to 85 %, 200 worlds) | at least 65 % | holds | mind |');
    expect(text).toContain('seed 7, idle');
    expect(text).toContain('The breeder rests.');
  });
  it('shows the number that its verdict comes from', () => {
    const helps = share('digs-in helps', 120, 200, { most: 650 }), never = share('idle helps', 2, 200, { most: 650 }), hurts = share('it hurts', 80, 200, { least: 200 });
    expect(telling({ ...row, findings: [never, hurts, helps] })).toBe(helps);
    expect(telling({ ...row, findings: [never, hurts] })).toBe(hurts);
  });
});

describe('the breeder', () => {
  it('finds a recipe where one exists, and no list grows without end', async () => {
    // A world in which only one rule is worth anything, and every other one costs a little.
    const worth = (list: readonly { when: string; does: string }[]): number => 100 * list.filter((r) => r.does === 'bread' && r.when !== 'always').length - list.length;
    let left = 25;
    const met: number[] = [], play = (jobs: Job[]) => { met.push(...new Set(jobs.map((j) => j.seed))); return Promise.resolve(jobs.map((job): Told => (job.what === 'trial' ? { job, ms: 1, broken: [], ok: true, households: 500 + worth(job.list) } : { job, ms: 1, broken: [], ok: true, reign: reigned(700) }))); };
    const herd = await breed(null, 5, () => --left <= 0, play);
    expect(herd.generation).toBe(25);
    expect(herd.lists).toHaveLength(16);
    expect(Math.max(...herd.lists.map((x) => x.rules.length))).toBeLessThanOrEqual(8);
    expect(worth(herd.best)).toBeGreaterThan(290);
    expect(worth(begin(5).best)).toBeLessThan(worth(herd.best));
    // No world twice, not in another night either, and none that the table could ever reach.
    left = 3;
    await breed(herd, 5, () => --left <= 0, play);
    expect(new Set(met).size).toBe(met.length);
    expect(Math.min(...met)).toBeGreaterThanOrEqual(FAR);
  });
  it('prefers what wins a little everywhere to what wins a great deal now and then', async () => {
    expect(duel(700, 500)).toBeGreaterThan(1);
    expect(duel(6000, 500) + 3 * duel(0, 500)).toBeLessThan(0);
    let sure = 0;
    for (let seed = 1; seed <= 20; seed++) {
      let left = 30;
      const herd = await breed(null, seed, () => --left <= 0, (jobs) => Promise.resolve(jobs.map((job): Told => {
        const has = (does: string): boolean => job.what === 'trial' && job.list.some((r) => r.does === does);
        return job.what === 'trial' ? { job, ms: 1, broken: [], ok: true, households: has('force') ? (job.seed % 4 === 0 ? 6000 : 0) : has('bread') ? 700 : 400 } : { job, ms: 1, broken: [], ok: true, reign: reigned(500) };
      })), () => left <= -8);
      if (herd.best.some((r) => r.does === 'bread') && !herd.best.some((r) => r.does === 'force')) sure++;
    }
    expect(sure).toBeGreaterThanOrEqual(18);
  });
});

describe('somebody who opens old copies', () => {
  it('takes back only serious acts, seldom, and every act played is still a legal one', async () => {
    const k = whole(content), who = await playerCalled('attacks-the-weakest'), where = world(7), second = rewinds(k, 7, 30, 20);
    let asked = 0, changed = 0;
    const { s, acts } = campaign(k, { world: where, who, days: 240, second(state, v, act) { const other = second(state, v, act); asked++; if (other !== act) { changed++; expect(['wait', 'see', 'ask']).not.toContain(act.verb); } return other; } });
    expect(asked).toBe(acts.length);
    expect(changed).toBeLessThanOrEqual(8);
    let again = k.begin(where.seed, where.setup);
    for (const act of acts) again = k.play(again, copy(act)).state;
    expect(k.hash(again)).toBe(k.hash(s));
  }, 30_000);
});

describe('the players it asks for', () => {
  it('can be put together from two', async () => {
    const ids = (await players()).map((p) => p.id);
    expect(FIXED.filter((p) => !ids.includes(p))).toEqual([]);
    expect(canPlay('digs-in+asks-alone', ids)).toBe(true);
    expect(canPlay('digs-in/peaceful', ids)).toBe(true);
    expect(canPlay('digs-in/loud', ids)).toBe(false);
    await expect(playerCalled('nobody')).rejects.toThrow('No player');
    const k = whole(content), aims = async (id: string): Promise<(string | undefined)[]> => campaign(k, { world: world(7), who: await playerCalled(id), days: 120 }).acts.map((a) => a.say?.aim);
    expect(await aims('digs-in')).toContain('take');
    expect(await aims('digs-in/peaceful')).not.toContain('take');
    const both = campaign(k, { world: world(7), who: await playerCalled('digs-in+asks-alone'), days: 120 }).acts;
    expect(both.some((a) => a.say?.aim === 'take') && both.filter((a) => a.verb === 'ask').length > 10).toBe(true);
  }, 30_000);
  it('rest every second week where they are to do half, and leave undone what a lent habit forbids', async () => {
    const k = whole(content), reign = async (id: string) => campaign(k, { world: world(2), who: await playerCalled(id), days: 540 });
    const [busy, half, hoards] = await Promise.all(['attentive/busy', 'attentive/half', 'attentive+hoards-grain'].map(reign));
    const inWeek = (r: Reign, odd: 0 | 1): number => r.acts.filter((a, i) => (a.venue === 'letter' || (a.verb === 'see' && a.venue === 'table')) && Math.floor(r.at[i]! / 10_080) % 2 === odd).length;
    expect(inWeek(busy!, 1)).toBeGreaterThan(8);
    expect(inWeek(half!, 0)).toBeGreaterThan(8);
    expect(inWeek(half!, 1)).toBe(0);
    expect(hoards!.acts.filter((a) => a.verb === 'share' || a.give.some((g) => g.what === 's:grain'))).toEqual([]);
  }, 60_000);
});

describe('the words of a command', () => {
  it('are known ones, so that a wrong one does not begin a whole night', () => {
    expect(new Words(['--minutes=3', '--stub=war', 'a.json']).only('minutes', 'stub').number('minutes', 1)).toBe(3);
    expect(() => new Words(['--help']).only('minutes')).toThrow('--minutes=');
    expect(() => new Words(['--minute=3']).only('minutes')).toThrow('--minute=3');
  });
});
