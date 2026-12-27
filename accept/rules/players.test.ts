/** The players with one habit: each of them plays, by the rules, and its habit really shows. Whether a habit pays is a question for the nightly table. */
import { describe, expect, it } from 'vitest';
import type { Act } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { campaign, players, Watch, world } from '@holds/robots';
import { copy, whole } from '@holds/whole';

const k = whole(content), all = (await players()).filter((p) => p.id !== 'monkey');
const verbs = (acts: readonly Act[]): Set<string> => new Set(acts.map((a) => a.verb));
const some = (acts: readonly Act[], fits: (a: Act) => boolean): boolean => acts.some(fits);
/** What somebody reading the acts without knowing the player should notice. */
const SHOWS: Record<string, (acts: readonly Act[]) => boolean> = {
  'idle': (x) => [...verbs(x)].every((v) => v === 'wait'),
  'starts-nothing': (x) => !some(x, (a) => ['order', 'call', 'go', 'tell', 'swear', 'promise', 'threaten', 'offer', 'show'].includes(a.verb)),
  'waits-until-asked': (x) => verbs(x).has('promise') && !some(x, (a) => ['order', 'call', 'go', 'tell'].includes(a.verb)),
  'sends-the-best': (x) => verbs(x).has('order') && !some(x, (a) => a.verb === 'go' && a.say !== null),
  'goes-in-person': (x) => verbs(x).has('go') && !verbs(x).has('order'),
  'briefs-in-full': (x) => x.filter((a) => a.verb === 'order').every((a) => a.say?.tellMe) && some(x, (a) => !!a.say?.why && !!a.say.doNot && !!a.say.ifThen),
  'attacks-the-weakest': (x) => some(x, (a) => a.say?.aim === 'take'),
  'one-kindness-early': (x) => new Set(x.filter((a) => a.verb === 'share').flatMap((a) => a.to)).size >= 3,
  'keeps-every-promise': (x) => verbs(x).has('promise') && verbs(x).has('share'),
  'one-costly-promise': (x) => x.filter((a) => a.verb === 'swear' || a.verb === 'promise').length === 1 && verbs(x).has('order'),
  'burns-one-town': (x) => some(x, (a) => a.say?.aim === 'burn' || a.say?.aim === 'raid') && verbs(x).has('threaten'),
  'holds-by-garrison': (x) => some(x, (a) => (a.verb === 'order' || a.verb === 'call') && a.say?.aim === 'hold'),
  'spreads-its-ties': (x) => new Set(x.filter((a) => a.verb !== 'see' && a.verb !== 'ask' && a.verb !== 'wait').map((a) => `${a.verb} ${a.say?.aim ?? ''}`)).size >= 3,
  'hoards-grain': (x) => some(x, (a) => a.say?.aim === 'collect') && !verbs(x).has('share'),
  'follows-the-table': (x) => verbs(x).has('show'),
  'asks-alone': (x) => x.filter((a) => a.verb === 'see').every((a) => a.to.length <= 1) && x.filter((a) => a.verb === 'ask').length > 40,
  'invites-everybody': (x) => some(x, (a) => a.verb === 'see' && a.to.length >= 3),
  'same-letter': (x) => new Set(x.filter((a) => a.venue === 'letter').flatMap((a) => a.to)).size >= 3,
  'rides-a-round': (x) => new Set(x.filter((a) => a.verb === 'go').map((a) => a.at)).size >= 4,
  'tells-every-rival': (x) => verbs(x).has('tell') || verbs(x).has('threaten'),
  'every-free-act': (x) => verbs(x).size >= 6,
  'rides-to-the-first': (x) => !verbs(x).has('order') && !verbs(x).has('call'),
  'swears-to-neighbours': (x) => verbs(x).has('swear') && verbs(x).has('go'),
  'digs-in': (x) => some(x, (a) => a.say?.aim === 'take') && !verbs(x).has('loose'),
};

describe('the players with one habit', () => {
  it('are all looked at here', () => { expect(all.map((p) => p.id).sort()).toEqual(Object.keys(SHOWS).sort()); });
  it.each(all.map((p) => [p.id, p] as const))('%s plays by the rules, and it shows', (id, who) => {
    const watch = new Watch(), where = world(7), refused: string[] = [];
    const { s, acts } = campaign(k, { world: where, who, days: 200, each(m) {
      watch.look(m);
      for (const f of m.made) if (f.kind === 'cannot' && f.by === m.s.slices.court.leader) refused.push(`day ${Math.floor(m.before / 1440)}: ${JSON.stringify(f.act)}`);
    } });
    watch.whole({ s, nth: acts.length });
    expect(watch.broken).toEqual([]);
    expect(refused).toEqual([]);
    expect(SHOWS[id]?.(acts), acts.map((a) => `${a.verb} ${a.venue} ${a.say?.aim ?? ''}`).join('\n')).toBe(true);
    let again = k.begin(where.seed, where.setup);
    for (const act of acts) again = k.play(again, copy(act)).state;
    expect(k.hash(again)).toBe(k.hash(s));
  }, 60_000);
});
