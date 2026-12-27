/** For tests: a system may change its own slice through `mine`, and nothing else. Whoever writes elsewhere is named in the error. */
export function guard(who: string): <T extends object>(thing: T) => T {
  const kept = new WeakMap<object, object>(), given = new WeakSet<object>();
  const refuse = (_: object, field: string | symbol): never => {
    throw new Error(`${who} tried to change "${String(field)}" through "s", which is for reading. Its own slice is "mine", and everything else changes by facts.`);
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
    return seen;
  };
}
