import type { Int, Kit } from '@holds/contracts';

/** Every first guess stands in tuning/land.json as `land.<name>`. A file lists the names it needs and reads them once. */
export function numbers<K extends string>(names: readonly K[], tune: Kit['tune']): Readonly<Record<K, Int>> {
  return Object.fromEntries(names.map((name) => [name, tune(`land.${name}`)])) as Record<K, Int>;
}
