/**
 * Which countries somebody may be woken in. Every seed is dealt with all parts of the game, looked at, and played twice: by somebody who only waits, and
 * by somebody who visits, keeps a promise and offers.
 *
 *   node packages/land/lab/seeds.ts [--from=1] [--worlds=1000] [--court=real] [--write]
 *
 * `--write` puts those that passed into packages/land/src/seeds.json, with the ways that are open on the first day.
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Act, Int, NewFact, State } from '@holds/contracts';
import type { Way } from '../src/deal/rulers.ts';
import { answers } from '../src/ties/index.ts';
import { around, faults, open, yours } from './checks.ts';
import { begun, DAY, forSeeds, game, row, waits, words, YEAR } from './play.ts';
import { kitWith, store } from './state.ts';

const o = words(), k = game(o.court === 'real');
export interface Seen { seed: Int; faults: string[]; ways: Way[]; doors: Int; lost: Int | null; turned: Int; broke: string | null }

/** An evening with each of the four neighbours, a promise that is kept, and an offer. For how many is that a door? */
function visits(s: State): Int {
  const you = yours(s), near = around(s), api = answers(kitWith({} as never)), who = you.head!;
  for (const [i, at] of near.entries()) {
    const p = s.slices.land.places[at]!, to = [p.holder!], seenBy = [who, ...to], when = (i + 1) * 40 * DAY;
    const act = (verb: Act['verb'], day: Int): Act => ({ by: who, verb, to, venue: 'table', at, before: [], about: null, say: null, give: [{ that: 'gets', who: to[0]!, what: 's:grain', n: 40 }], want: [], until: when + day * DAY });
    const fact = (day: Int, f: Partial<NewFact> & { kind: string }): unknown => store(s, { at: when + day * DAY, where: at, by: who, who: to, act: null, data: null, charges: [], cause: [], seenBy, ...f } as unknown as NewFact);
    fact(0, { kind: 'met', data: { evening: true } });
    fact(0, { kind: 'vow.made', act: act('promise', 20), data: { vow: `v:try-${i}` } });
    fact(20, { kind: 'vow.kept', act: act('promise', 20), data: { vow: `v:try-${i}` } });
    fact(20, { kind: 'asked', act: act('offer', 20) });
  }
  s.slices.time.now = 200 * DAY;
  return near.filter((at) => api.doors(s.slices.land.places[at]!.holder!, s).includes(you.id)).length;
}
/** The town in the hands of somebody who only waits for two years. `lost`: the day it was gone, or null. */
function alone(s: State): Pick<Seen, 'lost' | 'turned' | 'broke'> {
  const you = yours(s);
  let turned = 0, lost: Int | null = null, now = 0;
  try {
    s = waits(k, s, 2 * YEAR, (f, at) => {
      now = Math.floor(f.at / DAY);
      if (f.kind === 'place.left') turned++;
      if (at.slices.land.places[you.seat]!.answersTo !== you.id) lost = now;
      return lost !== null;
    });
  } catch (e) { return { lost, turned, broke: `${now}: ${e instanceof Error ? e.message : String(e)}` }; }
  return { lost: lost ?? (s.slices.chronicle.end ? now : null), turned, broke: null };
}
function one(seed: Int): Seen {
  const s = begun(k, seed);
  return { seed, faults: faults(s), ways: open(s), doors: visits(structuredClone(s)), ...alone(s) };
}
/** Everything section 2 asks for: no fault, three ways open, two doors of four, and the town still stands. */
export const passed = (x: Seen): boolean => x.faults.length === 0 && x.ways.length >= 3 && x.doors >= 2 && x.lost === null && x.broke === null;

const all = await forSeeds(fileURLToPath(import.meta.url), one, 1000), good = all.filter(passed), count = (what: (x: Seen) => boolean): Int => all.filter(what).length;
row(`${all.length} seeds, passed`, good.length);
for (const f of [...new Set(all.flatMap((x) => x.faults))]) row(f, count((x) => x.faults.includes(f)));
row('fewer than three ways open', count((x) => x.ways.length < 3));
for (const w of [...new Set(all.flatMap((x) => x.ways))].sort()) row(`  ${w}`, count((x) => x.ways.includes(w)));
row('a door for fewer than two of four', count((x) => x.doors < 2));
row('lost within two years by waiting', `${count((x) => x.lost !== null)}   ${all.filter((x) => x.lost !== null).slice(0, 12).map((x) => `${x.seed} on day ${x.lost}`).join(', ')}`);
row('stopped with an error', `${count((x) => x.broke !== null)}   ${all.flatMap((x) => (x.broke ? [`${x.seed} on day ${x.broke}`] : [])).slice(0, 5).join('\n    ')}`);
row('places that turned in two years, for a country', Math.floor((100 * all.reduce((n, x) => n + x.turned, 0)) / Math.max(1, all.length)) / 100);
if (o.write) writeFileSync(new URL('../src/seeds.json', import.meta.url), `[\n${good.map((x) => `  ${JSON.stringify({ seed: x.seed, ways: x.ways })}`).join(',\n')}\n]\n`);
