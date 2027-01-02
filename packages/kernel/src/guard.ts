import { copy } from './plain.ts';

/** Everything that was handed out for reading, by any guard. */
const lent = new WeakSet<object>();
/** For tests: a system may change its own slice through `mine`, while it answers or hears something, and nothing else. Whoever writes elsewhere is named. */
export function guard(who: string): <T extends object>(thing: T) => T {
  const kept = new WeakMap<object, object>(), given = new WeakSet<object>();
  const refuse = (_: object, field: string | symbol): never => {
    throw new Error(`${who} tried to change "${String(field)}" in something that is for reading. A system changes its own slice, through "mine" and never in "see" or "can". Everything else changes by facts.`);
  };
  return function only<T extends object>(thing: T): T {
    if (given.has(thing)) return thing;
    const known = kept.get(thing);
    if (known) return known as T;
    const seen: T = new Proxy<T>(thing, {
      get(target, field): unknown {
        const value: unknown = Reflect.get(target, field);
        return typeof value === 'object' && value !== null ? only(value) : value;
      },
      set: refuse,
      deleteProperty: refuse,
      defineProperty: refuse,
    });
    kept.set(thing, seen);
    given.add(seen);
    lent.add(seen);
    return seen;
  };
}
/** What a system has kept of the things it was lent becomes its own, as it does in a save. */
export function own(x: unknown): void {
  if (typeof x !== 'object' || x === null) return;
  const all = x as Record<string, unknown>;
  for (const key in all) { const value = all[key]; if (typeof value === 'object' && value !== null && lent.has(value)) all[key] = copy(value); else own(value); }
}
/** For tests: everything a save keeps is a whole number, a word, yes or no, or nothing. Anything else is named with the way to it. */
export function onlyWhole(x: unknown, way = 's'): void {
  if (typeof x === 'number' && !Number.isSafeInteger(x)) throw new Error(`${way} is ${x}. Rules and states hold whole numbers only.`);
  if (typeof x === 'function' || typeof x === 'symbol' || typeof x === 'bigint' || (typeof x === 'object' && x !== null && ![Object.prototype, Array.prototype].includes(Object.getPrototypeOf(x))))
    throw new Error(`${way} would not survive a save. A state is plain JSON.`);
  if (typeof x === 'object' && x !== null) for (const key in x) onlyWhole((x as Record<string, unknown>)[key], `${way}.${key}`);
}
