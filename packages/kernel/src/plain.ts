/** Comparing, copying and hashing plain JSON. The order in which somebody wrote the fields never matters. */
import type { Json } from '@holds/contracts';

/** What a save does to a state: nothing in it is shared with the old one. */
export function copy<T>(x: T): T;
export function copy(x: unknown): unknown {
  if (typeof x === 'number') return Number.isFinite(x) ? x + 0 : null;
  if (typeof x !== 'object' || x === null) return x;
  if (Array.isArray(x)) return x.map((y) => (y === undefined ? null : copy(y)));
  const from = x as Record<string, unknown>, to: Record<string, unknown> = {};
  for (const key in from) { const value = from[key]; if (value !== undefined) to[key] = copy(value); }
  return to;
}

export function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null || Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i]));
  const one = a as Record<string, unknown>, two = b as Record<string, unknown>;
  const keys = Object.keys(one).filter((k) => one[k] !== undefined);
  return keys.length === Object.keys(two).filter((k) => two[k] !== undefined).length && keys.every((k) => same(one[k], two[k]));
}

/** 64 bits as sixteen letters and digits. The same in Node and in every browser. */
export function hashOf(x: unknown): string {
  let a = 0x811c9dc5, b = 0x9e3779b9;
  const put = (text: string): void => {
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      a = Math.imul(a ^ c, 0x01000193);
      b = Math.imul(b ^ c, 0x5bd1e995);
      b ^= b >>> 13;
    }
  };
  const walk = (value: Json | undefined): void => {
    if (typeof value === 'string') { put('"'); put(value); put('"'); return; }
    if (value === null || typeof value !== 'object') { put(String(value)); put(';'); return; }
    if (Array.isArray(value)) { put('['); value.forEach(walk); put(']'); return; }
    put('{');
    for (const key of Object.keys(value).sort()) {
      if (value[key] === undefined) continue;
      put(key);
      put(':');
      walk(value[key]);
    }
    put('}');
  };
  walk(x as Json);
  const hex = (n: number): string => ((n ^ (n >>> 16)) >>> 0).toString(16).padStart(8, '0');
  return hex(a) + hex(b);
}
