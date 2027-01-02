/**
 * Card 14 of PLAN.md as a measurement: "nobody ever mentions something they could not know, and over 1,000 campaigns the same post goes to
 * different sorts of people." Here over a few worlds, so that it ends within a minute. For all of them:
 * HOLDS_PROVE=court HOLDS_WORLDS=1000 npx vitest run accept/rules/court/done.test.ts
 */
import { describe, expect } from 'vitest';
import type { Person } from '@holds/contracts';
import { content, HOME, layers, proof, Stage, VARIED, YOU } from './stage.ts';
import { changed, known, onScreen, sources, tooSoon, unheardOf } from './walk.ts';

const ASKED = Math.floor(Number(process.env['HOLDS_WORLDS'] ?? 0)), TIME = 60_000 + ASKED * 5000;
const CAMPAIGNS = ASKED || 10, DAYS = 45, DEALS = ASKED || 60;

describe('when Court is done', () => {
  // Card 14, first half. A robot that does anything it may does more harm here than one that plays well.
  proof(`nobody has mentioned anything they could not know in ${CAMPAIGNS} campaigns`, async () => {
    const wrong: string[] = [];
    let said = 0, news = 0;
    for (let seed = 101; seed < 101 + CAMPAIGNS; seed++) {
      const g = new Stage({ seed, busy: true, mind: VARIED }), screens: Parameters<typeof onScreen>[] = [];
      await g.wander(DAYS, (v, before) => { if (screens.length < 200) screens.push([v, before, () => null]); });
      const since = known(g), { saw, fromNobody } = changed(g);
      const found = [...sources(g, since), ...unheardOf(g, since), ...tooSoon(g), ...saw, ...fromNobody, ...screens.flatMap(([v, at]) => onScreen(v, at, since))];
      wrong.push(...found.map((x) => `seed ${seed}: ${x}`));
      said += g.facts.filter((f) => ['said', 'asked', 'answered', 'order.given'].includes(f.kind)).length;
      news += g.told.length;
    }
    // Where nobody says anything, nobody says anything wrong.
    expect([said > 5 * CAMPAIGNS, news > 50 * CAMPAIGNS], `${said} times somebody spoke, ${news} times somebody heard something`).toEqual([true, true]);
    expect(wrong.slice(0, 12), `${wrong.length} in ${CAMPAIGNS} campaigns`).toEqual([]);
  }, TIME);

  // Card 14, second half. PLAN.md 2.4: the ablest person in every post, forever, is a losing plan, so the ablest must not always be the same sort either.
  proof(`the same post has gone to different sorts of people in ${DEALS} worlds`, () => {
    const had = new Map<string, Person[]>(), add = (post: string, p: Person | undefined): void => { if (p) had.set(post, [...(had.get(post) ?? []), p]); };
    for (let seed = 1; seed <= DEALS; seed++) {
      const { court } = new Stage({ seed, from: 0, mind: VARIED }), living = Object.values(court.people).filter((p) => p.id !== YOU && p.code);
      for (const p of Object.values(court.posts)) if (p.of === 'w:you' && p.at.includes(HOME) && p.who && p.who !== YOU) add(p.job, court.people[p.who]);
      // Whoever fills every post with the ablest: the same rule in every world, and no look at anybody's character.
      for (const { id, skill } of content.posts) add(`the ablest ${id}`, [...living].sort((a, b) => (b.skill[skill] ?? 0) - (a.skill[skill] ?? 0) || (a.id < b.id ? -1 : 1))[0]);
    }
    const always = [...had].filter(([, list]) => list.length >= DEALS / 2);
    expect(always.map(([post]) => post)).toEqual(expect.arrayContaining(['steward', 'watch_captain', 'priest', 'factor']));
    for (const [post, list] of always) {
      const most = (of: (p: Person) => string): [kinds: number, share: number] => {
        const n = new Map<string, number>();
        for (const p of list) n.set(of(p), (n.get(of(p)) ?? 0) + 1);
        return [n.size, Math.max(...n.values()) / list.length];
      };
      const [types, type] = most((p) => layers(p.code!).type), [letters, letter] = most((p) => layers(p.code!).letters[0]!), [sexes, sex] = most((p) => p.sex);
      const what = `${post}: ${types} types, ${letters} first letters`;
      expect(types, what).toBeGreaterThanOrEqual(DEALS >= 300 ? 14 : 8);
      expect([letters, sexes], what).toEqual([4, 2]);
      // Every code is as likely as any other here (`VARIED`), so whoever is far above that has been chosen by character. people.md 13: jobs follow skill and kin.
      expect(type, what).toBeLessThan(1 / 3);
      expect(letter, what).toBeLessThan(DEALS >= 300 ? 0.4 : 0.6);
      expect(sex, what).toBeLessThan(DEALS >= 300 ? 0.65 : 0.8);
    }
  }, TIME);
});
