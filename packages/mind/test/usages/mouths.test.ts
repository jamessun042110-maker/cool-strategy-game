/** The four customs that open somebody's mouth: content/world/customs.md, Mind, `silence`. */
import { describe, expect, it } from 'vitest';
import type { Act, Fact } from '@holds/contracts';
import { DAY, goal, say, YOU } from '../world.ts';
import { ANN, BO, FERRY, HOUR, Village } from './village.ts';

const CY = 'p:cy' as const, STONES = 'l:ferry/stones' as const;
/** Something that happened without them, which they keep to themselves. */
const secret = (w: Village, rung: 2 | 3 | 4 = 3, who = ANN): Fact => { const f = w.fact('store.short', { sacks: 30 }, { by: BO, charges: [{ fn: 'S', size: 1, sign: -1, mode: 'pressed', on: [], harm: true }] }); w.keeps(who, f, rung); return f; };

describe('the guest stool', () => {
  const autumn = (...ids: string[]): Village => {
    const w = new Village(...ids);
    w.s.slices.land.places[FERRY]!.voice = CY;
    for (const x of [ANN, BO, CY]) w.lives(x);
    w.now = 283 * DAY;
    w.begin().pass(7);
    w.acts.splice(0);
    return w;
  };
  const night = (w: Village): Act[] => { w.now = w.now - (w.now % DAY); w.pass(Math.floor(300 - w.now / DAY) + 1); return w.acts.filter((a) => a.verb === 'tell' && a.venue === 'table'); };
  it('brings whoever keeps the most from you, and they say all of it', () => {
    const w = autumn('guest-stool'), f = [secret(w, 4), secret(w, 3)], other = secret(w, 3, BO);
    const says = night(w);
    expect(says.map((a) => [a.by, a.about])).toEqual(f.map((x) => [ANN, x.id]));
    w.carry();
    expect(f.every((x) => w.knows(YOU, x))).toBe(true);
    expect(w.knows(YOU, other)).toBe(false);
    expect(w.signs('custom.guest-stool.told')).toHaveLength(1);
  });
  it('is not for somebody a journey away, and not if you are out or every stool is taken', () => {
    const w = autumn('guest-stool');
    secret(w);
    w.body(YOU, 'l:hill');
    expect(night(w)).toEqual([]);
    const full = autumn('guest-stool');
    secret(full);
    full.s.slices.court.seats = [BO, CY, BO, CY, BO, CY, BO];
    expect(night(full)).toEqual([]);
    const far = autumn('guest-stool');
    secret(far);
    far.body(ANN, 'l:hill');
    far.kit.ask.land.travel = () => ({ minutes: 3 * DAY, via: [] });
    expect(night(far)).toEqual([]);
    const near = autumn('guest-stool');
    secret(near);
    near.body(ANN, 'l:hill');
    near.pass(10);
    expect(near.carry().filter((a) => a.verb === 'go' && a.venue === 'road' && a.at === FERRY)).toHaveLength(1);
    near.pass(2);
    expect(near.acts.filter((a) => a.verb === 'tell')).toHaveLength(1);
  });
  it('is broken by using what was said, and then nobody sits there for three years', () => {
    const w = autumn('guest-stool'), f = secret(w);
    night(w);
    w.now = 300 * DAY + 18 * HOUR;
    w.carry();
    w.now = 320 * DAY;
    w.tell(w.does('judge', [BO], { about: f.id, want: [goal('pays', BO)] }, 'judged'));
    expect(w.signs('custom.guest-stool.broken'), 'it is not used against them').toEqual([]);
    w.tell(w.does('judge', [ANN], { about: f.id, want: [goal('pays', ANN)] }, 'judged'));
    const [broken] = w.signs('custom.guest-stool.broken');
    expect(broken!.charges[0]!.size).toBe(2);
    expect(w.wounds(ANN)).toContain(broken!.id);
    secret(w);
    w.dues = [];
    w.now = 655 * DAY + 7 * HOUR;
    w.begin();
    w.acts.splice(0);
    w.pass(10);
    expect(w.acts.filter((a) => a.verb === 'tell' && a.venue === 'table')).toEqual([]);
  });
});

describe('eaten here', () => {
  /** Ann has a plan of her own against you. */
  const plot = (...ids: string[]): { w: Village; f: Fact } => {
    const w = new Village(...ids);
    for (const x of [ANN, BO]) w.lives(x);
    const f = w.fact('said', { claims: null }, { by: ANN, who: [BO], charges: [{ fn: 'F', size: 2, sign: -1, mode: 'pressed', on: [YOU], harm: true }] });
    w.keeps(ANN, f, 4, 'purpose');
    return { w, f };
  };
  const alone: Partial<Act> = { venue: 'table', about: ANN };
  it('makes them say what they are up to, if they are asked alone', () => {
    const { w } = plot('eaten-here');
    expect(w.asks(ANN, alone).does).not.toBe('as-you-would');
    w.sits(ANN);
    expect(w.signs('custom.eaten-here.told')).toHaveLength(1);
    w.now += 100 * DAY;
    expect(w.asks(ANN, alone).does).toBe('as-you-would');
  });
  it('holds for a year, and only for whoever had the evening', () => {
    const { w } = plot('eaten-here');
    w.tell(w.fact('met', null, { who: [BO, ANN], act: w.act('see', [BO, ANN], { venue: 'table' }), seenBy: [YOU, BO, ANN] }));
    w.now += DAY;
    expect(w.asks(ANN, alone).does).not.toBe('as-you-would');
    w.sits(ANN);
    w.now += 361 * DAY;
    expect(w.asks(ANN, alone).does).not.toBe('as-you-would');
  });
  it('is broken by asking before others: they deny it, and say so the next day', () => {
    const { w } = plot('eaten-here');
    w.sits(ANN);
    w.now += 10 * DAY;
    expect(w.asks(ANN, { about: ANN, before: [BO] }).does).not.toBe('as-you-would');
    expect(w.signs('custom.eaten-here.broken')).toEqual([]);
    w.pass(1);
    expect(w.signs('custom.eaten-here.broken')).toHaveLength(1);
  });
  it('is only about plans against you', () => {
    const w = new Village('eaten-here');
    for (const x of [ANN, BO]) w.lives(x);
    const f = secret(w, 3);
    w.sits(ANN);
    w.now += DAY;
    expect(w.asks(ANN, { venue: 'table', about: f.id }).does).not.toBe('as-you-would');
  });
  it('makes them name what they want, if nothing has been done yet', () => {
    const w = new Village('eaten-here');
    w.lives(ANN);
    w.s.slices.affairs.open['a:1'] = { id: 'a:1', kind: 'claims', of: ANN, inCharge: null, wish: goal('gets', ANN, FERRY), next: null, notBefore: 0, needs: [], signs: [], since: null, moved: 0, tried: [] };
    w.asks(ANN, alone);
    expect(w.acts).toEqual([]);
    w.sits(ANN);
    w.asks(ANN, alone);
    expect(w.acts).toMatchObject([{ by: ANN, verb: 'tell', to: [YOU], about: FERRY, claims: { that: 'gets', who: ANN, what: FERRY } }]);
  });
});

describe('the washing stones', () => {
  const morning = (...ids: string[]): Village => { const w = new Village(...ids); for (const x of [ANN, BO, CY]) w.lives(x); w.now = 20 * DAY + 8 * HOUR; return w; };
  const there: Partial<Act> = { at: STONES, venue: 'road', about: FERRY };
  it('brings them one rung nearer, there and in the morning', () => {
    for (const [at, hour, yes] of [[STONES, 8, true], [FERRY, 8, false], [STONES, 13, false]] as const) {
      const w = morning('wash-stones');
      w.now = 20 * DAY + hour * HOUR;
      secret(w, 3);
      expect(w.asks(ANN, { ...there, at }).does === 'as-you-would', `${at} ${hour}`).toBe(yes);
    }
    const plain = morning();
    secret(plain, 3);
    expect(plain.asks(ANN, there).does).not.toBe('as-you-would');
  });
  it('leaves them where they were if it was not enough', () => {
    const w = morning('wash-stones');
    secret(w, 4);
    expect(w.asks(ANN, there).does).not.toBe('as-you-would');
    expect(w.rungs(ANN)).toEqual([4]);
  });
  it('does not loosen anybody about their own doing', () => {
    const w = morning('wash-stones'), own = w.fact('said', { claims: null }, { by: ANN, who: [BO], charges: [{ fn: 'R', size: 1, sign: -1, mode: 'pressed', on: [BO], harm: true }] });
    w.keeps(ANN, own, 3);
    expect(w.asks(ANN, there).does).not.toBe('as-you-would');
  });
  it('is broken by saying from whom you have it, or by using what only they could have said', () => {
    for (const how of ['name', 'use', 'other'] as const) {
      const w = morning('wash-stones'), f = secret(w, 3);
      w.asks(ANN, there);
      const said = w.s.facts[w.s.about[ANN]!.findLast((id) => w.s.facts[id]!.kind === 'answered')!]!;
      w.news(YOU, f, ANN, 'told');
      if (how === 'other') w.news(YOU, f, BO, 'told');
      w.now += 5 * DAY;
      w.tell(w.does(how === 'name' ? 'tell' : 'order', [BO], { before: [ANN], ...(how === 'name' ? { about: said.id } : { say: say('guard', FERRY, { why: f.id }) }) }, how === 'name' ? 'said' : 'order.given'));
      expect(w.signs('custom.wash-stones.broken'), how).toHaveLength(how === 'other' ? 0 : 1);
    }
  });
  it('lets you send somebody of theirs to listen, every morning', () => {
    const w = morning('wash-stones'), f = secret(w, 3);
    w.s.slices.mind.cards[BO]!.want = goal('learns', YOU, STONES);
    expect(w.asks(BO, { verb: 'order', say: say('find-out', STONES) }).does).toBe('own-way');
    w.pass(1);
    expect(w.carry()).toMatchObject([{ by: ANN, verb: 'tell', to: [BO], at: STONES, about: f.id }]);
    w.pass(1);
    expect(w.carry()).toMatchObject([{ by: BO, verb: 'tell', to: [YOU], about: f.id }]);
    expect(w.knows(YOU, f)).toBe(true);
    // A new order ends it.
    secret(w, 3);
    w.s.slices.mind.cards[BO]!.want = goal('holds', YOU, FERRY);
    w.asks(BO, { verb: 'order', say: say('guard', FERRY) });
    w.pass(5);
    expect(w.acts.filter((a) => a.at === STONES)).toEqual([]);
  });
});

describe("the bearer's bowl", () => {
  const come = (w: Village, f: Fact): void => { w.keeps(ANN, f, 1); };
  const house = (...ids: string[]): Village => { const w = new Village(...ids); w.s.slices.land.places[FERRY]!.voice = CY; w.s.slices.court.seats = [ANN, BO, CY, null, null, null, null]; for (const x of [ANN, BO, CY]) w.lives(x); return w; };
  /** The week comes round, and whoever is ready to say something goes to say it. */
  const week = (w: Village): void => { w.begin(); w.acts.splice(0); w.pass(7); };
  it('has them wait for a while, and they say all of it at your table', () => {
    const w = house('bearers-bowl'), plain = house();
    for (const v of [w, plain]) { come(v, v.bad(ANN)); }
    plain.begin().pass(7);
    expect(plain.acts.some((a) => a.verb === 'tell')).toBe(true);
    const more = secret(w, 2);
    w.begin().pass(6);
    w.acts.splice(0);
    w.now = 17 * DAY + 7 * HOUR;
    w.pass(0);
    expect(w.acts.filter((a) => a.verb === 'tell')).toEqual([]);
    expect(w.signs('custom.bearers-bowl.told')).toHaveLength(1);
    w.now += HOUR;
    w.sits(ANN, false);
    expect(w.acts.filter((a) => a.verb === 'tell'), 'it costs a watch in which you do not know').toEqual([]);
    w.hours(4);
    expect(w.acts.filter((a) => a.verb === 'tell').map((a) => a.about)).toContain(more.id);
    w.carry();
    expect(w.rungs(ANN)).toEqual([]);
  });
  it('lets the next one dare more', () => {
    const w = house('bearers-bowl');
    come(w, w.bad(ANN));
    w.sits(ANN, false);
    w.hours(4);
    w.carry();
    w.now += 10 * DAY;
    const first = w.bad(BO), rung = w.rungs(BO)[0]!;
    const plain = house();
    plain.now = w.now;
    plain.bad(BO);
    expect(rung).toBe(Math.max(1, plain.rungs(BO)[0]! - 1));
    expect(first.seenBy).toEqual([BO]);
    w.now += DAY;
    w.bad(CY);
    expect(w.rungs(CY)).toEqual([plain.rungs(BO)[0]!]);
  });
  it('is broken by hearing it standing: the worst comes days later', () => {
    const w = house('bearers-bowl'), small = w.fact('store.short', { sacks: 5 }, { by: BO }), worst = w.fact('starved', { households: 4 }, { by: null });
    for (const f of [small, worst]) w.keeps(ANN, f, 1);
    week(w);
    w.pass(1);
    expect(w.carry().map((a) => a.about)).toEqual([small.id]);
    expect(w.signs('custom.bearers-bowl.broken')).toEqual([]);
    w.pass(6);
    expect(w.carry().filter((a) => a.by === ANN && a.verb === 'tell').map((a) => a.about)).toEqual([worst.id]);
    expect(w.signs('custom.bearers-bowl.broken')).toHaveLength(1);
  });
  it('hides nothing if there was nothing worse', () => {
    const w = house('bearers-bowl'), f = w.fact('store.short', { sacks: 5 }, { by: BO });
    w.keeps(ANN, f, 1);
    week(w);
    w.pass(1);
    expect(w.carry().map((a) => a.about)).toEqual([f.id]);
    w.pass(8);
    expect(w.signs('custom.bearers-bowl.broken')).toEqual([]);
  });
});
