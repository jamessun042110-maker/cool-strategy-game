/** Everything said that somebody may later point to: how it is made, when it is due, and how it ends. */
import { describe, expect } from 'vitest';
import type { Decision, Act, Charge, Fact, Minute } from '@holds/contracts';
import { ACRE, DAY, day, goal, holder, HOME, KITCHEN, MORL, proof, RADDA, sentence, Stage, ULPET, YOU, type World } from './stage.ts';

/** Radda says before others that she will be in Thin Acre by a day. Whether she goes is for the test. */
const word = (due: Minute, more: Partial<Act> = {}, w: World = {}): Stage => {
  const g = new Stage(w);
  return g.does(RADDA, 'promise', { to: [MORL], before: [ULPET], give: [goal('comes', RADDA, ACRE)], say: sentence('leave', { at: ACRE, by: due }), ...more }).run(300);
};
const loud = (f: Fact | undefined, fits: Partial<Charge>): Charge[] =>
  (f?.charges ?? []).filter((c) => Object.entries(fits).every(([k, x]) => JSON.stringify(c[k as keyof Charge]) === JSON.stringify(x)));

describe('a word that is given', () => {
  // contracts, `Vow`: everything said that somebody may later point to. people.md 4: a word before others weighs otherwise, so Court has to keep who heard it.
  proof('is kept as it was said, with whoever said it, to whom, and who else heard it', () => {
    for (const [verb, kind] of [['promise', 'promise'], ['swear', 'oath'], ['threaten', 'threat']] as const) {
      const g = new Stage(), give = [goal('comes', RADDA, ACRE)];
      g.does(RADDA, verb, { to: [MORL], before: [ULPET], give, say: sentence('leave', { at: ACRE, by: day(20) }) }).run(DAY);
      const [v, second] = g.vows(RADDA);
      expect(second, verb).toBeUndefined();
      expect(v, verb).toMatchObject({ kind, by: RADDA, to: [MORL], due: day(20), state: 'open', words: { verb, give } });
      expect([...v!.to, ...v!.heard], verb).toEqual(expect.arrayContaining([MORL, ULPET]));
      expect(v!.heard, verb).not.toContain(holder(ACRE));
      const f = g.made('vow.made', (x) => x.data.vow === v!.id)[0]!;
      for (const who of [MORL, ULPET]) expect(g.knows(who, f.id), `${verb}, ${who}`).toBe(true);
    }
  });

  // people.md 4, last lines: "your word kept" is R+1 gave, or R+3 if it hurt, and L+1 for whoever is only shown it.
  proof('is kept when it has come about, and whoever got it reads that in it', () => {
    const g = word(day(14)).change((s) => { s.slices.time.bodies[MORL]!.at = ACRE; });
    g.does(RADDA, 'go', { at: ACRE, venue: 'road', say: sentence('leave', { at: ACRE }) }).until(day(18));
    expect(g.made('came', (f) => f.by === RADDA && f.where === ACRE)).toHaveLength(1);
    expect(g.vows(RADDA).map((v) => v.state)).toEqual(['kept']);
    const kept = g.made('vow.kept', (f) => f.data.vow === g.vows(RADDA)[0]!.id);
    expect(kept).toHaveLength(1);
    expect(kept[0]!.charges.filter((c) => c.fn === 'R' && c.mode === 'gave' && c.sign === 1 && c.on.includes(MORL) && (c.size === 1 || (c.size === 3 && c.good)))).toHaveLength(1);
    expect(loud(kept[0], { fn: 'L', size: 1, sign: 1, on: [] })).toHaveLength(1);
    expect(g.made('vow.broken')).toEqual([]);
  });

  // people.md 4: broken is R-3 pressed, as harm, with the id `word_broken`, and L-2 for whoever is only shown it.
  proof('is broken when its day has passed and nothing came of it, and not a day sooner', () => {
    const g = word(day(14)).until(day(14) - 1);
    expect(g.vows(RADDA).map((v) => v.state)).toEqual(['open']);
    expect(g.made('vow.broken')).toEqual([]);
    g.until(day(18));
    expect(g.vows(RADDA).map((v) => v.state)).toEqual(['broken']);
    const [f, second] = g.made('vow.broken');
    expect(second).toBeUndefined();
    expect(f!.at).toBeGreaterThanOrEqual(day(14));
    expect(g.knows(MORL, f!.id)).toBe(true);
    expect(loud(f, { fn: 'R', size: 3, sign: -1, mode: 'pressed', harm: true, act: 'word_broken' }).filter((c) => c.on.includes(MORL))).toHaveLength(1);
    expect(loud(f, { fn: 'L', size: 2, sign: -1, on: [] })).toHaveLength(1);
  });

  // PLAN.md 2.3, the tie `Word`: between two living people. land-and-rivals.md 5, "Marriages outlive rulers": oaths and promises end. Section 11: as the news arrives.
  // Everybody here is in the house and sees it. How an ended one is written down is not said, only that it is neither open nor broken.
  proof('ends with the death of either of the two, and nobody has broken it then', () => {
    for (const [dead, verb] of [[RADDA, 'promise'], [MORL, 'promise'], [RADDA, 'swear'], [MORL, 'swear']] as const) {
      const g = word(day(14), { verb });
      expect(g.vows(RADDA)).toHaveLength(1);
      g.dies(dead, [YOU, ...[RADDA, MORL, ULPET].filter((x) => x !== dead)]);
      g.until(day(14) + 40 * DAY);
      expect(g.made('vow.broken').map((f) => f.at), `${dead} dies after "${verb}"`).toEqual([]);
      expect(g.vows(RADDA).map((v) => v.state), `${dead} dies after "${verb}"`).not.toContain('open');
    }
  });
});

describe('an answer', () => {
  const give = goal('comes', RADDA, ACRE), want = goal('comes', MORL, KITCHEN);
  const offered = (says: Decision['does'], w: World = {}): Stage =>
    new Stage({ ...w, says: () => says }).does(RADDA, 'offer', { to: [MORL], before: [ULPET], give: [give], want: [want], say: sentence('leave', { at: KITCHEN, by: day(20) }) }).run(120);
  // people.md 6, "What a yes makes": a vow for each side that still owes something, due at `say.by`, and the words turned round for whoever says yes.
  proof('that says yes to an offer binds both of them to the same day, and one that says no binds nobody', () => {
    for (const says of ['as-you-would', 'own-way', 'usual'] as const) {
      const g = offered(says), [mine] = g.vows(RADDA), [theirs] = g.vows(MORL);
      expect([g.vows(RADDA).length, g.vows(MORL).length], says).toEqual([1, 1]);
      expect(mine, says).toMatchObject({ to: [MORL], due: day(20), state: 'open', words: { give: [give] } });
      expect(theirs, says).toMatchObject({ to: [RADDA], due: day(20), state: 'open', words: { give: [want] } });
    }
    for (const says of ['refuses', 'stalls'] as const) {
      const g = offered(says);
      expect(g.made('answered', (f) => f.by === MORL)[0]?.data.does, says).toBe(says);
      expect([g.vows(RADDA), g.vows(MORL)], says).toEqual([[], []]);
    }
  });

  // The same table: you say yes yourself, with a `promise` whose `about` is the fact of the offer. people.md 16: `decide` is never called for the leader.
  proof('to an offer made to you is your own to give, and until you give it nobody is bound', () => {
    const theirs = goal('comes', RADDA, ACRE), yours = goal('comes', YOU, KITCHEN), by = day(20);
    const g = new Stage().does(RADDA, 'offer', { to: [YOU], give: [theirs], want: [yours], say: sentence('leave', { at: KITCHEN, by }) }).run(240);
    const offer = g.facts.find((f) => f.act?.verb === 'offer' && f.act.by === RADDA && f.by === RADDA)!;
    expect(g.knows(YOU, offer.id)).toBe(true);
    expect([g.vows(RADDA), g.vows(YOU), g.decided.filter((x) => x.who === YOU)]).toEqual([[], [], []]);
    g.does(YOU, 'promise', { to: [RADDA], about: offer.id, give: [yours], say: sentence('leave', { at: KITCHEN, by }) }).run(10);
    expect(g.vows(RADDA)).toMatchObject([{ to: [YOU], due: by, state: 'open', words: { give: [theirs] } }]);
    expect(g.vows(YOU)).toMatchObject([{ to: [RADDA], due: by, state: 'open', words: { give: [yours] } }]);
    expect(g.decided.filter((x) => x.who === YOU)).toEqual([]);
  });
});

describe('what somebody says will be so', () => {
  const coming = goal('comes', holder(ACRE), HOME);
  const claim = (): Stage => new Stage().does(RADDA, 'tell', { to: [MORL], claims: coming }).run(1);
  // people.md 4, `tell`: every claim makes a vow of the kind `forecast`, true or not, after 30 days if it has no date, and it is broken for whoever waits in vain.
  proof('is held against them after thirty days in which it did not come about, and not if it did', () => {
    const g = claim(), said = g.facts.find((f) => f.act?.verb === 'tell' && f.act.by === RADDA)!, [v] = g.vows(RADDA);
    expect(v).toMatchObject({ kind: 'forecast', by: RADDA, to: [MORL], due: said.at + 30 * DAY, state: 'open', words: { claims: coming } });
    g.until(v!.due! - 1);
    expect(g.vows(RADDA)[0]?.state).toBe('open');
    g.until(v!.due! + 3 * DAY);
    expect(g.vows(RADDA)[0]?.state).toBe('broken');
    expect(g.made('vow.broken', (f) => f.data.vow === v!.id && g.knows(MORL, f.id))).toHaveLength(1);
    // Here he does come, before the eyes of whoever was told.
    const right = claim();
    expect(right.vows(RADDA)).toHaveLength(1);
    right.does(holder(ACRE), 'go', { at: HOME, venue: 'road', say: sentence('leave', { at: HOME }) }).until(day(8) + 40 * DAY);
    const came = right.made('came', (f) => f.by === holder(ACRE) && f.where === HOME)[0]!;
    expect(right.knows(MORL, came.id)).toBe(true);
    expect(right.made('vow.broken')).toEqual([]);
  });
});
