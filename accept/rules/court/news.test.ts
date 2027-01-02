/** News: who hears what, when, from whom, and how it changed on the way. Four campaigns are played once, and most proofs walk over them. */
import { describe, expect } from 'vitest';
import type { Act, FactId, Minute, PersonId, Silence } from '@holds/contracts';
import { ACRE, day, DAY, FORD, goal, HOME, holder, KITCHEN, MARSH, MORL, proof, RADDA, sentence, Stage, STAIRS, ULPET, YOU } from './stage.ts';
import { changed, known, onScreen, sources, tooSoon, unheardOf } from './walk.ts';

const SEEDS = [1, 2, 3, 4], DAYS = 60, SHOWN = 8;
interface Life { g: Stage; screen: string[] }
let played: Promise<Life[]> | undefined;
/** Sixty days of four worlds by a robot that does anything it may, with everybody else as they are today. */
const lives = (): Promise<Life[]> => (played ??= Promise.all(SEEDS.map(async (seed) => {
  const g = new Stage({ seed, busy: true }), views: [Parameters<typeof onScreen>[0], number][] = [];
  await g.wander(DAYS, (v, before) => { if (views.length < 400) views.push([v, before]); });
  const since = known(g);
  return { g, screen: views.flatMap(([v, before]) => onScreen(v, before, since)) };
})));
const none = async (look: (g: Stage) => string[]): Promise<void> => { for (const { g } of await lives()) expect(look(g).slice(0, SHOWN), `seed ${g.seed}`).toEqual([]); };
/** A lost field at the ford, seen only by the man who holds it. Everybody would talk about that. It was the neighbour who lost it, so nobody has cause to send you a rider. */
const lostField = (g: Stage) => g.happens('field.lost', { where: FORD, by: null, data: { of: 'w:grey-stairs', to: null, men: [60, 90], lost: 12 }, seenBy: [holder(FORD)] });
const kept = (fact: FactId, about: PersonId, rung: Silence['rung']): Silence => ({ fact, about, rung, because: 'self' });

describe('in every campaign', () => {
  // people.md 21, step 4, and PLAN.md card 14, first task, "a record of who told whom": whoever did not hear a fact cannot be the one it comes from.
  // `Heard.from` may be null, and nothing says when, so talk without a name is let through.
  proof('whoever is named as the source of some news had heard of it before, or had done it', () => none((g) => sources(g)), 60_000);

  // PLAN.md card 14: what they say it is about, why they say it, and the reasons they give rest on what they have heard.
  proof('nobody brings up a thing they have never heard of', () => none((g) => unheardOf(g)), 60_000);

  // PLAN.md 2.2 and land-and-rivals.md 3: a rider covers three foot-days a day, and nothing in this world is faster.
  proof('no news arrives before a rider could have brought it', () => none(tooSoon), 60_000);

  // contracts, `Heard`: `as` may differ from the truth, and then somebody made it differ.
  proof('whoever saw a thing has it as it was, and a different version came from somebody', () => none((g) => [...changed(g).saw, ...changed(g).fromNobody]), 60_000);

  // PLAN.md 3.4, choice 3: a screen cannot show something the leader has not been told.
  proof('your screen names nothing that you have not heard of', async () => {
    for (const { g, screen } of await lives()) expect([...new Set(screen)].slice(0, SHOWN), `seed ${g.seed}`).toEqual([]);
  }, 60_000);

  // contracts, `Outcome.told`: news that reached somebody is handed to every system, so none may be written down in silence.
  proof('what somebody has heard was brought to them as news, and the other way round', async () => {
    for (const { g } of await lives()) {
      const brought = new Set<string>(), lately = new Map<PersonId, string[]>();
      for (const [who, list] of Object.entries(g.knew)) for (const h of list ?? []) brought.add(`${who} ${h.fact}`);
      for (const x of g.told) { const one = `${x.who} ${x.news.fact}`; brought.add(one); lately.set(x.who, [...(lately.get(x.who) ?? []), one]); }
      const book = Object.entries(g.court.heard).flatMap(([who, list]) => list.map((h) => ({ who, one: `${who} ${h.fact}` }))), written = new Set(book.map((x) => x.one));
      // Whoever was made later, a stranger with a past, may have brought some knowledge along.
      expect(book.filter((x) => g.dealt.has(x.who) && !brought.has(x.one)).slice(0, SHOWN), `seed ${g.seed}`).toEqual([]);
      // Of the living only, and only the last thirty of each. What came a second time may stand in its old place, and be cut away with it.
      const last = [...lately].flatMap(([who, list]) => (g.court.people[who]?.dead === null ? list.slice(-30).filter((x) => !list.slice(0, -50).includes(x)) : []));
      expect(last.length, `seed ${g.seed}`).toBeGreaterThan(30);
      expect(last.filter((x) => !written.has(x)).slice(0, SHOWN), `seed ${g.seed}`).toEqual([]);
    }
  }, 60_000);
});

describe('something happens', () => {
  // PLAN.md 3.4, choice 5, and contracts, `System.news`: at once for those in `seenBy`.
  proof('and whoever is there knows it in that minute, with their own eyes', () => {
    const g = new Stage(), f = g.happens('fire', { where: ACRE, seenBy: [holder(ACRE)], data: null }), heard = g.news(holder(ACRE), f.id);
    expect(heard[0]).toMatchObject({ now: f.at, news: { as: f.data, from: null, how: 'saw' } });
    expect(g.court.heard[holder(ACRE)]?.some((h) => h.fact === f.id)).toBe(true);
    for (const who of [RADDA, YOU, holder(KITCHEN), g.court.doorkeeper!]) expect(g.knows(who, f.id), who).toBe(false);
  });

  // land-and-rivals.md 3, "News": talk goes at foot pace and rests one day at each stop. Section 8 shows it: three days off, heard on the fourth.
  // Whether the last day of rest counts, whether many stops are more than one day, and at what hour somebody arrives, is not said. So the days are counted generously.
  proof('and talk of it goes from place to place on foot, with a day of rest at each', () => {
    const g = new Stage(), f = lostField(g), door = g.court.doorkeeper!, wrong: string[] = [];
    const ways = [ACRE, KITCHEN, MARSH, STAIRS, HOME].map((x) => {
      const { minutes, via } = g.ask.land.travel(FORD, x, 'foot', f.at, g.s)!;
      // The man at the ford may have written to his own ruler, and a rider is there on the same day. From there to anybody else it is farther than from the ford.
      return { x, soonest: x === STAIRS ? g.minutes(FORD, x) : minutes + Math.min(1, via.length) * DAY, latest: minutes + (via.length + 2) * DAY };
    });
    expect(ways.find((x) => x.x === ACRE)!.soonest).toBe(4 * DAY);
    g.run(20 * DAY);
    for (const { x, soonest, latest } of ways) {
      const first = g.news(x === HOME ? door : holder(x), f.id)[0]?.now, after = first === undefined ? null : first - f.at;
      if (after === null || after < soonest || after > latest) wrong.push(`${x}: ${after} minutes, and not ${soonest} to ${latest}`);
    }
    expect(wrong).toEqual([]);
  });

  // time-and-trouble.md 8: at your seat the doorkeeper decides about what comes, and what is held reaches you later. So you cannot know it yet.
  // contracts, `Emits.affairs`: after `wake`, `told` and `told-late` Court tells the leader every fact in their `cause`.
  proof('and what the doorkeeper keeps back you know in the minute in which the doorkeeper tells you, and not before', () => {
    for (const kind of ['wake', 'told', 'told-late'] as const) {
      const g = new Stage({ silent: true }), f = lostField(g), door = g.court.doorkeeper!;
      g.run(12 * DAY);
      expect([g.knows(door, f.id), g.knows(YOU, f.id)], kind).toEqual([true, false]);
      const more = { by: door, who: [YOU], cause: [f.id], seenBy: [YOU, door] };
      const told = kind === 'told-late' ? g.happens(kind, { ...more, data: { news: f.id, heldFor: 7 * DAY } }) : g.happens(kind, more), news = g.news(YOU, f.id);
      expect(news, kind).toHaveLength(1);
      expect(news[0], kind).toMatchObject({ now: told.at, news: { from: door } });
      expect(news[0]!.news.how, kind).not.toBe('saw');
    }
  });

  // time-and-trouble.md 2, "What interrupts": in a quiet week the doorkeeper decides about whatever arrives. Section 9 has a letter that lies at the door for days.
  proof('and a letter to you is read at the door, and you know nothing of it until somebody there speaks', () => {
    const g = new Stage({ silent: true }), by = holder(ACRE), door = g.court.doorkeeper!, way = g.minutes(ACRE, HOME), sent = g.now;
    g.does(by, 'tell', { at: ACRE, venue: 'letter', to: [YOU], claims: goal('dies', holder(STAIRS)) }).until(sent + way);
    const letter = g.facts.find((f) => f.act?.venue === 'letter' && f.act.by === by && f.by === by)!;
    expect(g.news(door, letter.id)[0]?.now).toBe(sent + way);
    g.run(3 * DAY);
    expect(g.knows(YOU, letter.id)).toBe(false);
    g.happens('told', { by: door, who: [YOU], cause: [letter.id], seenBy: [YOU, door] });
    expect(g.knows(YOU, letter.id)).toBe(true);
  });
});

describe('somebody', () => {
  // PLAN.md 2.4 "Every act is written down once. The program decides who knows of it", and card 14: news goes from one person to the next.
  proof('who is told about a deed knows it from then on, and from whom', () => {
    const g = new Stage(), f = g.happens('fire', { where: HOME, seenBy: [RADDA], data: null });
    expect(g.knows(MORL, f.id)).toBe(false);
    g.does(RADDA, 'tell', { to: [MORL], about: f.id }).run(5);
    expect(g.news(MORL, f.id)[0]?.news.from).toBe(RADDA);
    expect(g.knows(ULPET, f.id)).toBe(false);
  });

  // time-and-trouble.md 3, `find-out`: every fact about that spot that somebody there holds at rung 1 or 2. people.md 11: at 3 they dodge.
  proof('who looks round a place hears what its people say freely, and not what they dodge or deny', () => {
    const g = new Stage(), host = holder(KITCHEN), hidden: FactId[] = [], open: FactId[] = [];
    // A dry thatch, a cold oven: small things that nobody carries from town to town.
    const seen = (line: string): FactId => g.happens('sign', { where: KITCHEN, seenBy: [host], data: { line } }).id;
    hidden.push(seen('sign.stage.1'), seen('sign.stage.2'));
    open.push(seen('sign.stage.3'), seen('sign.stage.4'));
    // Kept from her and from you alike, because nobody says whose errand counts.
    g.change((s) => { s.slices.mind.silences[host] = [YOU, RADDA].flatMap((x) => [kept(hidden[0]!, x, 3), kept(hidden[1]!, x, 4), kept(open[0]!, x, 2)]); });
    g.does(RADDA, 'go', { at: KITCHEN, venue: 'road', about: KITCHEN, say: sentence('find-out', { about: KITCHEN, at: KITCHEN }) }).until(day(9, 9));
    expect(g.made('order.done', (f) => f.by === RADDA)).toHaveLength(1);
    expect(open.filter((id) => !g.knows(RADDA, id))).toEqual([]);
    expect(hidden.filter((id) => g.knows(RADDA, id))).toEqual([]);
  });

  // people.md 11, first lines: rung 2 tells if asked alone, which means face to face at a table or on the road. 3 dodges, 4 denies, and to a letter 2 answers like 3.
  // The stage's Mind says the same in `Decision.hides`.
  proof('who keeps something to themselves says it to whoever asks alone and face to face, and not before others, by letter or once they dodge', () => {
    const heard = (rung: Silence['rung'], asks: PersonId, asked: PersonId, how: Partial<Act>, minutes: Minute = 60): boolean => {
      const at = asked === RADDA ? ACRE : KITCHEN, g = new Stage(), f = g.happens('fire', { where: at, seenBy: [asked], data: null });
      g.change((s) => { s.slices.mind.silences[asked] = [kept(f.id, asks, rung)]; }).does(asks, 'ask', { to: [asked], about: at, ...how }).run(minutes);
      expect(g.made('answered', (x) => x.by === asked), `rung ${rung}`).toHaveLength(1);
      if (g.knows(asks, f.id)) expect(g.news(asks, f.id)[0]!.news.from).toBe(asked);
      return g.knows(asks, f.id);
    };
    expect([2, 3, 4].map((rung) => heard(rung as 2 | 3 | 4, MORL, RADDA, { venue: 'table' }))).toEqual([true, false, false]);
    expect((['table', 'hall'] as const).map((venue) => heard(2, MORL, RADDA, { venue, before: [ULPET] }))).toEqual([false, false]);
    // The rider is back after sixteen hours, and talk on foot would need a day and a rest.
    expect(heard(2, YOU, holder(KITCHEN), { venue: 'letter' }, 961)).toBe(false);
  });

  // time-and-trouble.md 3, "What a carried sentence does", last lines: the sender learns the result from whoever brings it. So neither at once nor never.
  proof('who was sent somewhere has you told what came of it, as soon as the way allows', () => {
    const g = new Stage();
    g.does(YOU, 'order', { to: [RADDA], say: sentence('find-out', { about: ACRE, at: ACRE, tellMe: 'when-done' }) }).run(2 * DAY);
    const done = g.made('order.done', (f) => f.by === RADDA && f.data.aim === 'find-out')[0]!, way = g.minutes(ACRE, HOME);
    g.run(10 * DAY);
    const first = g.news(YOU, done.id)[0]?.now ?? null;
    expect(first).not.toBeNull();
    expect(first! - done.at).toBeGreaterThanOrEqual(way);
  });

  // time-and-trouble.md 2, "Forgetting", and contracts, `heard`: the newest 60, cut back to that at 120.
  proof('who hears very much keeps the newest sixty pieces of news and never more than twice that', () => {
    const g = new Stage(), who = holder(MARSH), ids: FactId[] = [];
    g.change((s) => { s.slices.court.heard[who] = []; });
    const more = (n: number): void => { for (let i = 0; i < n; i++) ids.push(g.happens('sign', { where: MARSH, seenBy: [who], data: { line: 'sign.stage' } }).id); };
    const kept = (): FactId[] => (g.court.heard[who] ?? []).map((h) => h.fact);
    more(100);
    expect(ids.filter((id) => !kept().includes(id))).toEqual([]);
    more(40);
    expect(kept().length).toBeLessThanOrEqual(120);
    expect(ids.slice(-55).filter((id) => !kept().includes(id))).toEqual([]);
    expect(ids.slice(0, 40).filter((id) => kept().includes(id))).toEqual([]);
  });
});
