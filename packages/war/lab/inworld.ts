/**
 * Battles that nobody sees, in the whole game, led by whoever Court has cast and judged by the real Mind. Does the smaller side win one day in four here too,
 * and can somebody say why the other one lost? `node packages/war/lab/inworld.ts [--days=400] [--low=105] [--high=160] [--from=1]`
 */
import type { Band, Fact, FactOf, Int, PersonId, PlaceId, PowerId, State } from '@holds/contracts';
import { diceOf } from '@holds/whole';
import { Reign, world, YOU } from './reign.ts';

const AT: PlaceId = 'l:cold-kitchen', HOME: PlaceId = 'l:two-ovens', SIDES: [PowerId, PowerId] = ['w:you', 'w:grey-stairs'], EACH = 4;
export interface Counted { decided: Int; nobody: Int; lighter: Int; caused: Int; reasons: Record<string, Int> }

/** Two hosts of four bands on the same evening, with the captains, the bread and the horses dealt anew. */
function set(s: State, i: number, low: Int, high: Int): 0 | 1 {
  const dice = diceOf(i), { war, court, time } = s.slices, light = dice.chance(500, 'light') ? 0 : 1;
  const one = dice.int(400, 900, 'men'), more = Math.floor((one * dice.int(low, high, 'more')) / 100);
  const heads = Object.values(s.slices.rivals.powers).map((w) => w.head), order = new Map((Object.keys(court.people) as PersonId[]).sort().map((p) => [p, dice.int(0, 1_000_000, p)]));
  const captains = [...order.keys()].filter((p) => p !== YOU && !heads.includes(p) && court.people[p]!.dead === null).sort((a, b) => order.get(a)! - order.get(b)!);
  war.bands = {};
  for (const side of [0, 1] as const) {
    let left = side === light ? one : more;
    const food = dice.chance(800, 'food', `${side}`) ? 10 : 1;
    for (let j = 0; j < EACH; j++) {
      const men = j === EACH - 1 ? left : Math.floor((left * dice.int(70, 130, `${side}`, `${j}`)) / (100 * (EACH - j))), captain = captains[side * EACH + j]!, id: Band['id'] = `b:${side}-${j}`;
      left -= men;
      war.bands[id] = { id, of: SIDES[side], captain, from: HOME, men, mounted: dice.chance(150, 'mounted', `${side}`, `${j}`), at: AT, homeBy: null, food: food * men, unpaid: 0 };
      time.bodies[captain] = { ...time.bodies[captain]!, at: AT, doing: null, paused: null, then: [] };
    }
  }
  const at = time.now + 60;
  time.queue.push({ ...time.queue[0]!, at, what: { due: { to: 'war', what: 'field.far', at, data: { at: AT, how: 'field', cause: [], act: null, sides: SIDES } } } });
  time.queue.sort((a, b) => a.at - b.at);
  return light;
}
export function inWorld(days: Int, low = 105, high = 160, from = 1): Counted {
  const out: Counted = { decided: 0, nobody: 0, lighter: 0, caused: 0, reasons: {} }, k = world();
  for (let i = from; i < from + days; i++) {
    const r = new Reign(k, 1 + (i % 40)), light = set(r.s, i, low, high), until = r.now + 90;
    r.until(until);
    const [won] = r.made('field.won'), [lost] = r.made('field.lost');
    if (!won) { if (lost) out.nobody++; continue; }
    out.decided++;
    if (won.data.of === SIDES[light]) out.lighter++;
    const why = lost?.cause.map((id) => r.s.facts[id]).find((f): f is FactOf<'nerve.lost'> | FactOf<'order.bent'> => f?.kind === 'nerve.lost' || f?.kind === 'order.bent');
    if (!why) continue;
    const line = (why as Fact).because?.[0]?.line ?? why.kind;
    out.caused++;
    out.reasons[line] = (out.reasons[line] ?? 0) + 1;
  }
  return out;
}
if (process.argv[1]?.endsWith('inworld.ts')) {
  const word = (name: string, or: number): number => Number(process.argv.find((x) => x.startsWith(`--${name}=`))?.split('=')[1] ?? or), x = inWorld(word('days', 400), word('low', 105), word('high', 160), word('from', 1));
  console.log(`decided ${x.decided}, nobody ${x.nobody}, the smaller side ${Math.round((100 * x.lighter) / x.decided)} of 100, with a reason ${Math.round((100 * x.caused) / x.decided)} of 100`);
  for (const [line, n] of Object.entries(x.reasons).sort((a, b) => b[1] - a[1])) console.log(`  ${String(n).padStart(4)}  ${line}`);
}
