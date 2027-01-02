/** What is said, asked, promised and given, and who learns of it when. */
import { describe, expect, it } from 'vitest';
import type { Fact, FactKind, FactOf, PersonId, VowId } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { whole } from '@holds/whole';
import { answering, DAY, placeOf, PLAINLY, Reign, SEAT, stubbed, YEAR, YOU } from './play.ts';

const of = <K extends FactKind>(facts: readonly Fact[], kind: K): FactOf<K>[] => facts.filter((f): f is FactOf<K> => f.kind === kind);
const FAR: PersonId = 'p:holder-thin-acre', yes = answering(() => 'as-you-would'), no = answering((_w, a) => (a.verb === 'order' ? null : 'refuses'));

describe('a letter', () => {
  it('takes as long as a rider, and the answer as long again', () => {
    const r = new Reign(stubbed({ mind: yes }), 1), sent = r.now;
    r.do('ask', { to: [FAR], venue: 'letter', about: 'l:thin-acre' });
    const facts = r.until(sent + 3 * DAY), asked = of(facts, 'asked').find((f) => f.by === YOU)!, answered = of(facts, 'answered').find((f) => f.by === FAR)!;
    const way = asked.at - sent;
    expect(way).toBeGreaterThan(60);
    expect(asked.seenBy).toEqual([FAR]);
    expect(answered.at).toBe(asked.at);
    // It is brought to the door, and from there to the leader.
    const door = r.s.slices.court.doorkeeper!, heard = r.knows(door, answered.id)!;
    expect(heard).toMatchObject({ from: FAR, how: 'told', at: asked.at + way });
    expect(r.knows(YOU, answered.id)!.from).toBe(door);
  });
  it('goes with the same rider as another to the same place, and the fifth place has to wait', () => {
    const r = new Reign(stubbed(), 1), riders = (): number => r.view.riders.free;
    expect(riders()).toBe(4);
    r.do('ask', { to: [FAR], venue: 'letter', about: 'l:thin-acre' });
    r.do('tell', { to: [FAR], venue: 'letter', claims: { that: 'comes', who: YOU, what: SEAT } });
    expect(riders()).toBe(3);
    for (const who of ['p:holder-cold-kitchen', 'p:holder-long-marsh', 'p:holder-red-ford'] as const) r.do('ask', { to: [who], venue: 'letter', about: 'l:thin-acre' });
    expect(riders()).toBe(0);
    // One more to a place where a rider is just leaving for goes along. Any other has to wait.
    const open = r.form('ask', (f) => f.venue === 'letter' && !f.blocked), form = r.form('ask', (f) => f.venue === 'letter' && f.blocked !== undefined);
    expect(open.to).toContain(FAR);
    expect(form.to).not.toContain(FAR);
    expect(form.blocked).toMatchObject({ key: 'blocked.no-rider', at: r.view.riders.back[0] });
  });
});

describe('a post', () => {
  const post = (r: Reign): `j:${string}` => Object.values(r.s.slices.court.posts).find((p) => p.of === 'w:you' && p.who === null)!.id;
  it('belongs to somebody once they have said yes, and there and then if you stand before them', () => {
    const r = new Reign(stubbed({ mind: yes }), 1), id = post(r), facts = r.do('appoint', { to: ['p:child-lower'], about: id }, () => true);
    const given = of(facts, 'post.given');
    expect(given).toHaveLength(1);
    expect(given[0]).toMatchObject({ who: ['p:child-lower'], data: { post: id, faceToFace: true } });
    expect(given[0]!.because).toBeDefined();
    expect(r.s.slices.court.posts[id]).toMatchObject({ who: 'p:child-lower', givenBy: YOU, unpaid: 0 });
    expect(r.s.slices.court.posts[id]!.handedOver).toBe(r.s.slices.court.posts[id]!.since);
  });
  it('stays empty after a no', () => {
    const r = new Reign(stubbed({ mind: no }), 1), id = post(r), facts = r.do('appoint', { to: ['p:healer'], about: id });
    expect(of(facts, 'post.given')).toEqual([]);
    expect(of(facts, 'answered')[0]).toMatchObject({ by: 'p:healer', data: { does: 'refuses' } });
    expect(r.s.slices.court.posts[id]!.who).toBeNull();
  });
  it('is given by letter only when the answer is back, and then nobody has handed it over', () => {
    const r = new Reign(stubbed({ mind: yes }), 1), id = post(r), from = r.now;
    r.do('appoint', { to: [FAR], venue: 'letter', about: id });
    const facts = r.until(from + 4 * DAY), answered = of(facts, 'answered').find((f) => f.act?.verb === 'appoint')!, given = of(facts, 'post.given')[0]!;
    expect(given.at - answered.at).toBe(answered.at - from);
    expect(given.data).toEqual({ post: id, faceToFace: false });
    expect(r.s.slices.court.posts[id]).toMatchObject({ who: FAR, handedOver: null });
  });
  it('ends with whoever had it, and the door is never empty', () => {
    const r = new Reign(stubbed(), 1), door = r.s.slices.court.doorkeeper!;
    const facts = r.do('dismiss', { to: [door] });
    expect(of(facts, 'post.taken')[0]).toMatchObject({ who: [door], data: { judged: null } });
    expect(r.s.slices.court.posts[`j:doorkeeper@${SEAT}`]!.who).toBeNull();
    expect(r.s.slices.court.doorkeeper).not.toBeNull();
    expect(placeOf(r.s.slices.court.doorkeeper!, r.s)).toBe(SEAT);
  });
});

describe('a word', () => {
  const vow = (r: Reign, id: VowId) => r.s.slices.court.vows[id]!;
  it('is kept when it has been done, before its day', () => {
    const r = new Reign(stubbed(), 1), by = r.now + 9 * DAY, to = 'p:steward';
    const made = of(r.do('promise', { to: [to], give: [{ that: 'comes', who: YOU, what: 'l:thin-acre' }], say: say(by) }), 'vow.made')[0]!;
    expect(vow(r, made.data.vow)).toMatchObject({ kind: 'promise', state: 'open', due: by });
    const facts = [...r.do('go', { at: 'l:thin-acre' }, (f) => f.aims.length === 0), ...r.until(r.now + 2 * DAY)], kept = of(facts, 'vow.kept').find((f) => f.data.vow === made.data.vow)!;
    expect(kept.at).toBeLessThan(by);
    expect(kept.charges).toContainEqual({ fn: 'R', size: 1, sign: 1, mode: 'gave', on: [to] });
    expect(kept.cause).toContain(made.id);
  });
  it('is broken when its day has passed, and whoever waited for it knows', () => {
    const r = new Reign(stubbed(), 1), by = r.now + 3 * DAY, to = 'p:steward';
    const made = of(r.do('promise', { to: [to], give: [{ that: 'gets', who: to, what: 's:silver', n: 5 }], say: say(by) }), 'vow.made')[0]!;
    const broken = of(r.until(by + 1), 'vow.broken').find((f) => f.data.vow === made.data.vow)!;
    expect(broken.at).toBe(by);
    expect(broken.data).toEqual({ vow: made.data.vow, got: 0 });
    expect(broken.charges[0]).toMatchObject({ fn: 'R', size: 3, sign: -1, harm: true, act: 'word_broken', on: [to] });
    expect(r.knows(to, broken.id)?.how).toBe('saw');
  });
  it('binds both sides after a yes, each to what they owe, by one treaty if two rulers speak about a power', () => {
    const r = new Reign(stubbed({ mind: yes }), 1), head: PersonId = 'p:head-grey-stairs', from = r.now;
    r.do('offer', { to: [head], venue: 'letter', about: 'w:grey-stairs', give: [{ that: 'stays', who: YOU, what: 'w:grey-stairs' }], want: [{ that: 'stays', who: head, what: 'w:you' }], say: { ...say(from + 200 * DAY), aim: 'guard' } });
    const made = of(r.until(from + 10 * DAY), 'vow.made').filter((f) => f.by === YOU);
    expect(made).toHaveLength(1);
    expect(vow(r, made[0]!.data.vow)).toMatchObject({ kind: 'treaty', by: YOU, to: [head], due: from + 200 * DAY });
    expect(made[0]!.cause.map((x) => r.s.facts[x]?.kind)).toContain('asked');
    expect(r.knows(YOU, made[0]!.id)).toBeDefined();
  });
  it('about their own power can be taken back by whoever it binds', () => {
    const r = new Reign(stubbed({ mind: yes }), 1), head: PersonId = 'p:head-grey-stairs', own = (): boolean => r.view.can.some((f) => f.verb === 'refuse' && f.about.includes('w:you'));
    r.until(r.now + DAY);
    expect(own()).toBe(false);
    const asked = of(r.other({ by: head, verb: 'offer', to: [YOU], venue: 'letter', about: 'w:you', give: [{ that: 'stays', who: head, what: 'w:you' }], want: [{ that: 'stays', who: YOU, what: 'w:grey-stairs' }], say: { ...say(r.now + 200 * DAY), aim: 'guard' } }), 'asked');
    const heard = asked[0] ?? of(r.until(r.now + 10 * DAY), 'asked').find((f) => f.by === head)!;
    r.do('promise', { to: [head], about: heard.id });
    r.until(r.now + 10 * DAY);
    expect(own()).toBe(true);
  });
  it('that is only a name needs nobody who hears it, and the last words of a leader have nobody', () => {
    const r = new Reign(whole(content, [], { watched: true }), 1);
    r.due('court', 'body.leader', SEAT, r.now + 60);
    r.until(r.now + 61);
    expect(r.s.slices.chronicle.end?.stage).toBe('last-words');
    expect(of(r.do('name', { words: 'The Long Night' }), 'named')).toMatchObject([{ by: YOU, who: [], act: { words: 'The Long Night' } }]);
    expect(r.s.slices.chronicle.end?.stage).toBe('they-come');
  });
});
function say(by: number) { return { ...PLAINLY, by }; }
