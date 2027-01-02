/** The player without a loudspeaker. What really comes out of a browser is written down by bench/record.mjs. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { View } from '@holds/contracts';
import { view as nightDoor } from '@holds/contracts/canned/night-door';
import { view as nightName } from '@holds/contracts/canned/night-name';
import { view as supper } from '@holds/contracts/canned/supper';
import { view as wave } from '@holds/contracts/canned/wave';
import { openSound } from '../src/index.ts';

const VIEWS: View[] = [nightDoor, nightName, supper, wave];
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

it('where there is no sound at all, everything goes on and nobody waits', () => {
  const s = openSound();
  for (const v of [...VIEWS, null, ...VIEWS]) expect(s.hear(v)).toEqual({});
  expect(JSON.parse(JSON.stringify(s.kept())).brings['p:teske']).toBeTypeOf('string');
  s.levels(3, 0);
  s.open(s.kept());
  s.close();
  expect(s.hear(supper)).toEqual({});
});

describe('in a browser', () => {
  /** Just enough of one: nodes that remember what was started, a clock that goes by hand, and a page that can be touched and hidden. */
  const started: { at: number; seconds: number; first: number; stopped: boolean }[] = [], heard = new Map<string, () => void>();
  let contexts = 0, clock = 0, broken = false, open: { state: string } | null = null;
  const page = { hidden: false, addEventListener: (w: string, f: () => void) => heard.set(w, f), removeEventListener: (w: string) => heard.delete(w) };
  const param = () => ({ value: 0, cancelScheduledValues() {}, setTargetAtTime() {} });
  const node = () => ({ gain: param(), connect: (to: unknown) => to, curve: null, normalize: true, buffer: null as Buffer | null, channelCount: 2, channelCountMode: '', onended: null });
  interface Buffer { duration: number; sampleRate: number; sum: number }
  class Context {
    state = 'suspended';
    destination = node();
    /** The loudspeaker runs at 48,000, as most do, unless the page asks for a rate of its own. */
    sampleRate: number;
    constructor(o: { sampleRate?: number } = {}) { if (broken) throw new Error('no device'); contexts += 1; this.sampleRate = o.sampleRate ?? 48000; open = this; }
    get currentTime() { return clock; }
    resume() { this.state = 'running'; return Promise.resolve(); }
    suspend() { this.state = 'suspended'; return Promise.resolve(); }
    close() { this.state = 'closed'; return Promise.resolve(); }
    createConvolver = () => {
      const n = node(), rate = this.sampleRate;
      return Object.defineProperty(n, 'buffer', { set(b: Buffer) { if (b.sampleRate !== rate) throw new Error('NotSupportedError'); } });
    };
    createGain = node; createWaveShaper = node; createChannelMerger = node;
    createBuffer = (_: number, n: number, rate: number) => ({ duration: n / rate, sampleRate: rate, sum: 0, copyToChannel(x: Float32Array) { this.sum = x.reduce((a, b) => a + Math.abs(b), 0); } });
    createBufferSource = () => { const n = node(); let s: (typeof started)[number]; return { ...n, start(at: number) { const { duration, sum } = (this as unknown as { buffer: Buffer }).buffer; started.push(s = { at, seconds: duration, first: sum, stopped: false }); }, stop() { s.stopped = true; } }; };
  }
  beforeEach(() => {
    started.length = 0; heard.clear(); contexts = clock = 0; broken = page.hidden = false;
    vi.useFakeTimers();
    vi.stubGlobal('AudioContext', Context);
    vi.stubGlobal('document', page);
    vi.stubGlobal('addEventListener', page.addEventListener);
    vi.stubGlobal('removeEventListener', page.removeEventListener);
    vi.stubGlobal('Worker', class { constructor() { throw new Error('none here'); } });
  });
  const touch = () => heard.get('pointerdown')!();
  /** So many seconds go by, for the clock of the sound and for the page. */
  const pass = async (seconds: number) => { for (let i = 0; i < seconds * 10; i++) { clock += 0.1; await vi.advanceTimersByTimeAsync(100); } };

  it('no sound before somebody has touched the page, and nobody waits for one', async () => {
    const s = openSound();
    expect(s.hear(nightDoor)).toEqual({});
    expect(s.hear(nightName)).toEqual({});
    await pass(3);
    expect(contexts).toBe(0);
    s.close();
  });
  it('whoever comes in is heard at once and seen a second later', async () => {
    const s = openSound();
    s.hear(nightDoor);
    touch();
    expect(s.hear(nightName)).toEqual({ 'p:nessit': 1000 });
    await pass(1);
    expect(started).toHaveLength(1);
    expect(started[0]!.at).toBeLessThan(0.2);
    expect(started[0]!.seconds).toBeLessThan(1.2);
    s.close();
  });
  it('with things off nothing is heard and nobody waits. With both off no sound is ever opened', async () => {
    const s = openSound();
    s.levels(2, 0);
    s.hear(nightDoor);
    touch();
    expect(s.hear(nightName)).toEqual({});
    await pass(2);
    expect(started).toHaveLength(0);
    s.close();
    contexts = 0;
    const none = openSound();
    none.levels(0, 0);
    touch();
    none.hear(supper);
    await pass(30);
    expect(contexts).toBe(0);
    expect(started).toHaveLength(0);
    none.close();
  });
  it('the music begins after a while, and rests while the page is hidden', async () => {
    const s = openSound();
    touch();
    s.hear({ ...supper, scene: { kind: 'map' }, door: [] });
    await pass(15);
    expect(started).toHaveLength(0);
    await pass(25);
    const many = started.length;
    expect(many).toBeGreaterThan(8);
    page.hidden = true;
    heard.get('visibilitychange')!();
    await pass(10);
    expect(started.length - many).toBeLessThan(4);
    s.close();
  });
  it('sounds on a loudspeaker of any rate', () => {
    const fails = vi.fn(), s = openSound(fails);
    s.hear(nightDoor);
    touch();
    expect(fails).not.toHaveBeenCalled();
    expect(s.hear(nightName)).toEqual({ 'p:nessit': 1000 });
    s.close();
  });
  it('whoever comes in is on their way to the loudspeaker before the page draws', () => {
    const s = openSound();
    s.hear(nightDoor);
    touch();
    s.hear(nightName);
    expect(started).toHaveLength(1);
    s.close();
  });
  it('nobody waits for a sound while the browser holds the sound back', async () => {
    const s = openSound();
    s.hear(nightDoor);
    touch();
    for (const state of ['interrupted', 'suspended']) {
      open!.state = state;
      await pass(2);
      expect(s.hear(nightName)).toEqual({});
      s.hear(nightDoor);
    }
    expect(started).toHaveLength(0);
    s.close();
  });
  it('no two evenings begin with the same music', async () => {
    const evening = async (now: number) => { started.length = 0; clock = 0; const s = openSound(); touch(); s.hear({ ...supper, now, scene: { kind: 'map' }, door: [] }); await pass(60); s.close(); return started.map((x) => x.first); };
    const one = await evening(supper.now), two = await evening(supper.now), other = await evening(supper.now + 1440);
    expect(one.length).toBeGreaterThan(20);
    expect(two).toEqual(one);
    expect(other.filter((x) => one.includes(x))).toEqual([]);
  });
  it('the needle stops when somebody is called in', async () => {
    const s = openSound(), v: View = { ...wave, scene: { kind: 'map' }, woken: null, door: [] };
    s.levels(0, 2);
    s.hear(v);
    touch();
    s.hear({ ...v, places: v.places.map((p) => ({ ...p, whose: { ...p.whose, value: 'w:other' as const, asOf: v.now } })) });
    await pass(1);
    const later = started.filter((x) => x.at > clock);
    expect(later.length).toBeGreaterThan(2);
    s.hear({ ...v, scene: { kind: 'meeting', venue: 'hall', who: [], leaving: false, said: [] } });
    expect(later.every((x) => x.stopped)).toBe(true);
    const many = started.length;
    await pass(5);
    expect(started).toHaveLength(many);
    s.close();
  });
  it('a machine without a loudspeaker breaks nothing', async () => {
    broken = true;
    const fails = vi.fn(), s = openSound(fails);
    s.hear(nightDoor);
    touch();
    expect(fails).toHaveBeenCalledOnce();
    expect(s.hear(nightName)).toEqual({});
    await pass(1);
    s.levels(1, 1);
    expect(fails).toHaveBeenCalledOnce();
    s.close();
  });
  it('after it is closed it hears nothing more', () => {
    const s = openSound();
    touch();
    s.close();
    expect(heard.size).toBe(0);
    expect(s.hear(supper)).toEqual({});
  });
});
