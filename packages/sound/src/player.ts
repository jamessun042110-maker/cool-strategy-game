/**
 * The player in the browser. It asks the piece for its next notes a little ahead of time, has them made beside the page, and sets each
 * into the room. If anything here fails the game goes on without a sound, and nothing waits for one.
 */
import type { PersonId, View } from '@holds/contracts';
import { listener, type Kept } from './listen.ts';
import { make, type Making, type Sounding } from './making.ts';
import { WET, room, type Where } from './room.ts';
import { BEAT, piece, type Mood, type Piece } from './score.ts';
import { RATE, db, type Samples } from './tone.ts';

/** Off, low, middle, full: the four steps of the two sliders. Middle is how it was measured. */
export type Step = 0 | 1 | 2 | 3;
const STEPS = [0, db(-10), 1, db(5)] as const;
export interface Sound {
  /**
   * Call it whenever the page draws another View, before it is drawn, and with null on the title. `running` is true while time runs.
   * It gives back for whom the page should wait: whoever comes in is heard first and seen after so many milliseconds. With things
   * switched off the list is empty.
   *
   * `open` is true while the map lies open and no words are unread. If the page says so, thread and shears are heard at the moment when
   * the map comes back, also if the View is still the same. If it does not, this is guessed from the View, and heard with the next one.
   */
  hear(view: View | null, running?: boolean, open?: boolean): Record<PersonId, number>;
  levels(music: Step, things: Step): void;
  /** A reign opens, new or old. Give it what `kept` gave when it was last played: who brings what along. Without it somebody may sound different from yesterday. */
  open(kept?: unknown): void;
  /** To be kept with the reign. Nothing in it is secret, and rules never read it. */
  kept(): Kept;
  close(): void;
}

/** Seconds. How far ahead notes are asked for: long enough to make the longest, and short enough that an empty stool is heard at once. */
const AHEAD = 1.4, TICK = 200;
/** A thing later than this is left out, because by then the person stands there. A note later than this would be a wrong one. The drone swells so slowly that nobody hears it come late, and without it a minute would be empty. */
const LATE = { things: 0.35, music: 0.06, drone: 4 } as const;

/** Seconds. What is due sooner than this is made at once and by the page itself. The page is about to draw, and an answer from beside it would come too late. It takes a few milliseconds. */
const AT_ONCE = 0.6;
/** Seconds that the sound may take to begin after the page was touched or came back. If it takes longer nothing waits for it. */
const STARTS = 1;

/** Left and right for a place between -1 and 1, so that nothing gets louder on its way across. */
export const sides = (pan: number): [number, number] => [Math.cos(((pan + 1) * Math.PI) / 4), Math.sin(((pan + 1) * Math.PI) / 4)];

/** `fails`: is told once what went wrong, before the sound closes itself. */
export function openSound(fails: (e: unknown) => void = () => undefined): Sound {
  let ears = listener();
  const steps = { music: 2 as Step, things: 2 as Step };
  let desk: Desk | null = null, workshop: Workshop | null = null, playing: Piece | null = null, key = '', begins: number | null = null, mood: Mood = { seats: [], how: 'still' }, closed = false;
  /** They go up when music is hushed and when the needle rests. What was ordered before that and is still being made is then thrown away. */
  const turn = { music: 0, cloth: 0 };

  const can = typeof AudioContext === 'function' && typeof document === 'object';
  /** A browser lets no page make a sound before somebody has touched it. */
  const touched = (): void => {
    if (closed || (steps.music === 0 && steps.things === 0)) return;
    try { desk ??= openDesk(steps); workshop ??= openWorkshop(); if (!document.hidden) desk.wake(); } catch (e) { broke(e); }
  };
  const broke = (e: unknown): void => { close(); fails(e); };
  const seen = (): void => { if (document.hidden) desk?.sleep(); else desk?.wake(); };
  if (can) {
    for (const what of TOUCHES) addEventListener(what, touched, { capture: true, passive: true });
    document.addEventListener('visibilitychange', seen);
  }
  const timer = can ? setInterval(() => { try { tick(); } catch (e) { broke(e); } }, TICK) : null;

  function tick(): void {
    if (!desk?.awake() || !playing) return;
    const now = desk.now();
    begins ??= now;
    // The piece goes on by itself while the music is switched off, so that it is not at its beginning again afterwards.
    const notes = playing.until((now + AHEAD - begins) / BEAT, mood);
    if (steps.music > 0) for (const n of notes) { const late = n.seat === 'drone' ? LATE.drone : LATE.music; if (begins + n.at > now - late) play(n, begins + n.at, 'music', late); }
  }
  function play(s: Sounding, at: number, bus: Bus, late: number = LATE[bus]): void {
    const to = desk!, of = bus === 'music' ? 'music' : s.where === 'cloth' ? 'cloth' : null, when = of && turn[of];
    if (bus === 'things' && at - to.now() < AT_ONCE) return to.set(make(s.make), at, s, bus, late);
    workshop ??= openWorkshop();
    void workshop.make(s.make).then((samples) => { if (samples && !closed && desk === to && (of === null || turn[of] === when)) to.set(samples, at, s, bus, late); });
  }
  function hush(): void { turn.music += 1; desk?.hush(2); }

  function hear(view: View | null, running = false, open?: boolean): Record<PersonId, number> {
    if (closed) return {};
    const awake = desk?.awake() ?? false, now = awake ? desk!.now() : 0, heard = ears.next(view, running, now, open);
    mood = heard.mood;
    const id = heard.piece ? `${heard.piece.key}/${heard.piece.look.scale}` : '';
    // Another day, another piece: nobody hears the same first minutes every evening.
    if (id !== key) { key = id; begins = null; hush(); playing = view && heard.piece ? piece(`${heard.piece.key}/${view.now}`, heard.piece.look) : null; }
    if (heard.rest) { turn.cloth += 1; desk?.rest(); }
    if (heard.wake) playing?.wake(heard.wake);
    for (const { who, seat } of heard.remember) playing?.remember(who, seat);
    if (!awake) return {};
    if (steps.music > 0) for (const s of heard.strokes) play(s, now + s.at + 0.1, 'music');
    if (steps.things === 0) return {};
    for (const s of heard.things) play(s, now + s.at + 0.03, 'things');
    return Object.fromEntries(Object.entries(heard.waits).map(([who, s]) => [who, Math.round(s * 1000)]));
  }
  function levels(music: Step, things: Step): void { Object.assign(steps, { music, things }); if (desk) desk.levels(steps); else if (can && navigator.userActivation?.hasBeenActive) touched(); }
  function open(kept?: unknown): void { ears = listener(kept); key = ''; playing = null; hush(); }
  function close(): void {
    closed = true;
    if (timer !== null) clearInterval(timer);
    if (can) { for (const what of TOUCHES) removeEventListener(what, touched, { capture: true }); document.removeEventListener('visibilitychange', seen); }
    workshop?.close();
    desk?.close();
    desk = workshop = null;
  }
  return { hear: (v, r, o) => { try { return hear(v, r, o); } catch (e) { broke(e); return {}; } }, levels, open, kept: () => ears.kept(), close };
}
const TOUCHES = ['pointerdown', 'pointerup', 'keydown', 'click'] as const;

// ------------------------------------------------------------------ where orders become samples

interface Workshop { make(m: Making): Promise<Samples | null>; close(): void }
function openWorkshop(): Workshop {
  const waiting = new Map<number, { m: Making; done: (s: Samples | null) => void }>();
  let next = 0, worker: Worker | null = null;
  /** Without a worker the page does it itself, one order at a time. */
  const here = (m: Making): Promise<Samples | null> => new Promise((ok) => setTimeout(() => { try { ok(make(m)); } catch { ok(null); } }, 0));
  const lost = (): void => {
    worker?.terminate();
    worker = null;
    for (const { m, done } of waiting.values()) void here(m).then(done);
    waiting.clear();
  };
  try {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'sound' });
    worker.onmessage = (e: MessageEvent<{ id: number; samples: Samples }>) => { waiting.get(e.data.id)?.done(e.data.samples); waiting.delete(e.data.id); };
    worker.onerror = (e) => { e.preventDefault(); lost(); };
  } catch { worker = null; }
  return {
    make: (m) => { const w = worker; return w ? new Promise((done) => { const id = next++; waiting.set(id, { m, done }); w.postMessage({ id, make: m }); }) : here(m); },
    close: () => { worker?.terminate(); worker = null; for (const { done } of waiting.values()) done(null); waiting.clear(); },
  };
}

// ------------------------------------------------------------------ the desk at which all sounds meet

type Bus = 'music' | 'things';
interface Desk {
  now(): number;
  awake(): boolean;
  wake(): void;
  sleep(): void;
  set(samples: Samples, at: number, s: Sounding, bus: Bus, late: number): void;
  levels(steps: Record<Bus, Step>): void;
  /** All music that is under way dies down in so many seconds. */
  hush(seconds: number): void;
  /** What the needle has not begun yet is not heard. */
  rest(): void;
  close(): void;
}
function openDesk(steps: Record<Bus, Step>): Desk {
  // Everything is made at one rate, also the room, and a room of another rate is refused. The browser fits the whole to the loudspeaker.
  const c = new AudioContext({ latencyHint: 'balanced', sampleRate: RATE });
  try { return furnish(c, steps); } catch (e) { void c.close().catch(() => undefined); throw e; }
}
function furnish(c: AudioContext, steps: Record<Bus, Step>): Desk {
  const out = c.createGain(), ears = c.createConvolver(), walls = room(), back = c.createBuffer(2, walls[0].length, RATE);
  walls.forEach((ear, i) => back.copyToChannel(ear as Float32Array<ArrayBuffer>, i));
  // The room is measured already. The browser must not set its loudness, and what goes in is one voice in the middle.
  ears.normalize = false;
  ears.channelCount = 1;
  ears.channelCountMode = 'explicit';
  ears.buffer = back;
  ears.connect(out);
  // Everything is far below this limit. It is for a day when seven people come in and a town falls, with both sliders at full.
  const top = c.createWaveShaper(), n = 4096;
  top.curve = Float32Array.from({ length: n + 1 }, (_, i) => { const x = (2 * i) / n - 1, a = Math.abs(x); return a < 0.75 ? x : Math.sign(x) * (0.75 + 0.22 * Math.tanh((a - 0.75) / 0.22)); });
  out.connect(top).connect(c.destination);
  out.gain.value = 0;
  const bus = (b: Bus) => {
    const dry = c.createGain(), wet = c.createGain();
    dry.gain.value = wet.gain.value = STEPS[steps[b]];
    dry.connect(out);
    wet.connect(ears);
    return { dry, wet };
  };
  const buses = { music: bus('music'), things: bus('things') };
  const fade = (to: number, seconds: number): void => { out.gain.cancelScheduledValues(c.currentTime); out.gain.setTargetAtTime(to, c.currentTime, seconds / 3); };
  const music = new Set<GainNode[]>(), cloth = new Map<AudioBufferSourceNode, number>();
  let on = false, since = 0, off: ReturnType<typeof setTimeout> | null = null;
  return {
    now: () => c.currentTime,
    // Between the first touch and the first sound a moment goes by. What is ordered then waits for it, because the clock stands still too.
    // Later the clock may stand still because somebody is being called, or because the browser said no. Then nothing is ordered.
    awake: () => on && (c.state === 'running' || (c.state === 'suspended' && performance.now() - since < STARTS * 1000)),
    wake: () => { if (off !== null) clearTimeout(off); off = null; if (c.state !== 'running') c.resume().catch(() => undefined); if (!on) { on = true; since = performance.now(); fade(1, 0.5); } },
    // Nobody wants to hear a game that they have put aside.
    sleep: () => { on = false; fade(0, 0.3); if (off !== null) clearTimeout(off); off = setTimeout(() => void c.suspend().catch(() => undefined), 400); },
    set: (samples, at, s, b, late) => {
      if (samples.length === 0 || c.currentTime - at > late) return;
      const buffer = c.createBuffer(1, samples.length, RATE), from = c.createBufferSource(), gain = c.createGain(), send = c.createGain(), ear = c.createChannelMerger(2);
      buffer.copyToChannel(samples as Float32Array<ArrayBuffer>, 0);
      from.buffer = buffer;
      gain.gain.value = s.gain;
      send.gain.value = s.gain * WET[s.where as Where];
      sides(s.pan).forEach((by, i) => { const side = c.createGain(); side.gain.value = by; gain.connect(side).connect(ear, 0, i); });
      from.connect(gain);
      from.connect(send);
      ear.connect(buses[b].dry);
      send.connect(buses[b].wet);
      from.start(Math.max(at, c.currentTime));
      if (b === 'music') { const both = [gain, send]; music.add(both); from.onended = () => music.delete(both); }
      else if (s.where === 'cloth') { cloth.set(from, at); from.onended = () => cloth.delete(from); }
    },
    levels: (now) => { for (const b of ['music', 'things'] as const) for (const g of [buses[b].dry, buses[b].wet]) { g.gain.cancelScheduledValues(c.currentTime); g.gain.setTargetAtTime(STEPS[now[b]], c.currentTime, 0.08); } },
    hush: (seconds) => { for (const both of music) for (const g of both) g.gain.setTargetAtTime(0, c.currentTime, seconds / 4); },
    rest: () => { for (const [from, at] of cloth) if (at > c.currentTime) { from.stop(); cloth.delete(from); } },
    close: () => { if (off !== null) clearTimeout(off); void c.close().catch(() => undefined); },
  };
}
