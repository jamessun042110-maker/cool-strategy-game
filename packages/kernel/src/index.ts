import type { Content, Kernel, Parts } from '@holds/contracts';

/**
 * Puts the parts to work: clock, queue, keyed dice, view, save and replay. The slice `time` is the kernel's own.
 * It gives every part one `Kit`, whose `ask` finds the other parts when it is called, not when it is handed in.
 */
export function kernel(content: Content, parts: Parts): Kernel {
  throw new Error('The kernel is not built yet. Keel builds it in packages/kernel/src.');
}
