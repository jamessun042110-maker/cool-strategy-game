/** Does the stage work? A toy plays Chronicle here, so these tests run in every gate. */
import { describe, expect, it } from 'vitest';
import type { Ctx, Line, Make, Outcome, PersonId, Picture } from '@holds/contracts';
import { month } from './month.ts';
import {
  about, because, chainOf, codeIn, content, copy, crowd, DAY, deeds, DORREM, endOf, gives, HESSA, HILLS, HOUSE, HOUSEHOLD, linesOf, midwinter, MIP, motifsIn, noon, OUTSIDE,
  plainId, reasonsIn, reasonsOnFront, Reign, RIVAL, RIVER, TESKE, TOWN, wrongOnBack, wrongWords, YEAR, YOU,
} from './stage.ts';

/** Sews what twelve people without a seat have heard of, and shows its first cause with the first reason. At the end each of six people stands there for a day. */
const toy: Make<'chronicle'> = ({ ask }) => {
  const nothing = (c: Ctx<'chronicle'>): Outcome<'chronicle'> => ({ mine: c.mine, facts: [], dues: [], acts: [] });
  const later = (c: Ctx<'chronicle'>, days: number): Outcome<'chronicle'> =>
    ({ ...nothing(c), dues: [{ at: c.s.slices.time.now + days * DAY, to: 'chronicle', what: 'end', data: null }] });
  const line = (c: Ctx<'chronicle'>, more: Partial<Line> & Pick<Line, 'key'>): Line => {
    const l = { who: null, fact: null, at: 0, ...more };
    return { ...l, text: ask.voice.text({ at: l.at, who: l.who, key: l.key, slots: {}, fact: l.fact, because: null }, c.s) };
  };
  return { system: {
    owns: 'chronicle',
    begin(_setup, c) { c.mine.sewer = HESSA; c.mine.child = MIP; return nothing(c); },
    news(_who, h, c) {
      const { heard, seats } = c.s.slices.court, f = c.s.facts[h.fact]!, n = OUTSIDE.filter((p) => !seats.includes(p) && heard[p]?.some((x) => x.fact === h.fact)).length;
      if (n < 12 || c.mine.end || c.mine.pictures.some((p) => p.at === f.at)) return nothing(c);
      c.mine.pictures.push({ at: f.at, shows: 'oath', scrap: 'sack', cast: f.who, sizes: f.who.map(() => 10),
        places: [], loose: false, sewnBy: c.mine.sewer, margin: null, behind: f.cause, finished: false });
      return nothing(c);
    },
    hear(f, c) {
      if (f.kind === 'person.died' && f.who.includes(YOU)) { c.mine.end = { stage: 'last-words', visitors: RIVER.slice(0, 6), gone: 0, did: [] }; return later(c, 3); }
      return nothing(c);
    },
    due(_d, c) {
      const end = c.mine.end!, who = end.visitors[end.gone];
      if (end.stage === 'last-words') { end.stage = 'they-come'; return later(c, 1); }
      if (end.stage === 'they-come' && who) { end.gone++; end.did!.push({ who, how: 'stood', at: null }); return later(c, 1); }
      if (end.stage === 'they-come') { end.stage = 'years-after'; return later(c, 30 * 360); }
      end.stage = 'the-back';
      return nothing(c);
    },
    see(who, c) {
      if (who !== YOU) return {};
      const { end } = c.mine, hem = c.mine.pictures.map((p): Picture => {
        const finished = midwinter(Math.floor((p.at / DAY - 315) / 360) + 1) <= c.s.slices.time.now, cause = c.s.facts[p.behind[0]!];
        return { ...p, finished, caption: line(c, { key: 'caption.toy', at: p.at }),
          back: finished && cause ? [line(c, { key: cause.because![0].line, fact: cause.id, who: cause.by, at: cause.at })] : [] };
      });
      return { hem, myByNames: [], ...(end ? { scene: { kind: 'end' as const, stage: end.stage, who: [], said: [], did: end.did!, codes: {}, nearest: null } } : {}) };
    },
    // Until the cloth is turned over the kernel leaves every wait to Chronicle.
    can: (who, c) => (who !== YOU || !c.mine.end || c.mine.end.stage === 'the-back' ? []
      : [{ verb: 'wait', at: TOWN, venue: 'hall', to: [], about: [], aims: [], parts: [], costs: 0, full: null, seenBy: [] }]),
  } };
};
const reign = (seed = 1): Reign => new Reign({ make: toy, seed });

describe('the country', () => {
  const r = reign();
  it('has one old woman and one child of nine under your roof, seven stools with four people, and fifty-two people outside', () => {
    const { people, seats, posts } = r.s.slices.court, age = (p: (typeof HOUSEHOLD)[number]): number => Math.floor(-people[p]!.born / YEAR);
    expect(Object.values(people).filter((p) => p.home === HOUSE && p.id !== YOU).map((p) => p.id).sort()).toEqual([...HOUSEHOLD].sort());
    expect(HOUSEHOLD.filter((p) => age(p) >= 50)).toEqual([HESSA]);
    expect(HOUSEHOLD.filter((p) => age(p) < 18)).toEqual([MIP]);
    expect([age(HESSA), age(MIP), people[HESSA]!.sex]).toEqual([63, 9, 'f']);
    expect(seats.filter((x) => x)).toHaveLength(4);
    expect(OUTSIDE).toHaveLength(52);
    expect(OUTSIDE.filter((p) => seats.includes(p) || Object.values(posts).some((x) => x.who === p) || age(p) >= 50 || age(p) < 18)).toEqual([]);
    expect(Object.keys(people)).toHaveLength(59);
  });

  it('names everybody and every place in letters that can be sewn, and nobody twice', () => {
    const { court, land } = r.s.slices, names = [...Object.values(court.people), ...Object.values(land.places)].map((x) => x.name);
    expect(names.filter((x) => !/^[A-Za-z' -]{2,16}$/.test(x))).toEqual([]);
    expect(new Set(names).size).toBe(names.length);
  });

  it('gives everybody but you a code, and another one in another order', () => {
    const of = (x: Reign) => Object.values(x.s.slices.court.people).map((p) => p.code);
    expect(of(r).filter((x) => x === null)).toHaveLength(1);
    expect(new Set(of(r)).size).toBe(59);
    expect(of(new Reign({ make: toy, coded: () => 'SEE-CNHD' })).filter((x) => x === 'SEE-CNHD')).toHaveLength(58);
  });

  it('is still: in a year without a deed nothing happens', () => {
    const x = reign().until(noon(361));
    expect(Object.keys(x.s.facts)).toEqual([]);
    expect(x.view.scene.kind).toBe('map');
    expect(x.now).toBe(noon(361));
  });
});

describe('a deed', () => {
  it('is seen at once by those who are there, and reaches the others when the test says, from whoever tells them', () => {
    const r = reign(), f = r.deed(deeds.burned('l:oxwait'), { who: [TESKE], from: HESSA }, { who: ['p:camp-2'], after: 5 * DAY, how: 'guessed', as: { households: 7 } });
    const heard = r.s.slices.court.heard;
    expect(f).toMatchObject({ kind: 'place.burned', at: r.now, by: YOU, seenBy: [YOU, HESSA], cause: [], where: 'l:oxwait' });
    expect(r.s.facts[f.id]).toEqual(f);
    expect(heard[HESSA]).toEqual([{ fact: f.id, as: { households: 90 }, from: null, at: f.at, how: 'saw' }]);
    expect(heard[TESKE]).toBeUndefined();
    r.until(r.now + DAY);
    expect(heard[TESKE]).toMatchObject([{ from: HESSA, how: 'told' }]);
    r.until(r.now + 5 * DAY);
    expect(heard['p:camp-2']).toMatchObject([{ as: { households: 7 }, how: 'guessed', at: f.at + 5 * DAY }]);
    expect([...r.log.knew.get(f.id)!].sort()).toEqual(['p:camp-2', HESSA, TESKE, YOU].sort());
  });

  it('is told to the system once for everybody who hears of it', () => {
    const calls: string[] = [];
    const make: Make<'chronicle'> = (kit) => { const { system } = toy(kit);
      return { system: { ...system, news: (who, h, c) => { calls.push(who); return system.news!(who, h, c); } } }; };
    const r = new Reign({ make });
    r.deed(deeds.burned('l:oxwait'), crowd(14), crowd(16, { after: 2 * DAY }));
    r.until(noon(5));
    expect(calls).toHaveLength(18);
    expect(new Set(calls).size).toBe(18);
    expect(calls).not.toContain(RIVAL);
    expect(r.view.hem).toHaveLength(1);
  });

  it('can be planned for a day in the coming years, and is forgotten by the kernel unless somebody keeps it', () => {
    const r = reign().plan(noon(10), deeds.opened('l:oxwait', 'p:river-1')).plan(noon(700), deeds.opened('l:oxwait', 'p:river-2')).until(noon(1500));
    expect(r.log.facts.map((f) => f.at)).toEqual([noon(10), noon(700)]);
    expect(() => r.plan(noon(20), deeds.opened('l:oxwait', 'p:river-1'))).toThrow('is over');
  });

  it('kills whoever has died, who hears nothing from then on, breaks the word that was broken, and leaves both to be looked up', () => {
    const r = reign(), { vow, words, made } = r.swear('p:river-1');
    r.deed(deeds.died(TESKE));
    r.tell(TESKE, made);
    expect(r.s.slices.court.heard[TESKE]!.map((h) => h.fact)).toEqual([made.id]);
    const other = r.deed(deeds.broken(vow, words, { cause: [made.id] }), { who: [TESKE, DORREM], from: HESSA });
    r.until(r.now + 2 * DAY);
    expect([...r.log.knew.get(other.id)!].sort()).toEqual([DORREM, HESSA, YOU].sort());
    expect(r.s.slices.court.people[TESKE]?.dead).toBe(made.at + 1);
    expect(r.s.slices.court.seats).not.toContain(TESKE);
    expect(r.s.slices.court.vows[vow]).toMatchObject({ state: 'broken', by: YOU, to: ['p:river-1'] });
  });
});

describe('the back', () => {
  const r = reign(), cause = r.deed(about('order.bent', { by: TESKE, data: { aim: 'bring' }, because: because('line', 'L', 1) }));
  const other = r.deed(about('order.bent', { by: 'p:nessit', data: { aim: 'open' }, because: because('fear', 'F', 7) }));
  const f = r.deed(deeds.burned('l:oxwait', YOU, { cause: [cause.id] }), crowd(14));
  r.until(noon(320));
  const p = r.picture(f)!;

  it('carries the reason behind the words, and nothing is wrong with it', () => {
    expect(p.back).toHaveLength(1);
    expect(reasonsIn(p.back[0]!)).toEqual(['because.line.L1']);
    expect(p.back[0]!.text).toMatch(/^\S.* \[because\.line\.L1\]$/);
    expect(reasonsOnFront(p)).toEqual([]);
    expect([...chainOf(p, (id) => r.s.facts[id], [f])]).toEqual([f.id, cause.id]);
    expect(wrongOnBack(r, p)).toEqual([]);
  });

  it.each<[string, (x: Picture, r: Reign) => void]>([
    ['it can be read before midwinter', (x) => { x.finished = false; }],
    ['it has 4 links', (x) => { x.back = ['f:1', 'f:2', 'f:3', 'f:4'].map((id) => ({ ...x.back[0]!, fact: id as `f:${string}` })); }],
    ['stands beside no fact', (x) => { x.back[0]!.fact = null; }],
    ['is no fact', (x) => { x.back[0]!.fact = 'f:none'; }],
    ['has nothing to do with the deed', (x) => { x.back[0]!.fact = other.id; }],
    ['because.line.L1 is no reason of', (x) => { x.back[0]!.fact = f.id; }],
    ['because.injury is no reason of', (x) => { x.back[0]!.key = 'because.injury'; }],
    ['its caption gives a reason', (x) => { x.caption.because = { ...x.back[0]! }; }],
    ['never heard of', (x) => { x.back[0]!.who = 'p:camp-9'; }],
    ['has the wrong date', (x) => { x.back[0]!.at = 0; }],
    ['is still hidden', (_x, y) => { y.hides(TESKE, cause); }],
    ['is told otherwise than you were told', (_x, y) => {
      y.s.slices.court.heard[YOU]!.push({ fact: cause.id, as: { aim: 'hold' }, from: TESKE, at: y.now, how: 'told' }); }],
  ])('is found out when %s', (what, change) => {
    const x = copy(p as never) as unknown as Picture, y = reign();
    Object.assign(y, { s: copy(r.s), log: r.log });
    change(x, y);
    expect(wrongOnBack(y, x).join('; ')).toContain(what);
  });

  it('is told once more when somebody stops hiding it', () => {
    const x = reign(), hidden = x.deed(about('store.short', { data: { sacks: 40 }, seenBy: [TESKE, HESSA] }));
    x.hides(TESKE, hidden);
    expect(x.s.slices.mind.silences[TESKE]).toMatchObject([{ fact: hidden.id, about: YOU, rung: 4 }]);
    x.comesOut(hidden, TESKE);
    expect(x.s.slices.mind.silences[TESKE]).toEqual([]);
    expect(x.s.slices.court.heard[YOU]).toMatchObject([{ fact: hidden.id, from: TESKE, how: 'told' }]);
  });
});

it('knows a caption that can be sewn from one that cannot', () => {
  for (const good of ['NOBODY ASKED TESKE.', "THE KING'S ENVOY WAITED. IT RAINED.", 'THE GATE WAS SHUT ON NINE PEOPLE. IT FROZE.',
    'WHERE IS TESKE?', 'THERE WAS NO BREAD.']) expect(wrongWords(good), good).toEqual([]);
  expect(wrongWords('Nobody asked Teske.')).toEqual(['it needs a letter that nobody can sew']);
  expect(wrongWords('THE WARDEN CAME. HERE HE SITS.')).toEqual(['it begins with HERE']);
  expect(wrongWords('BRAVE DORREM HELD THE STAIR.')).toEqual(['it says what somebody is like: BRAVE']);
  expect(wrongWords('(caption.none)')).not.toEqual([]);
  expect(wrongWords('')).toEqual(['it is empty']);
  expect(wrongWords('THE GATE WAS OPENED. <because.fear.L4>')).toEqual([]);
  expect(wrongWords('THE GATE WAS OPENED. [because.fear.L4]')).not.toEqual([]);
  expect(wrongWords('THE MEN OF SALLOW WEIR AND OF COLD KITCHEN WERE NOT THERE.')).toEqual(['it needs 4 lines']);
  expect(wrongWords('GRANARYKEEPERSWIVES CAME.')).toEqual(['GRANARYKEEPERSWIVES is too long for a line']);
  expect(linesOf('NOBODY ASKED TESKE.')).toEqual(['NOBODY ASKED', 'TESKE.']);
  expect(linesOf('A LOAD FOR TWENTY-EIGHT')).toEqual(['A LOAD FOR TWENTY-', 'EIGHT']);
  expect(linesOf('ONE\nTWO\nTHREE\nFOUR')).toHaveLength(4);
  // Three full lines are 54 letters, although the text holds two spaces more.
  expect(wrongWords('THE MEN OF COLD WE THE MEN OF COLD WE THE MEN OF COLD WE')).toEqual([]);
});

it('knows a reason again when its line comes from a wider family, and no other reason for it', () => {
  const line = (key: string, text = ''): Line => ({ who: null, fact: null, key, text });
  for (const key of ['because.fear.L4', 'because.fear.L4#1x', 'because.fear.L', 'because.fear', 'back.knew+because.fear.L4'])
    expect(gives(line(key), 'because.fear.L4'), key).toBe(true);
  for (const key of ['because.fear.L5', 'because.fear.E4', 'because.door.L4', 'because.door', 'back.fear']) expect(gives(line(key), 'because.fear.L4'), key).toBe(false);
  expect(gives([line('back.end'), line('back.knew', 'I knew. [because.fear.L4]')], 'because.fear.L4')).toBe(true);
  expect(gives({ ...line('back.knew'), because: line('because.fear.L4') }, 'because.fear.L4')).toBe(true);
});

it('has a loud deed for every month of twenty-five years, by whoever rules, and nobody in it has died before', () => {
  const dead = new Set<PersonId>();
  for (let n = 0; n < 300; n++) {
    const f = month(n, n < 40 ? YOU : RIVAL);
    expect(f.who.filter((who) => dead.has(who)), `${n}`).toEqual([]);
    expect([f.by, f.act?.by].includes(n < 40 ? RIVAL : YOU), `${n}`).toBe(false);
    if (f.kind === 'person.died' || f.kind === 'starved') f.who.forEach((who) => dead.add(who));
  }
  expect(crowd(16).who.filter((who) => dead.has(who))).toEqual([]);
  expect(dead.size).toBe(14);
});

it('finds the things of the kitchen by both ways of writing them, and no code in ordinary words', () => {
  expect(motifsIn('margin')).toContain(plainId('bent nail'));
  expect(plainId('margin.two-spoons')).toBe('two-spoons');
  expect(codeIn({ a: ['SEE-CNHD-T'] })).toBe('SEE-CNHD');
  expect(codeIn({ a: 'TWENTY-EIGHT CAME' })).toBeNull();
  expect(content.lines.some((l) => l.key.startsWith('byname.'))).toBe(true);
});

it('holds a debt, an injury or nothing against somebody, and says which deed it comes from', () => {
  const r = reign(), f = r.deed(deeds.judged(HILLS[3]!)), of = () => r.s.slices.mind.stances[HILLS[3]!]!.find((x) => x.about === YOU)!;
  r.holds(HILLS[3]!, 'injury', f);
  expect(of()).toMatchObject({ injuries: [{ fact: f.id, repairedBy: null }], owes: [], sentence: { line: 'sentence.L1.bad' } });
  r.holds(HILLS[3]!, 'debt', f);
  expect(of()).toMatchObject({ injuries: [], owes: [{ fact: f.id, size: 3 }], sentence: { line: 'sentence.L1.good' } });
  expect(r.s.slices.mind.stances[HILLS[3]!]!.filter((x) => x.about === YOU)).toHaveLength(1);
});

it('leads through the end, with a last caption, to the back of the cloth after thirty years', () => {
  const r = reign();
  r.deed(deeds.burned('l:oxwait'), crowd(14));
  const died = r.deed(deeds.died(YOU)), seen = r.end('IT HELD WHILE SOMEBODY WAS THERE.');
  expect([...new Set(seen.map((v) => endOf(v)?.stage))]).toEqual(['last-words', 'they-come', 'years-after', 'the-back']);
  expect(seen[0]!.can.map((f) => f.verb).sort()).toEqual(['name', 'wait']);
  expect(r.log.facts.at(-1)).toMatchObject({ kind: 'named', by: YOU, act: { words: 'IT HELD WHILE SOMEBODY WAS THERE.' } });
  expect(endOf(seen.at(-1)!)?.did.map((x) => x.who)).toEqual(RIVER.slice(0, 6));
  expect(r.now - died.at).toBeGreaterThan(30 * YEAR);
});

it('plays the same reign twice, and goes on from a copy as if nothing had been', () => {
  const play = (r: Reign): Reign => { r.deed(deeds.won('l:high-cut'), crowd(15)); return r.until(noon(100)); };
  const one = play(reign(3)), other = play(reign(3)), third = reign(3);
  expect(one.k.hash(one.s)).toBe(other.k.hash(other.s));
  third.s = copy(other.s);
  expect(third.k.hash(third.until(noon(400)).s)).toBe(one.k.hash(one.until(noon(400)).s));
  expect(TOWN).toBe(one.s.slices.rivals.powers['w:you']!.seat);
});
