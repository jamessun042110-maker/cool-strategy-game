/** The stage stands in apps/lab, because the Lab plays on it too. Here is only the switch of the tests. */
import { it } from 'vitest';

export * from '@holds/lab/stage';

/** A test that needs the package. Skipped until somebody asks for it: HOLDS_PROVE=mind npx vitest run accept/rules/mind */
export const proof: (name: string, fn: () => void | Promise<void>, timeout?: number) => void =
  (process.env['HOLDS_PROVE'] ?? '').includes('mind') ? it : it.skip;
