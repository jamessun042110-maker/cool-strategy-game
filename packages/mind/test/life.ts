/** The world of world.ts with a clock and Mind's own system, but without anybody else's: news reaches whoever saw something, and weeks pass. */
import type { Act, Ctx, Due, Fact, FactKind, Heard, Outcome, PersonId } from '@holds/contracts';
import { system } from '../src/system.ts';
import { DAY, dice, World } from './world.ts';

export class Living extends World {
  readonly sys = system(this.kit);
  dues: Due[] = [];
  acts: Act[] = [];
  made: Fact[] = [];
  seed = 1;
  private ctx(): Ctx<'mind'> {
    return { s: this.s, mine: this.s.slices.mind, ask: this.kit.ask, dice: dice(this.seed), content: this.kit.content, tune: this.kit.tune, view: () => { throw new Error('Nobody looks'); } };
  }
  private put(o: Outcome<'mind'>): void {
    this.dues.push(...o.dues);
    this.acts.push(...o.acts);
    for (const f of o.facts) {
      const { kind, data, ...more } = f, whole = this.fact(kind as FactKind, data as never, more as Partial<Fact>);
      this.made.push(whole);
      this.tell(whole);
    }
  }
  looks(): Ctx<'mind'> { return this.ctx(); }
  begin(): this { this.put(this.sys.begin({ first: false, lastNight: [], rivals: 0 }, this.ctx(), [])); return this; }
  /** Everybody hears of it: first the systems, then whoever saw it. */
  tell(f: Fact): Fact {
    this.put(this.sys.hear(f, this.ctx()));
    for (const who of f.seenBy) this.news(who, f);
    return f;
  }
  news(who: PersonId, f: Fact, from: PersonId | null = null, how: Heard['how'] = 'saw'): void {
    const list = (this.s.slices.court.heard[who] ??= []);
    let h = list.find((x) => x.fact === f.id && x.from === from);
    if (!h) list.push(h = { fact: f.id, as: f.data, from, at: this.now, how });
    this.put(this.sys.news!(who, h, this.ctx()));
  }
  pass(days: number): this {
    const end = this.now + days * DAY;
    for (;;) {
      this.dues.sort((a, b) => a.at - b.at);
      if (!this.dues[0] || this.dues[0].at > end) break;
      const d = this.dues.shift()!;
      this.now = d.at;
      this.put(this.sys.due(d, this.ctx()));
    }
    this.now = end;
    return this;
  }
  load(who: PersonId): number { return this.s.slices.mind.inner[who]?.load ?? 0; }
  body(who: PersonId, at: `l:${string}` = 'l:ferry'): void { this.s.slices.time.bodies[who] = { at, doing: null, paused: null, then: [] }; }
}
