/** The bench: every sound by itself, the piece with any people at the table, and the Views we have, one after another. */
import { palette } from '@holds/cloth';
import type { PersonId, View } from '@holds/contracts';
import { openSound, type Step } from '../src/index.ts';
import { LOUD, make, type Making } from '../src/making.ts';
import { PARTS } from '../src/parts.ts';
import { WET, room } from '../src/room.ts';
import { THING_NAMES } from '../src/things.ts';
import { RATE, db } from '../src/tone.ts';

const views = Object.entries(import.meta.glob<{ view: View }>('../../contracts/canned/*.ts', { eager: true })).map(([file, m]) => [file.replace(/^.*\/|\.ts$/g, ''), m.view] as const);
const ORDER = ['night-door', 'night-name', 'night-map', 'cellar-hall', 'cellar-close', 'night-two', 'dawn', 'afternoon', 'woken', 'supper', 'late-winter-no-grain', 'muster', 'battle-breath-four', 'wave', 'they-come'];
for (const c of ['oak', 'bone', 'sky'] as const) document.body.style.setProperty(`--${c}`, palette[c]);
const main = document.querySelector('main')!;
const head = (text: string, more = ''): HTMLElement => { const box = main.appendChild(document.createElement('section')); box.append(Object.assign(document.createElement('h2'), { textContent: text }), Object.assign(document.createElement('p'), { textContent: more })); return box; };
const button = (box: HTMLElement, text: string, does: (b: HTMLButtonElement) => void): HTMLButtonElement => { const b = box.appendChild(Object.assign(document.createElement('button'), { type: 'button', textContent: text })); b.onclick = () => does(b); return b; };

const sound = openSound();
let steps: [Step, Step] = [2, 2];

const sliders = head('How loud', 'Music and things each have four steps. Middle is how it was measured.'), names = ['off', 'low', 'middle', 'full'];
(['Music', 'Things'] as const).forEach((what, i) => button(sliders, `${what}: middle`, (b) => { steps = steps.map((s, k) => (k === i ? (s + 1) % 4 : s)) as [Step, Step]; b.textContent = `${what}: ${names[steps[i]!]}`; sound.levels(...steps); }));

// ------------------------------------------------------------------ one thing at a time, straight from the source

let c: AudioContext | null = null, walls: ConvolverNode | null = null;
function hear(m: Making, loud: number, where: keyof typeof WET): void {
  c ??= new AudioContext();
  if (!walls) { const r = room(), b = c.createBuffer(2, r[0].length, RATE); r.forEach((ear, i) => b.copyToChannel(ear as Float32Array<ArrayBuffer>, i)); walls = c.createConvolver(); walls.normalize = false; walls.buffer = b; walls.connect(c.destination); }
  const s = make(m), b = c.createBuffer(1, s.length, RATE), from = c.createBufferSource(), dry = c.createGain(), wet = c.createGain();
  b.copyToChannel(s as Float32Array<ArrayBuffer>, 0);
  from.buffer = b;
  dry.gain.value = db(loud) * Math.SQRT1_2;
  wet.gain.value = db(loud) * WET[where];
  from.connect(dry).connect(c.destination);
  from.connect(wet).connect(walls);
  from.start();
}
let n = 0;
const things = head('Who comes in', 'Press one twice: it is the same person on another evening.');
for (const thing of [...THING_NAMES, null]) button(things, thing ?? 'a stranger', () => hear({ does: 'arrival', thing, who: { seed: 11, they: n % 2 ? 'she' : 'he', age: 40 }, latch: true, key: `${n++}` }, LOUD.arrival, 'door'));
button(things, 'hammering', () => hear({ does: 'hammering', key: `${n++}` }, LOUD.hammering, 'door'));
const thread = head('Thread', 'Tight if somebody saw it, loose if it was only said.');
button(thread, 'tight stitch', () => hear({ does: 'stitch', tight: true, key: `${n++}` }, LOUD.stitch, 'cloth'));
button(thread, 'loose stitch', () => hear({ does: 'stitch', tight: false, key: `${n++}` }, LOUD.stitch, 'cloth'));
button(thread, 'unpicking', () => hear({ does: 'unpick', key: `${n++}` }, LOUD.unpick, 'cloth'));
button(thread, 'the shears', () => hear({ does: 'cut', key: `${n++}` }, LOUD.cut, 'table'));

// ------------------------------------------------------------------ the table

const supper = views.find(([name]) => name === 'supper')![1];
const people = PARTS.map((_, i) => ({ ...supper.table[0]!, id: `p:seat${i}` as PersonId, name: `seat ${i + 1}` })), sits = people.map(() => true);
const table = (): View => ({ ...supper, scene: { kind: 'map' }, door: [], now: supper.now, table: people.map((p, i) => (sits[i] ? p : null)) });
const seats = head('The piece', 'It begins after about twenty seconds, plays for four or five minutes, and is then away for longer. Press a stool to empty it: that is a leaving.');
button(seats, 'begin', () => sound.hear(table()));
const WHO = ['low string', 'frame drum', 'low reed', 'middle string', 'high reed', 'drum rim', 'high string'];
people.forEach((_, i) => { button(seats, `${i + 1} ${WHO[i]!}`, (b) => { sits[i] = !sits[i]; b.setAttribute('aria-pressed', String(sits[i])); sound.hear(table()); }).setAttribute('aria-pressed', 'true'); });

// ------------------------------------------------------------------ what the page would do

const told = document.createElement('output'), page = head('The Views we have', 'As the page would hand them over, one after another. Between two of them somebody may come in, thread is pulled, or nothing is heard at all.');
for (const name of ORDER) {
  const v = views.find(([x]) => x === name)?.[1];
  if (v) button(page, name, () => { const waits = Object.entries(sound.hear(v)); told.textContent = `${name}. ${waits.length ? waits.map(([who, ms]) => `${who} is seen after ${ms} ms`).join(', ') : 'Nobody comes in.'}`; });
}
page.append(told);
Object.assign(globalThis, { sound });
document.documentElement.dataset.done = '';
