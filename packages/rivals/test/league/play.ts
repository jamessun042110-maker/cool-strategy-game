/** The words the tests of leagues and successions play with: the country, the wrapped Court, a Mind that answers as a test says, and rulers who do nothing by themselves. */
import { stubs } from '@holds/stubs';
import type { Act, Decision, Due, Fact, Make, Outcome, PersonId, PowerId, Queued, Sentence, State } from '@holds/contracts';
import { nothing, sentence, type C, type Half } from '../../src/half.ts';
import { league } from '../../src/league/index.ts';
import { convene } from '../../src/league/convene.ts';
import { row, type Rows } from '../../src/league/words.ts';
import { plan } from '../../src/plan/index.ts';
import { DAY, withRulers, World } from '../play.ts';
import { country, war } from './country.ts';
import { court } from './court.ts';

export type Answers = (who: PersonId, asked: Act, s: Readonly<State>) => Decision['does'] | Partial<Decision> | null;
/** The mild person of the stand-in, except where the test knows better. */
export const mindful = (answers: Answers, more: Partial<ReturnType<Make<'mind'>>['api']> = {}): Make<'mind'> => (kit) => {
  const { api, system } = stubs.mind(kit);
  const decide: typeof api.decide = (who, asked, s) => { const does = answers(who, asked, s), usual = api.decide(who, asked, s); return typeof does === 'string' ? { ...usual, does } : { ...usual, ...does }; };
  return { api: { ...api, decide, ...more }, system };
};
/** Rulers who only call a league when the test tells them to. */
const still: Half = {
  ...plan,
  // Who follows and where a seat goes is ours to settle now.
  hear: (_, c) => nothing(c),
  due(d, c): Outcome<'rivals'> {
    const none = nothing(c);
    if (d.what === 'test.acts') return { ...none, acts: [{ cause: [], ...(d.data as unknown as Act) }] };
    if (d.what !== 'test.call') return none;
    const { who, say } = d.data as unknown as { who: PowerId; say: Sentence }, me = c.mine.powers[who];
    return me ? convene(c, me, say) : none;
  },
};
export class Country extends World {
  private asks: { f: (c: C) => unknown; got: unknown }[] = [];
  constructor(answers: Answers = () => null, seed = 1, more: Partial<ReturnType<Make<'mind'>>['api']> = {}, land: Make<'land'> = country) {
    const asks: { f: (c: C) => unknown; got: unknown }[] = [];
    super(withRulers({ instead: { land, court, war, mind: mindful(answers, more) } }, { plan: { ...still, due: (d, c) => { if (d.what !== 'test.asks') return still.due!(d, c); for (const x of asks) x.got = x.f(c); return nothing(c); } }, league }), seed);
    this.asks = asks;
  }
  /** Asks something inside the rules, a minute from now, as a ruler's own turn would. */
  inside<T>(f: (c: C) => T): T {
    const x = { f, got: undefined as unknown };
    this.asks.splice(0, this.asks.length, x);
    this.soon({ at: this.now + 1, to: 'rivals', what: 'test.asks', data: null }).until(this.now + 2);
    this.asks.length = 0;
    return x.got as T;
  }
  /** Puts something on the calendar, as a system would. */
  soon(d: Due): this {
    const t = this.s.slices.time, item: Queued = { at: Math.max(d.at, t.now + 1), lane: 3, began: t.now, tie: 0, seq: t.seq++, what: { due: d } }, i = t.queue.findIndex((q) => q.at > item.at);
    t.queue.splice(i < 0 ? t.queue.length : i, 0, item);
    return this;
  }
  /** This ruler sits down and decides to call a league. */
  calls(who: PowerId, against: PowerId, more: Partial<Sentence> = {}): this { return this.soon({ at: this.now + 1, to: 'rivals', what: 'test.call', data: JSON.parse(JSON.stringify({ who, say: sentence({ aim: 'bring', about: against, ...more }) })) }); }
  days(n: number): this { return this.until(this.now + n * DAY); }
  /** What such facts hold, in the order in which they happened. */
  rows<K extends keyof Rows>(kind: K): { f: Fact; is: Rows[K] }[] { return Object.values(this.s.facts).filter((f) => f.kind === kind).map((f) => ({ f, is: row(f, kind)! })); }
}
