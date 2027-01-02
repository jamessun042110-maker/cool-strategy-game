/** The matters of the khan's camp, from the moment somebody brings one until it is said back to the leader a year later. */
import type { Act, Content, Fact, Figure, Kernel, State, View } from '@holds/contracts';
import { steppe } from '@holds/contracts/content';
import { copy, whole } from '@holds/whole';
import { describe, expect, it } from 'vitest';
import { castOf, casesOf, customOf } from '../src/camp/book.ts';
import { HABITS, MATTERS } from '../src/camp/table.ts';
import { arises } from '../src/camp/talk.ts';
import { make } from '../src/index.ts';
import type { C } from '../src/look.ts';
import { out } from '../src/out.ts';

const SEAT = 'l:blue-lake' as const, THEIRS = 'l:khorkhonag' as const, DAY = 1440;
/** Until World's camp is in the content, these stand for it. */
const camp: [string, 'f' | 'm', number, Figure['home'], Figure['of'], Figure['as']][] = [
  ['mother', 'f', 47, SEAT, 'w:you', 'household'], ['arslan', 'm', 45, SEAT, 'w:you', 'captain'], ['maral', 'f', 38, SEAT, 'w:you', 'household'], ['chagan', 'm', 58, SEAT, 'w:you', 'council'],
  ['dorbei', 'm', 52, SEAT, 'w:you', 'household'], ['uruk', 'f', 29, SEAT, 'w:you', 'household'], ['nekun', 'm', 50, SEAT, 'w:you', 'council'], ['mulke', 'm', 22, SEAT, 'w:you', 'household'],
  ['oldakar', 'm', 55, THEIRS, 'w:jadaran', 'household'], ['sokatai', 'f', 49, SEAT, 'w:you', 'household'],
];
const people: Figure[] = camp.filter(([id]) => !steppe.figures?.some((f) => f.id === `p:${id}`))
  .map(([id, sex, age, home, of, as]) => ({ id: `p:${id}`, name: id.slice(0, 1).toUpperCase() + id.slice(1), sex, people: 'n:mongol', born: 1190 - age, home, of, as, kin: [], skill: {}, card: {}, tells: [] }));
const real: Content = { ...steppe, figures: [...(steppe.figures ?? []), ...people] }, worded = real.lines.some((l) => l.key === 'camp.iron.opens');

/** Brings one matter at a given hour, and no other. */
let bring: { id: string; at: number } | null = null, seen: C | null = null;
const k: Kernel = whole(real, [], { instead: { affairs: (kit) => {
  const part = make!(kit), { system } = part;
  return { ...part, system: { ...system, due(d, c) {
    seen = c;
    if (d.what !== 'camp.look') return system.due(d, c);
    const o = out(), m = bring && MATTERS.find((x) => x.id === bring!.id), R = m && castOf(m, c);
    if (m && R) { bring = null; arises(m, R, c, o); }
    o.dues.push({ at: c.s.slices.time.now + DAY, to: 'affairs', what: 'camp.look', data: null });
    return { mine: c.mine, ...o };
  } } };
} }, watched: true });

class Camp {
  s: State;
  constructor(id: string | null, seed = 1) { bring = id === null ? null : { id, at: 0 }; this.s = k.begin(seed, { first: false, lastNight: [], rivals: 0, you: { name: 'Temur', they: 'he' } }); if (id !== null) this.until((v) => v.matters.some((m) => m.line.key === `camp.${id}.opens`)); }
  get v(): View { return k.view(this.s, 'p:you'); }
  get keys(): string[] { return (this.v.answers ?? []).map((a) => a.says.key.replace('camp.', '')); }
  get said(): string[] { const { scene } = this.v; return scene.kind === 'meeting' ? scene.said.map((l) => l.key.replace('camp.', '')) : []; }
  /** Everything of a matter that the leader has heard, in the order in which it came. */
  get heard(): string[] { return (this.s.slices.court.heard['p:you'] ?? []).map((h) => this.s.facts[h.fact]).filter((f): f is Extract<Fact, { kind: 'sign' }> => f?.kind === 'sign' && f.data.line.startsWith('camp.')).map((f) => f.data.line.replace('camp.', '')); }
  play(a: Act): void {
    const p = k.play(this.s, copy(a)), bad = p.happened.map((id) => p.state.facts[id]).find((f) => f?.kind === 'cannot' && f.by === 'p:you');
    this.s = p.state;
    if (bad) throw new Error(`This cannot be done: ${JSON.stringify(a)}`);
  }
  wait(until: number | null = null): this { this.play({ by: 'p:you', verb: 'wait', to: [], venue: 'hall', at: this.v.can.find((f) => f.verb === 'wait')!.at, before: [], about: null, say: null, give: [], want: [], until }); return this; }
  until(that: (v: View) => boolean, days = 60): this {
    const end = this.s.slices.time.now + days * DAY;
    while (!that(this.v) && this.s.slices.time.now < end) this.wait(Math.min(end, this.s.slices.time.now + DAY));
    expect(that(this.v)).toBe(true);
    return this;
  }
  hear(): this { const f = this.v.matters.find((m) => m.line.key.startsWith('camp.'))!, form = this.v.can.find((x) => x.verb === 'see' && x.about.includes(f.about) && x.venue === 'hall' && x.to.length === 2)!; this.play({ by: 'p:you', verb: 'see', to: form.to, venue: 'hall', at: form.at, before: [], about: f.about, say: null, give: [], want: [], until: null }); return this; }
  pick(key: string, n = 0): this {
    const a = (this.v.answers ?? []).filter((x) => x.says.key === `camp.${key}`)[n];
    if (!a) throw new Error(`No "${key}" among ${this.keys.join(', ')}`);
    this.play(a.act);
    return this;
  }
}

describe('the table of matters', () => {
  it('has four answers for each that differ, and no habit that only one matter knows', () => {
    for (const m of MATTERS) {
      expect(m.answers.map((a) => a.id), m.id).toHaveLength(4);
      expect(new Set(m.answers.map((a) => a.want.join()))).toHaveLength(4);
    }
    for (const h of HABITS) expect(MATTERS.filter((m) => m.answers.some((a) => a.habit === h)).length, h).toBeGreaterThan(2);
  });
});

describe('the smith who keeps iron back', () => {
  it('is heard, looked into, decided, and comes back three times', () => {
    const n = new Camp('iron').hear();
    expect(n.said).toEqual(['iron.one', 'iron.other']);
    expect(n.keys).toEqual([...['arrows', 'tools', 'buy', 'collect'].map((x) => `iron.do.${x}`), 'iron.look.1', 'iron.look.2', 'iron.look.3', 'do.aside', 'do.aside', 'do.leave']);
    n.pick('iron.look.1');
    // What has been said before stays on the table.
    expect(n.said).toEqual(['iron.one', 'iron.other', 'iron.seen.1']);
    n.pick('do.aside');
    expect([n.said, n.keys]).toEqual([['iron.alone.one'], ['ask.enough', 'do.back', 'do.leave']]);
    n.pick('ask.enough').pick('do.back').pick('iron.do.tools');
    expect(n.v.matters.some((m) => m.line.key.startsWith('camp.'))).toBe(false);
    n.until(() => n.heard.includes('iron.do.tools.month'), 40);
    expect(n.heard.slice(-2)).toEqual(['iron.do.tools.evening', 'iron.do.tools.month']);
  }, 60_000);
  it('lets whoever has asked both find what is enough for both', () => {
    const n = new Camp('iron').hear().pick('do.aside', 0).pick('ask.enough').pick('do.back');
    expect(n.keys).not.toContain('do.enough');
    n.pick('do.aside').pick('ask.enough').pick('do.back');
    expect(n.keys).toContain('do.enough');
    n.pick('do.enough');
    expect(casesOf({ ...seen!, mine: n.s.slices.affairs, s: n.s } as C)[0]!.a.signs).toContain('ruled=enough');
  }, 60_000);
  it('is settled by the captain if the leader says nothing', () => {
    const n = new Camp('iron');
    n.until(() => n.heard.includes('iron.left.month'), 60);
    expect(n.heard).toEqual(['iron.opens', 'iron.left', 'iron.left.month']);
  }, 60_000);
});

describe('the clan that comes over at night', () => {
  it('rides here first, and then waits three days for a word', () => {
    const n = new Camp('over'), at = n.s.slices.time.now;
    expect(n.s.slices.time.bodies['p:oldakar']?.at).toBe(SEAT);
    expect(n.v.matters.find((m) => m.line.key === 'camp.over.opens')?.due?.value).toBeLessThanOrEqual(at + 3 * DAY);
    n.hear().pick('over.look.2').pick('over.do.oath');
    n.until(() => n.heard.includes('over.do.oath.evening'), 2);
    expect(n.s.slices.time.bodies['p:oldakar']?.at).toBe(SEAT);
  }, 60_000);
  it('rides back if it is sent away', () => {
    const n = new Camp('over').hear().pick('over.do.back');
    n.until(() => n.s.slices.time.bodies['p:oldakar']?.at === THEIRS, 30);
  }, 60_000);
});

describe('walking in', () => {
  it('shows what can be seen there, and what waits for a word of somebody who belongs there', () => {
    const n = new Camp('iron'), { city } = n.s.slices.land, c = Object.values(city?.crafts ?? {}).find((x) => x.at === SEAT && x.kind === 'smiths')!;
    const f = n.v.can.find((x) => x.verb === 'see' && x.at === c.spot)!;
    expect(f.to.length).toBeGreaterThan(0);
    n.play({ by: 'p:you', verb: 'see', to: [f.to[0]!], venue: f.venue, at: f.at, before: [], about: null, say: null, give: [], want: [], until: null });
    const { scene } = n.v, visit = scene.kind === 'meeting' ? scene.visit : undefined, sides = casesOf({ ...seen!, mine: n.s.slices.affairs, s: n.s } as C)[0]!.R;
    expect(visit?.what).toBe(c.id);
    expect(visit?.signs.length).toBeGreaterThan(1);
    expect(visit?.matters.map((m) => m.otherwise.key)).toEqual(Object.values(sides).includes(f.to[0]!) ? ['camp.iron.nothing'] : []);
  }, 60_000);
});
