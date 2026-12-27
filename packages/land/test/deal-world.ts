/** The whole world for Land's tests, with a Court that does with the past what the contract asks of it, and minds that weigh ties as the plan says. */
import type { Int, Kernel, Make, PersonId, PowerId, State, TieKind, VowId } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { stubs } from '@holds/stubs';
import { whole } from '@holds/whole';
import { make } from '../src/index.ts';
import { diceOf } from '../lab/dice.ts';
import { holdWith, type Weights } from '../lab/mind.ts';

/** An oath has the date its words name, one between two heads is a treaty, a wedding makes kin on both sides, and a broken word is broken. */
const court: Make<'court'> = (kit) => {
  const { api, system } = stubs.court(kit);
  return {
    api,
    system: {
      ...system,
      begin(setup, c, cast) {
        const out = system.begin(setup, c, cast);
        for (const x of cast) if (x.kinOf) (c.mine.people[x.kinOf.who]!.kin).push({ who: x.id, as: x.kinOf.as === 'child' ? 'parent' : x.kinOf.as });
        return out;
      },
      hear(f, c) {
        const out = system.hear(f, c), { people, vows } = c.mine, head = (who: PersonId): boolean => Object.values(c.s.slices.rivals.powers).some((w) => w.head === who);
        if (f.at >= 0) return out;
        if (f.kind === 'vow.made') {
          const v = vows[f.data.vow]!;
          if (typeof v.words.until === 'number') v.due = v.words.until;
          if (v.kind === 'oath' && head(v.by) && v.to.every(head)) v.kind = 'treaty';
        }
        if (f.kind === 'vow.broken') vows[f.data.vow as VowId]!.state = 'broken';
        if (f.kind === 'person.married') {
          const [a, b] = f.who as [PersonId, PersonId];
          people[a]!.kin.push({ who: b, as: 'spouse' });
          people[b]!.kin.push({ who: a, as: 'spouse' });
        }
        return out;
      },
      due(d, c) {
        if (d.what !== 'body.turn') return system.due(d, c);
        const who = d.data as PersonId, where = c.mine.people[who]!.home;
        return { mine: c.mine, facts: [{ kind: 'person.died', at: d.at, where, by: null, who: [who], act: null, data: { of: 'illness' }, charges: [], cause: [], seenBy: api.under(where, c.s) }], dues: [], acts: [] };
      },
    },
  };
};
/** On the tenth day after a death somebody of the house is named. */
const rivals: Make<'rivals'> = (kit) => {
  const { system } = stubs.rivals(kit);
  return {
    system: {
      ...system,
      hear(f, c) {
        const headless = f.kind === 'person.died' ? Object.values(c.mine.powers).filter((w) => w.head !== null && f.who.includes(w.head)) : [], out = system.hear(f, c);
        return { ...out, dues: [...out.dues, ...headless.map((w) => ({ at: f.at + 10 * 1440, to: 'rivals' as const, what: 'named', data: w.id }))] };
      },
      due(d, c) {
        if (d.what !== 'named') return system.due(d, c);
        const w = c.mine.powers[d.data as PowerId]!, here = c.ask.court.under(w.seat, c.s), heir = here.find((who) => who.startsWith('p:next-')) ?? here[0]!;
        w.head = heir;
        return { mine: c.mine, facts: [{ kind: 'ruler.named', at: d.at, where: w.seat, by: null, who: [heir], act: null, data: { of: w.id, after: null, custom: w.custom }, charges: [], cause: [], seenBy: here }], dues: [], acts: [] };
      },
    },
  };
};

/** How often each weight from 0 to 3 occurs in Mind's table, of 384. */
const OFTEN: Record<TieKind, [Int, Int, Int, Int]> = { force: [132, 168, 60, 24], need: [4, 80, 156, 144], word: [48, 96, 96, 144], office: [84, 132, 84, 84], name: [60, 120, 108, 96] };
const minds = new Map<PersonId, Weights>();
export const weights = (who: PersonId): Weights => {
  let w = minds.get(who);
  if (!w) {
    const dice = diceOf(41), one = (kind: TieKind): Int => { let left = dice.int(0, 383, who, kind); return OFTEN[kind].findIndex((n) => (left -= n) < 0); };
    minds.set(who, (w = { tie: { force: one('force'), need: one('need'), word: one('word'), office: one('office'), name: one('name') }, first: dice.int(0, 3, who, 'first'), after: dice.pick([0, 1440, 5760, 8640], who, 'after') }));
  }
  return w;
};
const mind: Make<'mind'> = (kit) => {
  const { api, system } = stubs.mind(kit);
  return { system, api: { ...api, hold: holdWith(weights) } };
};

export const world = (watched = true): Kernel => whole(content, [], { instead: { land: make!, court, mind, rivals }, watched });
export const asItIs = (watched = true): Kernel => whole(content, [], { instead: { land: make! }, watched });
export const begun = (k: Kernel, seed: Int): State => k.begin(seed, { first: true, lastNight: [], rivals: 0 });
