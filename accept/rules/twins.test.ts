/** Twin runs measure whether choices matter. A tool that finds differences everywhere would say yes to anything, so most of this is about finding none. */
import { describe, expect, it } from 'vitest';
import type { Act, Fact, State } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { apart, campaign, family, later, leaderOf, RULES, takenByForce, held, houseOf, playerCalled, twins, world, wouldComeAgain, type Reign } from '@holds/robots';
import { copy, diceOf, same, whole } from '@holds/whole';

const k = whole(content, [], { silent: true });
const reign = async (id: string, days: number, seed = 5): Promise<Reign> => campaign(k, { world: world(seed), who: await playerCalled(id), days });
/** Each act with the world as it stood before it. */
function walk(r: Reign, each: (s: State, act: Act, rest: { act: Act; at: number }[], nth: number) => void): void {
  let s = k.begin(r.world.seed, r.world.setup);
  const begun = r.acts.map((act, i) => ({ act, at: r.at[i]! }));
  r.acts.forEach((act, nth) => { each(s, act, begun.slice(nth + 1), nth); s = k.play(s, copy(act)).state; });
}

describe('twin runs', () => {
  it.each(['sends-the-best', 'attacks-the-weakest', 'every-free-act', 'monkey'])('find no difference where %s does the same, or says the same in other words', async (id) => {
    // A daily player shows as much with three acts as others with five, and in half the time. Whoever is taken prisoner early shows little, so there are more worlds than one.
    const isBusy = id === 'every-free-act' || id === 'monkey', most = isBusy ? 3 : 5, found: string[] = [];
    let looked = 0;
    for (const seed of [5, 6, 7, 8]) {
      if (looked === most) break;
      const r = campaign(k, { world: world(seed), who: await playerCalled(id), days: isBusy ? 40 : 120 });
      walk(r, (s, act, rest, nth) => {
        // Going on with an interrupted act in other words is another act.
        if (act.verb === 'wait' || looked === most || nth % 3 !== 0 || r.acts.slice(Math.max(0, nth - 9), nth).some((x) => same(x, act))) return;
        looked++;
        for (const now of [act, { ...act, words: 'Other words' }]) found.push(...apart(k, s, act, now, rest, isBusy ? 25 : 45).seen);
      });
    }
    expect(looked).toBe(most);
    expect(found).toEqual([]);
  }, 60_000);

  it('see that a march was called off, also in what neither act has named', async () => {
    const r = await reign('attacks-the-weakest', 200), marches: number[] = [];
    walk(r, (s, act, rest) => { if (act.verb === 'go' && act.say?.aim === 'take') marches.push(apart(k, s, act, null, rest, 60).seen.length); });
    expect(marches.length).toBeGreaterThan(0);
    expect(Math.max(...marches)).toBeGreaterThan(3);
  }, 60_000);

  it('are the same every time, and each names one act that was really played', async () => {
    const r = await reign('sends-the-best', 360), once = twins(k, r, 9, diceOf(1)), again = twins(k, r, 9, diceOf(1));
    expect(once.length).toBeGreaterThan(5);
    expect(again).toEqual(once);
    for (const x of once) { expect(x.was).toEqual(r.acts[x.nth]); expect(x.seen).toEqual(expect.arrayContaining(x.further)); expect(x.was).not.toEqual(x.now); }
  }, 60_000);

  it('take a thing for the same although it has another number: an act that is none makes no difference, also for those who ask about what they have heard', async () => {
    const r = await reign('attentive', 300), found: string[] = [];
    let about = 0;
    walk(r, (s, act, rest, nth) => {
      if (act.verb === 'wait' || s.slices.affairs.meeting || nth % 4 !== 0 || about === 6) return;
      const none: Act = { ...act, verb: 'ask', to: ['p:nobody'], before: [], about: null, say: null, give: [], want: [], until: null }, all = [{ act, at: s.slices.time.now }, ...rest];
      if (!all.some((x) => x.at < s.slices.time.now + 60 * 1440 && /^f:/.test(x.act.about ?? ''))) return;
      about++;
      // What Mind shows in a face on which day hangs on the number of a fact, until Mind deals it by what the fact is.
      found.push(...apart(k, s, null, none, all, 60).seen.filter((x) => !/ sign /.test(x)).map((x) => `act ${nth}: ${x}`));
    });
    expect(about).toBeGreaterThan(2);
    expect(found).toEqual([]);
  }, 60_000);
  it('let the rest of a talk be said when one line of it is left out', async () => {
    const lost: string[] = [];
    let talks = 0;
    // Who comes on which day is up to the court, so more than one world is looked at.
    for (let seed = 5; seed < 10 && talks < 5; seed++) walk(await reign('attentive', 240, seed), (s, act, rest, nth) => {
      const next = rest[0];
      if (!s.slices.affairs.meeting || act.verb === 'wait' || !next || next.act.verb === 'wait' || next.at > s.slices.time.now + 10 || talks === 5) return;
      const after = k.play(copy(s), copy(act)).state;
      if (!after.slices.affairs.meeting) return;
      talks++;
      const b = copy(s), played = k.play(b, copy(next.act));
      if (played.happened.some((id) => played.state.facts[id]?.kind === 'cannot')) return;
      // Said at once it goes through, so the tool may not lose it either.
      const { seen } = apart(k, s, act, null, rest, 5);
      // Somebody may answer otherwise without the line that is missing, a promise for instance. Lost is only what nobody answers at all.
      const answers = (sign: '+' | '-', p: string): boolean => seen.some((x) => x.startsWith(`${sign} heard answered`) && x.includes(p));
      if (next.act.verb === 'ask' && next.act.to.some((p) => answers('-', p) && !answers('+', p))) lost.push(`world ${seed}, act ${nth}`);
    });
    expect(talks).toBeGreaterThan(1);
    expect(lost).toEqual([]);
  }, 60_000);
  it('ride on after somebody has held them up', async () => {
    let held = 0;
    // Whether a visitor comes while somebody rides is up to the world, so more than one is looked at.
    for (let seed = 5; seed < 12 && held === 0; seed++) walk(await reign('way-conqueror', 400, seed), (s, act) => {
      if (act.verb !== 'go' || held === 4) return;
      const once = k.play(copy(s), copy(act)).state, me = leaderOf(once);
      if (once.slices.time.bodies[me]?.paused?.act.verb !== 'go') return;
      held++;
      const at = later(k, s, act, 20).slices.time.bodies[me]!.at;
      expect(typeof at === 'string' ? at.split('.')[0] : at).toBe(act.at);
    });
    expect(held).toBeGreaterThan(0);
  }, 60_000);
});

describe('the score', () => {
  const s = k.begin(3, world(3).setup), me = s.slices.court.leader, mine = Object.values(s.slices.rivals.powers).find((p) => p.head === me)!;
  it('counts the households of the house, of whoever serves it, and of the family', () => {
    const x = copy(s), places = Object.values(x.slices.land.places), own = places.filter((p) => p.answersTo === mine.id), other = places.find((p) => p.answersTo !== mine.id)!;
    expect(held(x)).toMatchObject({ places: own.length, households: own.reduce((n, p) => n + p.households, 0) });
    x.slices.rivals.powers['w:cousin'] = { ...copy(mine), id: 'w:cousin', head: 'p:cousin', under: null, sewn: undefined } as unknown as typeof mine;
    other.answersTo = 'w:cousin';
    expect(houseOf(x).has('w:cousin')).toBe(false);
    x.slices.court.people[me]!.kin.push({ who: 'p:cousin', as: 'sibling' });
    expect(family(x).has('p:cousin')).toBe(true);
    expect(held(x).households).toBe(held(s).households + other.households);
    x.slices.court.people[me]!.kin.pop();
    x.slices.rivals.powers['w:cousin']!.under = mine.id;
    expect(held(x).places).toBe(own.length + 1);
  });
  it('leaves out the realm of a wife\'s brother, and the own one once a stranger has it', () => {
    const x = copy(s), { people } = x.slices.court, mine = Object.values(x.slices.rivals.powers).find((p) => p.head === me)!, other = Object.values(x.slices.rivals.powers).find((p) => p.id !== mine.id && p.head && !p.under)!;
    const wife = Object.keys(people).find((p) => p !== me && p !== other.head && people[p as `p:${string}`]!.kin.length === 0) as `p:${string}`;
    people[me]!.kin.push({ who: wife, as: 'spouse' });
    people[wife]!.kin.push({ who: me, as: 'spouse' }, { who: other.head!, as: 'sibling' });
    expect(family(x).has(wife)).toBe(true);
    expect(family(x).has(other.head!)).toBe(false);
    expect(houseOf(x).has(other.id)).toBe(false);
    people[me]!.dead = 1;
    mine.head = null;
    expect(houseOf(x, mine.id).has(mine.id)).toBe(true);
    mine.head = other.head;
    expect(houseOf(x, mine.id).has(mine.id)).toBe(false);
    people[me]!.kin.push({ who: other.head!, as: 'child' });
    expect(houseOf(x, mine.id).has(mine.id)).toBe(true);
  });
  it('calls a place taken by force only if its own gate was opened or a field was won there', () => {
    const x = copy(s), fact = (id: string, kind: string, where: string, cause: string[], data: unknown = null): Fact => (x.facts[id as 'f:1'] = { id, kind, where, cause, data, at: 400 * 1440, by: me, who: [], act: null, charges: [], seenBy: [] } as unknown as Fact);
    const gate = fact('f:91', 'gate.opened', 'l:a', []), talk = fact('f:92', 'order.done', 'l:b', [], { aim: 'win-over' }), lost = fact('f:93', 'field.lost', 'l:a', [], { of: mine.id });
    const a = fact('f:94', 'place.joined', 'l:a', ['f:91'], { from: null, to: mine.id }), b = fact('f:95', 'place.joined', 'l:b', ['f:92'], { from: null, to: mine.id }), c = fact('f:96', 'place.joined', 'l:c', ['f:91'], { from: null, to: mine.id });
    expect(takenByForce([gate, talk, lost, a, b, c], mine.id, x)).toEqual([2]);
  });
  it('counts who would come again: something is owed, and nothing is left unrepaired', () => {
    const x = copy(s), who = Object.values(x.slices.court.people).filter((p) => p.id !== me && p.dead === null).map((p) => p.id), before = wouldComeAgain(x);
    const stance = { about: me, sentence: { line: 'x', from: [] }, owes: [{ fact: 'f:1' as const, size: 2 as const }], injuries: [], seenDoneToOthers: [], picture: { far: {}, near: {} }, pleased: {} };
    x.slices.mind.stances[who[0]!] = [stance] as unknown as State['slices']['mind']['stances'][`p:${string}`];
    expect(wouldComeAgain(x)).toBe(before + 1);
    x.slices.mind.stances[who[0]!]![0]!.injuries.push({ fact: 'f:2', repairedBy: null });
    expect(wouldComeAgain(x)).toBe(before);
    x.slices.mind.stances[who[0]!]![0]!.injuries[0]!.repairedBy = 'f:3';
    expect(wouldComeAgain(x)).toBe(before + 1);
  });
});

describe('the rules that every campaign must keep', () => {
  it('find a code in the middle of a sentence too', () => {
    const s = k.begin(3, world(3).setup), v = k.view(s, leaderOf(s)), rule = RULES.find((r) => r.id === 'a screen never shows a code')!;
    const on = (text: string): string => JSON.stringify(rule.finds({ k, s, nth: 0, before: 0, played: null, made: [], v: { ...v, meanwhile: [{ who: null, key: 'x', text, fact: null, at: 0, because: null } as unknown as (typeof v.meanwhile)[number]] } }));
    expect(on('Ossa went home.')).toBe('null');
    expect(on(`Ossa is ${['SEE', 'CNHD'].join('-')}, they say.`)).toContain('meanwhile');
  });
});
