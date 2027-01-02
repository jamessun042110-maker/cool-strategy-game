/**
 * What Chronicle's card asks for, measured: somebody who has played tells one event of it without being asked, and no sampled back gives a reason that is not in the facts.
 * The second half can be counted, and is counted here. Of the first half a program can only say whether the hem gives somebody what a story needs: a deed, a
 * place or a person, and a reason that somebody had. Whether they then tell it, only the testers of PLAN.md 9 can say.
 *
 * HOLDS_WORLDS=60 HOLDS_PROVE=chronicle npx vitest run accept/rules/chronicle/done.test.ts plays more of them. The usual number ends within a minute.
 */
import { describe, expect } from 'vitest';
import type { Fact, FactId, Int, PersonId, Picture, PlaceId, ReasonKind } from '@holds/contracts';
import { campaign, playerCalled, world } from '@holds/robots';
import { diceOf, whole } from '@holds/whole';
import {
  about, because, content, copy, crowd, DAY, deeds, endOf, HESSA, HOUSEHOLD, midwinter, MIP, noon, OUTSIDE, proof, reasonsIn,
  Reign, shows, wrongOn, wrongOnBack, wrongWords, YOU,
} from './stage.ts';

const WORLDS = Math.max(1, Number(process.env['HOLDS_WORLDS'] ?? 4)), YEARS = 3;
const KINDS: readonly ReasonKind[] = [
  'want', 'fear', 'owed', 'injury', 'kept-word', 'broken-word', 'trusted-agrees', 'hurts-loved', 'others-will', 'others-punished',
  'line', 'cannot', 'habit', 'load', 'tie', 'burden', 'door', 'order', 'season',
];
const TOWNS: readonly PlaceId[] = ['l:oxwait', 'l:cold-kitchen', 'l:sallow-weir', 'l:high-cut', 'l:iron-stair', 'l:nearly-there'];
const HELPERS = HOUSEHOLD.filter((x) => x !== HESSA && x !== MIP);

interface Cause { fact: Fact; hidden: boolean; lied: boolean }
/**
 * Three years by dice. Every month brings a deed or two, each with none to four causes, and no reason occurs twice in a world. One cause in four is kept from you,
 * and half of those come out later. Of one in eight you were told something else than what happened. You know the rest.
 */
function field(seed: Int): { r: Reign; deeds: { fact: Fact; causes: Cause[] }[] } {
  const r = new Reign({ watched: false, seed }), dice = diceOf(seed ^ 0x51ab), all: { fact: Fact; causes: Cause[] }[] = [], later: { on: Int; cause: Cause }[] = [];
  let n = 0;
  const cause = (key: string, before: FactId[]): Cause => {
    const i = n++, by = dice.pick(HELPERS, 'by', key), hidden = dice.chance(250, 'hidden', key), lied = !hidden && dice.chance(125, 'lied', key);
    const fact = r.deed(about('store.short', { by, where: dice.pick(TOWNS, 'where', key), data: { sacks: 20 + i },
      because: because(KINDS[i % KINDS.length]!, 'L', 1 + Math.floor(i / KINDS.length)), cause: before, seenBy: [by, HESSA, MIP] }));
    if (hidden) r.hides(by, fact); else r.tell(YOU, fact, { from: by, ...(lied ? { as: { sacks: 1 } } : {}) });
    const c = { fact, hidden, lied };
    if (hidden && dice.chance(500, 'out', key)) later.push({ on: Math.floor(r.now / DAY) + dice.int(40, 500, 'when', key), cause: c });
    return c;
  };
  for (let month = 0; month < 12 * YEARS; month++) for (let i = 0; i < 1 + Number(dice.chance(400, 'two', `${month}`)); i++) {
    const key = `${month}.${i}`, on = 3 + 30 * month + 14 * i;
    r.until(noon(on));
    for (const x of later.filter((l) => l.on <= on)) { later.splice(later.indexOf(x), 1); r.comesOut(x.cause.fact, x.cause.fact.by!); x.cause.hidden = false; }
    const causes: Cause[] = [];
    for (let j = 0; j < dice.int(0, 4, 'causes', key); j++)
      causes.push(cause(`${key}.${j}`, j > 0 && dice.chance(300, 'chain', `${key}.${j}`) ? [causes[j - 1]!.fact.id] : []));
    const at = dice.pick(TOWNS, 'town', key), who = dice.pick(OUTSIDE, 'who', key), by = dice.pick([YOU, ...HELPERS], 'doer', key),
          more = { cause: causes.map((c) => c.fact.id), seenBy: [YOU, HESSA, MIP] };
    const made = dice.pick([() => deeds.burned(at, by, more), () => deeds.won(at, by, more), () => deeds.lost(at, by, more),
      () => deeds.judged(who, more), () => deeds.built(at, by, more), () => deeds.opened(at, who, more)], 'what', key)();
    all.push({ fact: r.deed(made, crowd(dice.int(9, 22, 'crowd', key))), causes });
  }
  return { r, deeds: all };
}
const links = (p: Picture): FactId[] => p.back.flatMap((l) => l.fact ?? []);

describe('done when', () => {
  // PLAN.md 4, card 17; look-sound-words.md 7; screens.md 9.
  proof(`in ${WORLDS} worlds of ${YEARS} years every reason on every back stands in the facts behind the deed, and somebody knew it`, () => {
    const wrong: string[] = [];
    let backs = 0, given = 0, told = 0;
    for (let seed = 1; seed <= WORLDS; seed++) {
      const { r, deeds: all } = field(seed), look = (v = r.view): Picture[] => {
        for (const p of v.hem) for (const w of wrongOnBack(r, p)) wrong.push(`world ${seed}, day ${Math.floor(r.now / DAY)}, "${p.caption.text}": ${w}`);
        return v.hem;
      };
      const hem = look(r.until(midwinter(YEARS - 1) + 1).view);
      for (const p of hem.filter((x) => x.finished)) {
        // You remember the newest sixty things and forget the others, so only of those is it sure that you still know them.
        const causes = all.find((d) => shows(p, d.fact))?.causes ?? [], still = new Set(r.s.slices.court.heard[YOU]!.map((h) => h.fact));
        backs++;
        given += links(p).length;
        if (causes.length <= 3) for (const { fact: { id } } of causes.filter((c) => !c.hidden && !c.lied && still.has(c.fact.id)))
          if (!links(p).includes(id)) wrong.push(`world ${seed}, "${p.caption.text}": ${id} has come out and does not stand on the back`);
      }
      // One event that can be retold: what happened, where or to whom, and why.
      if (hem.some((p) => wrongWords(p.caption.text).length === 0 && (p.places.length > 0 || p.cast.length > 0)
        && p.back.some((l) => l.who !== null && reasonsIn(l).length > 0))) told++;
      r.deed(deeds.died(YOU, 'illness'));
      const last = r.end('THAT IS ALL OF IT.').at(-1)!;
      expect(endOf(last)?.stage).toBe('the-back');
      look(last);
      for (const p of last.hem) {
        const causes = all.find((d) => shows(p, d.fact))?.causes ?? [];
        if (causes.length <= 3) for (const c of causes) if (!links(p).includes(c.fact.id))
          wrong.push(`world ${seed}, at the end, "${p.caption.text}": ${c.fact.id} is still missing`);
      }
    }
    expect(wrong).toEqual([]);
    expect(backs, 'too few backs to say anything').toBeGreaterThan(3 * WORLDS);
    expect(given, 'too few reasons to say anything').toBeGreaterThan(2 * WORLDS);
    expect(told, 'worlds with an event that can be retold').toBe(WORLDS);
  }, 60_000 + 10_000 * WORLDS);

  // The same card, "in every case sampled", in campaigns with everybody else's parts as they stand today. PLAN.md 8: the monkey plays anything legal.
  proof(`in ${WORLDS} campaigns of two years by the monkey no back and no caption is wrong either`, async () => {
    const k = whole(content), who = await playerCalled('monkey'), wrong: string[] = [];
    let pictures = 0;
    for (let seed = 1; seed <= WORLDS; seed++) {
      const facts = new Map<FactId, Fact>();
      let next = midwinter(0);
      campaign(k, { world: world(seed), who, days: 720, each({ s, made }) {
        for (const f of made) facts.set(f.id, copy(f));
        if (s.slices.time.now <= next && s.slices.time.now < 719 * DAY) return;
        next += 90 * DAY;
        const { hem } = k.view(s, s.slices.court.leader as PersonId);
        pictures += hem.length;
        for (const p of hem) {
          const of = [...facts.values()].filter((f) => shows(p, f));
          // "Nothing" is one of the sixty compositions, and nobody stands in it.
          if (of.length === 0 && p.cast.length > 0) wrong.push(`campaign ${seed}, "${p.caption.text}": nothing happened on day ${Math.floor(p.at / DAY)}`);
          for (const w of [...wrongWords(p.caption.text), ...wrongOn(p, { s, of, facts: (id) => facts.get(id) })])
            wrong.push(`campaign ${seed}, "${p.caption.text}": ${w}`);
        }
      } });
    }
    expect([...new Set(wrong)].slice(0, 20)).toEqual([]);
    expect(pictures, 'not one picture in all these years').toBeGreaterThan(0);
  }, 60_000 + 10_000 * WORLDS);
});
