/** One of two worlds that are the same but for one act: what is played in it again, and what its leader gets to see. */
import type { Act, Fact, FactId, Int, Kernel, Minute, PersonId, Ref, State, View } from '@holds/contracts';
import { copy, same } from '@holds/whole';
import { isOver, leaderOf, since } from './campaign.ts';

/** One difference in words for us, and whom and what it is about. */
export type Notes = Map<string, readonly Ref[]>;
export type Hears = (f: Fact, s: State) => void;
export interface Begun { act: Act; at: Minute }

/** What a fact says, as far as it can be put in one word. */
function gist(data: Fact['data']): string {
  if (!data) return '';
  if ('aim' in data) return data.aim;
  if ('does' in data) return data.does;
  if ('line' in data) return data.line;
  if ('claims' in data && data.claims) return ['says', data.claims.who, data.claims.that, data.claims.what ?? ''].join(' ');
  return '';
}

/**
 * Facts and vows by what they are. Their numbers are no names: one act more, and everything after it has another number. So an act that names a fact
 * of one world is about the fact in the other world that is the same in all but its number, or about nothing.
 */
class Names {
  private readonly things = new Map<string, { key: string; at: Minute }>();
  private readonly ids = new Map<string, string[]>();
  private add(id: string, at: Minute, ...words: unknown[]): void {
    if (this.things.has(id)) return;
    const key = words.join(' ');
    this.things.set(id, { key, at });
    this.ids.set(key, [...(this.ids.get(key) ?? []), id]);
  }
  hear(made: readonly Fact[], s: State): void {
    for (const f of made) this.add(f.id, f.at, 'fact', f.kind, gist(f.data), f.by, f.where, ...[...f.who].sort());
    for (const v of Object.values(s.slices.court.vows)) this.add(v.id, s.slices.time.now, 'vow', v.kind, v.by, ...[...v.to].sort(), v.words.about, v.words.say?.aim);
  }
  /** The same thing in the other world, the nearest in time if there are several, or null if it never came about there. */
  same(id: string, there: Names): string | null {
    const mine = this.things.get(id);
    // Whatever is older than the change has the same number in both.
    if (!mine) return id;
    const far = (x: string): Int => Math.abs(there.things.get(x)!.at - mine.at);
    return [...(there.ids.get(mine.key) ?? [])].sort((x, y) => far(x) - far(y))[0] ?? null;
  }
  /** An act of this world, for the other one. */
  act(a: Act, there: Names): Act | null {
    let lost = false;
    const through = (x: unknown): unknown => {
      if (typeof x === 'string' && /^[fv]:/.test(x)) { const y = this.same(x, there); lost ||= y === null; return y; }
      if (Array.isArray(x)) return x.map(through);
      return x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, through(y)])) : x;
    };
    const { cause, ...rest } = a, now = through(rest) as Act;
    return lost ? null : { ...now, ...(cause ? { cause: cause.flatMap((c) => (this.same(c, there) as FactId | null) ?? []) } : {}) };
  }
}

/** Who hears an act and what was left open are written into it by the kernel, so they do not make it another one. */
const bare = (a: Act): Act => ({ ...a, before: [], say: a.say && { ...a.say, about: a.say.about ?? a.about, left: [] } });
const alike = (a: Act | null | undefined, b: Act | null | undefined): boolean => !!a && !!b && same(bare(a), bare(b));

export class Branch {
  readonly news: Notes = new Map();
  /** For each later act: whether it was said in a talk that was still going on, and whether it only went on with the first act after something had interrupted it. */
  readonly beats: { talk: boolean; goesOn: boolean }[] = [];
  private readonly names = new Names();
  private readonly known: Set<FactId>;
  private readonly k: Kernel;
  private readonly leader: PersonId;
  private readonly each: Hears | undefined;
  /** The first act, as the kernel wrote it down, and the minute in which it was over or interrupted. */
  private readonly first: Act | null = null;
  private readonly rested: Minute;
  /** The first act was interrupted, it still is, and it was given up for something else. */
  private readonly held: boolean = false;
  private open = false;
  private dropped = false;
  s: State;
  constructor(k: Kernel, from: State, first: Act | null, each?: Hears) {
    this.k = k;
    this.each = each;
    this.s = copy(from);
    this.leader = leaderOf(this.s);
    this.known = new Set(this.heard.map((h) => h.fact));
    if (first) { this.first = this.play(first, true); this.held = this.open = this.isPaused; }
    this.rested = this.now;
  }
  get now(): Minute { return this.s.slices.time.now; }
  private get heard() { return this.s.slices.court.heard[this.leader] ?? []; }
  private get isTalking(): boolean { return this.s.slices.affairs.meeting !== null; }
  private get isPaused(): boolean { return alike(this.s.slices.time.bodies[this.leader]?.paused?.act, this.first); }
  view(): View { return this.k.view(this.s, leaderOf(this.s)); }
  /** `itself`: the act that is another one in the two worlds, so what it says and what is answered at once is no news. */
  private play(act: Act, itself = false): Act {
    const seen = this.s.slices.time.seq, played = this.k.play(this.s, copy(act)), own = new Set<FactId>();
    this.s = played.state;
    const made = since(this.s, seen);
    this.names.hear(made, this.s);
    for (const f of made) {
      this.each?.(f, this.s);
      if (itself && (alike(f.act, played.act) || f.cause.some((c) => own.has(c)))) own.add(f.id);
    }
    for (const h of this.heard) {
      if (this.known.has(h.fact)) continue;
      this.known.add(h.fact);
      const f = this.s.facts[h.fact];
      // What the leader does is the same list in both worlds, so far as it can be done at all.
      if (f && f.by !== this.leader && !own.has(f.id)) this.note(f, h.as);
    }
    return played.act;
  }
  /** As the leader was told it, which may not be as it was. */
  private note(f: Fact, as: Fact['data']): void {
    const who = [...new Set([f.by, ...f.who])].filter((p): p is PersonId => p !== null && p !== this.leader).sort();
    this.news.set(['heard', f.kind, gist(as), f.where ?? '', ...who].join(' '), [...who, ...(f.where ? [f.where] : [])]);
  }
  wait(until: Minute): void {
    for (let still = 0; this.now < until && !isOver(this.s) && still < 50;) {
      const before = this.now, v = this.view(), f = v.can.find((x) => x.verb === 'wait' && !x.blocked);
      if (!f) throw new Error('A dead end: nobody can wait here.');
      this.play({ by: v.me.id, verb: 'wait', to: [], venue: f.venue, at: f.at, before: [], about: null, say: null, give: [], want: [], until });
      still = this.now === before ? still + 1 : 0;
    }
  }
  /** Goes on with the first act until it is done. Something may interrupt it more than once. */
  finish(): void { for (let n = 0; n < 20 && this.first && this.isPaused && !isOver(this.s); n++) this.play(this.first, true); }
  /** The later acts, each at its own time. `model`: the world in which they were chosen, if this is not it. It has been followed to its end already. */
  follow(rest: readonly Begun[], until: Minute, model?: Branch): void {
    if (model) this.followLike(model, rest, until);
    else for (const { act, at } of rest) {
      if (at >= until) break;
      const beat = { talk: this.isTalking && at <= this.now, goesOn: this.open && this.isPaused && alike(act, this.first) };
      this.beats.push(beat);
      this.wait(at);
      if (this.now >= until || isOver(this.s)) break;
      this.next(act, beat.goesOn);
      if (this.open && !this.isPaused) { this.open = false; this.dropped = !beat.goesOn; }
    }
    this.wait(until);
  }
  private followLike(model: Branch, rest: readonly Begun[], until: Minute): void {
    // Whoever was interrupted in the same minute in both worlds goes on when the other one did, or never. In any other case nothing holds the changed act up.
    const last = model.held && model.rested === this.rested ? model.dropped || model.open ? Infinity : model.beats.findLastIndex((x) => x.goesOn) : -1;
    if (last < 0) this.finish();
    for (const [i, beat] of model.beats.entries()) {
      const { act, at } = rest[i]!;
      if (beat.goesOn) { if (this.isPaused) this.play(this.first!, true); }
      else {
        // A wait would end the talk, and the rest of what was said in it would fall away.
        if (!(beat.talk && this.isTalking)) this.wait(at);
        if (this.now >= until || isOver(this.s)) break;
        const mine = model.names.act(act, this.names);
        if (mine) this.next(mine);
      }
      if (i >= last) this.finish();
    }
  }
  /** Waiting ends a talk. Apart from that it only lets time pass, and the next act knows its own time. */
  private next(act: Act, itself = false): void { if (act.verb !== 'wait' || this.isTalking) this.play(act, itself); }
}
