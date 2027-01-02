/** What the page makes of a View: which base, what can be found where, and what everything is called. */
import { describe, expect, it, test } from 'vitest';
import type { Act, Form, Verb } from '@holds/contracts';
import { baseOf } from '../src/game/base.ts';
import { dayOf, firstNight, partOfDay, watchEnd } from '../src/game/time.ts';
import { PIECES, begin, offers, toAct } from '../src/game/draft.ts';
import { isFixed, reads, spoken } from '../src/read.ts';
import { doables, labelOf } from '../src/say.ts';
import { ofMatter, ofPerson, ofPlace, senders } from '../src/table/find.ts';
import { layOut, type Box } from '../src/table/layout.ts';
import { warningOf } from '../src/table/preview.ts';
import { stitched, wrap } from '../src/ends/caption.ts';
import { COMMITS, OPENS, SHORT, count, hour, when, yearOn } from '../src/words.ts';
import { canned, view } from './canned.ts';

test('the View decides the base', () => {
  expect(Object.fromEntries(canned.map(([n, v]) => [n, baseOf(v)]))).toEqual({
    'night-door': 'dark', 'night-name': 'name', 'night-map': 'map', 'cellar-hall': 'hall', 'cellar-refused': 'hall', 'cellar-close': 'close', 'night-two': 'map',
    dawn: 'hall', 'dawn-asked': 'hall', afternoon: 'hall', woken: 'woken', supper: 'close', 'late-winter-no-grain': 'map', muster: 'muster', 'battle-breath-four': 'field', wave: 'map', 'they-come': 'they-come',
  });
});
test('accounts that were put aside at midwinter stay aside until time moves', () => {
  const v = { ...view('late-winter-no-grain'), pause: 'midwinter' as const };
  expect([baseOf(v), baseOf(v, v.now), baseOf({ ...v, now: v.now + 1 }, v.now)]).toEqual(['midwinter', 'map', 'midwinter']);
});

describe('on the map everything that can be done stands on some leaf', () => {
  it.each(canned.filter(([, v]) => baseOf(v) === 'map'))('%s', (_, v) => {
    const found = new Set([
      ...v.places.flatMap((p) => ofPlace(v, p.id)), ...v.matters.flatMap((m) => ofMatter(v, m)), ...v.people.flatMap((p) => ofPerson(v, p.who.id)),
      ...senders(v, ...v.matters.flatMap((m) => [m.about, m.at]), ...v.places.map((p) => p.id)).map((s) => s.form),
    ]);
    // Letting time run has a word of its own beside the strip.
    expect(v.can.filter((f) => f.verb !== 'wait' && !found.has(f)).map((f) => `${f.verb} ${labelOf(v, f)}`)).toEqual([]);
  });
});
it.each(canned)('%s: no two things in one list have the same name, and none is empty or shows an id', (_, v) => {
  const names = doables(v, v.can).map((d) => d.label);
  expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
  for (const n of names) expect(n).toMatch(/^[A-Z][^:/{}]*$/);
});
it('has words for every verb', () => {
  const verbs = [...new Set(canned.flatMap(([, v]) => v.can.map((f) => f.verb)))] satisfies Verb[];
  for (const v of verbs) for (const words of [OPENS, COMMITS, SHORT] as Record<string, unknown>[]) if (!['wait', 'go', 'see', 'stand'].includes(v)) expect(words[v], v).toBeDefined();
});

test.each(canned)('%s: every sentence reads whole, with its gaps and without them', (_, v) => {
  for (const f of v.can) {
    const d = begin(f), parts = reads(v, f, d), text = parts.map((x) => x.text).join('');
    // Every gap can be pressed, every piece is there once, and no key shows.
    for (const p of PIECES) if (offers(f, p) && !isFixed(f, p)) expect(parts.filter((x) => x.piece === p), `${f.verb} ${p}: ${text}`).toHaveLength(1);
    expect(text, f.verb).toMatch(/^[A-Z].*[.!?]$/);
    expect(text).not.toMatch(/\(\w+\.|[{}]|undefined| {2}| [.,!?]/);
  }
});
test('what you said stands in the talk, and what you did does not', () => {
  const v = canned.find(([n]) => n === 'cellar-hall')![1], ask = v.can.find((f) => f.verb === 'ask')!, go = v.can.find((f) => f.verb === 'see')!;
  expect(spoken(v, toAct(v, ask, { ...begin(ask), about: ask.about[0]! }))).toMatch(/^Oddoc, tell me .+\.$/);
  expect(spoken(v, toAct(v, go, begin(go)))).toBeNull();
});

test('tags stand inside the map and never on one another', () => {
  const inside: Box = { x: 8, y: 8, w: 1000, h: 330 }, sizes = Array.from({ length: 5 }, (_, i) => ({ w: 150 + i * 25, h: 32 }));
  for (const [x, y] of [[500, 160], [20, 20], [990, 320]] as const) {
    const anchors = sizes.map((_, i) => ({ x: x + i * 6, y: y + i * 4 })), laid = layOut(anchors, sizes, inside, [{ x: x - 40, y: y - 40, w: 80, h: 80 }]);
    laid.forEach((a, i) => {
      expect(a.x >= 8 && a.y >= 8 && a.x + a.w <= 1008 && a.y + a.h <= 338).toBe(true);
      laid.slice(i + 1).forEach((b) => expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h).toBe(false));
    });
    expect(layOut(anchors, sizes, inside, [{ x: x - 40, y: y - 40, w: 80, h: 80 }])).toEqual(laid);
  }
});

test('last words are sewn in three lines, and no word is cut', () => {
  expect(stitched('the gate was opened, then\u2019s shut \u2014 \u00e9')).toBe("THE GATE WAS OPENED, THEN'S SHUT E");
  expect(wrap('THE GATE WAS OPENED AND NOBODY SHUT IT')).toEqual(['THE GATE WAS', 'OPENED AND NOBODY', 'SHUT IT']);
  expect(wrap('ABCDEFGHIJKLMNOPQRS')).toBeNull();
  expect(wrap('')).toEqual([]);
});

test('the clock has six watches, and the night belongs to the evening before', () => {
  expect([360, 600, 840, 1080, 1320, 1560].map(partOfDay)).toEqual(['morning', 'midday', 'afternoon', 'evening', 'night', 'late']);
  expect([360, 599, 1320, 1559].map(watchEnd)).toEqual([600, 600, 1560, 1560]);
  expect(dayOf(1440)).toBe(1);
});
test('days and numbers are said as people say them', () => {
  const now = 1440 * 16 + 360;
  expect(when(now, now + 1440)).toBe('tomorrow');
  expect(when(now, now + 1440 * 3)).toBe('20 March');
  // The game begins in April 1190, and its first month is March.
  const april = 1440 * 41 + 1320;
  expect([when(april, april + 1440 * 20), when(april, april + 1440 * 320), yearOn(april)]).toEqual(['2 May', '2 March 1191', 1190]);
  expect([1320, 1560, 1800, 2160, 2280].map((at) => hour(at))).toEqual(['ten at night', 'two at night', 'dawn', 'noon', 'two in the afternoon']);
  expect([1, 12, 21, 420].map((n) => count(n))).toEqual(['one', 'twelve', '21', '420']);
});

test('the first night lasts until the next morning, whenever a reign begins', () => {
  // The real country opens on 10 April 1190 at ten at night.
  const opened = 1440 * 39 + 1320;
  expect([firstNight({ now: opened, opened })?.to, firstNight({ now: opened + 479, opened })?.to, firstNight({ now: opened + 480, opened })]).toEqual([opened + 480, opened + 480, null]);
  expect([firstNight({ now: 1400 })?.to, firstNight({ now: 1800 })]).toEqual([1800, null]);
});

test('whoever is about to send riders over a border at peace reads what comes of it first', () => {
  const f = { warns: [{ at: 'l:deluun', line: { text: 'That is war with Targutai.' } }] } as unknown as Form, act = (about: string) => ({ at: 'l:blue-lake', about, say: null }) as unknown as Act;
  expect([warningOf(f, act('l:deluun')), warningOf(f, act('l:avarga')), warningOf(null, act('l:deluun'))]).toEqual(['That is war with Targutai.', null, null]);
});
