/** Five days after the first night: six jobs, and who gets them. */
import type { Act, Content, Figure, Kernel, State, View } from '@holds/contracts';
import { steppe } from '@holds/contracts/content';
import { copy, whole } from '@holds/whole';
import { describe, expect, it } from 'vitest';
import { make } from '../src/index.ts';

const SEAT = 'l:blue-lake' as const, THEIRS = 'l:khorkhonag' as const, DAY = 1440;
/** Until World's camp is in the content, these stand for it. */
const camp: [string, 'f' | 'm', number, Figure['home'], Figure['of'], Figure['as']][] = [
  ['mother', 'f', 47, SEAT, 'w:you', 'household'], ['kadan', 'm', 24, SEAT, 'w:you', 'household'], ['yadir', 'm', 28, SEAT, 'w:you', 'household'], ['arslan', 'm', 45, SEAT, 'w:you', 'captain'],
  ['maral', 'f', 38, SEAT, 'w:you', 'household'], ['chagan', 'm', 58, SEAT, 'w:you', 'council'], ['olar', 'm', 34, SEAT, 'w:you', 'household'], ['checheken', 'f', 6, SEAT, 'w:you', 'household'],
  ['esen', 'f', 63, THEIRS, 'w:jadaran', 'household'], ['taki', 'm', 17, THEIRS, 'w:jadaran', 'household'], ['bolad', 'm', 36, THEIRS, 'w:jadaran', 'council'],
  ['hugen', 'm', 57, SEAT, 'w:you', 'household'], ['sokatai', 'f', 49, SEAT, 'w:you', 'household'], ['jarchi', 'm', 44, SEAT, 'w:you', 'household'], ['dorbei', 'm', 52, SEAT, 'w:you', 'household'],
  ['yusuf', 'm', 41, SEAT, 'w:you', 'household'], ['ilugai', 'm', 60, SEAT, 'w:you', 'household'],
];
const people: Figure[] = camp.filter(([id]) => !steppe.figures?.some((f) => f.id === `p:${id}`))
  .map(([id, sex, age, home, of, as]) => ({ id: `p:${id}`, name: id.slice(0, 1).toUpperCase() + id.slice(1), sex, people: 'n:mongol', born: 1190 - age, home, of, as, kin: [], skill: {}, card: {}, tells: [] }));
const real: Content = { ...steppe, figures: [...(steppe.figures ?? []), ...people] };
const k: Kernel = whole(real, [], { instead: { affairs: make! }, watched: true });

class Days {
  s: State;
  constructor(seed = 1) { this.s = k.begin(seed, { first: true, lastNight: [], rivals: 0, you: { name: 'Temur', they: 'he' } }); }
  get v(): View { return k.view(this.s, 'p:you'); }
  get keys(): string[] { return (this.v.answers ?? []).map((a) => `${a.says.key}${a.act.to.length === 1 ? ` ${a.act.to[0]!.slice(2)}` : ''}`); }
  play(a: Act): void {
    const p = k.play(this.s, copy(a)), bad = p.happened.map((id) => p.state.facts[id]).find((f) => f?.kind === 'cannot' && f.by === 'p:you');
    this.s = p.state;
    if (bad) throw new Error(`This cannot be done: ${JSON.stringify(a)}`);
  }
  pick(key: string, to?: string): this {
    const a = (this.v.answers ?? []).find((x) => x.says.key === key && (!to || x.act.to[0] === `p:${to}`));
    if (!a) throw new Error(`No "${key}" among ${this.keys.join(', ')}`);
    this.play(a.act);
    return this;
  }
  wait(): this { this.play({ by: 'p:you', verb: 'wait', to: [], venue: 'hall', at: this.v.can.find((f) => f.verb === 'wait')!.at, before: [], about: null, say: null, give: [], want: [], until: null }); return this; }
  /** Nothing is decided until the morning of the jobs. */
  morning(): this { for (let i = 0; i < 80 && !this.v.answers?.some((a) => a.says.key === 'office.do.give'); i++) this.wait(); return this; }
}

describe('the morning of the jobs', () => {
  it('comes at ten, five days after the first night, one page for each job', () => {
    const n = new Days().morning();
    expect(n.s.slices.time.now - n.s.slices.time.opened!).toBe(5 * DAY + 12 * 60);
    expect(n.v.plainly).toMatchObject({ who: { key: 'office.stores.head' }, means: { key: 'office.means' }, came: null });
    const jobs: string[] = [];
    for (let i = 0; i < 8 && n.v.answers?.some((a) => a.says.key === 'office.do.give'); i++) {
      jobs.push(n.v.plainly!.who!.key);
      const a = n.v.answers.find((x) => x.says.key === 'office.do.give')!, [who] = a.act.to;
      n.play(a.act);
      expect(Object.values(n.s.slices.court.posts).find((p) => p.id === a.act.about)?.who).toBe(who);
    }
    // Somebody who got nothing says so, and then one can go.
    expect(n.keys).toEqual(['night.do.leave.done']);
    expect(n.v.scene).toMatchObject({ kind: 'meeting', said: [{ key: expect.stringMatching(/^office\.passed/) as string }] });
    n.pick('night.do.leave.done');
    expect(n.v.matters.some((m) => m.line.key === 'office.lamp.here')).toBe(false);
    expect(jobs.length).toBeGreaterThan(2);
    expect(new Set(jobs).size).toBe(jobs.length);
  }, 60_000);
  it('can be left and taken up again', () => {
    const n = new Days().morning().pick('office.do.empty').pick('night.do.leave'), m = n.v.matters.find((x) => x.line.key === 'office.lamp.here');
    expect(m).toBeTruthy();
    const f = n.v.can.find((x) => x.verb === 'see' && x.about.includes(m!.about))!;
    n.play({ by: 'p:you', verb: 'see', to: f.to, venue: f.venue, at: f.at, before: [], about: m!.about, say: null, give: [], want: [], until: null });
    expect(n.v.plainly?.who?.key).not.toBe('office.stores.head');
  }, 60_000);
});
