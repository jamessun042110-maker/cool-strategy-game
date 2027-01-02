import { describe, expect, it } from 'vitest';
import type { Charge, Code, Fact, PersonId } from '@holds/contracts';
import { contact, drawCircle, drawCode } from '../src/between/contact.ts';
import { quarrels } from '../src/between/seasons.ts';
import { Living } from './life.ts';
import { DAY, dice, goal, YOU } from './world.ts';

const ANN: PersonId = 'p:ann', BEN: PersonId = 'p:ben', CAT: PersonId = 'p:cat';
/** You hold the ferry, and three people sit side by side at your table. */
function table(codes: Code[], more: Partial<Record<PersonId, object>> = {}): Living {
  const w = new Living();
  w.place('l:ferry', { holder: YOU, answersTo: 'w:you' });
  w.s.slices.court.people[YOU]!.home = 'l:ferry';
  w.body(YOU);
  for (const [i, who] of [ANN, BEN, CAT].slice(0, codes.length).entries()) { w.person(who, codes[i]!, more[who] ?? {}); w.body(who); w.s.slices.court.seats[i] = who; }
  return w.begin();
}
const hit = (on: PersonId[], fn: Charge['fn'] = 'F', harm = true): Charge => ({ fn, size: 3, sign: -1, mode: 'pressed', on, ...(harm ? { harm: true as const } : {}) });
const blow = (w: Living, on: PersonId[], more: Partial<Fact> = {}): Fact => w.tell(w.fact('judged', null, { by: YOU, who: on, act: w.act('judge', on, { want: on.map((x) => goal('loses', x, 's:silver')) }), charges: [hit(on), hit(on, 'R'), hit(on, 'S')], seenBy: on, ...more }));

describe('news', () => {
  it('leaves a stance, and never more than three in a breath', () => {
    const w = table(['ESI-NHDC', 'LSI-DNHC', 'ILE-CDHN']);
    w.s.slices.mind.inner = {};
    for (let i = 0; i < 4; i++) blow(w, [ANN]);
    expect(w.load(ANN)).toBe(3);
    expect(w.s.slices.mind.stances[ANN]!.find((x) => x.about === YOU)!.injuries.length).toBe(4);
    w.now += 5 * 60;
    blow(w, [ANN]);
    expect(w.load(ANN)).toBeGreaterThan(3);
  });
  it('makes two people who took a hard blow together closer', () => {
    const w = table(['ESI-NHDC', 'LSI-DNHC', 'ILE-CDHN']);
    const f = blow(w, [ANN, BEN]);
    expect(w.s.slices.mind.pairs['p:ann|p:ben']!.hardship).toBe(f.id);
    expect(w.s.slices.mind.pairs['p:ben|p:cat']!.hardship).toBeNull();
  });
  it('is read once, and a rumour only with a second voice', () => {
    const w = table(['ESI-NHDC']);
    w.s.slices.mind.inner = {};
    const f = w.fact('judged', null, { by: BEN, charges: [hit([ANN])], seenBy: [] });
    w.news(ANN, f, BEN, 'guessed');
    expect(w.load(ANN)).toBe(0);
    w.news(ANN, f, CAT, 'told');
    const once = w.load(ANN);
    expect(once).toBeGreaterThan(0);
    w.now += 60;
    w.news(ANN, f, YOU, 'told');
    expect(w.load(ANN)).toBe(once);
  });
  it('gives somebody a life when you first speak to them', () => {
    const w = table(['ESI-NHDC']);
    w.person('p:dan', 'SLE-DCNH', { home: 'l:ferry' });
    delete w.s.slices.mind.cards['p:dan'];
    w.body('p:dan');
    w.news('p:dan', w.fact('judged', null, { by: YOU, who: [ANN], charges: [hit([ANN])], seenBy: ['p:dan'] }));
    expect(w.s.slices.mind.cards['p:dan']).toBeUndefined();
    w.tell(w.does('ask', ['p:dan'], { about: 'l:ferry' }, 'asked'));
    expect(w.s.slices.mind.cards['p:dan']).toBeDefined();
    expect(w.s.slices.mind.stances['p:dan']!.find((x) => x.about === YOU)!.seenDoneToOthers.length + w.s.slices.mind.stances['p:dan']!.length).toBeGreaterThan(0);
  });
});

describe('bad news', () => {
  const lost = (w: Living): Fact => w.tell(w.fact('raid.done', { of: 'w:hills', took: { grain: 60 } }, { by: null, seenBy: [ANN, BEN], charges: [] }));
  it('is kept or brought, by who they are', () => {
    let kept = 0, brought = 0;
    for (let i = 0; i < 60; i++) {
      const w = table([drawCode(`p:${i}`, 'town', dice(i)), drawCode(`p:b${i}`, 'camp', dice(i + 99))]), f = lost(w);
      if (w.acts.some((a) => a.verb === 'tell' && a.about === f.id)) brought++;
      if ([ANN, BEN].every((x) => (w.s.slices.mind.silences[x]?.[0]?.rung ?? 1) >= 2)) kept++;
      expect(w.acts.filter((a) => a.about === f.id).length).toBeLessThan(2);
    }
    expect(kept).toBeGreaterThan(10);
    expect(brought).toBeGreaterThan(5);
  });
  it('is over once you know it', () => {
    const w = table(['LSI-NHDC', 'SEI-HNCD']), f = lost(w);
    expect(w.s.slices.mind.silences[ANN]).toHaveLength(1);
    w.news(YOU, f, BEN, 'told');
    expect(w.s.slices.mind.silences).toEqual({});
  });
  it('shows twice in small things, and as often where nothing is hidden', () => {
    let real = 0, empty = 0;
    for (let i = 0; i < 40; i++) {
      const w = table([drawCode(`p:${i}`, 'town', dice(i)), 'SEI-HNCD', 'ESE-NHCD']);
      w.place('l:mill', { holder: 'p:dan', voice: 'p:eve', answersTo: 'w:you' });
      for (const who of ['p:dan', 'p:eve'] as const) { w.person(who, drawCode(who, 'town', dice(i)), { home: 'l:mill' }); w.body(who, 'l:mill'); }
      w.s.slices.rivals.powers['w:you'] = { id: 'w:you', name: 'w:you', head: YOU, seat: 'l:ferry', council: [], heir: null, under: null, custom: '' };
      const f = w.tell(w.fact('raid.done', { of: 'w:hills', took: { grain: 60 } }, { by: null, seenBy: [ANN], charges: [] }));
      w.pass(40);
      for (const x of w.made.filter((y) => y.kind === 'sign')) {
        if (w.s.slices.mind.silences[x.who[0]!]) { real++; expect(x.cause).toEqual([f.id]); } else empty++;
        expect(x.by).toBeNull();
        expect((x.data as { line: string }).line).toMatch(x.where === 'l:ferry' ? /^sign\.quiet\.\w+$/ : /\.letter$/);
      }
    }
    expect(real).toBeGreaterThan(30);
    expect(empty).toBeGreaterThan(real / 2);
    expect(empty).toBeLessThan(real * 2);
  });
  it('a custom explained in the same days covers nothing up', () => {
    const custom = (w: Living): Fact => w.fact('sign', { line: 'custom.third-no.told' }, { by: null, who: [ANN], seenBy: [ANN] });
    const signs = (first: boolean): number => {
      const w = table(['LSI-NHDC', 'SEI-HNCD', 'ESE-NHCD'], { [ANN]: { honesty: 1 } });
      w.s.slices.rivals.powers['w:you'] = { id: 'w:you', name: 'w:you', head: YOU, seat: 'l:ferry', council: [], heir: null, under: null, custom: '' };
      lost(w);
      if (first) w.tell(custom(w));
      return w.pass(40).made.filter((x) => x.kind === 'sign').length;
    };
    expect(signs(false)).toBeGreaterThan(0);
    expect(signs(true)).toBe(signs(false));
    const w = table(['LSI-NHDC', 'SEI-HNCD']), said = w.tell(w.does('ask', [ANN], { about: 'l:ferry' }, 'asked'));
    w.tell(custom(w));
    expect(w.s.slices.mind.landed[ANN]!.fact).toBe(said.id);
  });
  it('goes deeper when somebody who spoke is punished', () => {
    const w = table(['LSI-NHDC', 'SEI-HNCD', 'ESE-NHCD'], { [ANN]: { honesty: 3 } });
    lost(w);
    const was = w.s.slices.mind.silences[ANN]![0]!.rung, other = w.fact('store.short', { sacks: 9 }, { by: null, seenBy: [CAT] });
    w.news(CAT, other);
    w.news(YOU, other, CAT, 'told');
    blow(w, [CAT], { seenBy: [ANN, CAT] });
    expect(w.s.slices.mind.silences[ANN]![0]!.rung).toBe(was + 1);
  });
});

describe('load', () => {
  it('breaks somebody at ten, and then they are gone', () => {
    const w = table(['ESI-NHDC', 'LSI-DNHC']);
    w.s.slices.mind.inner[ANN] = { load: 8, started: 0, fuel: 0, sore: 0, eased: 0, mood: null };
    blow(w, [ANN]);
    const f = w.made.find((x) => x.kind === 'broke-down')!;
    expect([f.by, w.load(ANN)]).toEqual([ANN, 10]);
    expect(f.cause.length).toBe(1);
    w.pass(8);
    expect(w.load(ANN)).toBe(7);
    w.pass(90);
    expect(w.load(ANN)).toBeLessThan(4);
  });
  it('finds a wrong post for nine in ten within four years', () => {
    const jobs = ['steward', 'watch_captain', 'works', 'doorkeeper', 'factor', 'priest', 'judge'], n = 60;
    let met = 0;
    for (let i = 0; i < n; i++) {
      const code = drawCode(`p:x${i}`, 'town', dice(5));
      met += jobs.some((job) => {
        const w = table([code]);
        w.post(job, ANN);
        w.s.slices.mind.cards[ANN] = { ...w.s.slices.mind.cards[ANN]!, ownDate: null };
        w.s.slices.mind.inner = {};
        for (let q = 0; q < 16; q++) { w.pass(90); if (w.load(ANN) >= 7 || w.made.length > 0) return true; }
        return false;
      }) ? 1 : 0;
    }
    expect(met).toBeGreaterThan(n * 0.7);
  });
});

describe('two people', () => {
  /** At one table, at the same work. */
  const pair = (a: Code, b: Code): Living => { const w = table([a, b]); w.post('steward', ANN); w.post('tollmaster', BEN); return w; };
  it('quarrel only if four things come together', () => {
    const w = pair('SLE-DCNH', 'LSE-DNCH');
    w.s.slices.mind.pairs['p:ann|p:ben'] = { since: -4 * 30 * DAY, hardship: null, flipsAt: 40, parts: 5 };
    expect(quarrels(w.kit, ANN, BEN, w.s)).toBe(true);
    w.s.slices.mind.pairs['p:ann|p:ben']!.since = -30 * DAY;
    expect(quarrels(w.kit, ANN, BEN, w.s)).toBe(false);
    w.s.slices.mind.pairs['p:ann|p:ben']!.since = -400 * DAY;
    w.s.slices.court.posts['j:tollmaster@l:ferry']!.job = 'healer';
    w.s.slices.court.posts['j:steward@l:ferry']!.job = 'judge';
    expect(quarrels(w.kit, ANN, BEN, w.s)).toBe(false);
    w.s.slices.court.posts['j:steward@l:ferry']!.job = 'factor';
    w.s.slices.court.posts['j:tollmaster@l:ferry']!.job = 'tollmaster';
    w.body(BEN, 'l:mill');
    expect(quarrels(w.kit, ANN, BEN, w.s)).toBe(false);
  });
  it('fall out in one random pair of six', () => {
    let n = 0;
    const all = 400;
    for (let i = 0; i < all; i++) {
      const [a, b] = drawCircle(dice(i), 7, ['town', 'market', 'court']), w = pair(a!, b!);
      w.s.slices.mind.pairs['p:ann|p:ben'] = { since: -9 * 30 * DAY, hardship: null, flipsAt: 40, parts: 5 };
      if (quarrels(w.kit, ANN, BEN, w.s)) n++;
    }
    expect(n / all).toBeGreaterThan(0.08);
    expect(n / all).toBeLessThan(0.28);
  });
  it('say so again as long as nothing changes, and one of them began it', () => {
    const w = pair('SLE-DCNH', 'LSE-DNCH');
    w.pass(400);
    const all = w.made.filter((f) => f.kind === 'quarrel');
    expect(all.length).toBeGreaterThanOrEqual(2);
    expect(all.length).toBeLessThanOrEqual(3);
    expect(all.every((f) => f.cause.length > 0 || f === all[0])).toBe(true);
    expect(w.s.slices.mind.stances[all[0]!.who[0]!]!.find((x) => x.about === all[0]!.by)!.injuries.length).toBeGreaterThan(0);
  });
  it('are nothing to each other when relations are off', () => {
    const w = pair('SEE-CNHD', 'ILI-NHDC');
    expect(contact(w.kit, ANN, BEN, w.s)).not.toBe(0);
    w.tuning['mind.relations'] = 0;
    expect(contact(w.kit, ANN, BEN, w.s)).toBe(0);
  });
});
