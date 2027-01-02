/** Where a custom of 1190 ends: whom it does not touch, when it is over, and what it is not about. */
import { describe, expect, it } from 'vitest';
import type { Act, Decision, Fact, FactData, PersonId, Ref } from '@holds/contracts';
import { CUSTOMS } from '../../src/usages/index.ts';
import { MONTH } from '../../src/who.ts';
import { goal, say, YOU } from '../world.ts';
import { ANN, BO } from './village.ts';
import { CAMP, FAR, Steppe } from './steppe.ts';

const CID: PersonId = 'p:cid', DEE: PersonId = 'p:dee', LORD: PersonId = 'p:lord', YEAR = 360;
const grain = (who: PersonId, n = 50) => ({ want: [goal('gets', who, 's:grain', n)] }), boat = { want: [goal('gets', YOU, 'l:ferry/boat')] };

describe('a yes binds like an oath, and only a yes', () => {
  const vow = (kind: 'promise' | 'oath' | 'treaty' | 'threat' | 'forecast', how: 'vow.broken' | 'vow.kept', late: number | null, by: PersonId = YOU): string[][] => {
    const w = new Steppe('yes-is-oath');
    for (const x of [ANN, BO]) w.lives(x);
    w.pleads(ANN, grain(ANN));
    const text = w.act('promise', [ANN], { by });
    w.s.slices.court.vows['v:1'] = { id: 'v:1', kind, by, to: [ANN], words: text, heard: [ANN, BO], due: late === null ? null : w.now, state: 'open' };
    w.later(1 + (late ?? 0));
    w.tell(w.fact(how, { vow: 'v:1' }, { by, who: [ANN], act: text, seenBy: [YOU, ANN, BO] }));
    return w.broken('yes-is-oath');
  };
  it('a threat or a guess that does not come true wrongs nobody, and neither does the word of somebody else', () => {
    for (const kind of ['promise', 'oath', 'treaty'] as const) expect(vow(kind, 'vow.broken', 0), kind).toEqual([[BO]]);
    for (const kind of ['threat', 'forecast'] as const) expect(vow(kind, 'vow.broken', 0), kind).toEqual([]);
    expect(vow('promise', 'vow.broken', 0, CID)).toEqual([]);
  });
  it('kept too late it wrongs the one it was given to, and kept in time or without a day nobody', () => {
    expect(vow('promise', 'vow.kept', 0)).toEqual([[ANN]]);
    expect(vow('promise', 'vow.kept', null)).toEqual([]);
    expect(vow('promise', 'vow.kept', -1)).toEqual([]);
  });
  it('only whoever asks you for something says it', () => {
    const w = new Steppe('yes-is-oath');
    w.lives(ANN); w.lives(BO);
    w.pleads(ANN, { about: FAR });
    w.pleads(ANN, { to: [BO], before: [YOU], ...grain(ANN) });
    expect(w.told('yes-is-oath')).toBe(0);
  });
  it('whoever is glad to do it, and will do it badly, lies to nobody', () => {
    const w = new Steppe('yes-is-oath'), asked = w.act('ask', [ANN], { ...boat, before: [BO] }), glad = { by: ANN, about: asked, does: 'says-yes-does-little', asksFor: null, hides: null, because: [{ kind: 'habit', weight: 0, fact: null, fn: null, line: 'x' }] } as Decision;
    const turn = (d: Decision): string => CUSTOMS['yes-is-oath']!.turns!(w.kit, ANN, asked, d, w.s).does;
    expect([turn(glad), turn({ ...glad, because: [{ ...glad.because[0], kind: 'fear' }] })]).toEqual(['says-yes-does-little', 'refuses']);
  });
});

describe('the cups, and who stands highest', () => {
  const table = (): Steppe => {
    const w = new Steppe('cup-order');
    for (const x of [ANN, BO, CID, LORD]) w.lives(x);
    w.place('l:big', { holder: ANN, households: 900 });
    w.place('l:small', { holder: BO, households: 100 });
    w.feast(BO, ANN);
    return w.later(1);
  };
  it('a khan has all the tents behind him that have sworn to him, and drinks before his own chiefs', () => {
    const w = table();
    w.s.slices.land.places['l:big']!.answersTo = 'w:far';
    w.s.slices.rivals.powers['w:far'] = { id: 'w:far', head: LORD } as never;
    w.feast(LORD, ANN);
    expect(w.broken('cup-order')).toEqual([]);
    w.later(1).feast(ANN, LORD);
    expect(w.broken('cup-order')).toEqual([[LORD]]);
  });
  it('whoever was raised above their place knows it, from the second time on', () => {
    const w = new Steppe('cup-order'), good = (): number => w.s.slices.mind.stances[BO]?.find((x) => x.about === YOU)?.picture.near.L ?? 0;
    w.lives(ANN); w.lives(BO);
    w.place('l:big', { holder: ANN, households: 900 });
    const take = (f: Fact): number => CUSTOMS['cup-order']!.takes!(w.kit, BO, f, w.s)?.charges.filter((c) => c.good).length ?? 0;
    expect(take(w.feast(BO, ANN))).toBe(0);
    w.later(1);
    expect(take(w.feast(BO, ANN))).toBe(1);
    expect(take(w.feast(ANN, BO))).toBe(0);
    expect(good()).toBeGreaterThanOrEqual(0);
  });
  it('among those without tents the eldest goes before the younger, if a chief is there; a brother of yours is no parent; alone nobody is passed over', () => {
    const w = table();
    w.related(YOU, CID, 'sibling');
    w.feast(ANN, CID);
    w.feast(BO);
    expect(w.broken('cup-order')).toEqual([]);
    w.s.slices.land.places['l:big']!.households = w.s.slices.land.places['l:small']!.households = 0;
    w.place(CAMP, { holder: LORD, households: 10 });
    w.s.slices.court.people[CID]!.born = -70 * YEAR * 1440;
    w.feast(ANN, BO, CID, LORD);
    expect(w.broken('cup-order')).toEqual([[LORD]]);
  });
  it('at somebody else\'s table it is not your matter', () => {
    const w = table();
    w.tell(w.fact('met', { evening: false } as never, { by: CID, who: [BO, ANN], act: w.act('see', [BO, ANN], { by: CID, venue: 'table' }), seenBy: [YOU, ANN, BO] }));
    w.tell(w.fact('met', { evening: false } as never, { who: [BO, ANN], act: w.act('see', [BO, ANN], { venue: 'hall' }), seenBy: [YOU, ANN, BO] }));
    expect(w.broken('cup-order')).toEqual([]);
  });
});

describe('a guest, and who is none', () => {
  const SON: PersonId = 'p:son';
  /** You have been told how it is done here. */
  const camp = (): Steppe => { const w = new Steppe('guest'); w.comes(CID); w.asks(CID, { about: FAR }); w.later(1); return w; };
  const hurt = (w: Steppe): string[][] => w.broken('guest');
  it('one question to a chief and his son offends each of them once', () => {
    for (const both of [true, false]) {
      const w = camp();
      w.comes(ANN); w.comes(SON);
      if (both) w.tell(w.does('ask', [ANN, SON], { about: FAR }, 'asked'));
      else for (const [x, y] of [[ANN, SON], [SON, ANN]] as const) w.tell(w.does('ask', [x], { about: FAR, before: [y] }, 'asked'));
      expect(hurt(w)).toEqual([[ANN, SON]]);
      expect([w.wounds(ANN).length, w.wounds(SON).length]).toEqual([1, 1]);
    }
  });
  it('a present, a post and an answer to what they wanted are no question', () => {
    const play = (f: (w: Steppe) => Partial<Act> & { verb: Act['verb'] }): string[][] => { const w = camp(); w.comes(ANN); const { verb, ...a } = f(w); w.tell(w.does(verb, [ANN], a, 'asked')); return hurt(w); };
    expect(play(() => ({ verb: 'offer', give: [goal('gets', ANN, 's:silver', 300)] }))).toEqual([]);
    expect(play(() => ({ verb: 'appoint', about: 'j:judge@l:ferry' }))).toEqual([]);
    expect(play((w) => ({ verb: 'offer', about: w.pleads(ANN, grain(ANN)).id, give: [goal('gets', ANN, 's:grain', 20)], want: [goal('comes', ANN, CAMP)] }))).toEqual([]);
    expect(play(() => ({ verb: 'offer', give: [goal('gets', ANN, 's:silver', 300)], want: [goal('comes', ANN, CAMP)] }))).toEqual([[ANN]]);
    expect(play(() => ({ verb: 'offer', give: [goal('gets', ANN, 's:silver', 300)], say: say('guard', CAMP) }))).toEqual([[ANN]]);
    expect(play(() => ({ verb: 'ask', about: FAR }))).toEqual([[ANN]]);
    expect(play(() => ({ verb: 'ask', about: FAR, venue: 'letter' }))).toEqual([]);
  });
  it('an order or a judgement is as bad as a question, and a word to somebody else is none', () => {
    for (const kind of ['order.given', 'judged'] as const) { const w = camp(); w.comes(ANN); w.tell(w.does(kind === 'judged' ? 'judge' : 'order', [ANN], { say: say('guard', CAMP) }, kind)); expect(hurt(w), kind).toEqual([[ANN]]); }
    const w = camp();
    w.comes(ANN); w.lives(BO);
    w.tell(w.does('ask', [BO], { about: FAR, before: [ANN] }, 'asked'));
    w.tell(w.does('ask', [ANN], { by: BO, about: FAR, before: [YOU] }, 'asked'));
    w.tell(w.does('tell', [ANN], { about: null }, 'told'));
    expect(hurt(w)).toEqual([]);
  });
  it('nobody who sits in your council or has a post in your camp, no prisoner, nobody during a battle, and nobody of another people', () => {
    const play = (f: (w: Steppe) => void): string[][] => { const w = camp(); w.comes(ANN); f(w); w.tell(w.does('ask', [ANN], { about: FAR }, 'asked')); return hurt(w); };
    expect(play(() => undefined)).toEqual([[ANN]]);
    expect(play((w) => { w.s.slices.court.seats[3] = ANN; })).toEqual([]);
    expect(play((w) => { w.post('judge', ANN); })).toEqual([]);
    expect(play((w) => { w.post('judge', ANN, FAR); })).toEqual([[ANN]]);
    expect(play((w) => { w.s.slices.war.taken[ANN] = { by: YOU, since: 0 } as never; })).toEqual([]);
    expect(play((w) => { w.s.slices.war.field = { at: CAMP } as never; })).toEqual([]);
    expect(play((w) => { w.s.slices.war.field = { at: FAR } as never; })).toEqual([[ANN]]);
    expect(play((w) => { w.s.slices.land.usages = [{ people: 'n:salt', id: 'guest' }]; })).toEqual([]);
    expect(play((w) => { w.body(ANN, FAR); })).toEqual([]);
  });
  it('whoever stands by is offended too only if they rode with them, are guests themselves, and have had nothing', () => {
    const play = (f: (w: Steppe) => void, seen = true): string[][] => { const w = camp(); w.comes(SON); f(w); w.comes(ANN); w.tell(w.does('ask', [ANN], { about: FAR, before: seen ? [SON] : [] }, 'asked')); return hurt(w); };
    expect(play(() => undefined)).toEqual([[ANN, SON]]);
    expect(play(() => undefined, false)).toEqual([[ANN]]);
    expect(play((w) => { w.feast(SON); })).toEqual([[ANN]]);
    expect(play((w) => { w.later(3); })).toEqual([[ANN]]);
    expect(play((w) => { w.s.slices.court.seats[3] = SON; })).toEqual([[ANN]]);
    expect(play((w) => { w.s.slices.court.people[SON]!.home = 'l:mill'; })).toEqual([[ANN]]);
  });
  it('whoever ate with you and comes back from an errand of yours is no new guest, and whoever comes again is', () => {
    const play = (errand: boolean): string[][] => {
      const w = camp();
      w.comes(ANN); w.feast(ANN);
      const f = w.tell(w.does('order', [ANN], { say: say('bring', CID) }, 'order.given'));
      w.later(1);
      w.tell(w.fact('came', { from: FAR }, { by: ANN, where: CAMP, act: w.act('go', [], { by: ANN, cause: errand ? [f.id] : [] }), seenBy: [ANN, YOU] }));
      w.tell(w.does('ask', [ANN], { about: FAR }, 'asked'));
      return hurt(w);
    };
    expect([play(true), play(false)]).toEqual([[], [[ANN]]]);
  });
  it('fed at the table or with a gift they say all, also your own chief whom you have not sat down with for months, and nobody says it to an empty tent', () => {
    const play = (f: (w: Steppe) => void, after: (w: Steppe) => void = () => undefined, rung: 2 | 3 | 4 = 2): boolean => {
      const w = camp();
      w.comes(ANN);
      w.s.slices.land.places[FAR]!.answersTo = 'w:you'; w.s.slices.land.places[FAR]!.holder = ANN;
      w.s.slices.mind.pairs[`${ANN}|${YOU}`] = { since: w.now - 6 * MONTH, hardship: null, flipsAt: 40, parts: 9 };
      const x = w.bad(ANN);
      w.keeps(ANN, x, rung);
      f(w);
      w.hours(0.5);
      after(w);
      w.hours(2);
      w.carry();
      return w.knows(YOU, x);
    };
    expect(play(() => undefined)).toBe(false);
    expect(play((w) => { w.feast(BO, ANN); })).toBe(true);
    expect(play((w) => { w.gives(ANN); })).toBe(true);
    expect(play((w) => { w.feast(ANN); }, () => undefined, 4)).toBe(false);
    expect(play((w) => { w.gives(ANN); }, (w) => w.body(YOU, FAR))).toBe(false);
  });
});

describe('a gift, and what is none', () => {
  const ask = boat;
  const yes = (f: (w: Steppe) => void, after = 100, how: Partial<Act> & { verb?: Act['verb'] } = ask): boolean => {
    const w = new Steppe('gift-returned');
    w.lives(ANN, 'LSI-CNDH', {}, { fear: goal('gets', YOU, 'l:ferry/boat') });
    f(w);
    w.later(after);
    return w.asks(ANN, how).because[0].line === 'custom.gift-returned.told';
  };
  it('a small one, a price, a debt paid, what was theirs, and what is older than three years bind nobody', () => {
    expect(yes((w) => { w.gives(ANN); })).toBe(true);
    expect(yes(() => undefined)).toBe(false);
    expect(yes((w) => { w.gives(ANN, 3); })).toBe(false);
    expect(yes((w) => { w.gives(ANN); }, 3 * YEAR - 1)).toBe(true);
    expect(yes((w) => { w.gives(ANN); }, 3 * YEAR + 1)).toBe(false);
    expect(yes((w) => { w.pleads(ANN, grain(ANN, 200)); w.later(1); w.gives(ANN); })).toBe(false);
    expect(yes((w) => { w.pleads(ANN, { want: [goal('gets', ANN, 's:silver', 200)] }); w.later(1); w.gives(ANN); })).toBe(true);
    expect(yes((w) => { w.pleads(BO, grain(BO, 200)); w.later(1); w.gives(ANN); })).toBe(true);
    expect(yes((w) => { w.pleads(ANN, grain(ANN, 200)); w.later(91); w.gives(ANN); })).toBe(true);
    expect(yes((w) => { w.gives(ANN, 200, { want: [goal('comes', ANN, CAMP)] }); })).toBe(false);
    // An answer to a plain question pays nothing back.
    expect(yes((w) => { w.gives(ANN); w.later(1); w.asks(ANN, { about: FAR }); })).toBe(true);
    expect(yes((w) => { w.gives(ANN); w.later(1); w.asks(ANN, ask); })).toBe(false);
  });
  it('what you had promised, or a judge had them given, is a price, and what was paid for it once is not paid twice', () => {
    const vow = (w: Steppe, to: PersonId): void => { w.tell(w.fact('vow.made', { vow: 'v:1' } as FactData['vow.made'], { who: [to], act: w.act('promise', [to], { give: [goal('gets', to, 's:grain', 200)] }), seenBy: [YOU, to] })); w.later(1); };
    expect(yes((w) => { vow(w, ANN); w.gives(ANN); })).toBe(false);
    expect(yes((w) => { vow(w, BO); w.gives(ANN); })).toBe(true);
    expect(yes((w) => { vow(w, ANN); w.gives(ANN); w.later(1); w.gives(ANN); })).toBe(true);
    expect(yes((w) => { w.tell(w.does('judge', [YOU], { by: BO, want: [goal('gets', ANN, 's:grain', 200)] }, 'judged')); w.later(1); w.gives(ANN); })).toBe(false);
  });
  it('whoever has come to your war for it is even', () => {
    expect(yes((w) => { w.gives(ANN); w.later(1); w.tell(w.fact('answered', { does: 'as-you-would', asksFor: null }, { by: ANN, who: [YOU], act: w.act('call', [ANN]), seenBy: [ANN, YOU] })); })).toBe(false);
    expect(yes((w) => { w.gives(ANN); w.later(1); w.tell(w.fact('answered', { does: 'refuses', asksFor: null }, { by: ANN, who: [YOU], act: w.act('call', [ANN]), seenBy: [ANN, YOU] })); })).toBe(true);
    expect(yes((w) => { w.tell(w.fact('answered', { does: 'as-you-would', asksFor: null }, { by: ANN, who: [YOU], act: w.act('call', [ANN]), seenBy: [ANN, YOU] })); w.later(1); w.gives(ANN); })).toBe(true);
  });
  it('a refusal after their gift wrongs them only if you never gave anything back, and only for a request', () => {
    const play = (f: (w: Steppe) => void, asks: Partial<Act> = { want: [goal('gets', ANN, 's:hands', 20)] }, n = 300, after = 400): string[][] => {
      const w = new Steppe('gift-returned');
      w.lives(ANN); w.lives(BO);
      w.tell(w.does('share', [YOU], { by: ANN, give: [goal('gets', YOU, 's:silver', n)] }, 'shared'));
      w.later(1);
      f(w);
      w.later(after);
      w.refuses(w.pleads(ANN, asks));
      return w.broken('gift-returned');
    };
    expect(play(() => undefined)).toEqual([[ANN]]);
    expect(play((w) => { w.gives(ANN, 200); })).toEqual([]);
    expect(play((w) => { w.gives(ANN, 1); })).toEqual([[ANN]]);
    // Silver for the camp they hold has no name on it but the camp's.
    expect(play((w) => { w.place('l:mill', { holder: ANN, households: 50 }); w.tell(w.does('share', [], { give: [goal('gets', 'l:mill', 's:silver', 900)] }, 'shared')); })).toEqual([[ANN]]);
    expect(play((w) => { w.place('l:mill', { holder: ANN, households: 50 }); w.tell(w.fact('shared', null as never, { who: [ANN], act: w.act('share', [], { give: [goal('gets', 'l:mill', 's:silver', 900)] }), seenBy: [YOU, ANN] })); })).toEqual([]);
    expect(play((w) => { w.gives(BO, 10); })).toEqual([[ANN]]);
    expect(play(() => undefined, { about: FAR })).toEqual([]);
    expect(play(() => undefined, undefined, 2)).toEqual([]);
    expect(play(() => undefined, undefined, 300, 3 * YEAR + 1)).toEqual([]);
  });
});

describe('their own lord, and who is none', () => {
  const camp = (): Steppe => {
    const w = new Steppe('lay-hands');
    w.comes(LORD); w.comes(ANN); w.lives(BO); w.lives(DEE);
    w.s.slices.rivals.powers['w:far'] = { id: 'w:far', head: LORD } as never;
    return w;
  };
  const refuses = (w: Steppe, who: PersonId, more: Partial<Act>): boolean => w.asks(who, more).because[0].line.startsWith('custom.lay-hands');
  const seize = { say: say('bring', LORD) };
  it('whoever holds their home, heads their power, or has given them a post or an order', () => {
    const none = camp();
    expect(refuses(none, ANN, seize)).toBe(false);
    const home = camp(); home.s.slices.land.places[FAR]!.holder = LORD;
    expect(refuses(home, ANN, seize)).toBe(true);
    const power = camp(); power.place('l:mill', { holder: ANN, answersTo: 'w:far' });
    expect(refuses(power, ANN, seize)).toBe(true);
    for (const kind of ['order.given', 'post.given', 'war.called'] as const) {
      const w = camp(), f = w.does('order', [ANN], { by: LORD }); w.s.facts[f.id] = { ...f, kind } as Fact;
      expect(refuses(w, ANN, seize), kind).toBe(true);
      expect(refuses(w, BO, seize), kind).toBe(false);
    }
    const said = camp(); said.does('tell', [ANN], { by: LORD });
    expect(refuses(said, ANN, seize)).toBe(false);
  });
  it('to take, chase, kill or rob of freedom is to lay hands on somebody, and to talk to them, feed them or take their silver is not', () => {
    const play = (more: Partial<Act>): boolean => { const w = camp(); w.s.slices.land.places[FAR]!.holder = LORD; return refuses(w, ANN, more); };
    for (const aim of ['take', 'chase', 'raid', 'burn', 'bring'] as const) expect(play({ say: say(aim, LORD) }), aim).toBe(true);
    for (const aim of ['win-over', 'guard', 'feed'] as const) expect(play({ say: say(aim, LORD) }), aim).toBe(false);
    for (const g of [goal('dies', LORD), goal('is-away', LORD), goal('loses', LORD, 't:freedom'), goal('loses', LORD)]) expect(play({ want: [g] }), `${g.that} ${g.what}`).toBe(true);
    for (const g of [goal('loses', LORD, 's:silver', 5), goal('gets', LORD, 's:silver', 5), goal('dies', BO)]) expect(play({ want: [g] }), `${g.that} ${g.what}`).toBe(false);
    expect(play({ by: LORD, want: [goal('is-away', LORD)] })).toBe(false);
  });
  it('whoever offers you their own lord says themselves that it is not done, and whoever offers anything else says nothing', () => {
    const play = (give: Act['give'], by: PersonId = ANN): number => { const w = camp(); w.s.slices.land.places[FAR]!.holder = LORD; w.tell(w.does('offer', [YOU], { by, give }, 'asked')); return w.told('lay-hands'); };
    expect(play([goal('loses', LORD, 't:freedom')])).toBe(1);
    expect(play([goal('loses', LORD, 't:freedom')], BO)).toBe(0);
    expect(play([goal('gets', YOU, 's:silver', 5)])).toBe(0);
    expect(play([goal('dies', BO)])).toBe(0);
  });
  it('whoever beats a lord who was not theirs has betrayed nobody, and a reward counts only for whoever knows what it is for', () => {
    const deed = (by: PersonId, seenBy: PersonId[], then: (w: Steppe) => void = () => undefined): Steppe => {
      const w = camp(); w.s.slices.land.places[FAR]!.holder = LORD;
      w.tell(w.fact('said', null as never, { by: YOU, who: [BO] }));
      w.tell(w.fact('sign', { line: 'custom.lay-hands.told' }, { by: null, who: [BO, YOU], seenBy: [BO, YOU] }));
      w.tell(w.fact('person.taken', { by: 'w:you' }, { by, who: [LORD], seenBy }));
      w.later(1);
      then(w);
      return w;
    };
    const pays = (to: PersonId, before: PersonId[]) => (w: Steppe): void => { w.tell(w.does('share', [to], { give: [goal('gets', to, 's:silver', 300)], before }, 'shared')); };
    expect(deed(BO, [DEE, YOU]).wounds(DEE, BO)).toEqual([]);
    expect(deed(ANN, [DEE, YOU]).wounds(DEE, ANN)).toHaveLength(1);
    expect(deed(ANN, [DEE, YOU], pays(ANN, [DEE])).broken('lay-hands')).toEqual([[DEE]]);
    expect(deed(ANN, [YOU], pays(ANN, [DEE])).broken('lay-hands')).toEqual([]);
    expect(deed(BO, [DEE, YOU], pays(BO, [DEE])).broken('lay-hands')).toEqual([]);
    expect(deed(ANN, [DEE, YOU], pays(BO, [DEE])).broken('lay-hands')).toEqual([]);
    const praised = (kind: 'post.given' | 'named') => (w: Steppe): void => { w.tell(w.fact(kind, null as never, { by: YOU, who: [ANN], act: w.act('appoint', [ANN]), seenBy: [YOU, ANN, DEE] })); };
    for (const kind of ['post.given', 'named'] as const) expect(deed(ANN, [DEE, YOU], praised(kind)).broken('lay-hands'), kind).toEqual([[DEE]]);
    expect(deed(ANN, [DEE, YOU], (w) => { w.tell(w.fact('told', null as never, { by: YOU, who: [ANN], seenBy: [YOU, ANN, DEE] })); }).broken('lay-hands')).toEqual([]);
  });
  it('whoever punishes the one who sold their lord is trusted by those who lost him, and by nobody else for it', () => {
    const w = camp(); w.s.slices.land.places[FAR]!.holder = LORD; w.comes(CID);
    w.tell(w.fact('person.taken', { by: 'w:you' }, { by: ANN, who: [LORD], seenBy: [CID, BO, YOU] }));
    const sentence = w.does('judge', [ANN], { want: [goal('pays', ANN, 's:silver', 20)], before: [CID, BO] }, 'judged'), mercy = w.does('judge', [ANN], { before: [CID, BO] }, 'judged');
    const good = (who: PersonId, f: Fact): number => CUSTOMS['lay-hands']!.takes!(w.kit, who, f, w.s)?.charges.filter((c) => c.good && c.on.includes(who)).length ?? 0;
    expect([good(CID, sentence), good(BO, sentence), good(CID, mercy)]).toEqual([1, 0, 0]);
  });
});

describe('who says a custom aloud', () => {
  const told = (f: (w: Steppe) => void): Ref[][] => { const w = new Steppe('guest'); w.lives(BO); w.comes(ANN); f(w); w.tell(w.does('ask', [ANN], { about: FAR }, 'asked')); return w.signs('custom.guest.told').map((x) => x.who); };
  it('the one it is about, or somebody else who is there if they would not, and once in a campaign', () => {
    expect(told(() => undefined)).toEqual([[ANN, YOU]]);
    expect(told((w) => w.keeps(ANN, w.bad(ANN), 4))).toEqual([[BO, YOU]]);
    expect(told((w) => w.keeps(ANN, w.bad(ANN), 2))).toEqual([[ANN, YOU]]);
    expect(told((w) => { w.keeps(ANN, w.bad(ANN), 4); w.body(BO, FAR); })).toEqual([]);
    expect(told((w) => { w.keeps(ANN, w.bad(ANN), 4); w.s.slices.court.people[BO]!.dead = w.now; })).toEqual([]);
    expect(told((w) => { w.tell(w.does('ask', [ANN], { about: FAR }, 'asked')); w.later(1); })).toEqual([[ANN, YOU]]);
  });
  it('whoever is not there when they are wronged does not say it to you, and remembers it all the same', () => {
    const w = new Steppe('yes-is-oath');
    w.lives(ANN); w.lives(BO);
    w.pleads(ANN, grain(ANN));
    const text = w.act('promise', [ANN]);
    w.s.slices.court.vows['v:1'] = { id: 'v:1', kind: 'promise', by: YOU, to: [ANN], words: text, heard: [ANN, BO], due: w.now, state: 'broken' };
    w.body(BO, FAR);
    w.later(1);
    w.tell(w.fact('vow.broken', { vow: 'v:1' }, { who: [ANN], act: text, seenBy: [YOU, ANN, BO] }));
    expect(w.signs('custom.yes-is-oath.broken').map((f) => f.seenBy)).toEqual([[BO]]);
  });
});
