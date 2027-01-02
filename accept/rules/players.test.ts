/** The players with one habit: each of them plays, by the rules, and its habit really shows. Whether a habit pays is a question for the nightly table. */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Act } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { campaign, FIXED, Look, Memory, playerCalled, stepOf, Watch, WAYS, world, type Player, type Step } from '@holds/robots';
import { copy, diceOf, whole } from '@holds/whole';

const k = whole(content), called = (ids: readonly string[]): Promise<Player[]> => Promise.all(ids.map(playerCalled)), all = await called(FIXED), able = await called(['attentive', ...WAYS, 'as-if-rome']);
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
  // Whoever is interrupted says it again, and it is the same promise.
  'one-costly-promise': (x) => new Set(x.filter((a) => a.verb === 'swear' || a.verb === 'promise').map((a) => JSON.stringify(a))).size === 1 && verbs(x).has('order'),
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

/** Plays, and says what the game refused or the rules forbid. The same acts must lead to the same world again. */
function reign(who: Player, days: number): { acts: Act[]; wrong: string[]; again: boolean } {
  const watch = new Watch(), where = world(7), wrong: string[] = [];
  const { s, acts } = campaign(k, { world: where, who, days, each(m) {
    watch.look(m);
    for (const f of m.made) if (f.kind === 'cannot' && f.by === m.s.slices.court.leader) wrong.push(`refused on day ${Math.floor(m.before / 1440)}: ${JSON.stringify(f.act)}`);
  } });
  watch.whole({ s, nth: acts.length });
  let again = k.begin(where.seed, where.setup);
  for (const act of acts) again = k.play(again, copy(act)).state;
  return { acts, wrong: [...wrong, ...watch.broken.map((b) => `${b.rule}: ${b.what}`)], again: k.hash(again) === k.hash(s) };
}
const listed = (acts: readonly Act[]): string => acts.map((a) => `${a.verb} ${a.venue} ${a.say?.aim ?? ''}`).join('\n');

describe('the players with one habit', () => {
  it('are all looked at here', () => { expect([...FIXED].sort()).toEqual(Object.keys(SHOWS).sort()); });
  it.each(all.map((p) => [p.id, p] as const))('%s plays by the rules, and it shows', (id, who) => {
    // It does twenty things a day, so that a season of it is as much as the others do in their time.
    const { acts, wrong, again } = reign(who, id === 'every-free-act' ? 90 : 200);
    expect(wrong).toEqual([]);
    expect(again).toBe(true);
    expect(SHOWS[id]?.(acts), listed(acts)).toBe(true);
  }, 60_000);
});

describe('the players who want to rise', () => {
  const seen = new Map<string, string>();
  it.each(able.map((p) => [p.id, p] as const))('%s plays by the rules, and not like the others', (id, who) => {
    const { acts, wrong, again } = reign(who, 230);
    expect(wrong).toEqual([]);
    expect(again).toBe(true);
    // Good players do the same daily work, but what they rise by must be another list each time.
    const list = listed(acts), twin = [...seen].find(([, other]) => other === list);
    expect(twin?.[0]).toBeUndefined();
    seen.set(id, list);
  }, 60_000);

  it("somebody who copies repeats a winner's acts with whoever stands in the same place here", async () => {
    const steps: Step[] = [], mem = new Memory(), dice = diceOf(0), home = mkdtempSync(path.join(tmpdir(), 'holds-'));
    campaign(k, { world: world(8), who: await playerCalled('attacks-the-weakest'), days: 200, each(m) { const x = m.v && m.played ? stepOf(new Look(m.v, dice, mem), m.played.act) : null; if (x) steps.push(x); } });
    expect(steps.length).toBeGreaterThan(5);
    expect(JSON.stringify(steps)).not.toMatch(/"[pl]:/);
    try {
      writeFileSync(path.join(home, 'winner.json'), JSON.stringify(steps));
      process.env['HOLDS_WINNER'] = path.join(home, 'winner.json');
      const { acts, wrong } = reign(await playerCalled('copycat'), 200);
      expect(wrong).toEqual([]);
      expect(acts.some((a) => a.verb === 'go' && a.say?.aim === 'take'), listed(acts)).toBe(true);
    } finally { delete process.env['HOLDS_WINNER']; rmSync(home, { recursive: true, force: true }); }
  }, 30_000);
});
