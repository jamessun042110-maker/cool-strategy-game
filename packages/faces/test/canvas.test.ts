import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Bearing, Face } from '@holds/contracts';

/** Who was sewn, in this order, and how. The canvas here only counts what is put on it. */
const sewn: { seed: number; shut?: boolean }[] = [];
let broken = 0;
vi.mock('../src/portrait.ts', () => ({ portrait: (f: Face, o: { shut?: boolean }) => { if (f.seed === broken) throw new Error('no canvas left'); sewn.push({ seed: f.seed, ...o }); return { felt: [], stitches: [] }; } }));
class Sheet { constructor(public width: number, public height: number) {} getContext(): object { return new Proxy({}, { get: (_, name) => () => (name === 'getTransform' ? { a: 1 } : undefined), set: () => true }); } }
let openFace: typeof import('../src/canvas.ts').openFace;

const face = (seed: number, more: Partial<Bearing> = {}): Face => ({ id: `p:${seed}`, name: 'Somebody', they: 'he', seed, age: 34, people: 'n:river', bearing: { pose: 'still', at: null, tired: 0, hands: null, ...more }, wears: [] });
const how = { w: 100, h: 100, venue: 'hall' as const, look: null, still: false };
const open = () => {
  const c = { width: 0, height: 0, put: 0, getContext: () => ({ clearRect() {}, drawImage() { c.put++; } }) };
  return { c, f: openFace(c as unknown as HTMLCanvasElement) };
};

describe('a face on a canvas', () => {
  beforeEach(async () => { vi.useFakeTimers(); vi.resetModules(); sewn.length = 0; broken = 0; vi.stubGlobal('OffscreenCanvas', Sheet); ({ openFace } = await import('../src/canvas.ts')); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('blinks, stops when movement is switched off, and goes on when it is allowed again', () => {
    const { c, f } = open(), minute = (): number => { const n = c.put; vi.advanceTimersByTime(60_000); return c.put - n; };
    f.show(face(1), how);
    expect(minute()).toBeGreaterThan(10);
    f.show(face(1), { ...how, still: true });
    minute();
    expect(minute()).toBe(0);
    f.show(face(1), how);
    expect(minute()).toBeGreaterThan(10);
  });
  it('sews no second picture for somebody who does not move', () => {
    open().f.show(face(1), { ...how, still: true });
    open().f.show(face(2), { ...how, quiet: true });
    vi.advanceTimersByTime(60_000);
    expect(sewn.map((s) => s.seed)).toEqual([1, 2]);
  });
  it('sews nothing for a canvas that is gone, or for a picture that nobody wants any more', () => {
    for (let i = 1; i < 9; i++) { const { f } = open(); f.show(face(i), how); f.close(); }
    const { f } = open();
    f.show(face(20), how); f.show(face(21), how);
    vi.advanceTimersByTime(1);
    expect(sewn.filter((s) => !s.shut).map((s) => s.seed)).toEqual([21]);
  });
  it('says so when a picture fails, and sews everybody after it', () => {
    broken = 2;
    const failed = vi.fn(), done = vi.fn();
    for (const i of [1, 2, 3]) open().f.show(face(i), { ...how, done, failed });
    vi.advanceTimersByTime(1000);
    expect([done.mock.calls.length, failed.mock.calls.length]).toEqual([2, 1]);
  });
  it('reaches down over the table when it is asked to', () => {
    const { c, f } = open();
    f.show(face(1), { ...how, over: 20 });
    vi.advanceTimersByTime(1);
    expect([c.width, c.height]).toEqual([100, 120]);
  });
  it('sews beside the page when it can, everybody once, and on the page when the worker is lost', () => {
    const asked: number[] = [], sent = { workers: 0, lost: false };
    vi.stubGlobal('navigator', { hardwareConcurrency: 8 });
    vi.stubGlobal('Worker', class {
      onmessage = (_: object): void => {};
      onerror = (_: object): void => {};
      constructor() { sent.workers += 1; }
      terminate(): void {}
      postMessage(m: { face: Face }): void {
        asked.push(m.face.seed);
        setTimeout(() => (sent.lost ? this.onerror({ preventDefault() {} }) : this.onmessage({ data: { picture: new Sheet(100, 100) } })), 5);
      }
    });
    const all = [1, 2, 3, 3].map((i) => { const x = open(); x.f.show(face(i), { ...how, still: true }); return x.c; });
    vi.advanceTimersByTime(50);
    expect([all.map((c) => c.put), asked, sewn, sent.workers]).toEqual([[1, 1, 1, 1], [1, 2, 3], [], 2]);
    sent.lost = true;
    const { c, f } = open();
    f.show(face(4), { ...how, still: true });
    vi.advanceTimersByTime(50);
    expect([c.put, sewn.map((x) => x.seed)]).toEqual([1, [4]]);
  });
});
