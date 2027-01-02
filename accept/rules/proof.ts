/**
 * Proofs: what the plan asks of a package, written by somebody who had not seen it. They run in every gate as soon as the package is there.
 * Whatever it does in another way stands in `open.ts` of its folder, by name and with what it does instead, and waits. To run those as well, and to run all before the
 * package is on main: HOLDS_PROVE=war npx vitest run accept/rules/war
 * If a proof asks for something that the plan does not say, the proof is wrong. Write to Robots, also when one of the open ones passes.
 */
import { it } from 'vitest';
import type { PartName } from '@holds/contracts';
import { isStub } from '@holds/robots';

export type Open = Readonly<Record<string, string>>;
export type Proof = (name: string, fn: () => void | Promise<void>, timeout?: number) => void;
export function proofsOf(part: PartName, open: Open, usual = 60_000): Proof {
  const asked = (process.env['HOLDS_PROVE'] ?? '').split(',').includes(part), isThere = !isStub(part);
  return (name, fn, timeout = usual) => { (asked || (isThere && !Object.hasOwn(open, name)) ? it : it.skip)(name, fn, timeout); };
}
