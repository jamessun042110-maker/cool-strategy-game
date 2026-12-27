/** A stand-in for `MindApi.fill` in a battle: the table of war.md, section 9, and a plain rule for chasing. */
import type { Act, Because, Dice, PersonId } from '@holds/contracts';
import type { Fill } from '../src/field/captain.ts';
import { BESIDE, FACES, isFront, PARTS, type Front, type Side, SIDES } from '../src/field/shape.ts';

type Does = 'charge' | 'turn' | 'hold' | 'give';
const LETTER: Record<string, Does> = { D: 'charge', C: 'turn', N: 'hold', H: 'give' };
const GROUPS: Record<Does, string[]> = {
  charge: ['ESE', 'EIE', 'LIE', 'LSE'], turn: ['ILE', 'SLE', 'SEE', 'IEE'], hold: ['LII', 'LSI', 'ESI', 'EII'], give: ['SEI', 'IEI', 'ILI', 'SLI'],
};
const TYPE = Object.fromEntries((Object.keys(GROUPS) as Does[]).flatMap((d) => GROUPS[d].map((t) => [t, d]))) as Record<string, Does>;
/** Who runs after a broken enemy, and who does so although they were told not to. */
const RUNS = new Set(['ILE', 'ESE', 'EIE', 'LIE', 'LSE', 'SLE', 'SEE', 'IEE']), RUNS_ANYWAY = new Set(['ILE', 'LIE', 'SLE', 'SEE']);
const because: Because = [{ kind: 'habit', weight: 1, fact: null, fn: null, line: 'because.habit' }];

/** Nobody without a code becomes himself: the mild person holds, and never chases. */
export const captains = (codes: Record<PersonId, string | null>): Fill => (who, told, f) => {
  const code = codes[who];
  let mine: { side: Side; part: Front } | null = null, nerve = 5;
  for (const side of SIDES) for (const part of PARTS) if (f.parts[side][part].captain === who) { nerve = f.parts[side][part].nerve; if (isFront(part)) mine = { side, part }; }
  const act = (verb: Act['verb'], aim: 'take' | 'hold' | 'come-back' | 'chase' | null, about: Front | null = null): Act => ({
    by: who, verb, to: [], venue: 'hall', at: f.at, before: [], about: about && `x:${about}`, say: aim && { ...told, aim, about: about && `x:${about}`, left: [] },
    give: [], want: [], until: null,
  });
  if (!code || !mine) return { does: [act('order', 'hold')], because };
  const opposite = FACES[mine.part], type = code.slice(0, 3), first = code[4]!;
  if (told.left.length < 8) {
    return { does: [act('order', (told.doNot?.aim === 'chase' ? RUNS_ANYWAY : RUNS).has(type) ? 'chase' : 'hold', opposite)], because };
  }
  if (nerve === 0) return { does: type === 'LSI' || type === 'ESI' ? [act('stand', null)] : [], because };
  const does = nerve <= 1 ? TYPE[type]! : LETTER[first]!;
  if (does === 'charge') return { does: [act('order', 'take', opposite)], because };
  if (does === 'turn') return { does: [act('order', 'take', BESIDE[opposite].find((p) => p !== opposite)!)], because };
  return { does: [act('order', does === 'hold' ? 'hold' : 'come-back')], because };
};

/** How often each type and each first letter leads men, in parts of ten thousand: whoever grew into their work in a camp. */
const CAMP: [string, number, [number, number, number, number]][] = [
  ['ILE', 189, [2704, 3249, 2881, 1166]], ['SEI', 500, [2704, 3249, 2881, 1166]], ['ESE', 439, [2704, 3249, 2881, 1166]], ['LII', 136, [2426, 2620, 3221, 1733]],
  ['EIE', 1585, [2161, 4097, 2527, 1215]], ['LSI', 3427, [2763, 2492, 3301, 1444]], ['SLE', 733, [3965, 2447, 2701, 887]], ['IEI', 433, [2704, 3249, 2881, 1166]],
  ['SEE', 906, [2599, 4245, 2417, 739]], ['ILI', 502, [2610, 3006, 2950, 1434]], ['LIE', 118, [3521, 5164, 470, 845]], ['ESI', 286, [2704, 3249, 2881, 1166]],
  ['LSE', 146, [4726, 360, 4050, 864]], ['EII', 242, [959, 3945, 3625, 1471]], ['IEE', 212, [2704, 3249, 2881, 1166]], ['SLI', 146, [647, 4095, 3771, 1487]],
];
export const LETTERS = ['D', 'C', 'N', 'H'] as const;
/** The type and the first letter of a captain. In a battle nothing else of the code shows. */
export function dealt(dice: Dice, ...key: string[]): string {
  const pick = (weights: readonly number[], name: string): number => { let r = dice.int(0, weights.reduce((a, b) => a + b, 0) - 1, ...key, name); return weights.findIndex((w) => (r -= w) < 0); };
  const [type, , letters] = CAMP[pick(CAMP.map((x) => x[1]), 'type')]!;
  return `${type}-${LETTERS[pick(letters, 'first')]}`;
}
