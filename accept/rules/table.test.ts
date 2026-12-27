/** The nightly table judges everybody else's work, so its own arithmetic and its words are checked by hand here. */
import { describe, expect, it } from 'vitest';
import { canPlay, FIXED, playerCalled, players, campaign, rewinds, world } from '@holds/robots';
import { content } from '@holds/contracts/content';
import { copy, whole } from '@holds/whole';
import { begin, breed } from '../../apps/league/src/breed.ts';
import { Night, QUESTIONS } from '../../apps/league/src/questions.ts';
import { ratio, share, verdict, worst } from '../../apps/league/src/sums.ts';
import { asText, claim, type Row } from '../../apps/league/src/table.ts';
import type { Reigned, Told } from '../../apps/league/src/jobs.ts';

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
    expect(ratio('', [[5, 0]], {}).value).toBeNull();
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
    expect(text).toContain('| Is it so? | 80 % (73.9 % to 85 %, of 200) | at least 65 % | holds | mind |');
    expect(text).toContain('seed 7, idle');
    expect(text).toContain('The breeder rests.');
  });
});

describe('the breeder', () => {
  it('finds a recipe where one exists, and no list grows without end', async () => {
    // A world in which only one rule is worth anything, and every other one costs a little.
    const worth = (list: readonly { when: string; does: string }[]): number => 100 * list.filter((r) => r.does === 'bread' && r.when !== 'always').length - list.length;
    let left = 25;
    const herd = await breed(null, 5, () => --left <= 0, (jobs) => Promise.resolve(jobs.map((job): Told => ({ job, ms: 1, broken: [], ok: true, households: job.what === 'trial' ? 500 + worth(job.list) : 0 }))));
    expect(herd.generation).toBe(25);
    expect(herd.lists).toHaveLength(16);
    expect(Math.max(...herd.lists.map((x) => x.length))).toBeLessThanOrEqual(8);
    expect(worth(herd.best)).toBeGreaterThan(290);
    expect(worth(begin(5).best)).toBeLessThan(worth(herd.best));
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
});
