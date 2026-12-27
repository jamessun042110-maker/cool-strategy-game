/** Whether every layer of a code shows, and none of them drowns the others: docs/plan/people.md, section 22. The numbers in the names are what must hold. */
import { describe, expect, it } from 'vitest';
import type { Act, Charge, Code, Fact, PersonId, Venue } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { drawCircle, drawCode, fit } from '../src/between/contact.ts';
import { charge } from '../src/person/charge.ts';
import { decide } from '../src/person/decide.ts';
import { fill } from '../src/person/fill.ts';
import { hold } from '../src/person/hold.ts';
import { impact, surprise } from '../src/person/read.ts';
import { fnAt, stateOf } from '../src/shs/rules.ts';
import { T } from '../src/shs/table.ts';
import { read as parse, stanceOf } from '../src/who.ts';
import { anyAct, asFact } from './anything.ts';
import { country } from './country.ts';
import { Living } from './life.ts';
import { DAY, dice, goal, say, World, YOU } from './world.ts';

type Layer = 'type' | 'first' | 'second' | 'third' | 'string';
const ANN: PersonId = 'p:ann', percent = (n: number, of: number): number => Math.round((100 * n) / of);
const lands = [1, 2, 3].map((seed) => {
  const { w, cards } = country(seed);
  for (const [id, c] of cards) w.s.slices.mind.cards[id] = c;
  w.now = 400 * DAY;
  answersItself(w);
  return { w, who: [...cards.keys()] };
});
/** Mind asks itself through the kernel. Here there is none. */
function answersItself(w: World): void {
  Object.assign(w.kit.ask.mind, { charge: (a: Act) => charge(a, w.s), hold: (...a: Parameters<World['kit']['ask']['mind']['hold']>) => hold(w.kit, ...a) });
}
const someone = (i: number): { w: World; x: PersonId; code: Code } => {
  const { w, who } = lands[i % 3]!, x = who[dice(i).int(0, who.length - 1, 'who')]!;
  return { w, x, code: w.s.slices.court.people[x]!.code! };
};
function swap(code: Code, layer: Layer, n: number): Code {
  const [type, o, string] = code.split('-') as [string, string, string?], d = dice(n), l = o.split(''), join = (...parts: (string | undefined)[]): Code => parts.filter(Boolean).join('-');
  const change = (i: number, j: number): string => { const x = [...l]; [x[i], x[j]] = [x[j]!, x[i]!]; return x.join(''); };
  if (layer === 'type') return join(d.pick(T.types.filter((t) => t !== type), 'type'), o, string);
  if (layer === 'string') return join(type, o, d.pick(['', ...T.functions].filter((f) => f !== (string ?? '')), 'fn'));
  return join(type, layer === 'first' ? change(0, d.int(2, 3, 'with')) : layer === 'second' ? change(1, d.int(2, 3, 'with')) : change(2, 3), string);
}
/** In how many of a hundred acts somebody else inside would take it differently: another sum, another load, or another function that speaks loudest. */
function differ(layer: Layer, venue: Venue, near: boolean, only: (code: Code, f: Fact) => boolean = () => true): number {
  let n = 0, other = 0;
  for (let i = 0; i < 600; i++) {
    const { w, x, code } = someone(i), key = [x, YOU].sort().join('|');
    w.s.slices.mind.pairs = near ? { [key]: { since: 0, hardship: 'f:flood', flipsAt: 99, parts: 0 } } : {};
    const f = asFact(w, anyAct(w, x, i, venue === 'letter' || i % 2 === 0, { venue, ...(venue === 'letter' ? { before: [] } : {}) }));
    if (!only(code, f)) continue;
    const as = (c: Code): string => { const t = impact(w.kit, x, parse(c), f, stanceOf(x, YOU, w.s), w.s); return `${t.part} ${t.load} ${t.noticed[0]?.charge.fn}`; };
    n++;
    if (as(code) !== as(swap(code, layer, i))) other++;
  }
  return percent(other, n);
}

describe('every layer shows', () => {
  it('another type: 25 everywhere', () => {
    for (const [venue, near] of [['hall', false], ['table', true], ['letter', false]] as const) expect(differ('type', venue, near)).toBeGreaterThanOrEqual(25);
  });
  it('another first letter: 25 in the hall, under 8 up close', () => {
    expect(differ('first', 'hall', false)).toBeGreaterThanOrEqual(25);
    expect(differ('first', 'table', true)).toBeLessThan(8);
    expect(differ('first', 'table', false)).toBeGreaterThanOrEqual(25);
  });
  it('another second letter: the other way round', () => {
    expect(differ('second', 'hall', false)).toBeLessThan(8);
    expect(differ('second', 'table', true)).toBeGreaterThanOrEqual(25);
  });
  it('another strained function: 25 where it is touched', () => {
    expect(differ('string', 'hall', false, (code, f) => f.charges.some((c) => c.fn === code.split('-')[2]))).toBeGreaterThanOrEqual(25);
  });
  it('another third letter: two filled gaps in two years', () => {
    for (let i = 0; i < 60; i++) {
      const code = drawCode(`p:${i}`, 'town', dice(i)), run = (c: Code): string[] => {
        const w = new World(), told = say('feed', 'l:ferry', { left: ['by', 'means', 'doNot', 'ifThen', 'tellMe'], why: goal('gets', 'l:ferry', 's:grain') });
        w.place('l:ferry', { holder: YOU });
        w.person(ANN, c, {}, { want: goal('gets', 'l:ferry', 's:grain') });
        return [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((q) => {
          w.now += 60 * DAY;
          const act = w.does('order', [ANN], { say: told }, 'order.given').act!;
          return JSON.stringify(fill(w.kit, ANN, told, w.s, { by: ANN, about: act, does: (['own-way', 'usual', 'as-you-would'] as const)[q % 3]!, asksFor: null, hides: null, because: [{ kind: 'habit', weight: 0, fn: null, line: 'because.habit', fact: null }] }).does.find((x) => x.verb === 'go')!.say);
        });
      };
      const a = run(code), b = run(swap(code, 'third', i));
      expect(a.filter((x, q) => x !== b[q]).length).toBeGreaterThanOrEqual(2);
    }
  });
  it('another fourth letter: what a post leaves undone', () => {
    let n = 0, other = 0;
    const p = lands[0]!.w.s.slices.court.people[YOU]!;
    for (let i = 0; i < 300; i++) for (const post of content.posts) {
      const code = drawCode(`p:${i}`, 'town', dice(i));
      n++;
      if (fit({ ...p, code }, post).gap !== fit({ ...p, code: swap(code, 'third', i) }, post).gap) other++;
    }
    expect(percent(other, n)).toBeGreaterThanOrEqual(90);
  });
  it('the function they stop at answers in 90', () => {
    let hit = 0;
    for (let i = 0; i < 400; i++) {
      const w = new World(), code = drawCode(`p:${i}`, 'town', dice(i)), size = (2 + (i % 2)) as 2 | 3;
      w.person(ANN, code);
      const f = w.fact('said', { claims: null }, { who: [ANN], act: w.act('order', [ANN]), charges: [{ fn: fnAt(parse(code).type, 7), size, sign: i % 5 < 2 ? 1 : -1, mode: i % 3 ? 'pressed' : 'asked', on: [ANN] }] });
      const t = impact(w.kit, ANN, parse(code), f, stanceOf(ANN, YOU, w.s), w.s);
      if (t.part !== 0 || t.load !== 0) hit++;
    }
    expect(percent(hit, 400)).toBeGreaterThanOrEqual(90);
  });
});

describe('a person, and not a rule', () => {
  it('the code changes 15 answers, and no rule guesses 60', () => {
    // The rule is learned on one half of the scenes and guesses the other half, so it cannot know a scene by heart.
    let n = 0, other = 0, right = 0, asked = 0;
    const rule = new Map<string, Record<string, number>>(), all: Record<string, number> = {}, rest: [string, string][] = [];
    for (let i = 0; i < 4000; i++) {
      const { w, x, code } = someone(i), a = anyAct(w, x, i, true), p = w.s.slices.court.people[x]!;
      if (!['order', 'ask', 'offer', 'call', 'appoint'].includes(a.verb)) continue;
      const does = decide(w.kit, x, a, w.s).does;
      p.code = drawCode(`p:z${i}`, 'town', dice(i));
      if (decide(w.kit, x, a, w.s).does !== does) other++;
      p.code = code;
      const job = Object.values(w.s.slices.court.posts).find((y) => y.who === x)?.job ?? '', key = `${a.verb} ${a.say?.aim} ${job}`, m = rule.get(key) ?? {};
      if (n++ % 2 === 0) { m[does] = (m[does] ?? 0) + 1; all[does] = (all[does] ?? 0) + 1; rule.set(key, m); } else rest.push([key, does]);
    }
    const top = (m: Record<string, number>): string => Object.entries(m).sort((a, b) => b[1] - a[1])[0]![0];
    for (const [key, does] of rest) { asked++; if (top(rule.get(key) ?? all) === does) right++; }
    expect(percent(other, n)).toBeGreaterThanOrEqual(15);
    expect(percent(right, asked)).toBeLessThanOrEqual(60);
  });
  it('good deeds please and bad ones hurt, each only some people', () => {
    const out = { good: [0, 0, 0], bad: [0, 0, 0] };
    for (let i = 0; i < 4000; i++) {
      const { w, x } = someone(i), a = anyAct(w, x, i, true), kind = ['share', 'offer', 'promise', 'appoint'].includes(a.verb) ? 'good' : ['refuse', 'threaten'].includes(a.verb) ? 'bad' : null;
      if (!kind) continue;
      const t = surprise(w.kit, x, asFact(w, a), w.s);
      out[kind][t >= 2 ? 0 : t <= -2 ? 1 : 2]!++;
    }
    for (const [list, side] of [[out.good, 0], [out.bad, 1]] as const) {
      const all = list[0]! + list[1]! + list[2]!, share = percent(list[side]!, all);
      expect(share).toBeGreaterThan(10);
      expect(share).toBeLessThan(60);
      expect(list[1 - side]!).toBeGreaterThan(0);
    }
  });
  it('with nobody or with thirty behind you a third answer differently', () => {
    let other = 0;
    for (let i = 0; i < 200; i++) {
      const run = (men: number): string => {
        const w = new World(), d = dice(i), gate = 'l:ferry/gate' as const;
        w.person(ANN, drawCode(`p:${i}`, 'camp', d), { courage: d.int(0, 5, 'c'), honesty: d.int(0, 5, 'h') }, {
          rolls: { pro: i % 10, con: (i * 7) % 10, silence: 0 }, elsewhere: i % 2 ? ['w:hills'] : [], want: i % 3 ? goal('gets', ANN, 's:silver', 20) : goal('holds', ANN, 'l:ferry'), settlesFor: goal('gets', ANN, 's:grain', 40),
        });
        w.person('p:ben', 'ESE-DCNH');
        w.place('l:ferry', { holder: YOU, answersTo: 'w:you' });
        w.s.slices.rivals.powers['w:you'] = { id: 'w:you', name: 'w:you', head: YOU, seat: 'l:ferry', council: [], heir: null, under: null, custom: '' };
        if (men > 0) w.band('b:mine', 'p:ben', men, { at: gate });
        w.band('b:theirs', ANN, 20, { of: 'w:hills', at: gate });
        answersItself(w);
        return decide(w.kit, ANN, w.act('offer', [ANN], { at: gate, before: ['p:ben'], give: [goal('gets', ANN, 's:silver', 10)], want: [goal('stays', ANN, YOU)] }), w.s).does;
      };
      if (run(0) !== run(30)) other++;
    }
    expect(percent(other, 200)).toBeGreaterThanOrEqual(33);
  });
  it('waiting twice without a word hurts 80, with a reason under 20', () => {
    const held = (told: boolean): number => {
      let n = 0;
      for (let i = 0; i < 100; i++) {
        const w = new World();
        w.now = 400 * DAY;
        w.person(ANN, drawCode(`p:${i}`, 'town', dice(i)));
        for (let q = 0; q < 2; q++) {
          w.now += 40 * DAY;
          const data = { demand: 'f:0', toldWhy: told ? 'f:1' : null, sent: null, word: told ? 'f:1' : null, waited: 3 * DAY } as const;
          const charges: Charge[] = [{ fn: 'T', size: 2, sign: 1, mode: 'asked', on: [ANN], ...(told ? {} : { harm: true }) }];
          if (told) charges.push({ fn: 'L', size: 1, sign: 1, mode: 'gave', on: [ANN] });
          w.reads(ANN, w.fact('unattended', data, { who: [ANN], charges }));
        }
        if (w.s.slices.mind.stances[ANN]!.some((x) => x.injuries.length > 0)) n++;
      }
      return n;
    };
    expect(held(false)).toBeGreaterThanOrEqual(80);
    expect(held(true)).toBeLessThanOrEqual(20);
  });
});

describe('six people round you for years', () => {
  const SIX: PersonId[] = ['p:a', 'p:b', 'p:c', 'p:d', 'p:e', 'p:f'], JOBS = ['steward', 'quartermaster', 'watch_captain', 'judge', 'envoy', 'works'];
  function house(codes: Code[], seed: number, tuning: Record<string, number> = {}): Living {
    const w = new Living(tuning);
    w.seed = seed;
    w.place('l:ferry', { holder: YOU, answersTo: 'w:you' });
    w.s.slices.court.people[YOU]!.home = 'l:ferry';
    w.body(YOU);
    for (const [i, code] of codes.entries()) { const who = SIX[i]!; w.person(who, code); w.body(who); w.s.slices.court.seats[i < 3 ? i : i + 1] = who; w.post(JOBS[i]!, who); }
    w.s.slices.mind.cards = {};
    return w.begin();
  }
  const circle = (i: number): Code[] => drawCircle(dice(i), 6, ['town', 'market', 'court']), broke = (w: Living): number => w.made.filter((f) => f.kind === 'broke-down').length;
  it('one other neighbour: 25 within two years', () => {
    let other = 0;
    for (let i = 0; i < 60; i++) {
      const run = (c: Code[]): string => {
        const w = house(c, i), out: string[] = [];
        for (let q = 0; q < 8; q++) { w.pass(90); out.push(stateOf(w.load('p:a'))); }
        return `${out} ${w.made.some((f) => f.kind === 'quarrel' && (f.by === 'p:a' || f.who.includes('p:a')))}`;
      }, codes = circle(i);
      if (run(codes) !== run([codes[0]!, drawCode(`p:o${i}`, 'town', dice(i + 5)), ...codes.slice(2)])) other++;
    }
    expect(percent(other, 60)).toBeGreaterThanOrEqual(25);
  });
  it('no relations at all: another story in half of them', () => {
    let other = 0;
    for (let i = 0; i < 30; i++) {
      const run = (tuning: Record<string, number>): string => { const w = house(circle(i), i, tuning); w.pass(5 * 360); return [...new Set(w.made.map((f) => `${f.kind} ${f.by} ${f.who}`))].sort().join(); };
      if (run({}) !== run({ 'mind.relations': 0 })) other++;
    }
    expect(percent(other, 30)).toBeGreaterThanOrEqual(50);
  });
  it('short orders within their work break nobody', () => {
    let none = 0, short = 0;
    for (let i = 0; i < 30; i++) for (const orders of [false, true]) {
      const w = house(circle(i), i);
      for (let q = 0; q < 16; q++) {
        w.pass(90);
        if (orders) for (const [k, who] of SIX.entries()) { const { aims } = content.posts.find((x) => x.id === JOBS[k])!; w.tell(w.does('order', [who], { say: say(aims[q % aims.length]!, 'l:ferry') }, 'order.given')); }
      }
      if (orders) short += broke(w); else none += broke(w);
    }
    expect(short).toBeLessThanOrEqual(Math.ceil(none * 1.1));
  });
});
