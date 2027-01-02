import type { Act, Because, Decision, Fn, Int, Make, MindApi, PersonId, Reason, ReasonKind, Stance } from '@holds/contracts';
import { act, base, goal, nothing, under, type S } from './common.ts';

/** One code for everybody. */
const MILD = 'SEI-NHCD';
const none = (): Record<Fn, Int> => ({ F: 0, S: 0, E: 0, R: 0, I: 0, T: 0, P: 0, L: 0 });
const because = (kind: ReasonKind): Because => [{ kind, weight: 1, fact: null, fn: null, line: `because.${kind}` } satisfies Reason];
const stranger = (about: PersonId): Stance =>
  ({ about, sentence: { line: 'sentence.none', from: [] }, owes: [], injuries: [], seenDoneToOthers: [], picture: { far: none(), near: none() }, pleased: {} });

/** Does what whoever they belong to says, and asks strangers to be patient. */
function decide(who: PersonId, asked: Act, s: S): Decision {
  const mine = under(who, s), theirs = under(asked.by, s), one = mine !== null && mine === theirs;
  if (one) return { by: who, about: asked, does: 'usual', asksFor: null, hides: null, because: because('order') };
  // Between two houses something is given for something, or it takes longer.
  if (asked.give.length > 0) return { by: who, about: asked, does: 'own-way', asksFor: null, hides: null, because: because('want') };
  return { by: who, about: asked, does: 'stalls', asksFor: null, hides: null, because: because('habit') };
}

/** Everybody is the same mild person: nothing hurts them, nothing delights them, and they do as they are told. */
export const mind: Make<'mind'> = () => {
  const api: MindApi = {
    drawCode: () => MILD,
    drawCircle: (_dice, n) => Array.from({ length: n }, () => MILD),
    makeCard: (who) => ({
      want: goal('stays', who.id, who.home), settlesFor: goal('stays', who.id, null), fear: goal('loses', who.id, who.home), line: goal('dies', who.id, null),
      protects: null, believesWrongly: null, elsewhere: [], ownDate: null, talksTo: [], trusts: [], caresFor: [], watches: [], rolls: { pro: 0, con: 0, silence: 0 },
      goodLeader: 0, cannotRespect: 0,
    }),
    charge: () => [],
    read(who, fact, s) {
      const about = fact.by ?? s.slices.court.leader;
      return {
        who, fact: fact.id, as: 'nothing', stance: s.slices.mind.stances[who]?.find((x) => x.about === about) ?? stranger(about),
        inner: s.slices.mind.inner[who] ?? { load: 0, started: 0, fuel: 1, sore: 0, eased: 0, mood: null }, step: 0, because: because('habit'),
      };
    },
    decide,
    /** Goes there and does it, with whatever was named. */
    fill(who, told, s, answer) {
      const here = s.slices.time.bodies[who]?.at, stands = typeof here === 'string' ? here : (here?.road[1] ?? 'l:nowhere');
      const about = told.about?.startsWith('l:') ? (told.about as `l:${string}`) : null;
      const at = told.at ?? about ?? base(stands), aim = told.aim === 'decide-yourself' ? 'hold' : told.aim;
      const go = act({ by: who, verb: 'go', venue: 'road', at, about: told.about, say: { ...told, aim, at, left: [] }, cause: answer?.about.cause ?? [] });
      return { does: [go], because: answer?.because ?? because('habit') };
    },
    own: (_who, _s, could) => (could?.[0] ? { does: could[0], because: because('want') } : null),
    hold(who, to, ties, burdens, doors, leans) {
      const margin = ties.reduce((n, t) => n + t.firm, 0) - burdens.length + leans.reduce((n, l) => n + l.weight, 0);
      return { who, to, margin, after: 0, ties, burdens, door: doors[0] ?? null, because: because('tie') };
    },
    wake: (_door, news) => ({ wake: true, tellBy: news.at, because: because('habit') }),
    when: (_who, due) => ({ says: due, because: because('habit') }),
    contact: () => 0,
    pace: () => 100,
    room: () => ({ heat: 0, closure: 0, hearing: 0 }),
    fit: () => ({ loadPerSeason: 0, neglects: 'F', frets: 'F', gap: null, says: 0 }),
    bearing: () => ({ pose: 'still', at: null, tired: 0, hands: null }),
    manner: () => ({ fn: 'S', letter: 'N', pull: null, state: 'steady', speaks: { words: [4, 12], directness: 0, asks: 0, reachesFor: ['S'], never: 'F' } }),
    nearestCode: () => null,
  };
  return {
    api,
    system: {
      owns: 'mind',
      begin(_setup, c) {
        for (const p of Object.values(c.s.slices.court.people)) if (p.code !== null && p.dead === null) c.mine.cards[p.id] = c.ask.mind.makeCard(p, c.s, c.dice);
        return nothing(c);
      },
      due: (_d, c) => nothing(c),
      hear(f, c) {
        if (f.kind === 'person.died') for (const who of f.who) delete c.mine.cards[who];
        return nothing(c);
      },
    },
  };
};
