import { describe, expect, it } from 'vitest';
import type { Fact, FactId, PersonId, Said } from '@holds/contracts';
import { back, type Asks } from '../src/back.ts';
import { behind } from '../src/behind.ts';
import type { Sewn } from '../src/look.ts';
import { act, AWAY, bench, YOU, type Bench } from './bench.ts';

const [KIT, MARSH] = AWAY as [PersonId, PersonId], STEWARD: PersonId = 'p:steward';
const asks = (b: Bench): Asks => ({
  court: { knows: (who, id, s) => (s.slices.court.heard[who] ?? []).filter((h) => h.fact === id).at(-1) ?? null },
  voice: { text: (said: Said) => (said.key === 'no.words' ? '(no.words)' : `${said.who ?? 'nobody'} ${said.key} ${said.fact ?? ''}`) },
}) as Asks;
/** A burned town: the steward drew the grain because of a letter, the captain went hungry, and burned it. */
function story(b: Bench) {
  const letter = b.fact('claim.made', { of: 'w:you', as: 'w:grey' } as never, { by: MARSH, because: [{ kind: 'want', weight: 3, fact: null, fn: null, line: 'because.want' }] as never });
  const drawn = b.fact('order.bent', { aim: 'feed' }, { by: STEWARD, cause: [letter.id], because: [{ kind: 'fear', weight: 3, fact: letter.id, fn: null, line: 'because.fear' }] as never });
  const burned = b.fact('place.burned', { households: 60 }, { by: KIT, cause: [drawn.id], because: [{ kind: 'injury', weight: 3, fact: drawn.id, fn: null, line: 'because.injury' }] as never });
  const all = [burned, drawn, letter];
  const p: Sewn = { at: burned.at, shows: 'burning-town', scrap: 'curtain', cast: [KIT], sizes: [10], places: [], loose: false, sewnBy: 'p:priest', margin: null, behind: all.map((f) => f.id), finished: true };
  return { letter, drawn, burned, all, p };
}
const facts = (b: Bench, p: Sewn, over = false): FactId[] => back(p, b.s, asks(b), over).map((l) => l.fact!);
const known = (b: Bench, ...all: Fact[]): void => { for (const f of all) b.hears(YOU, f, { how: 'told', from: STEWARD }); };

describe('the back of a picture', () => {
  it('gives what led to the deed in the order in which it happened, each in the words of whoever did it', () => {
    const b = bench(), { all, p, letter, drawn, burned } = story(b);
    known(b, ...all);
    const lines = back(p, b.s, asks(b), false);
    expect(lines.map((l) => [l.who, l.key, l.fact])).toEqual([[MARSH, 'because.want', letter.id], [STEWARD, 'because.fear', drawn.id], [KIT, 'because.injury', burned.id]]);
    for (const l of lines) {
      const f = b.s.facts[l.fact!]!;
      expect([l.who, l.key, l.at]).toEqual([f.by, f.because![0].line, f.at]);
    }
  });
  it('leaves out what somebody still keeps from the leader, until they are dead or the reign is over', () => {
    const b = bench(), { p, letter, drawn, burned } = story(b);
    b.s.slices.mind.silences[STEWARD] = [{ fact: drawn.id, about: YOU } as never];
    b.hears('p:priest', drawn);
    known(b, letter, burned);
    expect(facts(b, p), 'nor the deed whose reason would give it away').toEqual([letter.id]);
    expect(facts(b, p, true)).toEqual([letter.id, drawn.id, burned.id]);
    b.s.slices.court.people[STEWARD]!.dead = b.s.slices.time.now;
    expect(facts(b, p)).toEqual([letter.id, drawn.id, burned.id]);
  });
  it('leaves out whatever the leader was told wrongly, so that nobody finds a lie by turning corners', () => {
    const b = bench(), { p, letter, drawn, burned } = story(b);
    known(b, letter, drawn);
    b.hears(YOU, burned, { as: { households: 9 }, how: 'told', from: STEWARD });
    b.hears('p:priest', burned);
    expect(facts(b, p)).toEqual([letter.id, drawn.id]);
  });
  it('leaves out what only its doer knows', () => {
    const b = bench(), { p, letter, burned, drawn } = story(b);
    known(b, letter, burned);
    b.hears(STEWARD, drawn);
    expect(facts(b, p)).toEqual([letter.id, burned.id]);
    b.hears('p:priest', drawn);
    expect(facts(b, p)).toHaveLength(3);
  });
  it('does not say of a wedding that the two of them meant to marry', () => {
    const b = bench(), asked = b.fact('asked', null, { by: KIT, who: [MARSH], act: act('offer', KIT, [MARSH], { give: [{ that: 'marries', who: KIT, what: MARSH }], want: [{ that: 'marries', who: MARSH, what: KIT }] }) }), gift = b.fact('shared', null, { by: KIT, who: [MARSH], act: act('share', KIT, [MARSH]) });
    const wed = b.fact('person.married', null, { who: [KIT, MARSH] }), { p } = story(b);
    known(b, asked, gift, wed);
    expect(facts(b, { ...p, shows: 'marriage', behind: [wed.id, asked.id, gift.id] })).toEqual([gift.id]);
  });
  it('nor of any other picture, whatever they answered to it', () => {
    const b = bench(), { p } = story(b), said = b.fact('answered', { does: 'as-you-would', asksFor: null } as never, { by: KIT, who: [MARSH], act: act('offer', MARSH, [KIT], { give: [{ that: 'marries', who: MARSH, what: KIT }] }), because: [{ kind: 'want', weight: 1, fact: null, fn: null, line: 'because.want' }] as never });
    known(b, said);
    expect(facts(b, { ...p, behind: [p.behind[0]!, said.id] })).toEqual([]);
  });
  it('does not blame the way the leader said it if somebody else had asked', () => {
    const b = bench(), { p, burned } = story(b), answer = (by: PersonId) => { const f = b.fact('answered', { does: 'as-you-would', asksFor: null } as never, { by: KIT, who: [by], act: act('ask', by, [KIT]), because: [{ kind: 'manner', weight: 1, fact: null, fn: null, line: 'because.manner' }] as never }); known(b, f); return back({ ...p, behind: [burned.id, f.id] }, b.s, asks(b), false).map((l) => l.key); };
    expect(answer(YOU)).toEqual(['because.manner']);
    expect(answer(MARSH)).toEqual(['back.deed']);
  });
  it('still shows what led to a deed that the leader was told wrongly', () => {
    const b = bench(), { p, burned } = story(b), siege = b.fact('siege.set', null, { by: KIT });
    known(b, siege);
    b.hears(YOU, burned, { as: { households: 9 }, how: 'told', from: STEWARD });
    expect(facts(b, { ...p, behind: [burned.id, siege.id] })).toEqual([siege.id]);
  });
  it('knows that somebody fell ill before they died, and that whoever lost the day had set out to take the place', () => {
    const b = bench(), ill = b.fact('body.ill' as never, null as never, { who: [KIT] }), died = b.fact('person.died', { of: 'illness', old: false } as never, { who: [KIT], cause: [ill.id] }), named = b.fact('ruler.named', { of: 'w:grey-stairs', after: KIT } as never, { who: [MARSH], cause: [died.id] });
    expect(behind(named, b.s)).toEqual([named.id, died.id, ill.id]);
    const went = (aim: string) => b.fact('set-out', null as never, { by: KIT, act: act('go', KIT, [], { say: { aim } as never }) }), came = (from: Fact) => b.fact('came', null as never, { by: KIT, cause: [from.id] }), lost = (from: Fact) => b.fact('field.lost', null as never, { by: KIT, cause: [from.id] });
    const war = went('take'), visit = went('see'), one = lost(came(war)), two = lost(came(visit));
    expect(behind(one, b.s)).toEqual([one.id, war.id]);
    expect(behind(two, b.s)).toEqual([two.id]);
  });
  it('says what was done if there are no words for the reason, and nothing if there are none for that either', () => {
    const b = bench(), { all, p, letter } = story(b);
    known(b, ...all);
    (b.s.facts[letter.id]!.because as { line: string }[])[0]!.line = 'no.words';
    expect(back(p, b.s, asks(b), false)[0]).toMatchObject({ key: 'back.deed', who: MARSH, fact: letter.id });
    const mute: Asks = { ...asks(b), voice: { text: () => '(nothing)' } as never };
    expect(back(p, b.s, mute, false)).toEqual([]);
  });
});
