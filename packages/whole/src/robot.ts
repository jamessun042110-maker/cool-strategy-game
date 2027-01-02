import type { Act, Author, Dice, Form, Goal, PersonId, Ref, Sentence, View } from '@holds/contracts';

/** Fills in a form at random, the way a very careless leader would. Whatever it gives back is legal. */
export function fillIn(f: Form, me: PersonId, now: number, dice: Dice, key: string): Act {
  if (f.again) return f.again;
  const pick = <T>(from: readonly T[] | undefined, what: string): T | null => (from?.length ? dice.pick(from, key, what) : null);
  const some = <T>(from: readonly T[] | undefined, what: string, perMille = 300): T[] => (from ?? []).filter((_, i) => dice.chance(perMille, key, what, String(i)));
  const maybe = <T>(x: T | null, what: string, perMille = 300): T | null => (x !== null && dice.chance(perMille, key, what) ? x : null);
  const to = f.to.length === 0 ? [] : [...new Set([pick(f.to, 'to')!, ...some(f.to, 'also')])].slice(0, f.upTo ?? 1);
  const act: Act = { by: me, verb: f.verb, to, venue: f.venue, at: f.at, before: [], about: null, say: null, give: [], want: [], until: null };
  const about = (): Ref | null => pick(f.about, 'about');
  const aim = pick(f.aims, 'aim'), may = (p: Form['parts'][number]): boolean => f.parts.includes(p), most = f.means;
  if (aim) {
    // Whoever could go with a band goes with one.
    const chosen = some(most?.bands, 'band', 600), bands = f.verb === 'go' && chosen.length === 0 ? (most?.bands ?? []).slice(0, 1) : chosen;
    const sign = maybe(may('ifThen') ? pick(f.goals?.sign, 'sign') : null, 'if', 100);
    const stock: Sentence['means']['stock'] = {};
    if (may('means')) for (const s of ['grain', 'silver', 'hands'] as const) if ((most?.stock[s] ?? 0) > 0 && dice.chance(200, key, s)) stock[s] = dice.int(1, most!.stock[s]!, key, 'n', s);
    act.say = {
      aim, about: may('about') ? about() : null, at: null, by: maybe(may('by') ? now + dice.int(1, 60, key, 'days') * 1440 : null, 'by'),
      means: may('means') ? { stock, bands, people: some(most?.people, 'person', 150) } : { stock: {}, bands: [], people: [] },
      doNot: maybe(may('doNot') ? pick(f.nots, 'not') : null, 'do-not', 100), ifThen: sign && { sign, then: 'come-back' },
      tellMe: may('tellMe') ? pick(['when-done', 'when-changed', 'on-the-day', null] as const, 'tell') : null,
      why: maybe(may('why') ? pick(f.goals?.why, 'why') : null, 'because', 200), left: [],
    };
    if (may('about')) act.about = act.say!.about;
  } else act.about = about();
  const part = (from: Goal[] | undefined, what: string): Goal[] => {
    const g = pick(from, what);
    return g ? [g.n !== undefined && g.n > 1 ? { ...g, n: dice.int(1, g.n, key, what, 'n') } : g] : [];
  };
  if (f.verb === 'tell' && f.goals?.claim?.length && (act.about === null || dice.chance(500, key, 'claims'))) act.claims = pick(f.goals.claim, 'claim')!;
  act.give = part(f.goals?.give, 'give');
  act.want = part(f.goals?.want, 'want');
  if (f.untils?.length) act.until = maybe(pick(f.untils, 'until'), 'some-day', 800);
  return act;
}

/** Plays anything legal, and waits often enough for the years to go by. */
export const anything: Author = {
  name: 'anything',
  choose(v, dice) {
    const key = String(v.now), open = v.can.filter((f) => !f.blocked), waits = open.filter((f) => f.verb === 'wait');
    // One roll a minute is not enough: several acts may begin in the same minute, so what has been said by then is part of the key.
    const said = `${key}/${v.meanwhile.length}/${v.meanwhile.at(-1)?.fact ?? ''}/${v.can.length}`;
    const verbs = [...new Set(open.map((f) => f.verb))];
    const verb = waits.length > 0 && dice.chance(500, 'robot', said, 'wait') ? 'wait' : dice.pick(verbs, 'robot', said, 'verb');
    return fillIn(dice.pick(open.filter((f) => f.verb === verb), 'robot', said, 'form'), v.me.id, v.now, dice, `robot/${said}`);
  },
};
export type { View };
