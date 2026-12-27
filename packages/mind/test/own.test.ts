import { describe, expect, it } from 'vitest';
import type { Act, Code, Fact, PersonId } from '@holds/contracts';
import { drawCode } from '../src/between/contact.ts';
import { own, speaks, stirred } from '../src/person/own.ts';
import { Living } from './life.ts';
import { DAY, dice, goal, say, YOU } from './world.ts';

const ANN: PersonId = 'p:ann', BEN: PersonId = 'p:ben', BOY: PersonId = 'p:boy', FERRY = 'l:ferry' as const;
function town(code: Code, life: object = {}): Living {
  const w = new Living();
  w.place(FERRY, { holder: YOU, voice: BEN, answersTo: 'w:you' });
  w.s.slices.court.people[YOU]!.home = FERRY;
  w.body(YOU);
  w.person(ANN, code, {}, { want: goal('gets', ANN, 'j:judge@l:ferry'), fear: goal('loses', FERRY, 's:grain'), caresFor: [BOY], talksTo: [BEN], trusts: [BEN], watches: [BEN], ...life });
  w.person(BEN, 'LSE-NDHC');
  w.person(BOY, 'ILE-CNHD', { born: -9 * 360 * DAY });
  for (const x of [ANN, BEN, BOY]) w.body(x);
  return w;
}
const raid = (w: Living): Fact => w.fact('raid.done', { of: 'w:hills', took: { grain: 90 } }, { by: null, seenBy: [ANN, BEN] });
const codes = Array.from({ length: 160 }, (_, i) => drawCode(`p:${i}`, 'town', dice(7)));

describe('unasked', () => {
  it('nobody stirs without something that touches them', () => {
    for (const code of codes.slice(0, 40)) expect(own(town(code).kit, ANN, town(code).s)).toBeNull();
    const w = town('LIE-DCNH');
    w.fact('work.done', { what: 'road' }, { by: null, seenBy: [ANN] });
    expect(stirred(ANN, w.s)).toBeNull();
  });
  it('a fear that comes near moves them, once', () => {
    const w = town('LIE-DCNH'), f = raid(w);
    expect(stirred(ANN, w.s)).toMatchObject({ fact: f.id, kind: 'fear' });
    const did = own(w.kit, ANN, w.s)!;
    expect(did.does).toMatchObject({ by: ANN, cause: [f.id] });
    expect(did.because[0]).toMatchObject({ kind: 'fear', fact: f.id });
    w.fact('said', { claims: null }, { by: ANN, who: [BEN], act: did.does, cause: [f.id] });
    w.now = 20 * DAY;
    expect(own(w.kit, ANN, w.s)).toBeNull();
  });
  it('different people do different things about one raid', () => {
    const by: Record<string, number> = {};
    for (const code of codes) { const w = town(code); raid(w); const a = own(w.kit, ANN, w.s)?.does; const fn = a ? speaks(a, w.s) : '-'; by[fn] = (by[fn] ?? 0) + 1; }
    expect(Math.max(...Object.values(by))).toBeLessThan(codes.length * 0.5);
    expect(Object.keys(by).length).toBeGreaterThan(3);
  });
  it('they reach for what is strained, and not for their brake', () => {
    const w = town('LSE-DCNH-T'), base = { venue: 'hall' as const, at: FERRY, before: [BOY] };
    const could: Act[] = [w.act('tell', [BEN], { by: ANN, ...base }), w.act('tell', [BEN], { by: ANN, ...base, before: [], venue: 'table' }), w.act('go', [], { by: ANN, ...base, say: say('collect', FERRY) })];
    expect(own(w.kit, ANN, w.s, could)!.does).toBe(could[1]);
    expect(own({ ...w.kit }, ANN, town('LSE-DCNH').s, could)!.does).toBe(could[2]);
  });
  it('an act that brings their want nearer wins over their manner', () => {
    const w = town('LSE-DCNH'), ask = w.act('ask', [YOU], { by: ANN, about: 'j:judge@l:ferry', want: [goal('gets', ANN, 'j:judge@l:ferry')], give: [goal('gets', ANN, 'j:judge@l:ferry')] });
    const other = w.act('see', [BEN], { by: ANN, venue: 'table' });
    expect(own(w.kit, ANN, w.s, [other, ask])!.does).toBe(ask);
  });
  it('never what they have sworn to themselves not to do', () => {
    const w = town('SLE-DCNH', { line: goal('loses', BEN, FERRY) }), only = w.act('go', [], { by: ANN, say: say('take', 'l:ferry') });
    w.s.slices.land.places[FERRY]!.holder = BEN;
    expect(own(w.kit, ANN, w.s, [only])).toBeNull();
  });
});

describe('unasked, for years', () => {
  it('nobody does one and the same thing over and over', () => {
    let twice = 0, all = 0;
    for (const code of codes.slice(0, 40)) {
      const w = town(code), did: string[] = [];
      for (let i = 0; i < 6; i++) {
        w.now += 130 * DAY;
        const f = raid(w), does = own(w.kit, ANN, w.s)?.does;
        if (!does) continue;
        w.fact('said', { claims: null }, { by: ANN, who: does.to, act: does, cause: [f.id] });
        did.push(`${does.verb} ${does.say?.aim} ${does.about?.startsWith('f:') ? 'news' : does.about} ${does.to[0]}`);
      }
      all += did.length;
      twice += did.filter((x, i) => x === did[i - 1] && !x.includes('news')).length;
    }
    expect(all).toBeGreaterThan(150);
    expect(twice).toBe(0);
  });
});
