/** The stage stands in apps/lab, because the Lab plays on it too. Here is only the switch of the tests. */
import { it } from 'vitest';

export * from '@holds/lab/stage';

/** What is proved, and has to stay so. */
export const proof: (name: string, fn: () => void | Promise<void>, timeout?: number) => void = it;
/** What still waits for somebody's work. Skipped until somebody asks for it: HOLDS_PROVE=mind npx vitest run accept/rules/mind */
export const waits: typeof proof = (process.env['HOLDS_PROVE'] ?? '').includes('mind') ? it : it.skip;
