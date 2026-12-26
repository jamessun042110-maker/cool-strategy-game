import type { Content, Kernel, Make, PartName } from '@holds/contracts';
import { make as affairs } from '@holds/affairs';
import { make as chronicle } from '@holds/chronicle';
import { make as court } from '@holds/court';
import { kernel } from '@holds/kernel';
import { make as land } from '@holds/land';
import { make as mind } from '@holds/mind';
import { make as rivals } from '@holds/rivals';
import { stubs } from '@holds/stubs';
import { make as voice } from '@holds/voice';
import { make as war } from '@holds/war';

const real: { [K in PartName]: Make<K> | null } = { court, mind, land, rivals, war, affairs, chronicle, voice };

/** The real part if its team has one and nobody asked for the stub, otherwise the stub. */
export function part<K extends PartName>(name: K, stub: readonly PartName[] = []): Make<K> {
  const theirs = real[name];
  return theirs && !stub.includes(name) ? theirs : stubs[name];
}

/** The only place that knows every part. Screens, Robots, the Lab and the tests ask here for a kernel. */
export function whole(content: Content, stub: readonly PartName[] = []): Kernel {
  return kernel(content, {
    court: part('court', stub),
    mind: part('mind', stub),
    land: part('land', stub),
    rivals: part('rivals', stub),
    war: part('war', stub),
    affairs: part('affairs', stub),
    chronicle: part('chronicle', stub),
    voice: part('voice', stub),
  });
}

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
