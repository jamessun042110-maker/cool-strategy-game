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
  const started: { at: number; seconds: number }[] = [], heard = new Map<string, () => void>();
  let contexts = 0, clock = 0, broken = false;
  const page = { hidden: false, addEventListener: (w: string, f: () => void) => heard.set(w, f), removeEventListener: (w: string) => heard.delete(w) };
  const param = () => ({ value: 0, cancelScheduledValues() {}, setTargetAtTime() {} });
  const node = () => ({ gain: param(), connect: (to: unknown) => to, curve: null, normalize: true, buffer: null as { duration: number } | null, channelCount: 2, channelCountMode: '', onended: null });
  class Context {
    state = 'suspended';
    destination = node();
    constructor() { if (broken) throw new Error('no device'); contexts += 1; }
    get currentTime() { return clock; }
    resume() { this.state = 'running'; return Promise.resolve(); }
    suspend() { this.state = 'suspended'; return Promise.resolve(); }
    close() { this.state = 'closed'; return Promise.resolve(); }
    createGain = node; createConvolver = node; createWaveShaper = node; createChannelMerger = node;
    createBuffer = (_: number, n: number, rate: number) => ({ duration: n / rate, copyToChannel() {} });
    createBufferSource = () => { const n = node(); return { ...n, start(at: number) { started.push({ at, seconds: (this as unknown as { buffer: { duration: number } }).buffer.duration }); } }; };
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
