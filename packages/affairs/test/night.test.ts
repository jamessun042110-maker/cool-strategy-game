/** The first night (time-and-trouble.md, section 9), on whatever parts of the game are real. */
import type { Act, FirstNight, Form, View } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { describe, expect, it } from 'vitest';
import { legal } from '../src/night.ts';
import { from, kernel, Reign, YOU } from './reign.ts';

const DAY = 1440, TWO = DAY + 120, DAWN = DAY + 360, all: FirstNight[] = content.firstNight, k = kernel();
const night = (v: View) => v.matters.filter((m) => m.line.key.startsWith('night.'));
const ids = (v: View): string[] => night(v).map((m) => m.line.key.split('.')[1] as string).sort();
const does = (r: Reign, fits: (f: Form) => boolean, more: Partial<Act> = {}) => { const f = r.form(fits); return r.play(from(f, { to: f.to.slice(0, 1), about: f.about[0] ?? null, ...more })); };
/** Opens the door and says a name. */
function told(seed: number): Reign {
  const r = new Reign(k, seed);
  does(r, (f) => f.verb === 'see' && f.at === seatOf(r));
  does(r, (f) => f.verb === 'name' && f.about.includes(YOU), { about: YOU, words: 'Teodra' });
  return r;
}
const seatOf = (r: Reign): string => Object.values(r.s.slices.rivals.powers).find((w) => w.head === YOU)?.seat as string;
const seeds = Array.from({ length: 24 }, (_, i) => i + 1);

describe('the deal of the first night', () => {
  it('has fifteen demands, four of them at dawn, and four from outside', () => {
    expect(all).toHaveLength(15);
    expect(all.filter((n) => n.closes === 'dawn').map((n) => n.id).sort()).toEqual(['chair', 'far-bank', 'lender', 'unpaid']);
    expect(all.filter((n) => n.outside).map((n) => n.id).sort()).toEqual(['far-bank', 'rider-taken', 'ridge-fire', 'sunrise-answer']);
  });
  it('is one of many, and leaves at least six for the next reign', () => {
    const deals = legal(all, []);
    expect(deals).toHaveLength(32);
    for (const d of deals) {
      expect(legal(all, d.map((n) => n.id)).length, d.map((n) => n.id).join()).toBeGreaterThanOrEqual(6);
      // The browser remembers the lines, not the ids.
      expect(legal(all, d.map((n) => n.say)).length).toBe(legal(all, d.map((n) => n.id)).length);
    }
  });
});

describe('the first night', () => {
  it('begins with somebody at the door, and after a name three things wait', () => {
    const seen = new Set<string>();
    for (const seed of seeds) {
      const r = new Reign(k, seed), v = r.view();
      expect(v.woken).toMatchObject({ by: null, news: { key: 'night.door' } });
      expect(v.matters).toEqual([]);
      does(r, (f) => f.verb === 'see' && f.at === seatOf(r));
      expect(r.view().scene).toMatchObject({ kind: 'meeting', venue: 'table' });
      expect((r.view().scene as { said: { key: string }[] }).said.map((l) => l.key.split('#')[0]!.split('.').slice(0, 2).join('.'))).toEqual(['night.frame', 'night.chosen', 'night.name']);
      does(r, (f) => f.verb === 'name' && f.about.includes(YOU), { about: YOU, words: 'Teodra' });
      const w = r.view(), rows = ids(w).map((id) => all.find((n) => n.id === id) as FirstNight);
      expect(w.scene.kind).toBe('map');
      expect(new Set(rows.map((n) => n.hurts)).size, ids(w).join()).toBe(3);
      expect(rows.some((n) => n.outside)).toBe(true);
      expect(night(w).map((m) => m.due?.value).sort()).toEqual([TWO, TWO, DAWN]);
      // Nobody has a part in two of them, and whoever keeps the door has none.
      const who = r.mine.demands.map((d) => d.who);
      expect(new Set([...who, r.s.slices.court.doorkeeper, YOU]).size).toBe(5);
      for (const x of who) expect(r.s.slices.time.bodies[x as `p:${string}`]?.at, `${seed} ${x}`).toMatch(new RegExp(`^${seatOf(r)}`));
      for (const id of ids(w)) seen.add(id);
    }
    expect(seen.size).toBeGreaterThan(7);
  });
  it('does not come twice running', () => {
    for (const seed of seeds.slice(0, 8)) {
      const first = night(told(seed).view()).map((m) => m.line.key), r = new Reign(k, seed, { s: k.begin(seed, { first: false, lastNight: first, rivals: 0 }) });
      expect(Object.values(r.mine.open).filter((a) => first.includes(`${a.kind}.say`))).toEqual([]);
    }
  });
  it('lets the leader be at one of the two that close at 02:00, and the other goes on without them', () => {
    for (const seed of seeds.slice(0, 8)) {
      const r = told(seed), [here, there] = night(r.view()).filter((m) => m.due?.value === TWO), go = (m: typeof here) => (f: Form) => f.verb === 'see' && f.at === m?.at && f.about.includes(m?.about as `f:${string}`);
      const f = r.form(go(here));
      expect(f.costs).toBe(TWO - r.now);
      does(r, go(here), { about: here?.about ?? null });
      expect(r.view().scene).toMatchObject({ kind: 'meeting', venue: 'hall' });
      r.until(1, () => r.now >= TWO);
      r.play({ by: YOU, verb: 'wait', to: [], venue: 'hall', at: seatOf(r) as `l:${string}`, before: [], about: null, say: null, give: [], want: [], until: TWO });
      const met = r.all('met').flatMap((x) => x.cause);
      expect(met).toContain(here?.about);
      expect(met).not.toContain(there?.about);
      expect(r.mine.demands.find((d) => d.id === there?.about)?.state).toMatch(/past|sent/);
    }
  });
  it('brings somebody at dawn, whatever has happened, and counts who stands behind whom', () => {
    for (const seed of seeds.slice(0, 8)) {
      const r = told(seed), dawn = r.mine.demands.find((d) => d.closes > DAWN);
      while (r.now < DAWN) r.play({ by: YOU, verb: 'wait', to: [], venue: 'hall', at: seatOf(r) as `l:${string}`, before: [], about: null, say: null, give: [], want: [], until: DAWN });
      expect(r.now).toBe(DAWN);
      expect(r.mine.meeting).toMatchObject({ who: [dawn?.who], venue: 'hall' });
      expect(r.mine.meeting?.behind?.find((b) => b.of === dawn?.who)?.men).toBeGreaterThan(9);
      expect(r.mine.meeting?.behind?.filter((b) => b.of === YOU).map((b) => b.men)).toEqual([1]);
    }
  });
});

describe('the first letter', () => {
  it('comes between the fourth and the twentieth day, and in the very first reign the doorkeeper keeps it for a week or two', () => {
    let [came, kept] = [0, 0];
    for (let seed = 1; seed <= 12; seed++) {
      const r = new Reign(k, seed, { first: true }), a = Object.values(r.mine.open).find((x) => x.id.startsWith('a:0.'));
      if (!a) continue;
      r.until(45);
      const f = r.all('asked').find((x) => x.by === a.of && x.act?.venue === 'letter' && x.act.to.includes(YOU)), late = r.all('told-late').find((x) => x.data.news === f?.id);
      if (!f) continue;
      came++;
      expect([f.at >= 4 * DAY, f.at <= 21 * DAY], `world ${seed}`).toEqual([true, true]);
      if (late && late.data.heldFor >= 6 * DAY && late.data.heldFor <= 12 * DAY) kept++;
      if (late) expect((r.mine.demands.find((d) => d.id === f.id)?.closes ?? 0) - late.at, `world ${seed}`).toBeGreaterThanOrEqual(3 * DAY);
    }
    // Here one ruler alone could write, and some of those who keep the door would never keep a word of theirs back.
    expect([came > 8, kept * 3 >= came * 2]).toEqual([true, true]);
  }, 30_000);
});
