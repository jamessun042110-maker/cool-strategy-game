/** The rehearsal of the first night, played blindly many times. What the player did must stay done, whichever way was gone. */
import { expect, test } from 'vitest';
import type { Act, Form, View } from '@holds/contracts';
import { PIECES, begin, clear, lacks, offers, toAct, type Piece } from '../src/game/draft.ts';
import type { Turn } from '../src/game/player.ts';
import { rehearsal } from '../src/rehearsal/night.ts';
import { repliesTo } from '../src/table/reply.ts';
import type { Draft } from '../src/game/types.ts';

const HOW_MANY = 250;
/** Small and always the same: mulberry32. */
const dice = (seed: number) => (n: number): number => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) % n; };

function any(v: View, f: Form, roll: (n: number) => number): Act | null {
  const one = <T,>(l: readonly T[] | undefined): T | undefined => (l?.length ? l[roll(l.length)] : undefined);
  let d: Draft = begin(f, f.to.length > 1 ? { to: [one(f.to)!] } : {});
  for (const p of PIECES) {
    if (!offers(f, p)) continue;
    const fill: Partial<Record<Piece, () => Draft>> = {
      aim: () => ({ ...d, aim: one(f.aims)! }), about: () => ({ ...d, about: one(f.about)! }), claim: () => ({ ...d, claims: one(f.goals!.claim)! }),
      give: () => ({ ...d, give: [one(f.goals!.give)!] }), want: () => ({ ...d, want: [one(f.goals!.want)!] }), until: () => ({ ...d, until: one(f.untils)! }),
    };
    const next = fill[p]?.();
    if (next && (p === 'aim' || p === 'about' || p === 'claim' || roll(4) > 0)) d = next; else if (p === 'want' && f.verb === 'judge') d = { ...clear(d, 'want'), want: [] };
  }
  return lacks(f, d) === null ? toAct(v, f, d) : null;
}
interface Told { did: string; turn: Turn }
async function play(seed: number): Promise<Told[]> {
  const roll = dice(seed), p = rehearsal(), out: Told[] = [{ did: 'begin', turn: await p.begin(0, { first: true, lastNight: [], rivals: 0 }) }];
  for (let i = 0; i < 40; i++) {
    const v = out.at(-1)!.turn.view, open = v.can.filter((f) => !f.blocked);
    const said = v.scene.kind === 'meeting' ? v.scene.said.at(-1) : v.meanwhile.at(-1), replies = repliesTo(v, said);
    // Every third turn is an answer, if somebody has asked something.
    const f = open[roll(open.length)]!, a = replies.length > 0 && roll(3) > 0 ? replies[roll(replies.length)]!.act : any(v, f, roll);
    if (!a) continue;
    out.push({ did: JSON.stringify({ verb: a.verb, to: a.to, about: a.about, aim: a.say?.aim, give: a.give, want: a.want, until: a.until }), turn: await p.act(a, () => Promise.resolve(roll(60) === 0)) });
    if (v.now > 30 * 1440) break;
  }
  return out;
}
const nights = await Promise.all(Array.from({ length: HOW_MANY }, (_, i) => play(i + 1)));

test.each([
  ['whoever was sent away has left their seat', (v: View) => !(v.now < 1560 && v.table.some((f) => f?.id === 'p:nessit') && v.strip.some((p) => p.label.key === 'night.nessit.back'))],
  ['there is always something to do', (v: View) => v.can.some((f) => !f.blocked)],
  ['a promise on a day stands on that day', (v: View) => v.vows.every((w) => w.vow.id !== 'v:hearing' || v.strip.some((p) => p.label.key === 'strip.vow') || v.now >= w.vow.due!)],
  ['no day before today', (v: View) => v.strip.every((p) => p.at > v.now)],
  ['every name is known', (v: View) => v.can.every((f) => [...f.about, ...f.to].every((r) => v.names[r] !== undefined || r.startsWith('p:')))],
])('%s', (_, holds) => {
  for (const night of nights) for (const { did, turn } of night) expect(holds(turn.view), `after ${did} at ${turn.view.now}: ${turn.hash}`).toBe(true);
});
test('time never goes back', () => { for (const night of nights) night.forEach(({ did, turn }, i) => expect(turn.view.now, `after ${did}: ${turn.hash}`).toBeGreaterThanOrEqual(night[i - 1]?.turn.view.now ?? 0)); });
test('whatever is said to somebody gets an answer in the same place, or time goes on', () => {
  for (const night of nights) night.forEach(({ did, turn }, i) => {
    const before = night[i - 1]?.turn;
    if (!before || turn.view.scene.kind !== 'meeting' || before.hash.split('-')[0] !== turn.hash.split('-')[0]) return;
    expect(turn.view.scene.said.length, `after ${did}: ${turn.hash}`).toBeGreaterThan(before.view.scene.kind === 'meeting' ? before.view.scene.said.length : 0);
    expect(turn.view.scene.said.at(-1)!.who, `after ${did}: ${turn.hash}`).not.toBe(turn.view.me.id);
  });
});
test('nothing stands twice under what was said', () => {
  for (const night of nights) { const l = night.at(-1)!.turn.ledger.map((x) => `${x.who}|${x.at}|${x.text}`); expect(new Set(l).size).toBe(l.length); }
});
test('every way of the night is gone at least once', () => {
  const steps = new Set(nights.flat().map((t) => t.turn.hash.split('-').slice(0, -2).join('-')));
  for (const s of ['cellar', 'cellar-close', 'caught', 'gate', 'gate-close', 'two', 'late', 'dawn', 'asked', 'afternoon', 'hearing', 'woken', 'after']) expect(steps, s).toContain(s);
});
