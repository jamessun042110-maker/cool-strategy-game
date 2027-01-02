/** Posts: who has one, since when, what it costs, and how it ends. Ties of Office, pay and the door rest on this. */
import { describe, expect } from 'vitest';
import type { PersonId, PlaceId, Post, PostId } from '@holds/contracts';
import { ACRE, DAY, FORD, GUESTS, holder, HOME, KITCHEN, MARSH, MONTH, MORL, postAt, proof, RADDA, sentence, Stage, STAIRS, ULPET, YEAR, YOU, type World } from './stage.ts';

const JUDGE: PostId = `j:judge@${HOME}`;
/** With a judge's post that nobody has. */
const vacant = (w: World = {}): Stage => new Stage(w).change((s) => { s.slices.court.posts[JUDGE] = { ...postAt('judge', HOME, RADDA), who: null }; });
const has = (g: Stage, id: PostId = JUDGE): Post => g.court.posts[id]!;

describe('a post', () => {
  // people.md 6, last lines: `appoint` is put to `decide` like an offer, and `post.given` is made only on a yes. contracts, `Post.handedOver`.
  proof('goes to somebody who has said yes, and stays empty after a no', () => {
    for (const says of ['as-you-would', 'refuses'] as const) {
      const g = vacant({ says: () => says }), at = g.now;
      g.does(YOU, 'appoint', { to: [RADDA], about: JUDGE }).run(1);
      expect(g.decided.filter((x) => x.who === RADDA && x.asked.verb === 'appoint' && x.asked.about === JUDGE).length, says).toBeGreaterThan(0);
      const given = g.made('post.given');
      if (says === 'refuses') { expect([given, has(g).who]).toEqual([[], null]); continue; }
      expect(given).toMatchObject([{ at, data: { post: JUDGE, faceToFace: true } }]);
      expect(has(g)).toMatchObject({ who: RADDA, of: 'w:you', job: 'judge', since: at, givenBy: YOU, handedOver: at, unpaid: 0 });
    }
  });

  // people.md 6: by letter after 2 T. land-and-rivals.md 5: it counts for Office only from the day it was handed over face to face, so this one does not.
  proof('that is given by letter is theirs when the answer is back, and was never handed over', () => {
    const g = vacant(), sent = g.now, way = g.minutes(HOME, ACRE), who = holder(ACRE);
    g.does(YOU, 'appoint', { to: [who], about: JUDGE, venue: 'letter' }).until(sent + 2 * way - 1);
    expect(has(g).who).toBeNull();
    g.run(1);
    expect(g.made('post.given')).toMatchObject([{ at: sent + 2 * way, data: { post: JUDGE, faceToFace: false } }]);
    expect(has(g)).toMatchObject({ who, givenBy: YOU, handedOver: null });
  });

  // time-and-trouble.md 3: `dismiss` costs nothing in your own house. contracts, `post.taken` and `CourtApi.post`.
  // time-and-trouble.md 8: without a named doorkeeper the longest in the house has the door.
  proof('can be taken back, and with the doorkeeper\'s the door goes to whoever has been longest in the house', () => {
    const g = new Stage(), { id } = g.post('doorkeeper'), longest = g.ask.court.under(HOME, g.s).filter((p) => p !== YOU && g.court.people[p]!.born < g.now - 18 * YEAR)[0]!;
    const next = GUESTS.find((x) => x !== longest)!;
    for (const who of [g.who('doorkeeper'), next]) {
      if (who === next) g.does(YOU, 'appoint', { to: [who], about: id }).run(1);
      expect([has(g, id).who, g.court.doorkeeper], who).toEqual([who, who]);
      expect(g.ask.court.post(who, g.s).map((p) => p.id), who).toContain(id);
      const at = g.now;
      g.does(YOU, 'dismiss', { to: [who], about: id }).run(1);
      const taken = g.made('post.taken', (f) => f.at === at);
      expect(taken, who).toMatchObject([{ by: YOU, data: { post: id, judged: null } }]);
      expect(g.knows(who, taken[0]!.id), who).toBe(true);
      expect(has(g, id).who, who).toBeNull();
      expect(g.ask.court.post(who, g.s).map((p) => p.id), who).not.toContain(id);
      expect(g.court.doorkeeper, who).toBe(longest);
    }
  });

  // contracts, `post.empty`, and time-and-trouble.md 8, where it is a kind of news a standing word can name.
  proof('stands empty after a death, and so does the stool', () => {
    for (const job of ['steward', 'priest', 'factor']) {
      const g = new Stage(), who = g.who(job), { id } = g.post(job);
      expect(g.court.seats, job).toContain(who);
      g.dies(who, g.ask.court.under(HOME, g.s).filter((p) => p !== who));
      g.run(DAY);
      expect(g.court.people[who]!.dead, job).not.toBeNull();
      expect(has(g, id).who, job).toBeNull();
      expect(g.court.seats, job).not.toContain(who);
      expect(g.made('post.empty', (f) => f.data.post === id), job).toHaveLength(1);
    }
  });

  // time-and-trouble.md 3, `govern`, and land-and-rivals.md 10: a deputy holds the post `governor` with the place in `Post.at`.
  proof('of a deputy comes into being when somebody who was sent to govern has begun', () => {
    const g = new Stage();
    g.does(YOU, 'order', { to: [RADDA], say: sentence('govern', { about: ACRE, at: ACRE }) }).run(4 * DAY);
    expect(g.made('order.done', (f) => f.data.aim === 'govern')).toHaveLength(1);
    const deputies = Object.values(g.court.posts).filter((p) => p.job === 'governor' && p.at.includes(ACRE));
    expect(deputies).toMatchObject([{ of: 'w:you', who: RADDA }]);
  });
});

const silver = (g: Stage, from: PlaceId): number =>
  g.made('stock.drawn', (f) => f.data.stock === 'silver' && f.data.from.split('/')[0] === from).reduce((sum, f) => sum + f.data.n, 0);
/** The same game twice, with and without these posts, so that only what they cost is left of all that was drawn. */
const cost = (posts: readonly Post[], from: PlaceId, months: number): number => {
  const [without, withThem] = [[], posts].map((list) => {
    const g = new Stage().change((s) => { for (const at of [HOME, STAIRS]) s.slices.land.places[at]!.stock.silver = 500; for (const p of list) s.slices.court.posts[p.id] = p; });
    return silver(g.until(months * MONTH + DAY), from);
  });
  return withThem! - without!;
};

describe('a stool at your table', () => {
  // people.md 9 and 10: the seven are `j:seat-1` to `j:seat-7` in a row. Whoever sits down on another one leaves the first empty, for `seats` knows everybody once.
  proof('is given with a word, and whoever gets another one leaves the first empty', () => {
    const g = new Stage(), old = [...g.court.seats], [first, second] = old.flatMap((x, i) => (x === null ? [i] : [])) as [number, number];
    for (const [n, i] of [first, second].entries()) {
      g.does(YOU, 'seat', { to: [RADDA], about: `j:seat-${i + 1}` }).run(1);
      expect(g.court.seats, `stool ${i + 1}`).toEqual(old.map((x, k) => (k === i ? RADDA : x)));
      expect(g.made('seat.moved', (f) => f.who.includes(RADDA)), `stool ${i + 1}`).toHaveLength(n + 1);
    }
  });
});

describe('the pay', () => {
  // land-and-rivals.md 4: on the last day of the month Court draws 2 silver at the seat for each post held elsewhere. Posts at the seat cost nothing.
  proof('is two silver a month out of the seat of whoever gave the post, for each post somewhere else', () => {
    const posts = [postAt('judge', ACRE, RADDA), postAt('priest', KITCHEN, MORL), { ...postAt('judge', MARSH, MORL), who: null }, postAt('judge', HOME, ULPET)];
    expect(cost(posts, HOME, 1)).toBe(4);
    expect(cost(posts, HOME, 3)).toBe(12);
    const theirs = postAt('judge', FORD, holder(FORD), { of: 'w:grey-stairs', givenBy: holder(STAIRS) });
    expect([cost([theirs], STAIRS, 1), cost([theirs], HOME, 1)]).toEqual([2, 0]);
  });

  // The same: the oldest first. `unpaid` goes up in a month with a gap and back to 0 after one without, and what was missing is not paid later.
  proof('goes to the oldest posts first, and what was missing one month is not made up for in the next', () => {
    const places: PlaceId[] = [ACRE, KITCHEN, MARSH], jobs = ['judge', 'priest', 'healer', 'works', 'steward', 'engineer', 'factor'];
    const posts = places.flatMap((at, i) => jobs.map((job, k) => postAt(job, at, [RADDA, MORL, ULPET][(i + k) % 3]!, { since: -(((i * 7 + k) * 5) % 21 + 1) * YEAR, handedOver: null })));
    const [g, without] = [posts, []].map((list) => new Stage().change((s) => { for (const p of list) s.slices.court.posts[p.id] = p; })) as [Stage, Stage];
    const mine = (): Post[] => posts.map((p) => g.court.posts[p.id]!).sort((a, b) => a.since - b.since);
    const month = (n: number, chest: number): number => {
      const [a, b] = [g, without].map((x) => {
        const drawn = silver(x, HOME);
        x.until(n * MONTH - DAY - 60).change((s) => { s.slices.land.places[HOME]!.stock.silver = chest; }).until(n * MONTH + DAY);
        return silver(x, HOME) - drawn;
      });
      return a! - b!;
    };
    // The hour of the pay is not said. If the dues come in before it, the chest is not quite empty, and a few of the oldest get theirs.
    for (const n of [1, 2]) {
      month(n, 0);
      const missed = mine().map((p) => p.unpaid);
      expect(missed.filter((x) => x > 0).length, `month ${n}`).toBeGreaterThan(posts.length / 2);
      expect(missed, `month ${n}`).toEqual([...missed].sort((a, b) => a - b));
      expect(Math.max(...missed), `month ${n}`).toBe(n);
      expect(g.s.slices.land.places[HOME]!.stock.silver, `month ${n}`).toBeGreaterThanOrEqual(0);
    }
    expect(month(3, 500)).toBe(2 * posts.length);
    expect(mine().map((p) => p.unpaid)).toEqual(posts.map(() => 0));
  });
});

describe('the door', () => {
  // time-and-trouble.md 8, "The door is never empty": without a named one, whoever has been longest under your roof.
  // contracts, `doorkeeper`: null only if nobody lives there.
  proof('is kept by whoever has been longest in the house, for as long as anybody lives there', () => {
    const g = new Stage(), grown = (p: PersonId): boolean => g.court.people[p]!.born < g.now - 18 * YEAR;
    const alive = (): PersonId[] => g.ask.court.under(HOME, g.s).filter((p) => p !== YOU && g.court.people[p]!.dead === null);
    const first = alive().length;
    expect(first).toBeGreaterThanOrEqual(5);
    for (let left = first; left > 0; left = alive().length) {
      const keeper = g.court.doorkeeper;
      expect(alive(), `with ${left} in the house`).toContain(keeper);
      g.dies(keeper!, alive().filter((p) => p !== keeper));
      expect(alive().length).toBe(left - 1);
      if (alive().some(grown)) expect(g.court.doorkeeper).toBe(alive().filter(grown)[0]);
    }
    expect(g.court.doorkeeper).toBeNull();
  });
});
