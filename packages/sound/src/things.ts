/**
 * What comes through a door. Each is a real thing that somebody carries, wears or does, never a tune, and each is of another material,
 * because that is what an ear tells apart while the eyes read. After it the latch falls: that is what says that somebody has come.
 *
 * Two rows of chance are at work. `own` belongs to the person and is the same all their life: how many keys, how heavy a step.
 * `now` belongs to this one arrival, so that nobody ever comes in twice in the same way.
 */
import { about, between, hand, pick, wander, type Hand } from './chance.ts';
import { loudest } from './loud.ts';
import { RATE, db, dull, hill, lift, peak, rush, scale, silence, softEnds, strike, type Mode, type Samples } from './tone.ts';

export interface Somebody { seed: number; they: 'he' | 'she'; age: number }
interface Coming { out: Samples; own: Hand; now: Hand; who: Somebody; key: string }
export type Material = 'iron' | 'bone' | 'wood' | 'water' | 'claw' | 'cloth' | 'leather' | 'skin' | 'throat' | 'breath' | 'boards';

/** A step on boards laid over earth. `heavy` from 0 to 1. */
function step(c: Coming, at: number, heavy: number, loud: number): void {
  const down = 1 - 0.25 * heavy;
  strike(c.out, at, [{ f: 74 * down, t60: 0.13, loud: 0.8 }, { f: 121 * down, t60: 0.11, loud: 0.7 }, { f: 205 * down, t60: 0.07, loud: 0.4 }, { f: 340 * down, t60: 0.05, loud: 0.2 }], loud * between(c.now, 0.85, 1.1), 0.011 - 0.004 * heavy, 0.06);
  rush(c.out, at, 0.05, () => 420, 0.7, (x) => loud * 0.22 * (1 - x) ** 3, `${c.key}/step${at}`);
}
const bar = (f: number, t60: number, loud: number): Mode[] => [{ f, t60, loud }, { f: f * 2.76, t60: t60 * 0.6, loud: loud * 0.55 }, { f: f * 5.4, t60: t60 * 0.3, loud: loud * 0.2 }];

/** Iron keys on a ring, big ones. They swing with two steps and then settle. */
function keys(c: Coming): void {
  const all = Array.from({ length: 3 + Math.floor(c.own() * 2) }, () => bar(between(c.own, 1350, 2500), between(c.own, 0.09, 0.19), 1)), pace = between(c.own, 0.34, 0.42);
  for (const [beat, size] of [[0, 1], [1, 0.8]] as const) {
    let t = beat * pace + 0.02;
    for (let i = 0, many = 5 + Math.floor(c.now() * 3); i < many; i++) {
      strike(c.out, t, pick(c.now, all).map((m) => ({ ...m, f: m.f * (1 + about(c.now, 0.012)) })), 0.3 * size * between(c.now, 0.5, 1) / (1 + i * 0.2), 0.0004);
      t += between(c.now, 0.018, 0.062);
    }
    step(c, beat * pace, 0.3, 0.12);
  }
}
/** Bone toggles that knock against one another on a cloak. */
function toggles(c: Coming): void {
  const f = between(c.own, 820, 1150), pace = between(c.own, 0.27, 0.34);
  for (let i = 0; i < 3; i++) {
    const at = i * pace + about(c.now, 0.02) + 0.02, up = i % 2 ? 1.17 : 1;
    for (const [later, size] of [[0, 1], [between(c.now, 0.028, 0.05), 0.55]] as const)
      strike(c.out, at + later, [{ f: f * up, t60: 0.035, loud: 1 }, { f: f * up * 1.9, t60: 0.026, loud: 0.5 }, { f: f * up * 3.1, t60: 0.015, loud: 0.2 }], 0.42 * size * between(c.now, 0.7, 1), 0.0006);
    step(c, at, 0.2, 0.1);
  }
}
/** A walking staff on boards, a step, the staff again. */
function staff(c: Coming): void {
  const f = between(c.own, 310, 420), pace = between(c.own, 0.4, 0.48);
  for (const [at, size] of [[0.01, 1], [pace, 0.8]] as const)
    strike(c.out, at + about(c.now, 0.015), [{ f, t60: 0.11, loud: 0.8 }, { f: f * 2.4, t60: 0.06, loud: 0.4 }, { f: f * 4.3, t60: 0.03, loud: 0.15 }, { f: 118, t60: 0.14, loud: 0.8 }], 0.5 * size * between(c.now, 0.85, 1.05), 0.0014);
  step(c, pace * 0.52, 0.4, 0.2);
}
/** Knuckles on the door. How many, and how fast, is a habit. */
function knock(c: Coming): void {
  const many = pick(c.own, [2, 3, 3, 4]), pace = many === 2 ? between(c.own, 0.26, 0.34) : between(c.own, 0.13, 0.19), f = between(c.own, 150, 185);
  for (let i = 0; i < many; i++)
    strike(c.out, 0.01 + i * pace * (1 + about(c.now, 0.06)), [{ f, t60: 0.1, loud: 1 }, { f: f * 1.83, t60: 0.08, loud: 0.7 }, { f: f * 3.2, t60: 0.05, loud: 0.45 }, { f: f * 6.1, t60: 0.03, loud: 0.2 }], 0.5 * between(c.now, 0.8, 1.05), 0.0022);
}
/** Wet boots. The water is pressed out under the sole and drawn in again. */
function boots(c: Coming): void {
  const pace = between(c.own, 0.4, 0.5), heavy = between(c.own, 0.4, 1);
  for (let i = 0; i < 2; i++) {
    const at = 0.01 + i * pace + about(c.now, 0.02), up = between(c.now, 0.85, 1.2);
    step(c, at, heavy, 0.3);
    rush(c.out, at + 0.012, 0.13, (x) => (620 + 900 * x) * up, 2.2, (x) => 0.5 * hill(0.18, 1)(x), `${c.key}/press${i}`);
    rush(c.out, at + 0.19, 0.12, (x) => (900 + 1500 * x * x) * up, 3, (x) => 0.36 * hill(0.5, 0.6)(x), `${c.key}/draw${i}`);
    // Air caught in water rings, and higher as the bubble shrinks.
    for (let b = 0; b < 5; b++) bubble(c, at + between(c.now, 0.02, 0.3), between(c.now, 650, 1700), 0.09);
  }
}
function bubble(c: Coming, at: number, f: number, loud: number): void {
  const from = Math.round(at * RATE), many = Math.round(0.03 * RATE);
  for (let n = 0, phase = 0; n < many && from + n < c.out.length; n++) { const x = n / many; c.out[from + n]! += Math.sin(phase) * loud * Math.min(1, n / 40) * Math.exp(-5 * x); phase += (2 * Math.PI * f * (1 + 0.5 * x)) / RATE; }
}
/** The claws of a dog that comes in with somebody, trotting on boards. */
function claws(c: Coming): void {
  const pace = between(c.own, 0.2, 0.26), f = between(c.own, 2100, 2900);
  for (let i = 0, t = 0.01; t < 0.82; i++) {
    for (let k = 0; k < 2 + Math.floor(c.now() * 2); k++)
      strike(c.out, t + k * between(c.now, 0.004, 0.012), [{ f: f * between(c.now, 0.9, 1.15), t60: 0.012, loud: 0.7 }, { f: f * 1.7, t60: 0.008, loud: 0.3 }, { f: 520, t60: 0.03, loud: 0.5 }, { f: 890, t60: 0.02, loud: 0.3 }], 0.3 * between(c.now, 0.5, 1) * (t > 0.6 ? 0.6 : 1), 0.0005);
    t += (i % 2 ? 0.62 : 0.38) * pace * (1 + about(c.now, 0.1));
  }
}
/** A cloak of heavy wool, shaken out. */
function cloak(c: Coming): void {
  const low = between(c.own, 170, 240), pace = between(c.own, 0.3, 0.38);
  for (let i = 0; i < 2; i++) {
    const at = 0.01 + i * pace, size = i ? 0.75 : 1;
    rush(c.out, at, 0.26, (x) => low * (1 + 3.2 * Math.sin(Math.PI * x ** 0.7)), 0.8, (x) => 1.5 * size * hill(0.45, 1.6)(x), `${c.key}/swing${i}`);
    rush(c.out, at + 0.11, 0.07, () => 1500, 0.6, (x) => 0.3 * size * hill(0.1, 2)(x), `${c.key}/snap${i}`);
    strike(c.out, at + 0.115, [{ f: 92, t60: 0.08, loud: 0.7 }, { f: 150, t60: 0.06, loud: 0.5 }], 0.4 * size, 0.012);
  }
}
/** A belt with something heavy on it. Leather holds and slips, holds and slips. */
function creak(c: Coming): void {
  const f = between(c.own, 560, 760), slow = between(c.own, 34, 48);
  for (const [at, lasts, up] of [[0.01, 0.34, 1], [0.47, 0.24, 1.16]] as const) {
    const strain = wander(`${c.key}/${at}`, 5);
    for (let t = 0; t < lasts;) {
      const x = t / lasts, speed = slow * up * (1 + 1.5 * Math.sin(Math.PI * x)) * (1 + 0.25 * strain(x));
      strike(c.out, at + t, [{ f: f * up * (1 + 0.12 * x), t60: 0.02, loud: 1 }, { f: f * up * 2.15, t60: 0.014, loud: 0.55 }, { f: f * up * 3.6, t60: 0.009, loud: 0.25 }], 0.3 * hill(0.4, 0.4)(x) * between(c.now, 0.6, 1), 0.0007);
      t += 1 / speed;
    }
  }
}
/** Bare feet on boards. */
function feet(c: Coming): void {
  const pace = between(c.own, 0.24, 0.31);
  for (let i = 0; i < 3; i++) {
    const at = 0.01 + i * pace * (1 + about(c.now, 0.04)), size = between(c.now, 0.8, 1.05);
    rush(c.out, at, 0.055, (x) => 900 - 350 * x, 0.6, (x) => 0.85 * size * (1 - x) ** 3, `${c.key}/sole${i}`);
    rush(c.out, at + 0.065, 0.05, () => 620, 0.8, (x) => 0.25 * size * hill(0.3)(x), `${c.key}/toes${i}`);
    strike(c.out, at, [{ f: 96, t60: 0.09, loud: 0.6 }, { f: 163, t60: 0.07, loud: 0.4 }], 0.24 * size, 0.012);
  }
}
/** A short cough with a closed mouth at the end of it: air bursts out, the throat rattles, the mouth shuts. */
function cough(c: Coming): void {
  const small = c.who.they === 'she' ? 1.16 : 1, voice = (c.who.they === 'she' ? 205 : 122) * between(c.own, 0.9, 1.12), rough = Math.min(1, 0.35 + c.who.age / 140);
  for (const [at, size] of [[0.01, 0.7], [between(c.own, 0.27, 0.34), 1]] as const) {
    const lasts = 0.17 + 0.05 * size, tract: readonly [number, number, number][] = [[640, 3.2, 1], [1240, 4, 0.7], [2500, 4, 0.32], [3500, 3, 0.12]];
    for (const [f, q, loud] of tract) {
      rush(c.out, at, 0.035, () => f * small * 1.1, q * 0.6, (x) => 1.5 * size * loud * hill(0.12, 1)(x), `${c.key}/burst${at}${f}`);
      rush(c.out, at + 0.02, lasts, (x) => f * small * (1.08 - 0.22 * x), q, (x) => 0.85 * size * loud * hill(0.08, 1.1)(x), `${c.key}/air${at}${f}`);
    }
    // The folds beat unevenly, and lower as the air runs out.
    const uneven = wander(`${c.key}/folds${at}`, 24);
    for (let t = 0.028; t < lasts;) {
      const x = t / lasts, f = voice * (1.12 - 0.42 * x) * (1 + 0.16 * rough * uneven(x));
      strike(c.out, at + t, tract.map(([g, , loud]) => ({ f: g * small * (1.05 - 0.2 * x), t60: 0.016, loud: loud * 0.8 })), 0.34 * size * hill(0.15, 0.7)(x) * between(c.now, 0.7, 1), 0.0009);
      t += 1 / f;
    }
  }
}
/** Somebody whistles between their teeth, and stops at the door. */
function whistle(c: Coming): void {
  const f = between(c.own, 1050, 1420), lasts = between(c.own, 0.6, 0.72), to = f * pick(c.own, [1.122, 1.189, 0.891, 0.841]), turn = between(c.own, 0.42, 0.6), line = wander(`${c.key}/lip`, 9);
  for (let n = 0, phase = 0, many = Math.round(lasts * RATE); n < many; n++) {
    const x = n / many, x2 = Math.max(0, Math.min(1, (x - turn) / 0.09)), g = f + (to - f) * x2 * x2 * (3 - 2 * x2);
    const size = Math.min(1, n / (0.05 * RATE)) * Math.min(1, (many - n) / (0.018 * RATE)) * (0.85 + 0.15 * line(x + 7)) * (1 - 0.35 * Math.exp(-(((x - turn - 0.04) / 0.04) ** 2)));
    c.out[n]! += (Math.sin(phase) + 0.035 * Math.sin(2 * phase + 1)) * 0.2 * size;
    phase += (2 * Math.PI * g * (1 + 0.014 * line(x))) / RATE;
  }
  rush(c.out, 0, lasts, () => f * 1.25, 2.5, (x) => 0.09 * hill(0.1, 0)(x) * (x < 0.97 ? 1 : (1 - x) * 33), `${c.key}/breath`);
}
/** Mud stamped off on the sill, twice, and the boards answer. */
function stamp(c: Coming): void {
  const pace = between(c.own, 0.31, 0.38), board = between(c.own, 205, 260);
  for (let i = 0; i < 2; i++) {
    const at = 0.01 + i * pace, size = i ? 1 : 0.8;
    step(c, at, 1, 0.62 * size);
    for (let k = 1; k < 4; k++) strike(c.out, at + 0.02 * k + about(c.now, 0.006), [{ f: board, t60: 0.05, loud: 0.8 }, { f: board * 2.3, t60: 0.03, loud: 0.5 }], (0.2 * size) / k, 0.003);
    rush(c.out, at + 0.03, 0.11, (x) => 1700 - 700 * x, 0.7, (x) => 0.13 * size * (1 - x) ** 2, `${c.key}/mud${i}`);
  }
}

/** The list. Two people at one table never have the same material. */
export const THINGS = {
  keys: ['iron', keys], toggles: ['bone', toggles], staff: ['wood', staff], knock: ['wood', knock], boots: ['water', boots], claws: ['claw', claws],
  cloak: ['cloth', cloak], creak: ['leather', creak], feet: ['skin', feet], cough: ['throat', cough], whistle: ['breath', whistle], stamp: ['boards', stamp],
} as const satisfies Record<string, readonly [Material, (c: Coming) => void]>;
export type Thing = keyof typeof THINGS;
export const THING_NAMES = Object.keys(THINGS) as Thing[];
export const materialOf = (t: Thing): Material => THINGS[t][0];

/** The latch: an iron tongue lifts, and the door knocks against its post. */
function latch(out: Samples, at: number, now: Hand): void {
  strike(out, at, [...bar(between(now, 1080, 1160), 0.06, 0.8), { f: 420, t60: 0.05, loud: 0.5 }], 0.2, 0.0009);
  strike(out, at + between(now, 0.055, 0.075), [{ f: 128, t60: 0.1, loud: 1 }, { f: 233, t60: 0.08, loud: 0.7 }, { f: 418, t60: 0.05, loud: 0.35 }, { f: 1120, t60: 0.03, loud: 0.12 }], 0.34, 0.003);
}
/**
 * LUFS in the loudest four tenths of a second. Every arrival is brought to it, or small keys would be lost and a high whistle would
 * startle: what somebody brings is theirs for life, and nobody shall be louder than others. A peak stays below the limit all the same.
 */
const LEVEL = -25, PEAK = 0.9;
/** What the room makes of a thing, in dB: it carries one long tone farther than a thud. */
const ROOM: Partial<Record<Thing, number>> = { whistle: -0.4, creak: -1, stamp: 0.8 };
const even = (s: Samples, thing: Thing | null): Samples => scale(s, Math.min(db(LEVEL + ((thing && ROOM[thing]) ?? 0) - loudest(s)), PEAK / peak(s)));

/** The thing alone, without the latch. */
export function made(thing: Thing, who: Somebody, key: string, now: Hand = hand(`${key}/now`)): Samples {
  const out = silence(1.18);
  THINGS[thing][1]({ out, own: hand(`${who.seed}/${thing}`), now, who, key });
  return even(lift(dull(out, 6500), 70), thing);
}
/** Somebody comes in. `thing` is null for a stranger: then only the latch is heard, and a step. On a road there is no latch, and two steps in gravel say it. */
export function arrival(thing: Thing | null, who: Somebody, key: string, latched = true): Samples {
  const now = hand(`${key}/now`), body = thing ? made(thing, who, key, now) : silence(1.18), door = silence(1.18);
  const end = thing ? Math.min(0.95, lastOf(body) + between(now, 0.02, 0.06)) : 0.02;
  if (latched) latch(door, end, now);
  if (!thing) for (const at of latched ? [end + 0.24] : [0.02, 0.02 + between(now, 0.36, 0.44)]) {
    step({ out: door, own: now, now, who, key }, at, 0.5, 0.3);
    if (!latched) rush(door, at, 0.15, (x) => 1500 - 600 * x, 0.7, (x) => 0.5 * hill(0.15, 1.2)(x), `${key}/gravel${at}`);
  }
  // Whoever has a sound of their own does not need the door to be loud as well.
  scale(dull(door, 5000), thing ? 0.6 : 1.5);
  for (let i = 0; i < body.length; i++) body[i]! += door[i]!;
  return softEnds(even(body, thing), 0.02);
}
function lastOf(s: Samples): number {
  const least = peak(s) * db(-26);
  let i = s.length - 1;
  while (i > 0 && Math.abs(s[i]!) < least) i--;
  return i / RATE;
}
/** The first night begins in the dark, and somebody hammers at the door with the side of a fist. */
export function hammering(key: string): Samples {
  const h = hand(key), out = silence(2.6);
  let t = 0.02;
  for (const many of [4, 3]) {
    for (let i = 0; i < many; i++) {
      const size = between(h, 0.8, 1);
      strike(out, t, [{ f: 78, t60: 0.2, loud: 1 }, { f: 131, t60: 0.17, loud: 0.9 }, { f: 214, t60: 0.12, loud: 0.6 }, { f: 377, t60: 0.08, loud: 0.35 }, { f: 690, t60: 0.05, loud: 0.15 }], 0.75 * size, 0.0052, 0.03);
      // The bar and the latch jump in their holders.
      strike(out, t + between(h, 0.012, 0.03), [...bar(1120, 0.05, 0.6), { f: 480, t60: 0.05, loud: 0.6 }], 0.09 * size * between(h, 0.4, 1), 0.001);
      t += between(h, 0.17, 0.215);
    }
    t += 0.42;
  }
  return softEnds(dull(out, 4500), 0.03);
}
