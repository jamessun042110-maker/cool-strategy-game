/** Nobody ever knows a thing that nobody could have told them. */
import { expect, it } from 'vitest';
import type { FactId, Minute, PersonId, PlaceId } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { PARTS, whole } from '@holds/whole';
import { overheard, placeOf, Reign } from './play.ts';

/** A year and a half takes three seconds, and more if other tests run beside it. */
const LONG = 60_000;
/** Plays with whoever does anything, and looks at every line in the moment somebody hears it. */
function faults(seed: number, days: number, stub: Parameters<typeof whole>[1]): { wrong: string[]; heard: number; hows: Record<string, number> } {
  const knew = new Map<string, { at: Minute; where: PlaceId | null }>(), wrong: string[] = [], hows: Record<string, number> = {};
  let heard = 0;
  const key = (who: PersonId, fact: FactId): string => `${who} ${fact}`;
  const court = overheard(({ who, h, at }, f, s, kit) => {
    const say = (what: string): void => { wrong.push(`${what}: ${who} heard ${h.fact} (${f?.kind}) from ${h.from} at ${h.at}, ${h.how}`); };
    const { now } = s.slices.time;
    heard++;
    hows[h.how] = (hows[h.how] ?? 0) + 1;
    if (!f) return say('there is no such thing');
    if (f.at > now) say('it has not happened yet');
    if (h.at !== now) say('the minute is wrong');
    if (h.how === 'saw') { if (!f.seenBy.includes(who) || h.from !== null) say('they did not see it'); } else {
      const from = h.from && knew.get(key(h.from, h.fact));
      // Whoever has been given a word can work out for themselves that it has ended.
      if (!h.from) { if (!f.kind.startsWith('vow.') || !f.cause.some((x) => knew.has(key(who, x)))) say('nobody told them'); }
      else if (h.from === who) say('they told it themselves');
      else if (!from) say('whoever told it did not know it');
      else if (placeOf(h.from, s) !== at || at === null) {
        // Not in one place: then somebody rode or walked with it, and that takes as long as it takes.
        const way = from.where && at ? kit.ask.land.travel(from.where, at, 'rider', from.at, s) : null;
        if (way && now - from.at < way.minutes) say(`it came too fast, in ${now - from.at} of ${way.minutes} minutes`);
      }
    }
    if (!knew.has(key(who, h.fact))) knew.set(key(who, h.fact), { at: now, where: at });
  });
  const r = new Reign(whole(content, stub, { watched: true, instead: { court } }), seed);
  r.anything(days, seed);
  return { wrong, heard, hows };
}

it.each([1, 2, 3])('tells nobody what nobody could have told them, with everybody else a stand-in (%i)', (seed) => {
  const { wrong, heard } = faults(seed, 500, PARTS);
  expect(wrong.slice(0, 5)).toEqual([]);
  expect(heard).toBeGreaterThan(500);
}, LONG);
it.each([4, 5])('and with every part that is there (%i)', (seed) => {
  const { wrong, hows } = faults(seed, 500, []);
  expect(wrong.slice(0, 5)).toEqual([]);
  expect(Object.keys(hows).sort()).toEqual(expect.arrayContaining(['saw', 'told']));
}, LONG);
