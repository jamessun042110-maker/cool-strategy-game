/** What six reviewers did to the customs that should not have been possible. Every case here was a fault once. */
import { describe, expect, it } from 'vitest';
import type { Act, Fact, FactId, PersonId } from '@holds/contracts';
import { decide } from '../../src/person/decide.ts';
import { DAY, goal, say, YOU } from '../world.ts';
import { ANN, BO, FERRY, guard, HOUR, Village, words, YEAR } from './village.ts';

const CY: PersonId = 'p:cy', VOICE: PersonId = 'p:voice', STONES = 'l:ferry/stones' as const, DOOR = 'l:ferry/door' as const;
const people = (w: Village, ...ids: PersonId[]): Village => { for (const x of ids) w.lives(x); return w; };
const plot = (w: Village): Fact => { const f = w.fact('said', { claims: null }, { by: ANN, who: [BO], charges: [{ fn: 'F', size: 2, sign: -1, mode: 'pressed', on: [YOU], harm: true }] }); w.keeps(ANN, f, 4, 'purpose'); return f; };

describe('a broken custom', () => {
  it('leaves an injury with everybody, whatever their nature', () => {
    for (const type of ['ILE', 'SEI', 'ESE', 'LII', 'EIE', 'LSI', 'SLE', 'IEI', 'SEE', 'ILI', 'LIE', 'ESI', 'LSE', 'EII', 'IEE', 'SLI']) {
      const w = new Village('even-hands');
      w.lives(ANN, `${type}-CNDH`);
      w.gives(ANN);
      w.now += DAY;
      w.gives(ANN);
      expect(w.wounds(ANN), type).toEqual([w.signs('custom.even-hands.broken')[0]!.id]);
    }
  });
  it('is the reason they give, and is counted once', () => {
    const w = people(new Village('third-no'), ANN);
    w.s.slices.mind.cards[ANN]!.fear = goal('is-asked', ANN);
    const no = w.fact('said', null as never, { by: YOU, who: [ANN] }), sign = w.fact('sign', { line: 'custom.third-no.broken' }, { by: YOU, who: [ANN], cause: [no.id] });
    w.hurts(ANN, YOU, 3);
    w.s.slices.mind.stances[ANN]![0]!.injuries = [{ fact: sign.id, repairedBy: null }];
    const { because } = decide(w.kit, ANN, w.act('ask', [ANN], guard), w.s);
    expect(because.filter((r) => r.line === 'custom.third-no.broken')).toHaveLength(1);
  });
  it('is nothing the dead can do', () => {
    const w = people(new Village('eaten-here'), ANN, BO);
    plot(w);
    w.sits(ANN);
    w.now += DAY;
    w.asks(ANN, { about: ANN, before: [BO] });
    w.s.slices.court.people[YOU]!.dead = w.now;
    w.pass(2);
    expect(w.signs('custom.eaten-here.broken')).toEqual([]);
  });
});

describe('the answers', () => {
  it('stay their own if nobody has asked just now: what somebody would still say is no asking', () => {
    for (const id of ['third-no', 'night-between']) {
      const w = people(new Village(id), ANN), d = decide(w.kit, ANN, w.act('offer', [ANN], { ...guard, cause: [w.fact('league.made', null as never).id] }), w.s);
      expect(d.because[0].line, id).not.toBe(`custom.${id}.told`);
    }
  });
  it('count a trifle beside it, and other words for it, as the same thing, and another place as another', () => {
    const boat = 'l:ferry/boat' as const, w = people(new Village('third-no'), ANN);
    w.s.slices.mind.cards[ANN]!.line = goal('is-asked', ANN);
    for (let i = 0; i < 3; i++) { w.asks(ANN, { want: [goal('gets', YOU, boat)] }); w.now += 4 * HOUR; }
    const heard = w.signs('custom.third-no.broken').length;
    w.asks(ANN, { want: [goal('gets', YOU, 's:grain', 1), goal('gets', YOU, boat)] });
    expect([heard, w.signs('custom.third-no.broken').length]).toEqual([0, 1]);
    expect(words(w.asks(ANN, { say: say('bring', 's:grain', { at: 'l:hill' }) }))).toBe('refuses custom.third-no.told');
    w.now += 4 * HOUR;
    w.asks(ANN, { say: say('bring', 's:grain', { at: 'l:hill' }) });
    w.now += 4 * HOUR;
    expect(words(w.asks(ANN, { say: say('bring', 's:grain', { at: 'l:mill' }) }))).toBe('refuses custom.third-no.told');
  });
  it('one plain no under siege is not the third', () => {
    const w = people(new Village('third-no'), ANN);
    w.s.slices.mind.cards[ANN]!.line = goal('is-asked', ANN);
    w.s.slices.war.sieges.push({ at: FERRY, by: 'w:you', since: 0, halfRations: false, offer: null });
    expect(words(w.asks(ANN, guard))).toContain('because.line');
    w.s.slices.war.sieges = [];
    w.now += 5 * DAY;
    expect(words(w.asks(ANN, guard))).toBe('refuses custom.third-no.told');
    expect(w.signs('custom.third-no.broken')).toEqual([]);
  });
  const evening = (): Village => { const w = people(new Village('night-between'), ANN, BO); w.now = 10 * DAY + 19 * HOUR; return w; };
  it('of the next morning come only if nothing has settled it', () => {
    for (const [how, more] of [['ordered', { ...guard }], ['late', { say: say('guard', FERRY, { by: 10 * DAY + 22 * HOUR }) }], ['trifle', { want: [goal('gets', YOU, 's:grain', 300)] }]] as [string, Partial<Act>][]) {
      const w = evening();
      expect(w.asks(ANN, more).because[0].line).toBe('custom.night-between.told');
      w.now += HOUR;
      if (how === 'ordered') w.asks(ANN, { ...guard, verb: 'order' });
      if (how === 'trifle') w.asks(ANN, { want: [goal('gets', YOU, 's:grain', 1)] });
      const before = w.answered.length;
      w.pass(1);
      expect(w.answered.length - before, how).toBe(how === 'trifle' ? 1 : 0);
    }
  });
  it('of the next morning give nobody a post that somebody else has by now', () => {
    const w = evening(), post = w.post('tollmaster', null);
    w.asks(ANN, { verb: 'appoint', about: post });
    Object.assign(w.s.slices.court.posts[post]!, { who: BO, since: w.now + HOUR });
    w.pass(1);
    expect(w.answered).toHaveLength(1);
  });
  it('are not pressed out of anybody by asking again after a real answer', () => {
    const w = evening();
    w.asks(ANN, guard);
    w.asks(ANN, guard);
    expect(w.signs('custom.night-between.broken')).toHaveLength(1);
    w.now += DAY;
    w.asks(ANN, guard);
    w.pass(1);
    w.now += HOUR;
    w.asks(ANN, guard);
    expect(w.signs('custom.night-between.broken')).toHaveLength(1);
  });
});

describe('what is owed', () => {
  const owing = (): Village => { const w = people(new Village('even-hands'), ANN, BO); w.gives(ANN); expect(w.owes(ANN)).toHaveLength(1); w.now += 3 * DAY; return w; };
  const broken = (w: Village): number => w.signs('custom.even-hands.broken').length;
  it('is nothing for what they asked for, were promised, sold, or were given by a judge', () => {
    const want = goal('gets', ANN, 's:grain', 200);
    const before: Record<string, (w: Village) => Fact> = {
      asked: (w) => w.does('ask', [YOU], { by: ANN, want: [want] }, 'asked'),
      promised: (w) => w.fact('vow.made', { vow: 'v:1' } as never, { by: YOU, who: [ANN], act: w.act('promise', [ANN], { give: [want] }) }),
      sold: (w) => w.fact('answered', { does: 'own-way', asksFor: null }, { by: ANN, who: [YOU], act: w.act('offer', [ANN], { give: [want], ...guard }) }),
      judged: (w) => w.fact('judged', null as never, { by: BO, who: [YOU], act: w.act('judge', [YOU], { by: BO, want: [want] }) }),
    };
    for (const how in before) {
      const w = owing();
      before[how]!(w);
      w.now += HOUR;
      w.gives(ANN);
      expect(broken(w), how).toBe(0);
      expect(w.owes(ANN), how).toHaveLength(1);
      w.now += HOUR;
      w.gives(ANN);
      expect(broken(w), `${how}, and one more`).toBe(1);
    }
  });
  it('comes back out of their own store, and only their part of it', () => {
    const w = owing();
    w.place('l:hill', { holder: ANN });
    w.tell(w.does('share', [ANN, BO], { give: [goal('gets', ANN, 's:grain', 200), goal('gets', BO, 's:grain', 300)] }, 'shared'));
    expect(w.acts).toMatchObject([{ by: ANN, at: 'l:hill', venue: 'letter', give: [{ who: YOU, n: 200 }] }]);
    expect(w.owes(BO)).toHaveLength(1);
  });
  it('is not paid by offering another present, and a present that is refused mends nothing', () => {
    for (const type of ['SEI', 'SLE', 'LIE', 'SEE']) {
      const w = new Village('even-hands');
      w.lives(ANN, `${type}-CNDH`);
      w.gives(ANN);
      const wound = w.hurts(ANN, YOU, 3);
      w.now += DAY;
      expect(words(w.asks(ANN, { verb: 'offer', give: [goal('gets', ANN, 's:grain', 200)] })), type).toBe('refuses custom.even-hands.told');
      expect(w.owes(ANN), type).toHaveLength(1);
      w.gives(ANN);
      expect(w.wounds(ANN), type).toContain(wound.id);
    }
  });
  it('is not what comes back to them', () => {
    const w = owing(), mine = w.does('share', [BO], { by: ANN, give: [goal('gets', BO, 's:grain', 200)] }, 'shared');
    w.tell(mine);
    w.tell(w.does('share', [ANN], { by: BO, give: [goal('gets', ANN, 's:grain', 200)], cause: [mine.id] }, 'shared'));
    expect(w.owes(ANN, BO)).toEqual([]);
  });
  it('buys one call to war, and not every one of that season', () => {
    const w = owing(), call = w.act('call', [ANN], { say: say('hold', FERRY) }), f = w.fact('war.called', null as never, { by: YOU, who: [ANN], act: call, seenBy: [YOU, ANN] });
    w.tell(f);
    expect(w.owes(ANN)).toHaveLength(1);
    w.now += DAY;
    expect(w.owes(ANN)).toEqual([]);
  });
  it('is gone with the old name on that very day, also for whoever keeps both customs', () => {
    const w = people(new Village('even-hands', 'seven-names'), ANN);
    Object.assign(w.s.slices.court.people[ANN]!, { born: -34 * YEAR + 20 * DAY });
    w.now = 350 * DAY;
    w.gives(ANN);
    w.now = 361 * DAY;
    w.gives(ANN);
    expect(broken(w)).toBe(0);
    expect(w.owes(ANN)).toHaveLength(1);
  });
});

describe('a question', () => {
  const eaten = (): Village => { const w = people(new Village('eaten-here'), ANN, BO); w.sits(ANN); w.now += 10 * DAY; return w; };
  const broken = (w: Village): number => { w.pass(1); return w.signs('custom.eaten-here.broken').length; };
  it('before others hurts, also if you ask alone afterwards or are gone in the morning, and once a day at most', () => {
    for (const how of ['alone', 'gone', 'often'] as const) {
      const w = eaten(), f = plot(w);
      for (let i = 0; i < (how === 'often' ? 3 : 1); i++) { w.asks(ANN, { about: ANN, before: [BO] }); w.now += 5; }
      if (how === 'alone') { w.asks(ANN, { venue: 'table', about: ANN }); w.news(YOU, f, ANN, 'told'); }
      if (how === 'gone') w.body(YOU, 'l:hill');
      expect(broken(w), how).toBe(1);
    }
  });
  it('in a letter that nobody else reads does not', () => {
    const w = eaten();
    plot(w);
    w.asks(ANN, { venue: 'letter', about: ANN });
    expect(broken(w)).toBe(0);
  });
  it('to a ruler brings out what their council has planned, alone, and hurts before others', () => {
    for (const before of [[], [BO]]) {
      const w = eaten();
      w.s.slices.rivals.powers['w:hill'] = { id: 'w:hill', name: 'power.hill', people: 'n:river', head: ANN, claims: [] } as never;
      w.s.slices.rivals.plans['w:hill'] = [say('take', FERRY)];
      w.asks(ANN, { venue: 'table', about: ANN, before });
      expect(w.acts.filter((a) => a.claims).map((a) => a.claims)).toEqual(before.length > 0 ? [] : [{ that: 'gets', who: ANN, what: FERRY }]);
      expect(broken(w)).toBe(before.length);
    }
  });
});

describe('the stones', () => {
  const morning = (): Village => { const w = people(new Village('wash-stones'), ANN, CY); w.lives(BO, 'SLE-CNDH'); w.now = 20 * DAY + 8 * HOUR; return w; };
  const secret = (w: Village, who = ANN): Fact => { const f = w.fact('store.short', { sacks: 30 }, { by: CY, charges: [{ fn: 'S', size: 1, sign: -1, mode: 'pressed', on: [], harm: true }] }); w.keeps(who, f, 3); return f; };
  const listen = (w: Village, yes = true): void => { Object.assign(w.s.slices.mind.cards[BO]!, yes ? { want: goal('learns', YOU, STONES), line: w.s.slices.mind.cards[CY]!.line } : { line: goal('learns', YOU, STONES) }); expect(w.asks(BO, { verb: 'order', say: say('find-out', STONES) }).does).toBe(yes ? 'own-way' : 'refuses'); };
  const said = (w: Village, days: number): PersonId[] => { w.acts.splice(0); w.pass(days); return w.acts.filter((a) => a.at === STONES).map((a) => a.by); };
  it('have an ear only if somebody has agreed to be one, and nothing else to do', () => {
    const w = morning();
    secret(w);
    listen(w, false);
    expect(said(w, 3)).toEqual([]);
    listen(w);
    expect(said(w, 1)).toEqual([ANN]);
    w.s.slices.time.bodies[BO]!.doing = { act: w.act('go', [], { by: BO, say: say('build', FERRY) }), began: w.now, ends: w.now + DAY };
    expect(said(w, 1)).toEqual([]);
    w.body(BO, 'l:hill');
    expect(said(w, 1)).toEqual([]);
    w.body(BO);
    expect(said(w, 1), 'and after a morning away they are back').toEqual([ANN]);
    w.tell(w.fact('post.given', { post: 'j:tollmaster@ferry', faceToFace: true }, { by: YOU, who: [BO] }));
    expect(said(w, 3)).toEqual([]);
  });
  it('say a thing once if the order comes twice, and still talk after a month', () => {
    const w = morning();
    listen(w);
    w.now += HOUR;
    listen(w);
    w.pass(40);
    secret(w);
    expect(said(w, 1)).toEqual([ANN]);
  });
  it('are nothing to a stranger who happens to be there', () => {
    const w = morning();
    w.s.slices.court.people[ANN]!.people = 'n:salt';
    secret(w);
    listen(w);
    expect(said(w, 3)).toEqual([]);
  });
  const told = (w: Village): { f: Fact; answer: Fact } => { const f = secret(w); w.asks(ANN, { at: STONES, venue: 'road', about: FERRY }); const answer = w.s.facts[w.s.about[ANN]!.findLast((id) => w.s.facts[id]!.kind === 'answered')!]!; w.news(YOU, f, ANN, 'told'); w.now += 5 * DAY; return { f, answer }; };
  const uses = (w: Village, verb: Act['verb'], to: PersonId, more: Partial<Act>): Fact => w.tell(w.does(verb, [to], { before: to === ANN ? [] : [ANN], ...more }, verb === 'tell' ? 'said' : 'order.given'));
  it('are named by naming whoever spoke, also if you have it from two, and by giving their answer as the reason', () => {
    for (const how of ['named', 'reason'] as const) {
      const w = morning(), { f, answer } = told(w);
      w.news(YOU, f, CY, 'told');
      if (how === 'named') uses(w, 'tell', BO, { about: answer.id }); else uses(w, 'order', BO, { say: say('guard', FERRY, { why: answer.id }) });
      expect(w.signs('custom.wash-stones.broken'), how).toHaveLength(1);
    }
  });
  it('are hurt once by one thing, and not if you say it to them alone', () => {
    const w = morning(), { f, answer } = told(w);
    uses(w, 'tell', ANN, { about: answer.id });
    uses(w, 'order', ANN, { say: say('guard', FERRY, { why: f.id }) });
    expect(w.signs('custom.wash-stones.broken')).toEqual([]);
    for (let i = 0; i < 4; i++) { uses(w, 'order', BO, { say: say('guard', FERRY, { why: f.id }) }); w.now += 10; }
    expect(w.signs('custom.wash-stones.broken')).toHaveLength(1);
  });
  it('go by the day on which you said it, and not by the day on which they hear of it', () => {
    const w = morning(), { answer } = told(w);
    w.now += 20 * DAY;
    const f = w.does('tell', [BO], { about: answer.id }, 'said');
    w.now += 6 * DAY;
    w.news(ANN, f, BO, 'told');
    expect(w.signs('custom.wash-stones.broken')).toHaveLength(1);
  });
});

describe('the door', () => {
  const hurt = (): Village => { const w = people(new Village('day-in-the-door'), ANN, BO); w.hurts(ANN, YOU, 3); w.now = 20 * DAY; return w; };
  const watch = (w: Village, hour: number, more: Partial<Act> = {}): void => {
    w.now = Math.floor(w.now / DAY) * DAY + hour * HOUR;
    w.body(YOU, DOOR);
    w.tell(w.fact('waited', null, { act: w.act('see', [], { at: DOOR, about: ANN, ...more }), seenBy: [YOU, ANN, BO] }));
  };
  const until = (w: Village, hour: number): void => { const to = Math.floor(w.now / DAY) * DAY + hour * HOUR; while (w.now < to) { w.pass(1); w.now = to; } };
  /** Whether a day there has mended it, and whether it has made it worse. */
  const day = (w: Village, before: number): [boolean, number] => { until(w, 18); return [w.wounds(ANN).length < before, w.signs('custom.day-in-the-door.broken').length]; };
  it('counts the hours, and not how often you began', () => {
    const rows: [string, (w: Village) => void, [boolean, number]][] = [
      ['one long watch', (w) => { watch(w, 6); w.s.slices.time.bodies[YOU]!.doing = { act: w.act('see', [], { at: DOOR, about: ANN }), began: w.now, ends: w.now + 7 * DAY }; }, [true, 0]],
      ['a short break', (w) => { for (const h of [6, 10.25, 14.25]) watch(w, h); }, [true, 0]],
      ['a long break', (w) => { for (const h of [6, 14]) watch(w, h); }, [false, 0]],
      ['a letter on the way', (w) => { watch(w, 6); w.tell(w.does('ask', [BO], { venue: 'letter', about: FERRY }, 'asked')); watch(w, 10); watch(w, 14); }, [true, 0]],
      ['men who were there and left', (w) => { w.s.slices.rivals.powers['w:you'] = { id: 'w:you', head: YOU } as never; watch(w, 6); w.tell(w.fact('band.left', { band: 'b:guard', of: 'w:you' } as never, { by: YOU })); watch(w, 10); watch(w, 14); }, [false, 0]],
    ];
    for (const [name, does, expected] of rows) { const w = hurt(), n = w.wounds(ANN).length; does(w); expect(day(w, n), name).toEqual(expected); }
  });
  it('is not broken towards somebody who has only heard of it', () => {
    const w = hurt(), n = w.wounds(ANN).length;
    w.now += 6 * HOUR;
    w.body(YOU, DOOR);
    const f = w.fact('waited', null, { act: w.act('see', [], { at: DOOR, about: ANN }), seenBy: [YOU, BO] });
    w.now += 3 * DAY;
    w.body(YOU);
    w.news(ANN, f, BO, 'told');
    expect(day(w, n)).toEqual([false, 0]);
  });
});

describe('the court of the dead', () => {
  const place = (voice: PersonId = VOICE): Village => {
    const w = new Village('dead-in-court');
    w.place(FERRY, { holder: YOU, voice, stock: { grain: 900, silver: 300, hands: 50 } });
    people(w, ANN, BO, VOICE, CY);
    w.now = 250 * DAY + 11 * HOUR;
    w.begin();
    return w;
  };
  const judges = (w: Village): Act[] => w.acts.filter((a) => a.verb === 'judge');
  it('is held by the eldest where the leader speaks for the place', () => {
    const w = place(YOU);
    w.hurts(ANN, YOU, 3);
    w.s.slices.court.people[CY]!.born = -80 * YEAR;
    w.pass(20);
    expect(judges(w)).toMatchObject([{ by: CY, to: [YOU] }]);
  });
  it('sends no word to a dead leader', () => {
    const w = place();
    w.hurts(ANN, YOU, 3);
    w.s.slices.court.people[YOU]!.dead = w.now;
    w.pass(20);
    expect(w.acts.filter((a) => a.verb === 'ask')).toEqual([]);
    expect(w.made).toEqual([]);
  });
  it('is not satisfied with a promise', () => {
    const w = place(), deed = w.hurts(ANN, YOU, 3);
    w.pass(20);
    const [a] = judges(w);
    w.now = 269 * DAY + 14 * HOUR;
    w.tell(w.does('judge', a!.to, { ...a! }, 'judged'));
    w.now += DAY;
    w.tell(w.fact('vow.made', { vow: 'v:1' } as never, { by: YOU, who: [ANN], act: w.act('promise', [ANN], { give: a!.want }), seenBy: [YOU, ANN] }));
    expect(w.wounds(ANN)).toContain(deed.id);
  });
});

describe('the stool and the bowl', () => {
  const night = (): { w: Village; f: Fact; said: Fact } => {
    const w = people(new Village('guest-stool'), ANN, BO);
    w.s.slices.court.seats = [BO, null, null, null, null, null, null];
    w.now = 300 * DAY + 18 * HOUR;
    const f = w.fact('store.short', { sacks: 30 }, { by: ANN, charges: [{ fn: 'S', size: 1, sign: -1, mode: 'pressed', on: [], harm: true }] }), said = w.tell(w.does('tell', [YOU], { by: ANN, venue: 'table', about: f.id }));
    w.now += DAY;
    return { w, f, said };
  };
  const broken = (w: Village): number => w.signs('custom.guest-stool.broken').length;
  it('protects whoever sat there from what others do on your word, and lets them go if they ask', () => {
    const { w, f } = night(), order = w.does('order', [BO], { say: say('take', ANN, { why: f.id }) }, 'order.given');
    w.tell(w.fact('person.taken', { who: ANN, by: BO } as never, { by: BO, who: [ANN], cause: [order.id], charges: [{ fn: 'F', size: 3, sign: -1, mode: 'pressed', on: [ANN], harm: true }], act: w.act('go', [ANN], { by: BO }), seenBy: [ANN, BO] }));
    expect(broken(w)).toBe(1);
    const asked = night();
    asked.w.tell(asked.w.fact('post.taken', { post: 'j:tollmaster@ferry' } as never, { by: YOU, who: [ANN], charges: [{ fn: 'S', size: 1, sign: 1, mode: 'gave', on: [ANN] }], seenBy: [YOU, ANN] }));
    expect(broken(asked.w)).toBe(0);
  });
  it('knows a thing that was said on another evening from one that was said there', () => {
    const { w } = night(), later = w.fact('store.short', { sacks: 40 }, { by: ANN });
    w.tell(w.does('tell', [YOU], { by: ANN, venue: 'table', about: later.id }));
    w.tell(w.does('judge', [ANN], { about: later.id, want: [goal('pays', ANN)] }, 'judged'));
    expect(broken(w)).toBe(0);
  });
  it('one who stands there waits once, whatever they have brought', () => {
    const w = people(new Village('bearers-bowl'), ANN);
    w.s.slices.court.seats = [ANN, null, null, null, null, null, null];
    for (const size of [1, 2, 3] as const) w.keeps(ANN, w.bad(ANN, size), 1);
    w.begin().pass(7);
    expect(w.dues.filter((x) => (x.data as { what?: string } | null)?.what === 'stands').length + w.acts.filter((a) => a.verb === 'tell').length).toBeGreaterThan(0);
    expect(w.signs('custom.bearers-bowl.told').every((f) => f.who.includes(ANN))).toBe(true);
    const all = w.acts.filter((a) => a.verb === 'tell').map((a) => a.about);
    expect(new Set(all).size).toBe(all.length);
  });
  it('one who brings only the worst says it, and does not stand there with nothing', () => {
    const w = people(new Village('bearers-bowl'), ANN), f = w.bad(ANN, 3);
    w.s.slices.court.seats = [ANN, null, null, null, null, null, null];
    w.keeps(ANN, f, 1);
    w.begin().pass(8);
    expect(w.acts.filter((a) => a.verb === 'tell').map((a) => a.about)).toEqual([f.id]);
    expect(w.signs('custom.bearers-bowl.broken')).toEqual([]);
  });
});
