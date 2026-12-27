/** Until contracts has it (Keel: about 04:55 UTC). The same shape, so that nothing changes when it comes. */
import type { Act, Minute, PhrasePart } from '@holds/contracts';
declare module '@holds/contracts' {
  interface Line { order?: { given: Act; at?: Minute; did: Act | null; silent: PhrasePart[] } }
}
