import { describe, expect, it, vi } from 'vitest';
import type { Goal, PlaceId } from '@holds/contracts';
import { stubs } from '@holds/stubs';
import { DAY, HEAD, HOME, NEIGHBOUR, withRulers, World, YOU } from '../play.ts';

vi.mock('../../src/plan/year.ts', () => import('./always-autumn.ts'));

const TOWN: Goal = { that: 'gets', who: HEAD, what: HOME }, NOTHING: Goal = { that: 'dies', who: HEAD, what: null };
const GONE: Goal = { that: 'is-away', who: 'b:guard-you', what: HOME }, FREE: PlaceId = 'l:long-marsh';
/** She wants the player's town, and nothing frightens her. */
const wanting = (): World => new World(withRulers()).wants(HEAD, TOWN, NOTHING);
const aims = (w: World): string[] => w.made('order.given').filter((f) => f.by === HEAD).map((f) => `${f.act?.say?.aim} ${f.act?.say?.about}`);
const belief = (w: World, at: PlaceId) => w.s.slices.rivals.beliefs[NEIGHBOUR]!.find((b) => b.place === at)!;

describe('a ruler goes by what they have heard', () => {
  it('and leaves a town alone that is guarded, as far as anybody knows', () => {
    const w = wanting().until(60 * DAY);
    expect(aims(w)).not.toContain(`take ${HOME}`);
    // One of the two villages that nobody rules is as good as the other.
    expect(aims(w).some((x) => x === `take ${FREE}` || x === 'take l:cold-kitchen')).toBe(true);
  });
  it('and marches against it on a false report, and is beaten', () => {
    const w = wanting(), lie = w.told(HEAD, GONE);
    w.until(45 * DAY);
    expect(aims(w)).toContain(`take ${HOME}`);
    const lost = w.made('field.lost').find((f) => f.where === HOME)!;
    expect(lost.data.of).toBe(NEIGHBOUR);
    // The way back from the battle to the lie can be followed.
    const order = w.made('order.given').find((f) => f.act?.say?.about === HOME)!;
    expect(order.cause).toContain(lie);
    expect(w.s.slices.war.bands['b:guard-you']!.at).toBe(HOME);
  });
  it('and has learnt from it how many stand there', () => {
    const w = wanting();
    w.told(HEAD, GONE);
    w.until(200 * DAY);
    expect(aims(w).filter((x) => x === `take ${HOME}`)).toHaveLength(1);
    expect(belief(w, HOME).men).toBeGreaterThan(40);
  });
  it('and on what they have had in their head all along', () => {
    const at: PlaceId = 'l:thin-acre', w = new World(withRulers()).wants(HEAD, { that: 'gets', who: HEAD, what: at }, NOTHING);
    w.s.slices.mind.cards[HEAD]!.believesWrongly = { about: at, value: { that: 'loses', who: at, what: 's:grain' } };
    for (const p of Object.values(w.s.slices.land.places)) p.wall = 2;
    w.until(45 * DAY);
    // They think the town is starving, so what goes there is grain.
    expect(belief(w, at).burdens).toBe(1);
    expect(w.made('order.given').find((f) => f.by === HEAD && f.act!.say!.aim !== 'find-out')!.act!.say).toMatchObject({ aim: 'feed', about: at, means: { stock: { grain: 210 } } });
  });
  it('and not on what somebody only guesses, until another house says the same', () => {
    const alone = wanting(), both = wanting();
    alone.told(HEAD, GONE, 'p:captain-you', 'guessed');
    both.told(HEAD, GONE, 'p:captain-you', 'guessed');
    both.told(HEAD, GONE, 'p:holder-cold-kitchen');
    for (const w of [alone, both]) w.until(45 * DAY);
    expect(aims(alone)).not.toContain(`take ${HOME}`);
    expect(aims(both)).toContain(`take ${HOME}`);
  });
});

it('What nobody has told them makes no difference to what they believe and plan', () => {
  const one = wanting(), other = wanting(), b = other.s.slices.war.bands['b:guard-you']!;
  b.men = 1;
  other.s.slices.land.places[FREE]!.stock.silver = 9000;
  // Both are looked at when the first plan has been made, before anybody meets anybody.
  for (const w of [one, other]) while (w.s.slices.rivals.plans[NEIGHBOUR]!.length === 0) w.until(w.now + DAY);
  expect(other.s.slices.rivals.plans).toEqual(one.s.slices.rivals.plans);
  expect(other.s.slices.rivals.beliefs).toEqual(one.s.slices.rivals.beliefs);
});

it('A letter from the player can do it', () => {
  const k = withRulers({
    instead: {
      // The stand-in for Court has no form for a lie yet.
      court: (kit) => {
        const p = stubs.court(kit);
        return { ...p, system: { ...p.system, can: (who, c) => p.system.can!(who, c).map((f) => (f.verb === 'tell' && f.venue === 'letter' && who === YOU ? { ...f, goals: { claim: [...(f.goals?.claim ?? []), GONE] } } : f)) } };
      },
    },
  });
  const w = new World(k).wants(HEAD, TOWN, NOTHING).until(DAY);
  w.do('tell', { to: [HEAD], venue: 'letter', claims: GONE });
  w.until(45 * DAY);
  expect(w.made('field.lost').some((f) => f.where === HOME && f.data.of === NEIGHBOUR)).toBe(true);
});
