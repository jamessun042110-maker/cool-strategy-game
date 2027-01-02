/** Whether a player really does what its one line says, for longer than a season and also when its habit is lent to somebody else. A critical reader found each of these the hard way. */
import { describe, expect, it } from 'vitest';
import type { Act, Form, Line, PersonId, PlaceId, View } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { Acquaintance, both, campaign, inTurn, leaderOf, Look, Memory, playerCalled, plays, tend, world, type Moment, type Player } from '@holds/robots';
import { diceOf, whole } from '@holds/whole';

const k = whole(content, [], { silent: true }), YEAR = 360;
const reign = async (who: string | Player, days: number, seed = 2, each: (m: Moment) => void = () => undefined): Promise<{ act: Act; day: number }[]> => {
  const { acts, at } = campaign(k, { world: world(seed), who: typeof who === 'string' ? await playerCalled(who) : who, days, each });
  return acts.map((act, i) => ({ act, day: Math.floor(at[i]! / 1440) }));
};
const many = (all: { act: Act }[], fits: (a: Act) => boolean): number => all.filter((x) => fits(x.act)).length;
/** The first moment at which nobody sits with the leader, so that they can also ride. */
const view = (): View => {
  let s = k.begin(2, world(2).setup), v = k.view(s, leaderOf(s));
  for (let n = 0; n < 40 && !v.can.some((f) => f.verb === 'go'); n++) { s = k.play(s, { by: v.me.id, verb: 'wait', to: [], venue: 'hall', at: v.can.find((f) => f.verb === 'wait')!.at, before: [], about: null, say: null, give: [], want: [], until: null }).state; v = k.view(s, leaderOf(s)); }
  return v;
};

describe('a lent habit', () => {
  it('leaves the other one half of the turns, even if it always has something to do', async () => {
    const orders = (a: Act): boolean => a.verb === 'order', days = YEAR / 2, alone = many(await reign('attentive', days), orders);
    const round = await reign('attentive+rides-a-round', days), free = await reign('attentive+every-free-act', days);
    expect(many(round, orders)).toBeGreaterThan(alone / 4);
    expect(many(round, (a) => a.verb === 'go')).toBeGreaterThan(10);
    expect(many(free, (a) => a.verb === 'order' && a.say?.aim !== undefined)).toBeGreaterThan(alone / 4);
  }, 60_000);
  it('remembers for itself', () => {
    const heard: string[] = [], one = plays('one', '', (l) => { heard.push(l.mem.notes.get('plan') ?? '-'); l.mem.notes.set('plan', 'mine'); return null; });
    const pair = plays('pair', '', both((l) => { heard.push(l.mem.notes.get('plan') ?? '-'); l.mem.notes.set('plan', 'theirs'); return null; }, one.habit!));
    const player = pair.make(), v = view();
    player.choose(v, diceOf(1));
    heard.length = 0;
    player.choose(v, diceOf(1));
    expect(heard.sort()).toEqual(['mine', 'theirs']);
  });
});

describe('over the years', () => {
  it('whoever promises to keep every promise keeps nearly all of them', async () => {
    let kept = 0, broken = 0;
    await reign('keeps-every-promise', 540, 2, (m) => { for (const f of m.made) if (f.by === leaderOf(m.s)) { if (f.kind === 'vow.kept') kept++; if (f.kind === 'vow.broken') broken++; } });
    expect(kept).toBeGreaterThan(5);
    expect(broken).toBeLessThanOrEqual(kept / 5);
  }, 30_000);
  it('whoever always sends the best person goes on sending, also when somebody does not come home', async () => {
    // Not longer than a year: with the stand-in rules nobody who was sent out ever comes home, and then there is nobody left to send.
    const all = await reign('sends-the-best', YEAR), late = all.filter((x) => x.day > YEAR / 2);
    expect(many(late, (a) => a.verb === 'order')).toBeGreaterThan(1);
  }, 30_000);
  it('nobody storms a town that answers to them', async () => {
    const own: string[] = [], look = (m: Moment): void => {
      const a = m.played?.act, p = a?.say?.aim === 'take' && m.v?.places.find((x) => x.id === (a.about ?? a.at)), power = m.v?.powers.find((x) => x.head === m.v!.me.id)?.id;
      if (p && p.whose.value === power) own.push(`day ${Math.floor(m.before / 1440)}: ${p.id}`);
    };
    for (const who of ['way-conqueror', 'as-if-rome']) await reign(who, 500, 1, look);
    expect(own).toEqual([]);
  }, 60_000);
  it('whoever came to swear swears, also where an oath needs a talk', async () => {
    const shield = await playerCalled('way-shield'), face = (f: Form): boolean => f.venue !== 'letter' && (f.verb === 'swear' || f.verb === 'promise');
    const strict: Player = { ...shield, make() { const one = shield.make(); return { ...one, choose: (v, dice) => one.choose(v.scene.kind === 'meeting' ? v : { ...v, can: v.can.filter((f) => !face(f)) }, dice) }; } };
    const all = await reign(strict, 300);
    expect(many(all, (a) => a.verb === 'go')).toBeGreaterThan(2);
    // The stand-in offers no oath inside a talk, but it does offer the promise.
    expect(many(all, (a) => a.verb === 'swear' || a.verb === 'promise')).toBeGreaterThan(0);
  }, 30_000);
});

describe('a battle', () => {
  it('is led from breath to breath by whoever marched there, and a town falls now and then', async () => {
    let won = 0, slept = 0, breaths = 0;
    for (const seed of [1, 2, 3, 4]) await reign('attacks-the-weakest', 200, seed, (m) => {
      const fought = m.made.filter((f) => f.kind === 'field.breath').length;
      // Nobody who stands in the field lets two breaths go by unseen, not even on the evening before.
      if (m.v?.scene.kind === 'field') { breaths += fought; if (fought > 1) slept++; }
      won += m.made.filter((f) => f.kind === 'place.joined' && f.data.to === m.v?.powers.find((p) => p.head === m.v!.me.id)?.id).length;
    });
    expect(breaths).toBeGreaterThan(20);
    expect(slept).toBe(0);
    expect(won).toBeGreaterThan(1);
  }, 60_000);
  it('is no time for a habit of peace', async () => {
    const done = new Set<string>();
    await reign('attacks-the-weakest+every-free-act', 120, 2, (m) => { if (m.played && m.v?.scene.kind === 'field' && m.v.scene.phase === 'day') done.add(m.played.act.verb); });
    expect([...done]).toEqual(['stand']);
  }, 30_000);
  it('counts who stands on the wall as the rules do', () => {
    const v = view(), l = new Look({ ...v, bands: [] }, diceOf(1), new Memory()), p = l.others[0]!, is = (n: number, wall: number) => l.enough({ ...p, garrisoned: { ...p.whose, value: false }, households: { ...p.households!, value: n }, wall: { ...p.wall!, value: wall } } as typeof p);
    // 200 men carry 95 defenders in the open, 80 behind a bank and 58 behind stone (docs/plan/war.md, section 13).
    expect([is(190, 0), is(160, 1), is(116, 2)]).toEqual([190, 200, 197]);
  });
});

describe('one act at a time', () => {
  const act = (v: View, about: string): Act => ({ by: v.me.id, verb: 'wait', to: [], venue: 'hall', at: 'l:x', before: [], about: about as PlaceId, say: null, give: [], want: [], until: null });
  it('what cannot be done now does not stand in the way of the rest', () => {
    const v = view(), mem = new Memory(), done: string[] = [];
    for (let n = 0; n < 6; n++) { const a = inTurn(new Look({ ...v, now: v.now + n * 10 * 1440 }, diceOf(1), mem), 7, 'x', ['a', 'never', 'c'], (x) => (x === 'never' ? null : act(v, x))); done.push(String(a?.about)); }
    expect(done).toEqual(['a', 'c', 'a', 'c', 'a', 'c']);
  });
  it('whoever rides to something that waits also sees to it there', () => {
    const v = view(), at = v.places.find((p) => p.whose.value !== null && p.id !== v.at)!, who = at.holder!.value, mem = new Memory(), habit = tend(new Acquaintance());
    const base: View = { ...v, matters: [{ ...(v.matters[0] ?? { hurts: 'person', say: null }), about: who, at: at.id, nearest: who, due: { ...at.whose, value: v.now + 20 * 1440 } } as unknown as View['matters'][number]] };
    const ride = habit(new Look(base, diceOf(1), mem));
    expect([ride?.verb, ride?.at]).toEqual(['go', at.id]);
    const see: Form = { verb: 'see', at: at.id, venue: 'hall', to: [who as PersonId], about: [who], aims: [], parts: [], costs: 60, full: null, seenBy: [] };
    const there = habit(new Look({ ...base, now: v.now + 1440, at: at.id, can: [...v.can.filter((f) => f.verb === 'wait'), see] }, diceOf(1), mem));
    expect([there?.verb, there?.about]).toEqual(['see', who]);
  });
  it('nobody knows of a reason more than the words on the screen say', () => {
    const v = view(), a = new Acquaintance(), line = (key: string, because: string): Line => ({ who: 'p:steward', key, text: 'You did me harm.', fact: null, at: v.now, because: { key: because, text: 'You did me harm.' } } as unknown as Line);
    a.look(new Look({ ...v, meanwhile: [line('because.injury', 'because.injury.F8'), line('answer.usual+because.load.R7', 'because.load.R7')] }, diceOf(1), new Memory()));
    expect([[...a.of('p:steward').weak], a.of('p:steward').yes]).toEqual([['R'], 1]);
  });
});
