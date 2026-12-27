/**
 * One running reign, kept in this browser after every act and every change on the desk. If the browser keeps nothing, `keeps` turns false
 * and the title says so. A copy is a file, or the same text.
 */
import type { Act, Json, Save } from '@holds/contracts';
import { emptyDesk, type Desk } from './types.ts';

const DB = 'what-holds', STORE = 'reign';
let db: Promise<IDBDatabase | null> | null = null;
let failed = false;

const open = () => (db ??= new Promise<IDBDatabase | null>((ok) => {
  try {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore(STORE); };
    r.onsuccess = () => ok(r.result);
    r.onerror = r.onblocked = () => { failed = true; ok(null); };
  } catch { failed = true; ok(null); }
}));
async function put(entries: Record<string, unknown>): Promise<void> {
  const d = await open();
  if (!d) return;
  await new Promise<void>((ok) => {
    try {
      const t = d.transaction(STORE, 'readwrite');
      for (const [k, v] of Object.entries(entries)) if (v === undefined) t.objectStore(STORE).delete(k); else t.objectStore(STORE).put(v, k);
      t.oncomplete = () => ok();
      t.onerror = t.onabort = () => { failed = true; ok(); };
    } catch { failed = true; ok(); }
  });
}
async function get<T>(key: string): Promise<T | null> {
  const d = await open();
  if (!d) return null;
  return new Promise((ok) => {
    try {
      const r = d.transaction(STORE).objectStore(STORE).get(key);
      r.onsuccess = () => ok((r.result as T | undefined) ?? null);
      r.onerror = () => ok(null);
    } catch { ok(null); }
  });
}
/** False once the browser has refused to keep something. */
export const keeps = async (): Promise<boolean> => { await open(); return !failed; };

/** What the title says about the running reign without loading it. */
export interface Head { place: string; now: number; year: number; season: string; name: string; window: string }
type Kept = Omit<Save, 'snapshot' | 'desk'>;

export async function load(): Promise<Save | null> {
  const reign = await get<Kept>('reign');
  if (!reign) return null;
  const [snapshot, desk] = await Promise.all([get<NonNullable<Save['snapshot']>>('snapshot'), get<Json>('desk')]);
  return { ...reign, ...(snapshot && snapshot.after <= reign.acts.length ? { snapshot } : {}), ...(desk ? { desk } : {}) };
}
export const head = (): Promise<Head | null> => get<Head>('head');
export const storedDesk = async (): Promise<Desk | null> => { const d = await get<Json>('desk'); return d ? deskOf(d) : null; };

export function keepReign(save: Save, at: Head, fresh: { snapshot?: boolean } = {}): Promise<void> {
  const { snapshot, desk, ...reign } = save;
  return put({ reign, head: at, ...(desk === undefined ? {} : { desk }), ...(fresh.snapshot ? { snapshot } : {}) });
}
export const keepDesk = (desk: Desk): Promise<void> => put({ desk });
/** The last night's demands and how many reigns began here, so that no demand comes twice running. */
export interface Before { reigns: number; lastNight: string[] }
export const before = async (): Promise<Before> => (await get<Before>('before')) ?? { reigns: 0, lastNight: [] };
export const keepBefore = (b: Before): Promise<void> => put({ before: b });

// ------------------------------------------------------------------ two windows: the one opened last carries on

const me = Math.random().toString(36).slice(2);
export const thisWindow = (): string => me;
export function watchWindows(lost: () => void): { claim(): void } {
  if (typeof BroadcastChannel === 'undefined') return { claim: () => {} };
  try {
    const channel = new BroadcastChannel(DB);
    channel.onmessage = (e) => { if (e.data !== me) lost(); };
    return { claim: () => channel.postMessage(me) };
  } catch { return { claim: () => {} }; }
}

// ------------------------------------------------------------------ copies

export const asText = (save: Save): string => JSON.stringify(save);
/** Reads a copy somebody chose. Null: it is none. A report holds a whole copy, so it opens too. */
export function fromText(text: string): Save | null {
  try {
    const found = JSON.parse(text.trim()) as Partial<Save> & { save?: Partial<Save> };
    const s = found.save ?? found;
    const fits = typeof s.seed === 'number' && Array.isArray(s.acts) && s.setup && typeof s.hash === 'string'
      && s.acts.every((a: Act) => typeof a?.verb === 'string' && typeof a.by === 'string');
    return fits ? (s as Save) : null;
  } catch { return null; }
}
/** Gives a file if the page may. Inside a frame without downloads nothing happens, and the text stands beside it. */
export function saveFile(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
/** A desk from an older build or another reign: whatever is missing is taken from an empty one. */
export function deskOf(j: Json | undefined): Desk {
  const none = emptyDesk();
  if (!j || typeof j !== 'object' || Array.isArray(j)) return none;
  const d = j as unknown as Partial<Desk>;
  return { ...none, ...d, settings: { ...none.settings, ...d.settings } };
}
export const deskJson = (d: Desk): Json => d as unknown as Json;
