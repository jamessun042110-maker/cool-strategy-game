/** The first customs of 1190: that somebody says each of them before it costs anything, what it is good for, and what breaks it. */
import { describe, expect, it } from 'vitest';
import type { PeopleId, PersonId } from '@holds/contracts';
import { CUSTOMS } from '../../src/usages/index.ts';
import { heard } from '../../src/usages/yes-is-oath.ts';
import { goal, say, YOU } from '../world.ts';
import { ANN, BO, words } from './village.ts';
import { CAMP, FAR, SEVEN, Steppe } from './steppe.ts';

const CID: PersonId = 'p:cid', DEE: PersonId = 'p:dee', LORD: PersonId = 'p:lord', TOM: PersonId = 'p:tom';
const wish = { say: say('guard', CAMP) };
/** Somebody who is afraid, wants nothing of it, and would rather nod. */
const afraid = (w: Steppe, who: PersonId): void => { w.lives(who, 'LSI-CNDH', { courage: 0 }, { fear: goal('gets', YOU, 'l:ferry/boat') }); w.hurts(who); };

describe('the customs', () => {
  it('each have a rule, and hold for one people, for everybody, or for nobody, as the country has them', () => {
    expect(Object.keys(CUSTOMS).sort()).toEqual([...SEVEN].sort());
    const w = new Steppe('yes-is-oath'), says = (people: PeopleId | null): string => { w.s.slices.land.usages = [{ people, id: 'yes-is-oath' }]; return w.asks(ANN, { want: [goal('gets', YOU, 'l:ferry/boat')], before: [BO] }).does; };
    afraid(w, ANN);
    w.lives(BO);
    expect([says(null), says('n:river'), says('n:salt')]).toEqual(['refuses', 'refuses', 'says-yes-does-little']);
  });
});

describe('a yes binds like an oath', () => {
  const boat = { want: [goal('gets', YOU, 'l:ferry/boat')] };
  it('alone with you somebody may still nod and do little, and before others they refuse', () => {
    const w = new Steppe('yes-is-oath');
    afraid(w, ANN);
    w.lives(BO);
    expect(w.asks(ANN, boat).does).toBe('says-yes-does-little');
    const d = w.asks(ANN, { ...boat, before: [BO] });
    expect(words(d)).toBe('refuses custom.yes-is-oath.told');
    expect(d.hides).toBeNull();
  });
  it('to nod at a plan that is shown to everybody is no yes', () => {
    const w = new Steppe('yes-is-oath');
    const shown = w.act('show', [ANN], { before: [BO], say: say('take', FAR) }), asked = w.act('order', [ANN], { before: [BO], say: say('take', FAR) });
    expect([shown, asked, { ...asked, before: [] }, { ...asked, venue: 'letter' as const }].map((a) => heard(a, ANN))).toEqual([false, true, false, false]);
  });
  it('whoever asks you for something says so once, before you answer', () => {
    const w = new Steppe('yes-is-oath');
    w.lives(ANN);
    w.pleads(ANN, { want: [goal('gets', ANN, 's:grain', 50)] });
    w.pleads(ANN, { want: [goal('gets', ANN, 's:grain', 50)] });
    expect(w.told('yes-is-oath')).toBe(1);
  });
  it('whoever stood by when you gave your word is wronged too when you break it', () => {
    const w = new Steppe('yes-is-oath');
    for (const x of [ANN, BO, CID]) w.lives(x);
    w.pleads(ANN, { want: [goal('gets', ANN, 's:grain', 50)] });
    w.later(1);
    const words_ = w.act('promise', [ANN], { give: [goal('gets', ANN, 's:grain', 50)], before: [BO] });
    w.s.slices.court.vows['v:1'] = { id: 'v:1', kind: 'promise', by: YOU, to: [ANN], words: words_, heard: [ANN, BO], due: w.now + 1440, state: 'broken' };
    w.tell(w.fact('vow.broken', { vow: 'v:1' }, { who: [ANN], act: words_, seenBy: [YOU, ANN, BO, CID] }));
    expect(w.broken('yes-is-oath')).toEqual([[BO]]);
    expect(w.wounds(BO).length).toBe(1);
    expect(w.wounds(CID)).toEqual([]);
  });
});

describe('the order of the cups', () => {
  const table = (): Steppe => {
    const w = new Steppe('cup-order');
    w.lives(ANN); w.lives(BO); w.lives(CID, 'SEI-HDNC');
    w.place('l:big', { holder: ANN, households: 900 });
    w.place('l:small', { holder: BO, households: 100 });
    return w;
  };
  it('the first time it is wrong you are told, and after that the one who was passed over remembers it', () => {
    const w = table();
    w.feast(BO, ANN);
    expect([w.told('cup-order'), w.broken('cup-order')]).toEqual([1, []]);
    w.later(2).feast(CID, BO, ANN);
    expect(w.broken('cup-order')).toEqual([[ANN]]);
    expect(w.wounds(ANN).length).toBe(1);
  });
  it('nobody minds if the chief with the most tents drinks first, or if no chief is there', () => {
    const w = table();
    w.feast(BO, ANN);
    w.later(1).feast(ANN, CID, BO);
    w.lives(DEE, 'SEI-HDNC', { born: -60 * 518400 });
    w.later(1).feast(CID, DEE);
    expect(w.broken('cup-order')).toEqual([]);
  });
  it('your own parent drinks before every chief', () => {
    const w = table();
    w.related(YOU, CID, 'parent');
    w.feast(BO, ANN);
    w.later(1).feast(ANN, CID);
    expect(w.broken('cup-order')).toEqual([[CID]]);
  });
});

describe('a guest drinks before anybody asks', () => {
  it('asked while they stand there, they are wronged once for each visit, from the second time on', () => {
    const w = new Steppe('guest');
    w.comes(ANN);
    w.asks(ANN, { about: FAR });
    expect([w.told('guest'), w.broken('guest').length]).toEqual([1, 0]);
    w.later(1).asks(ANN, { about: FAR });
    w.later(1).asks(ANN, { about: FAR });
    expect(w.broken('guest')).toEqual([[ANN]]);
  });
  it('fed first, they can be asked anything, and say what they would have kept until you asked', () => {
    const w = new Steppe('guest');
    w.comes(ANN);
    const f = w.bad(ANN);
    w.keeps(ANN, f, 2);
    w.feast(ANN);
    w.hours(2);
    w.carry();
    expect(w.knows(YOU, f)).toBe(true);
    w.asks(ANN, { about: FAR });
    expect([w.told('guest'), w.broken('guest').length]).toEqual([0, 0]);
  });
  it('whoever lives in your camp is no guest', () => {
    const w = new Steppe('guest');
    w.lives(ANN);
    w.asks(ANN, { about: FAR });
    expect(w.told('guest')).toBe(0);
  });
});

describe('a gift is answered', () => {
  it('years later, once, and never with what they do not do', () => {
    const w = new Steppe('gift-returned'), ask = { want: [goal('gets', YOU, 'l:ferry/boat')] };
    w.lives(ANN, 'LSI-CNDH', {}, { fear: goal('gets', YOU, 'l:ferry/boat') });
    const no = w.asks(ANN, ask).does;
    w.gives(ANN, 200);
    w.later(700);
    const d = w.asks(ANN, ask);
    expect(['refuses', 'stalls', 'asks-for']).toContain(no);
    expect([d.does, d.because.some((r) => r.kind === 'owed')]).toEqual(['own-way', true]);
    w.later(100);
    expect(w.asks(ANN, ask).does).toBe(no);
  });
  it('whoever gave you something large and is refused has been wronged', () => {
    const w = new Steppe('gift-returned');
    w.lives(ANN);
    w.tell(w.does('share', [YOU], { by: ANN, give: [goal('gets', YOU, 's:silver', 300)] }, 'shared'));
    expect(w.told('gift-returned')).toBe(1);
    w.later(400);
    w.refuses(w.pleads(ANN, { want: [goal('gets', ANN, 's:hands', 20)] }));
    expect(w.broken('gift-returned')).toEqual([[ANN]]);
    w.later(1);
    w.refuses(w.pleads(ANN, { want: [goal('gets', ANN, 's:hands', 20)] }));
    expect(w.broken('gift-returned').length).toBe(1);
  });
});

describe('nobody hands over their own lord', () => {
  const camp = (): Steppe => {
    const w = new Steppe('lay-hands');
    w.comes(LORD); w.comes(ANN); w.comes(TOM); w.lives(BO);
    w.place(FAR, { holder: LORD, answersTo: 'w:far' });
    w.s.slices.rivals.powers['w:far'] = { id: 'w:far', head: LORD } as never;
    return w;
  };
  it('whatever you offer, they refuse, and asked again they are wronged', () => {
    const w = camp(), seize = { say: say('bring', LORD), give: [goal('gets', ANN, 's:silver', 900)] };
    expect(words(w.asks(ANN, seize))).toBe('refuses custom.lay-hands.told');
    expect(w.wounds(ANN)).toEqual([]);
    w.later(1);
    expect(words(w.asks(ANN, seize))).toBe('refuses custom.lay-hands.broken');
    expect(w.wounds(ANN).length).toBe(1);
  });
  it('whoever has another lord is free to', () => {
    const w = camp();
    expect(w.asks(BO, { say: say('bring', LORD) }).because[0].line).not.toMatch(/^custom/);
  });
  it('whoever did it is despised, whoever rewards it is despised too, and whoever punishes it is trusted by those who lost their lord', () => {
    const w = camp(), all = [ANN, BO, TOM, YOU];
    w.tell(w.fact('person.taken', { by: 'w:you' }, { by: TOM, who: [LORD], seenBy: all }));
    expect([w.wounds(ANN, TOM).length, w.wounds(BO, TOM).length]).toEqual([1, 1]);
    w.later(1);
    w.tell(w.does('share', [TOM], { give: [goal('gets', TOM, 's:silver', 300)], before: [ANN, BO] }, 'shared'));
    expect([w.told('lay-hands'), w.broken('lay-hands')]).toEqual([1, []]);
    w.later(1);
    w.tell(w.does('share', [TOM], { give: [goal('gets', TOM, 's:silver', 300)], before: [ANN, BO] }, 'shared'));
    expect(w.broken('lay-hands')).toEqual([[ANN, BO]]);
  });
});

describe('revenge, and the price of blood', () => {
  const feud = (...life: Parameters<Steppe['lives']>[3][]): { w: Steppe; death: ReturnType<Steppe['kills']> } => {
    const w = new Steppe('revenge', 'blood-price');
    w.comes(ANN, 'LSI-CNDH', {}, life[0]); w.comes(BO); w.lives(TOM); w.lives(CID);
    w.person(DEE, 'LSI-CNDH', { home: FAR });
    w.related(ANN, DEE, 'sibling'); w.related(BO, DEE, 'parent');
    w.s.slices.court.people[ANN]!.born = -50 * 518400;
    return { w, death: w.kills(TOM, DEE, [ANN, BO, TOM, CID, YOU]) };
  };
  it('the news says what it means', () => { expect(feud().w.told('revenge')).toBe(1); });
  it('the family refuses the killer everything, takes no present from them, and rides with you against them', () => {
    const { w } = feud();
    expect(words(w.asks(ANN, { by: TOM, want: [goal('gets', TOM, 's:grain', 1)] }))).toBe('refuses custom.revenge.told');
    w.tell(w.does('share', [ANN], { by: TOM, give: [goal('gets', ANN, 's:silver', 500)] }, 'shared'));
    expect(w.wounds(ANN, TOM).length).toBeGreaterThan(0);
    expect(words(w.asks(ANN, { verb: 'order', say: say('chase', TOM) }))).toBe('as-you-would custom.revenge.told');
    expect(w.asks(CID, { verb: 'order', say: say('chase', TOM) }).because[0].line).not.toMatch(/^custom/);
  });
  it('whoever asks you for the killer names the other way, and if you keep them it is your matter too', () => {
    const { w } = feud(), ask = w.pleads(ANN, { want: [goal('gets', ANN, TOM)] });
    expect(w.told('blood-price')).toBe(1);
    expect(w.asks(ANN, wish).because[0].line).not.toBe('custom.revenge.told');
    w.later(1).refuses(ask);
    expect(words(w.asks(ANN, wish))).toBe('refuses custom.revenge.told');
  });
  it('a price must be large enough and is for the one who speaks for the family, and a yes ends it for everybody', () => {
    const { w, death } = feud();
    expect(w.offers(BO, death.id, 900).does).toBe('refuses');
    const low = w.offers(ANN, death.id, 10);
    expect([low.does, low.asksFor?.n]).toEqual(['asks-for', 63]);
    w.later(1);
    expect(words(w.offers(ANN, death.id, 63))).toBe('as-you-would custom.blood-price.told');
    for (const who of [ANN, BO]) {
      expect(w.wounds(who, TOM)).toEqual([]);
      expect(w.asks(who, { by: TOM, want: [goal('gets', TOM, 's:grain', 1)] }).because[0].line).not.toBe('custom.revenge.told');
    }
  });
  it('whoever loved the dead one asks for more, and whoever wants a war takes none', () => {
    const dear = feud({ caresFor: [DEE] });
    expect(dear.w.offers(ANN, DEE, 10).asksFor?.n).toBe(126);
    const war = feud({ want: goal('gets', ANN, CAMP) });
    const d = war.w.offers(ANN, DEE, 9000);
    expect([d.does, d.because[0].kind]).toEqual(['refuses', 'want']);
  });
  it('a price that a judge makes them take closes nothing, and is an insult on top', () => {
    const { w, death } = feud();
    w.pleads(ANN, { want: [goal('gets', ANN, TOM)] });
    w.later(1);
    const before = w.wounds(ANN, TOM);
    w.tell(w.does('judge', [TOM], { about: death.id, want: [goal('pays', TOM, 's:silver', 200)], give: [goal('gets', ANN, 's:silver', 200)], before: [ANN] }, 'judged'));
    expect(w.wounds(ANN, TOM)).toEqual(before);
    expect(w.broken('blood-price')).toEqual([[ANN]]);
    expect(words(w.asks(ANN, { by: TOM, want: [goal('gets', TOM, 's:grain', 1)] }))).toBe('refuses custom.revenge.told');
  });
  it('your own dead: a year later everybody asks what you have done', () => {
    const play = (act: (w: Steppe) => void): string[][] => {
      const w = new Steppe('revenge');
      w.lives(ANN); w.lives(TOM); w.lives(DEE);
      w.related(YOU, DEE, 'sibling'); w.related(ANN, DEE, 'parent'); w.related(YOU, ANN, 'child');
      w.begin();
      w.pass(3);
      w.kills(TOM, DEE, [ANN, YOU]);
      w.pass(10);
      act(w);
      w.pass(370);
      return w.broken('revenge');
    };
    expect(play(() => undefined)).toEqual([[ANN]]);
    expect(play((w) => w.tell(w.does('order', [ANN], { say: say('chase', TOM) }, 'order.given')))).toEqual([]);
  });
});
