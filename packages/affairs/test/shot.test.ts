/** The night of 1190 (opening.md, section 2), on the real map, with the camp's people by name. */
import type { Act, Content, Figure, Kernel, State, View } from '@holds/contracts';
import { steppe } from '@holds/contracts/content';
import { copy, diceOf, whole } from '@holds/whole';
import { describe, expect, it } from 'vitest';
import { make } from '../src/index.ts';

const SEAT = 'l:blue-lake' as const, THEIRS = 'l:khorkhonag' as const;
/** Until World's camp is in the content, these stand for it. */
const camp: [string, 'f' | 'm', number, Figure['home'], Figure['of'], Figure['as']][] = [
  ['mother', 'f', 47, SEAT, 'w:you', 'household'], ['kadan', 'm', 24, SEAT, 'w:you', 'household'], ['yadir', 'm', 28, SEAT, 'w:you', 'household'], ['arslan', 'm', 45, SEAT, 'w:you', 'captain'],
  ['maral', 'f', 38, SEAT, 'w:you', 'household'], ['chagan', 'm', 58, SEAT, 'w:you', 'council'], ['olar', 'm', 34, SEAT, 'w:you', 'household'], ['checheken', 'f', 6, SEAT, 'w:you', 'household'],
  ['esen', 'f', 63, THEIRS, 'w:jadaran', 'household'], ['taki', 'm', 17, THEIRS, 'w:jadaran', 'household'], ['bolad', 'm', 36, THEIRS, 'w:jadaran', 'council'],
];
const people: Figure[] = camp.filter(([id]) => !steppe.figures?.some((f) => f.id === `p:${id}`))
  .map(([id, sex, age, home, of, as]) => ({ id: `p:${id}`, name: id.slice(0, 1).toUpperCase() + id.slice(1), sex, people: 'n:mongol', born: 1190 - age, home, of, as, kin: [], skill: {}, card: {}, tells: [] }));
const real: Content = { ...steppe, figures: [...(steppe.figures ?? []), ...people] }, worded = real.lines.some((l) => l.key === 'night.door.who');
const k: Kernel = whole(real, [], { instead: { affairs: make! }, watched: true });

class Night {
  s: State; path: string[] = [];
  constructor(seed = 1) { this.s = k.begin(seed, { first: true, lastNight: [], rivals: 0, you: { name: 'Temur', they: 'he' } }); }
  get v(): View { return k.view(this.s, 'p:you'); }
  get hour(): number { return this.s.slices.time.now - this.s.slices.time.opened!; }
  get keys(): string[] { return (this.v.answers ?? []).map((a) => a.says.key.replace('night.', '')); }
  get said(): string[] { const { scene } = this.v; return scene.kind === 'meeting' ? scene.said.map((l) => l.key.replace('night.', '')) : []; }
  get came(): string | undefined { return this.v.plainly?.came?.key.replace('night.', ''); }
  play(a: Act): void {
    const p = k.play(this.s, copy(a)), bad = p.happened.map((id) => p.state.facts[id]).find((f) => f?.kind === 'cannot' && f.by === 'p:you');
    this.s = p.state;
    if (bad) throw new Error(`${this.path.join(' > ')}: this cannot be done.`);
  }
  /** One button, by its key and, if several look the same, by whom it is about. */
  pick(key: string, to?: string): this {
    const a = (this.v.answers ?? []).find((x) => x.says.key === `night.${key}` && (!to || x.act.to[0] === `p:${to}`));
    if (!a) throw new Error(`No "${key}" among ${this.keys.join(', ')}`);
    this.path.push(key);
    this.play(a.act);
    return this;
  }
  wait(): this { this.play({ by: 'p:you', verb: 'wait', to: [], venue: 'hall', at: this.v.can.find((f) => f.verb === 'wait')!.at, before: [], about: null, say: null, give: [], want: [], until: null }); return this; }
}
const TEN = ['go.herder', 'go.families', 'send.herder', 'send.families', 'send.riders', 'stay'].map((x) => `do.${x}`);

describe('ten at night', () => {
  it('tells three things at once, and everything one can do about them', () => {
    const n = new Night();
    expect(n.v.matters.map((m) => m.line.key)).toEqual(['herder', 'families', 'riders'].map((x) => `night.shot.${x}.say`));
    expect(n.v.woken?.news.key).toBe('night.door');
    expect(n.v.plainly).toMatchObject({ who: { key: 'night.door.who' }, means: { key: 'night.evening' }, came: null });
    expect(n.keys).toEqual([...TEN, ...['herder', 'chief', 'captain', 'cousin', 'other'].map((x) => `ask.lamp.${x}`)]);
  });
  it('lets the leader go to one thing and send somebody to another', () => {
    const n = new Night().pick('do.send.families');
    expect([n.came, n.hour]).toEqual(['sent.families', 5]);
    expect(n.keys.slice(0, 2)).toEqual(['do.go.herder', 'do.stay']);
    n.pick('do.go.herder');
    expect(n.said).toEqual(['shot.herder.here.chief']);
  });
});

describe('two at night and dawn', () => {
  it('goes on without the leader where nobody was', () => {
    const n = new Night().pick('do.stay');
    expect(n.hour).toBe(240);
    expect([n.v.woken?.news.key, n.came]).toEqual(['night.shot.herder.left', 'shot.herder.left.why']);
    expect(n.keys).toEqual(['mother', 'brother', 'friend', 'chief'].map((x) => `do.talk.${x}`).concat('do.sleep'));
    n.pick('do.sleep');
    expect([n.hour, ...n.said]).toEqual([480, 'shot.riders.here.cousin.theirs']);
    // Nobody stands beside a leader who has asked nobody.
    expect(n.v.scene).toMatchObject({ behind: [{ of: 'p:bolad', men: { value: 40 } }] });
  });
  it('gives away whom the leader gives away, and a child asks for him in the afternoon', () => {
    const n = new Night().pick('do.go.herder').pick('shot.herder.do.give');
    expect(n.came).toBe('shot.herder.came.give.yes');
    n.pick('do.leave.done').pick('do.sleep');
    expect(n.said).toEqual(['shot.riders.here.cousin.theirs.given']);
    n.pick('shot.riders.do.give.theirs').pick('do.leave.done');
    expect(n.said).toEqual(['promised.head', 'promised.none', 'asked']);
    n.pick('came-for.hunger').pick('do.leave.done').wait();
    expect([n.hour, ...n.said]).toEqual([960, 'shot.families.after.away']);
  });
  it('says every promise of the night once more before it asks what the leader wants', () => {
    const n = new Night().pick('do.go.herder').pick('ask.alone', 'chagan').pick('shot.herder.do.secret').pick('ask.back').pick('ask.alone', 'olar').pick('shot.herder.do.protect').pick('ask.back').pick('do.leave.done');
    n.pick('do.talk.chief').pick('late.chief.do.yes').pick('do.leave.done');
    expect(n.v.scene).toMatchObject({ behind: [{}, { who: 'p:chagan', men: { value: 100 } }] });
    n.pick('shot.riders.do.no');
    // The chief was promised the herder for it, and takes his riders home.
    expect(n.v.scene).toMatchObject({ behind: [{ of: 'p:bolad' }] });
    n.pick('do.leave.done');
    expect(n.said).toEqual(['head', 'herder', 'secret', 'give'].map((x) => `promised.${x}`).concat('asked'));
  });
});

// Voice still writes these three. Once they are in content/lines, the set goes.
const owed = new Set(['night.ask.back', 'night.ask.back.then', 'night.do.leave.done']);

describe('every room', () => {
  it('has only buttons that can be pressed, and a whole sentence on each of them', () => {
    const wrong = new Set<string>(), rooms = new Set<string>();
    for (let seed = 1; seed <= 14; seed++) {
      const n = new Night(1 + (seed % 5)), dice = diceOf(seed);
      for (let i = 0; i < 50 && n.hour < 16 * 60; i++) {
        const v = n.v, list = v.answers ?? [], lines = [v.plainly?.who, v.plainly?.means, v.plainly?.came, v.woken?.news, ...list.flatMap((x) => [x.says, x.follows]), ...(v.scene.kind === 'meeting' ? v.scene.said : [])];
        if (v.plainly?.who) rooms.add(v.plainly.who.key);
        if (worded) for (const t of lines) if (t && /\(night|\{/.test(t.text) && !owed.has(t.key.split('#')[0]!)) wrong.add(`${t.key}: ${t.text}`);
        // Two of three times something is decided, and otherwise somebody is asked.
        const rows = list.filter((x) => !/night\.ask\.(?!alone|back)/.test(x.says.key)), from = rows.length > 0 && dice.int(1, 3, 'ask', String(i)) < 3 ? rows : list;
        if (list.length === 0) n.wait(); else n.play(from[dice.int(0, from.length - 1, 'walk', String(i))]!.act);
      }
      expect(n.hour).toBe(16 * 60);
    }
    expect([...wrong].sort()).toEqual([]);
    expect(rooms.size).toBeGreaterThan(12);
  }, 60_000);
});
