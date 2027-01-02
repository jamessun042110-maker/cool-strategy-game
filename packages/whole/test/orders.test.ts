/** What people did with an order, so that the player can lay the two sentences side by side. */
import { describe, expect, it } from 'vitest';
import type { Aim, Fact, State } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { diceOf, PARTS, whole } from '@holds/whole';
import { anything } from '@holds/whole/robot';
import { SETUP } from './play.ts';

/** Who answers for which aim: AnswersAim in the contracts. */
const TEAM: { [A in Aim]?: string } = {
  'come-back': 'keel', leave: 'keel', feed: 'land', spend: 'land', collect: 'land', build: 'land',
  take: 'war', raid: 'war', chase: 'war', escort: 'war', cross: 'war', burn: 'war',
  open: 'tempo', hold: 'tempo', guard: 'tempo', 'wake-me': 'tempo', 'keep-from-me': 'tempo',
};
/** What is missing in a fact that says an order was carried out, with the team that made it. */
function missing(f: Fact, s: State): string | null {
  if (f.kind !== 'order.done' && f.kind !== 'order.bent') return null;
  const aim = (f.data as { aim: Aim }).aim, said = f.act?.say, orders = (f.act?.cause ?? []).filter((x) => s.facts[x]?.kind === 'order.given'), who = `${TEAM[aim] ?? 'court'}, ${f.kind} ${aim}`;
  if (!said) return `${who}: no sentence`;
  if (said.left.length > 0) return `${who}: ${said.left.join(', ')} left open`;
  if (orders.some((x) => !f.cause.includes(x))) return `${who}: does not name the order`;
  return null;
}

describe('what was done with an order', () => {
  for (const [name, stub] of [['the real parts', []], ['the stand-ins', PARTS]] as const) {
    it(`is the deed with everything filled in, and names the order it answers: ${name}`, () => {
      const k = whole(content, stub, { silent: true }), wrong = new Set<string>();
      let seen = 0;
      for (let seed = 1; seed <= 6; seed++) {
        const s = k.begin(seed, { ...SETUP, lastNight: [] }), looked = new Set<string>();
        for (let i = 0; i < 150 && !s.slices.chronicle.end; i++) {
          k.play(s, anything.choose(k.view(s, s.slices.court.leader), diceOf(seed + i)));
          for (const id in s.facts) {
            const f = s.facts[id as Fact['id']]!;
            if (looked.has(id) || !looked.add(id) || (f.kind !== 'order.done' && f.kind !== 'order.bent')) continue;
            const what = missing(f, s);
            seen++;
            if (what) wrong.add(what);
          }
        }
      }
      expect(seen).toBeGreaterThan(20);
      expect([...wrong].sort().join("; ")).toBe("");
    });
  }
});
