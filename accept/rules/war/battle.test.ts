/** What moves a part of the line, and what does not. Every field here is drawn by hand, so that one thing differs between two of them. */
import { describe, expect } from 'vitest';
import type { Fact, FactOf, Letter, Move, NerveWhy, Part, PersonId } from '@holds/contracts';
import {
  anyPlan, battle, BIG, by, copy, dice, does, drawn, fieldOf, fight, isDay, LETTERS, likeThem, type Lines, made, origin, OUR_CAPTAINS, OURS, partOf,
  PARTS_OF_A_LINE, proof, Reign, sentence, sideOf, SMALL, type Stand, THEIRS, type Word, YOU,
} from './stage.ts';

const lost = (facts: readonly Fact[], r: Reign, whose: typeof OURS, ...why: NerveWhy[]): FactOf<'nerve.lost'>[] =>
  made(facts, 'nerve.lost').filter((f) => f.data.side === sideOf(r.war.field!, whose) && (why.length === 0 || why.includes(f.data.why)));
/** Everybody holds, so nobody touches anybody unless a test says so. */
const all = (nerve: number, men = 250): Lines['ours'] => Object.fromEntries(PARTS_OF_A_LINE.map((x) => [x, { men, nerve }]));
/** His middle comes on and is five times as strong as yours. */
const pressed = (nerve: number, more: Lines['ours'] = {}): Lines =>
  ({ ours: { ...all(5), middle: { men: 100, nerve }, ...more }, theirs: { ...all(5), middle: { men: 500, nerve: 5, told: 'take' } } });

describe('a breath', () => {
  // PLAN.md 2.7: you do one thing, then everybody moves at once. War.md 8: each leader has one act a breath, and a day has ten.
  proof('is half an hour and one act of yours, and no day has more than ten', () => {
    const r = drawn(battle(), { ours: all(5), theirs: { ...all(5), middle: { men: 250, nerve: 5, told: 'take' } } }), from = r.now, times: number[] = [];
    const day = fight(r, by(), () => { times.push(r.now - from); });
    expect(times).toEqual(day.rows.map((_, i) => 30 * (i + 1)));
    expect(day.breaths).toBeLessThanOrEqual(10);
    // Breaths 11 to 13 are the hour after, and War may begin to count them at once.
    const numbers = made(day.facts, 'field.breath').map((f) => f.data.breath).filter((n) => n <= 10);
    expect(numbers.length).toBeGreaterThanOrEqual(day.breaths - 1);
    numbers.forEach((n, i) => expect(n, 'counted one by one').toBe(numbers[0]! + i));
  });

  // War.md 8, step 7: three breaths without a blow, and both go back to camp. War.md 12: only contact and breaking cost men.
  proof('in which nobody goes forward costs nobody, and after three of them both hosts go back to camp', () => {
    const r = drawn(battle(), { ours: all(4), theirs: all(4) }), day = fight(r, by());
    expect([day.won, day.breaths]).toEqual([null, 4]);
    expect([...day.ends, ...made(day.facts, 'nerve.lost')]).toEqual([]);
    for (const [id, b] of Object.entries(r.war.bands)) if (b.from) expect(b.men, id).toBe(250);
  });

  // War.md 8, the first line: a leader has the reserve once in a day, and four riders at most.
  proof('is short of hands: one reserve a day, and four riders at most', () => {
    const r = drawn(battle(), { ours: all(5), theirs: { ...all(5), middle: { men: 250, nerve: 5, told: 'take' } } });
    expect(fieldOf(r.view)?.ridersLeft).toBe(4);
    does(r, 'loose left');
    expect(r.form('loose')).toBeUndefined();
    let sent = 0;
    for (let f = r.form('send-rider'); f && sent < 6 && isDay(r); f = r.form('send-rider'), sent++) {
      const about = f.about.find((x) => x.startsWith('x:')) ?? null;
      r.do('send-rider', { venue: f.venue, about, say: f.aims.length > 0 ? sentence(f.aims.includes('hold') ? 'hold' : f.aims[0]!, { about }) : null });
    }
    expect([sent, r.form('send-rider')]).toEqual([4, undefined]);
  });
});

describe('nerve', () => {
  // PLAN.md 2.10: whoever asks why gets a cause with a name. War.md 8, under the box: each loss makes a fact. War.md 1: the causes lead back to the war.
  // That it carries its reason too is what packages/robots/src/watch.ts asks of this kind. A part that runs or leaves is told by `part.gone`.
  proof('is never lost without a name for it, and the name leads back to a war', () => {
    for (let i = 0; i < 25; i++) {
      const d = dice(i), r = drawn(battle(BIG, { watched: i < 3 }), { ours: anyPlan(d, 2000, 'ours'), theirs: anyPlan(d, 2300, 'theirs') });
      let before = copy(r.war.field!);
      fight(r, likeThem(), (breath, facts) => {
        const now = r.war.field;
        if (!now) return;
        for (const whose of [OURS, THEIRS]) for (const name of PARTS_OF_A_LINE) {
          const was = before.parts[sideOf(before, whose)][name], is = now.parts[sideOf(now, whose)][name], why = lost(facts, r, whose).filter((f) => f.data.part === name);
          if (was.state !== 'line' || is.state === 'spent' || is.state === 'off' || was.captain !== is.captain || is.nerve >= was.nerve) continue;
          const named = why.reduce((n, f) => n + f.data.by, 0);
          expect(named, `field ${i}, breath ${breath}: ${name} of ${whose} fell from ${was.nerve} to ${is.nerve}`).toBeGreaterThanOrEqual(was.nerve - is.nerve);
        }
        for (const f of made(facts, 'nerve.lost')) {
          expect(f.data.by).toBeGreaterThan(0);
          expect(f.because?.length).toBeGreaterThan(0);
          expect(origin(r.s, f, 'war.called'), f.id).not.toBeNull();
        }
        before = copy(now);
      });
    }
  });

  // PLAN.md 2.7: your standard is read. War.md 8, under the acts: told if the *if* names your standard, or if you shouted it in an earlier breath.
  proof('falls in the middle when you ride off without a word, and not when it was told', () => {
    const ifThen = { sign: { that: 'moves', who: YOU, what: 'x:left' }, then: 'hold' } as const;
    const ride = (middle: Partial<Stand>): [string[], number] => {
      const r = drawn(battle(), { ours: { ...all(4), middle: { men: 250, nerve: 4, ...middle } }, theirs: all(4) });
      return [lost(does(r, 'ride left'), r, OURS).map((f) => `${f.data.part}: ${f.data.why}`), partOf(r, OURS, 'middle').nerve];
    };
    expect(ride({})).toEqual([['middle: standard-went'], 3]);
    expect(ride({ told: sentence('hold', { ifThen }) }), 'told on the evening before').toEqual([[], 4]);
    expect(ride({ memo: { warned: true } }), 'told across the noise a breath ago').toEqual([[], 4]);
  });

  // War.md 8, `stand`: where your standard stays, nobody minds a neighbour who runs. Step 5: everybody else beside it does, and so does the reserve.
  proof('falls beside a part that has gone, except where you stand', () => {
    const start = (): Reign => {
      const r = drawn(battle(), { ours: { ...all(4), left: { men: 60, nerve: 1, code: 'SLI-NHDC' } }, theirs: { ...all(4), right: { men: 500, nerve: 5, told: 'take' } } });
      does(r, 'stand');
      does(r, 'stand');
      expect(partOf(r, OURS, 'left').state, 'sixty shaken men before five hundred').not.toBe('line');
      return r;
    };
    const here = start(), busy = start(), whom = (facts: Fact[], r: Reign) => lost(facts, r, OURS, 'neighbour-went').map((f) => f.data.part).sort();
    expect(whom(does(here, 'stand'), here)).toEqual(['reserve']);
    expect(whom(does(busy, 'send-rider right'), busy)).toEqual(['middle', 'reserve']);
  });

  // VERDICTS.md 28 and 56, and war.md 8, step 1. Seventy-five more are enough to be counted on, and do not change that the front is outweighed twice over.
  proof('is steadied by fresh men only where some was lost that day', () => {
    const calm = drawn(battle(), { ours: all(3), theirs: all(3) });
    expect((['loose middle', 'stand', 'stand'] as const).map((w) => { does(calm, w); return partOf(calm, OURS, 'middle').nerve; })).toEqual([3, 3, 3]);
    const after = (word: 'stand' | 'loose middle'): number => {
      const r = drawn(battle(), pressed(5, { left: { men: 150, nerve: 5 }, right: { men: 150, nerve: 5 }, reserve: { men: 75, nerve: 5 } }));
      for (const w of ['stand', word, 'stand'] as const) does(r, w);
      return partOf(r, OURS, 'middle').nerve;
    };
    expect(after('loose middle')).toBe(after('stand') + 1);
  });

  // VERDICTS.md 28, and war.md 8, step 4: being struck there costs two when nobody is left behind the line, and nothing before that.
  proof('is lost to a blow from the side only once the reserve behind is spent', () => {
    const struck = (reserve: boolean): FactOf<'nerve.lost'>[] => {
      const theirs: Lines['theirs'] = { ...all(5, 400), right: { men: 400, nerve: 5, told: 'take' } };
      if (!reserve) delete theirs.reserve;
      const r = drawn(battle(), { ours: { ...all(5, 400), left: { men: 240, nerve: 3, code: 'SEE-CDHN' } }, theirs }), facts = [1, 2, 3].flatMap((): Fact[] => does(r, 'stand'));
      expect(partOf(r, OURS, 'left').memo.moves, 'a captain who strikes where nobody looks, once the front has shaken him').toEqual(['hold', 'hold', 'turn']);
      return lost(facts, r, THEIRS, 'struck-from-the-side');
    };
    expect(struck(true)).toEqual([]);
    expect(struck(false).map((f) => [f.data.part, f.data.by])).toEqual([['middle', 2]]);
  });

  // War.md 8, step 5, and the contract at `helpBy` and `backBy`: both name the last breath in which the word is still good, and whoever waits in vain loses two.
  proof('falls by two, once, where help was promised and does not come, or a leader does not come back', () => {
    const r = drawn(battle(), {
      ours: { ...all(5), left: { men: 250, nerve: 5, memo: { backBy: 3 } }, right: { men: 250, nerve: 5, memo: { helpBy: 2 } } },
      theirs: { ...all(5), middle: { men: 250, nerve: 5, told: 'take' } },
    });
    const waited = [1, 2, 3, 4, 5].map(() => lost(does(r, 'stand'), r, OURS, 'nobody-came').map((f) => `${f.data.part} -${f.data.by}`));
    expect(waited, 'one is missed in the third breath, the other in the fourth').toEqual([[], [], ['right -2'], ['left -2'], []]);
  });

  // War.md 8, step 6: whatever comes together in one breath, no more than three of it lands. Here it is two for the weight and two for help that was promised.
  proof('falls by three at most in one breath', () => {
    const r = drawn(battle(), pressed(5, { middle: { men: 100, nerve: 5, memo: { helpBy: 1 } } }));
    expect([1, 2].map(() => { does(r, 'stand'); return partOf(r, OURS, 'middle').nerve; })).toEqual([5, 2]);
  });
});

describe('the ground', () => {
  // War.md 7, the second table and the line about narrow fronts: water takes a quarter from whoever comes through it, a gate for two hundred lets no more than those count,
  // and a bank is worth something until you leave it. In the last case a rider calls them back in the second breath, too late.
  proof('makes up for men: water, a narrow way, and a bank for as long as you stay on it', () => {
    const right = (mine: Partial<Stand>, where: Pick<Lines, 'wet' | 'width'> = {}, ...words: Word[]): number[] => {
      const r = drawn(battle(), { ours: { ...all(5), right: { men: 180, nerve: 5, ...mine } }, theirs: { ...all(5), left: { men: 300, nerve: 5, told: 'take' } }, ...where });
      return [1, 2, 3, 4].map((n) => { does(r, by(...words)(n)); return partOf(r, OURS, 'right').nerve; });
    };
    expect(right({}), 'three hundred across an open field').toEqual([5, 4, 3, 2]);
    expect(right({}, { wet: ['right'] }), 'through a ford').toEqual([5, 5, 4, 4]);
    expect(right({}, { width: 200 }), 'between two posts').toEqual([5, 5, 4, 4]);
    expect(right({ ground: 150 }), 'up a bank').toEqual([5, 5, 4, 4]);
    expect(right({ ground: 150, told: 'take' }, {}, 'stand', 'send-rider right'), 'against men who have left their bank').toEqual([5, 4, 3, 2]);
  });
});

describe('a captain near breaking', () => {
  const move = (nerve: number, code: string, told: 'hold' | 'take' = 'hold'): Move | undefined => {
    const r = drawn(battle(), { ours: { ...all(5), left: { men: 250, nerve, code, told } }, theirs: all(5) });
    does(r, 'stand');
    return partOf(r, OURS, 'left').memo.moves.at(-1);
  };
  const REST: Record<Letter, string> = { D: 'DHNC', C: 'CHND', N: 'NCHD', H: 'HCDN' }, OWN: Record<Letter, Move> = { D: 'charge', C: 'turn', N: 'hold', H: 'give' };

  // PLAN.md 2.7: then your sentence is forgotten, and who they are comes out. War.md 9: at nerve 2 by the first letter, whatever they were told and whatever their type.
  proof('does what their first letter does, and no longer what you said', () => {
    for (const type of ['LSE', 'SLI', 'ESI', 'SEE']) for (const told of ['hold', 'take'] as const)
      expect(LETTERS.map((x) => move(2, `${type}-${REST[x]}`, told)), `${type}, told to ${told}`).toEqual(LETTERS.map((x) => OWN[x]));
  });

  // War.md 9, the second column: at nerve 1 only the type is left, and there are four groups of them.
  proof('has lost even that one step later, and does what their type does', () => {
    const groups: [string[], Move][] = [
      [['ESE', 'EIE', 'LIE', 'LSE'], 'charge'], [['ILE', 'SLE', 'SEE', 'IEE'], 'turn'], [['LII', 'LSI', 'ESI', 'EII'], 'hold'], [['SEI', 'IEI', 'ILI', 'SLI'], 'give'],
    ];
    for (const [types, does] of groups) for (const type of types) for (const letters of ['HCDN', 'DHNC']) expect(move(1, `${type}-${letters}`), `${type}-${letters}`).toBe(does);
  });

  // War.md 8, step 6 and war.md 9: two breaths of giving ground, and that part is off with everybody alive. Step 5: whoever stood beside it takes fright all the same.
  proof('may lead everybody off the field alive, and still frightens those who stood beside them', () => {
    const r = drawn(battle(), { ours: { ...all(4), left: { men: 250, nerve: 2, code: 'SLI-HCDN' } }, theirs: all(4) }), facts = [...does(r, 'stand'), ...does(r, 'stand')];
    expect([partOf(r, OURS, 'left').state, r.war.bands['b:daro']?.men]).toEqual(['off', 250]);
    expect(lost(facts, r, OURS)).toEqual([]);
    expect(lost(does(r, 'send-rider right'), r, OURS, 'neighbour-went').map((f) => f.data.part).sort()).toEqual(['middle', 'reserve']);
  });
});

describe('the end of the day', () => {
  // War.md 8, step 7: it has ten breaths, and then the side with more parts in line holds the field, or nobody if there are as many. Nobody has a reserve here.
  proof('goes to whoever has more of their line left after ten breaths, and to nobody if both have as much', () => {
    const steady: Stand = { men: 250, nerve: 5, code: 'LII-NHDC' }, three = { left: steady, middle: steady, right: steady }, forward = { ...steady, told: 'take' } as const;
    const end = (theirs: Lines['theirs']): unknown[] => { const day = fight(drawn(battle(), { ours: three, theirs }), by()); return [day.breaths, day.won]; };
    expect(end({ ...three, middle: forward })).toEqual([10, null]);
    expect(end({ right: steady, middle: forward }), 'the same, but one of theirs was never there').toEqual([10, OURS]);
  });
});

describe('a handful behind the line', () => {
  // Verdict 56, written from its one sentence before docs/ had it. It changes war.md 8, step 7: a reserve counts as one of the parts that stand only from 15 men of
  // a hundred on. In front there are always 750. The hundred may be one of the whole side or one of those in front, so 110 are too few by both readings
  // (12 and 14 of a hundred), and 135 are enough by both (15 and 18).
  proof('does not stand for a part of it: neither when ten breaths are over, nor when all but one of the parts before them have gone', () => {
    const steady: Stand = { men: 250, nerve: 5, code: 'LII-NHDC' }, three = { left: steady, middle: steady, right: steady };
    const night = (behind: number): unknown[] => {
      const day = fight(drawn(battle(), { ours: { ...three, reserve: { ...steady, men: behind } }, theirs: { ...three, middle: { ...steady, told: 'take' } } }), by());
      return [day.breaths, day.won];
    };
    expect(night(135), 'as many in front on either side, and help behind one of them').toEqual([10, OURS]);
    expect(night(110), 'the same with a handful').toEqual([10, null]);
    // Your left and your right go in the second breath, and nobody stands before your middle. So one part is left, and it is over unless the reserve is another.
    const weak: Stand = { men: 100, nerve: 1, code: 'LII-NHDC' }, strong: Stand = { men: 500, nerve: 5, told: 'take' };
    const alone = (behind: number): Reign =>
      drawn(battle(), { ours: { left: weak, middle: { ...steady, men: 550 }, right: weak, reserve: { ...steady, men: behind } }, theirs: { left: strong, right: strong }, him: 'left' });
    const held = alone(135), day = fight(alone(110), by());
    does(held, 'stand');
    does(held, 'stand');
    expect([partOf(held, OURS, 'left').state, partOf(held, OURS, 'right').state, isDay(held)]).toEqual(['broken', 'broken', true]);
    expect([day.breaths, day.won]).toEqual([2, THEIRS]);
  });
});

describe('whatever you send to a part you do not stand in', () => {
  // War.md 8, `send-rider` and `loose`, and step 1: a rider is there one breath later, and a captain who keeps heart does from then on what he brings.
  // The reserve needs a breath too, unless you stand with it and lead it off yourself. Both leaders choose after step 1, so whoever arrives may be drawn there
  // as soon as the breath before is over. What counts is the blow they help to bear: a hundred alone lose two before three hundred, and with them nothing.
  proof('takes a breath to arrive, a sentence as well as fresh men', () => {
    const left = (you: Part): number[] => {
      const r = drawn(battle(), { ours: { ...all(5), left: { men: 100, nerve: 5 } }, theirs: { ...all(5), right: { men: 300, nerve: 5, told: 'take' } }, you });
      const nerve = (['stand', 'loose left', 'stand'] as const).map((w) => { does(r, w); return partOf(r, OURS, 'left').nerve; });
      expect([partOf(r, OURS, 'left').men, partOf(r, OURS, 'reserve').state]).toEqual([350, 'spent']);
      return nerve;
    };
    expect(left('middle'), 'sent from elsewhere, and there for the third breath').toEqual([5, 3, 4]);
    expect(left('reserve'), 'led off by yourself').toEqual([5, 5, 5]);
    const r = drawn(battle(), { ours: all(5), theirs: all(5) }), right = () => partOf(r, OURS, 'right').memo.moves.at(-1);
    does(r, 'send-rider right', 'take');
    expect([right(), fieldOf(r.view)?.ridersLeft]).toEqual(['hold', 3]);
    does(r, 'stand');
    expect([partOf(r, OURS, 'right').told?.aim, right()]).toEqual(['take', 'press']);
  });
});

describe('a chase', () => {
  // War.md 8, step 3 and step 1, and people.md 7: a captain of strike whose enemy runs goes after them, unless told not to, and is in line again three breaths later.
  // They go in the third breath and do something else in the sixth. Step 1 comes before both leaders choose, so they may be drawn in line once the fifth is over.
  proof('takes a part off the field for three breaths, and not one that was told to stay', () => {
    const after = (told: Stand['told']) => {
      const r = drawn(battle(), {
        ours: { ...all(5), left: { men: 500, nerve: 5, code: 'LSE-DNHC', told: told! } },
        theirs: { ...all(5), right: { men: 100, nerve: 1, code: 'LII-NHDC' }, middle: { men: 250, nerve: 5, told: 'take' } },
      });
      const days = [1, 2, 3, 4, 5, 6].map(() => { does(r, 'stand'); const { state, memo } = partOf(r, OURS, 'left'); return { state, chases: memo.moves.at(-1) === 'chase' }; });
      return { chases: days.map((x) => x.chases), state: days.map((x) => x.state) };
    };
    const gone = after('take'), stays = after(sentence('take', { doNot: { aim: 'chase', about: null } }));
    expect(gone.chases).toEqual([false, false, true, true, true, false]);
    expect([0, 1, 2, 3, 5].map((i) => gone.state[i])).toEqual(['line', 'line', 'away', 'away', 'line']);
    expect(stays).toEqual({ chases: Array.from({ length: 6 }, () => false), state: Array.from({ length: 6 }, () => 'line') });
  });
});

describe('breaking off', () => {
  // War.md 8, `break-off`: whoever still keeps their sentence steps back for two breaths and is off, whole. The others run.
  proof('saves whoever still keeps heart, and nobody else', () => {
    const r = drawn(battle(), { ours: { ...all(4), left: { men: 250, nerve: 1, code: 'LSI-NHDC' } }, theirs: all(4) });
    does(r, 'break-off');
    expect(partOf(r, OURS, 'left').state).toBe('broken');
    expect([partOf(r, OURS, 'middle'), partOf(r, OURS, 'right')].map((p) => p.memo.moves.at(-1))).toEqual(['give', 'give']);
    const day = fight(r, by());
    expect([day.breaths, day.won]).toEqual([1, THEIRS]);
    expect(['b:kolmet', 'b:sunnet'].map((id) => r.war.bands[id as `b:${string}`]?.men)).toEqual([250, 250]);
  });
});

describe('chance', () => {
  // PLAN.md 2.10: nothing is rolled when you choose. War.md 8: there are no dice in a battle.
  proof('has no part in a battle: the same field and the same acts have the same end in every world', () => {
    for (let i = 0; i < 6; i++) {
      const d = dice(100 + i), lines = { ours: anyPlan(d, 1000, 'ours'), theirs: anyPlan(d, 1100, 'theirs') }, ends = [0, 1, 77, 4242].map((other) => {
        const r = drawn(battle(BIG, { watched: false }), lines);
        r.s.seed += other;
        const { rows, won, ends: last } = fight(r, likeThem());
        return { rows, won, men: last.map((f) => f.data) };
      });
      for (const end of ends) expect(end, `field ${i}`).toEqual(ends[0]);
    }
  });

  // PLAN.md 3.1: whoever keeps the seed and the acts has the whole campaign. A copy opened between two breaths goes on as if nobody had closed it.
  proof('does not come back with an old copy either', () => {
    const d = dice(7), r = drawn(battle(), { ours: anyPlan(d, 1000, 'ours'), theirs: anyPlan(d, 1000, 'theirs') });
    for (let i = 0; i < 3 && isDay(r); i++) does(r, 'stand');
    const again = r.again(), first = fight(r, by()), second = fight(again, by());
    expect(second).toEqual(first);
    expect(again.k.hash(again.s)).toBe(r.k.hash(r.s));
  });

  const captor: PersonId = 'p:merrun';
  const broken = (says: 'as-you-would' | 'refuses', seed = 0): Reign => {
    const r = drawn(battle(BIG, { says: { [captor]: says } }), pressed(1, { middle: { men: 100, nerve: 1, code: 'LII-NHDC' } }));
    r.s.seed += seed;
    for (let i = 0; i < 4 && partOf(r, OURS, 'middle').state === 'line'; i++) does(r, 'stand');
    expect(partOf(r, OURS, 'middle').state, 'a hundred shaken men before five hundred').toBe('broken');
    return r;
  };
  // PLAN.md 2.7: when you choose, no roll decides who lives, and that holds for you too. War.md 11: in the breath you are given you may ride,
  // and whoever stays is taken, and killed only if somebody already knew why he would be.
  proof('does not decide what becomes of you when you stay with men who have run', () => {
    for (const says of ['as-you-would', 'refuses'] as const) for (const seed of [0, 1, 2, 3, 4, 5]) {
      const r = broken(says, seed);
      for (let i = 0; i < 3 && isDay(r) && !r.war.taken[YOU]; i++) does(r, 'stand');
      r.until(r.now + 180);
      expect(r.war.taken[YOU]?.by, `${says}, world ${seed}`).toBe(THEIRS);
      expect(r.s.slices.court.people[YOU]?.dead).toBeNull();
      expect(r.view.captive?.by).toBe(THEIRS);
    }
    const rides = broken('as-you-would');
    does(rides, 'ride reserve');
    while (isDay(rides)) does(rides, 'stand');
    rides.days(1);
    expect([rides.war.taken[YOU], rides.view.captive], 'one breath was yours').toEqual([undefined, null]);
  });
});

describe('the evening before', () => {
  // War.md 6: under 300 men, or under three captains, on either side make one front and a reserve. The council opens with a plan that you may leave as it is.
  proof('puts the strongest in the middle and the fewest behind, on one front if either side is small', () => {
    const small = battle(SMALL).war.field!, r = battle(BIG), big = r.war.field!, mine = (x: (typeof PARTS_OF_A_LINE)[number]) => partOf(r, OURS, x);
    expect([small.fronts.length, big.fronts.length]).toEqual([1, 3]);
    for (const side of small.parts) for (const x of ['left', 'right'] as const) expect([side[x].state, side[x].bands]).toEqual(['spent', []]);
    expect([mine('middle').captain, mine('reserve').captain]).toEqual([OUR_CAPTAINS.middle, OUR_CAPTAINS.reserve]);
    for (const x of PARTS_OF_A_LINE) expect(mine(x).bands.map((id) => r.war.bands[id]?.captain)).toEqual([mine(x).captain]);
    for (const x of ['left', 'middle', 'right'] as const) expect(mine(x).told?.aim, 'you came to take it').toBe('take');
  });
});
