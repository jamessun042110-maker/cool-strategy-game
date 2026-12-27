import type { Content, Kernel, Make, PartName } from '@holds/contracts';
import { make as affairs } from '@holds/affairs';
import { make as chronicle } from '@holds/chronicle';
import { make as court } from '@holds/court';
import { kernel, type Options } from '@holds/kernel';
import { make as land } from '@holds/land';
import { make as mind } from '@holds/mind';
import { make as rivals } from '@holds/rivals';
import { stubs } from '@holds/stubs';
import { make as voice } from '@holds/voice';
import { make as war } from '@holds/war';

/** The names of all parts, for `--stub`, and for a kernel of nothing but stubs. */
export const PARTS: readonly PartName[] = ['court', 'mind', 'land', 'rivals', 'war', 'affairs', 'chronicle', 'voice'];

const real: { [K in PartName]: Make<K> | null } = { court, mind, land, rivals, war, affairs, chronicle, voice };

/** The real part if its team has one and nobody asked for the stub, otherwise the stub. */
export function part<K extends PartName>(name: K, stub: readonly PartName[] = []): Make<K> {
  const theirs = real[name];
  return theirs && !stub.includes(name) ? theirs : stubs[name];
}

export interface More extends Options {
  /** One part taken from here, before the real one and the stub. For a team that tries something out, and for tests. */
  instead?: { [K in PartName]?: Make<K> };
}
/** The only place that knows every part. Screens, Robots, the Lab and the tests ask here for a kernel. */
export function whole(content: Content, stub: readonly PartName[] = [], { instead = {}, ...options }: More = {}): Kernel {
  const one = <K extends PartName>(name: K): Make<K> => (instead as { [N in K]?: Make<N> })[name] ?? part(name, stub);
  return kernel(content, {
    court: one('court'), mind: one('mind'), land: one('land'), rivals: one('rivals'), war: one('war'), affairs: one('affairs'), chronicle: one('chronicle'),
    voice: one('voice'),
  }, options);
}
export { copy, diceOf, open, same, saveOf, type Opened } from '@holds/kernel';

/** Reads `--stub=mind` or `--stub=mind,land` from the words of a command. A name that is no part is an error. */
export function stubsIn(words: readonly string[]): PartName[] {
  const found: PartName[] = [];
  for (const word of words) {
    if (!word.startsWith('--stub=')) continue;
    for (const name of word.slice('--stub='.length).split(',')) {
      if (!Object.hasOwn(real, name)) throw new Error(`"${name}" is no part. The parts are: ${Object.keys(real).join(', ')}.`);
      found.push(name as PartName);
    }
  }
  return found;
}
