import { describe, expect, it } from 'vitest';
import type { Act, BookAsk, Fact, FactKind, PersonId, Written } from '@holds/contracts';
import { steppe } from '@holds/contracts/content';
import { PARTS, whole } from '@holds/whole';
import { make } from '../src/index.ts';
import { bookOf } from '../src/book/keep.ts';
import { act, AWAY, bench, content, DAY, grain, HOME, YOU, type Bench } from './bench.ts';
import { Reign, withStubs } from './reign.ts';

const book = bookOf(content), STEWARD: PersonId = 'p:steward', PRIEST: PersonId = 'p:priest', MARSH = AWAY[1]!;
const say = (more: object = {}): Act['say'] => ({ aim: 'guard', about: 'l:long-marsh', at: null, by: null, means: { stock: {}, bands: [], people: [] }, doNot: null, ifThen: null, tellMe: null, why: null, left: ['means', 'by'], ...more }) as never;
const reason = (fact: Fact): NonNullable<Fact['because']> => [{ kind: 'fear', weight: 3, fact: fact.id, fn: null, line: 'because.fear' }] as never;
/** Something happens, and the book hears of it. Whether the leader does is up to the test. */
function happens(b: Bench, kind: FactKind, data: unknown, more: Partial<Omit<Fact, 'kind' | 'data'>> = {}): Fact {
  const f = b.fact(kind as 'quarrel', data as never, more);
  book.hear(f, b.c);
  return f;
}
const told = (b: Bench, f: Fact, more: object = {}): void => void book.news(YOU, b.hears(YOU, f, more), b.c);
const does = (b: Bench, kind: FactKind, a: Act, more: Partial<Fact> = {}): Fact => happens(b, kind, null, { by: YOU, who: a.to, act: a, ...more });
const orders = (b: Bench, more: Partial<Act> = {}): Fact => does(b, 'order.given', act('order', YOU, [STEWARD], { about: 'l:long-marsh', say: say(), ...more }));
const read = (b: Bench, ask: BookAsk = {}): Written[] => book.page(ask, b.c).entries;
const lines = (e: Written): string[] => e.came.map((x) => x.text);
const name = (b: Bench, who: PersonId): string => b.s.slices.court.people[who]!.name;
const ends = (b: Bench): void => { b.mine.end = {} as never; };

describe('an entry of the book', () => {
  it('is written in the minute of the decision: to whom, what, and in whose words', () => {
    const b = bench(), f = orders(b);
    b.s.slices.voice.said.push({ at: f.at, who: YOU, key: 'own', slots: { text: 'Guard Long Marsh for me.' }, fact: f.id, because: null });
    book.quote(b.c);
    const [e, ...more] = read(b);
    expect(more).toEqual([]);
    expect(e).toMatchObject({ n: 1, at: f.at, where: HOME, how: 'did', sorts: ['war'], words: 'Guard Long Marsh for me.', open: null, asked: null, by: null, came: [], vow: null });
    expect(e!.text).toBe(`You told ${name(b, STEWARD)}, your storekeeper, to guard ${b.s.slices.land.places['l:long-marsh']!.name}.`);
    expect(e!.about).toEqual(expect.arrayContaining([STEWARD, 'l:long-marsh', HOME]));
  });
  it('is not written for a question, for what an officer does in the leader\'s name, or for what somebody else decides', () => {
    const b = bench(), f = orders(b);
    does(b, 'asked', act('ask', YOU, [PRIEST]));
    does(b, 'asked', { ...act('offer', YOU, [MARSH], { give: [grain(4, MARSH)] }), cause: [f.id] }, { by: STEWARD });
    happens(b, 'order.given', null, { by: MARSH, who: [PRIEST], act: act('order', MARSH, [PRIEST], { say: say() }) });
    expect(read(b)).toHaveLength(1);
  });
  it('is one entry, if somebody is asked to take a post and gets it', () => {
    const b = bench(), a = act('appoint', YOU, [PRIEST], { about: 'j:envoy' }), f = does(b, 'asked', a);
    told(b, happens(b, 'post.given', { post: 'j:envoy' }, { by: YOU, who: [PRIEST], act: a, cause: [f.id] }));
    expect(read(b)).toMatchObject([{ text: `You asked ${name(b, PRIEST)}, your priest, to be your envoy.`, came: [{ text: `${name(b, PRIEST)} became your envoy.` }] }]);
  });
  it('holds what was asked, if the decision answers somebody', () => {
    const b = bench(), q = happens(b, 'asked', null, { by: PRIEST, who: [YOU], act: act('offer', PRIEST, [YOU], { want: [grain(30, PRIEST)] }) });
    told(b, q);
    does(b, 'said', act('refuse', YOU, [PRIEST], { about: q.id }));
    const [e] = read(b);
    expect(e!.asked!.text).toMatch(/, your priest, wanted 30 sacks of grain\.$/);
    expect(e!.text, 'who that is has been said one line above').toBe(`You said no to ${name(b, PRIEST)}.`);
    book.unanswered(q.id.slice(2), b.c);
    expect(read(b)).toHaveLength(1);
  });
  it('is written for a question, too, that had no answer after three days', () => {
    const b = bench(), q = happens(b, 'asked', null, { by: PRIEST, who: [YOU], act: act('offer', PRIEST, [YOU], { want: [grain(30, PRIEST)] }) });
    const waits = book.news(YOU, b.hears(YOU, q), b.c);
    expect(waits).toEqual({ at: q.at + 3 * DAY, num: q.id.slice(2) });
    b.later(3);
    book.unanswered(waits!.num, b.c);
    expect(read(b)).toMatchObject([{ how: 'left', sorts: ['left'], words: null }]);
    expect(read(b)[0]!.text).toMatch(/^You did not answer /);
  });
  it('is one entry, if two people want the same on one day and neither gets an answer', () => {
    const b = bench();
    for (const who of [PRIEST, MARSH]) book.news(YOU, b.hears(YOU, happens(b, 'asked', null, { by: who, who: [YOU], act: act('offer', who, [YOU], { want: [{ that: 'gets', who, what: 'j:envoy' } as never] }) })), b.c);
    const asked = Object.keys(b.mine.asks!);
    b.later(3);
    for (const num of asked) book.unanswered(num, b.c);
    expect(read(b)).toHaveLength(1);
    expect(read(b)[0]!.asked!.text).toMatch(new RegExp(`^${name(b, PRIEST)}, your priest, and ${name(b, MARSH)}, the chief of .*, wanted to be your envoy\\.$`));
    expect(read(b)[0]!.text).toBe(`You did not answer ${name(b, PRIEST)} and ${name(b, MARSH)}.`);
  });
  it('is written for something heavy, too, that came of no decision, and tells what came of that', () => {
    const b = bench(), place = b.s.slices.land.places['l:long-marsh']!, mine = b.s.slices.rivals.powers, [grey] = Object.keys(mine).filter((w) => mine[w as never]!['head' as never] !== YOU) as [never];
    told(b, happens(b, 'place.joined', { from: null, to: grey }, { where: 'l:long-marsh', by: MARSH }));
    expect(read(b), 'a strange village under a strange ruler').toEqual([]);
    place.answersTo = null;
    const lost = happens(b, 'place.left', { from: Object.keys(mine).find((w) => mine[w as never]!['head' as never] === YOU), to: grey }, { where: 'l:long-marsh', by: MARSH });
    told(b, lost);
    told(b, happens(b, 'moved-house', { households: 20 }, { where: 'l:long-marsh', by: MARSH, cause: [lost.id] }));
    expect(read(b)).toMatchObject([{ how: 'came', sorts: ['war'], text: `${place.name} no longer obeyed you.`, words: null, came: [{ text: `20 families moved away from ${place.name}.` }] }]);
  });
  it('is one entry, if the same is said to the same person again within a season', () => {
    const b = bench();
    orders(b);
    b.later(40);
    orders(b);
    b.later(40);
    orders(b);
    orders(b, { to: [PRIEST] });
    expect(read(b).map((e) => e.n)).toEqual([2, 1]);
    expect(lines(read(b)[1]!)[0]).toMatch(/^You said the same two more times, the last time on /);
    b.later(100);
    orders(b);
    expect(read(b)).toHaveLength(3);
  });
});

describe('what came of it', () => {
  const quarrel = (b: Bench, by: PersonId, who: PersonId, more: Partial<Fact>): Fact => happens(b, 'quarrel', null, { by, who: [who], ...more });

  it('follows the causes, five links far and no farther, and years later', () => {
    const b = bench();
    let last = orders(b);
    for (let i = 1; i <= 6; i++) {
      b.later(200);
      told(b, last = happens(b, 'place.burned', { households: 1 }, { where: i % 2 ? 'l:red-ford' : 'l:cold-kitchen', by: AWAY[i % 5]!, cause: [last.id] }));
    }
    const [e] = read(b);
    expect(e!.came).toHaveLength(5);
    expect(e!.came.every((x) => x.heard !== null && x.from === null)).toBe(true);
  });
  it('follows the reasons people have, and says so', () => {
    const b = bench(), f = orders(b);
    b.later(400);
    const left = happens(b, 'left-service', null, { by: STEWARD, who: [STEWARD], because: reason(f) });
    told(b, left);
    expect(lines(read(b)[0]!)).toEqual([expect.stringMatching(/ left your service\. (?:He|She) was afraid because of this decision\.$/)]);
  });
  it('keeps a reason back that somebody kept back, until the reign is over', () => {
    const b = bench(), f = orders(b), left = b.fact('left-service', null as never, { by: STEWARD, who: [STEWARD], because: reason(f) });
    b.s.slices.mind.silences[STEWARD] = [{ fact: f.id, about: YOU, rung: 4 } as never];
    book.hear(left, b.c);
    told(b, left);
    expect(read(b)[0]!.came).toEqual([]);
    ends(b);
    expect(read(b)[0]!.came).toEqual([expect.objectContaining({ late: true, text: expect.stringMatching(/ was afraid because of this decision\. (?:He|She) never told you\.$/) })]);
  });
  it('hangs a battle below the call to war, though the news of the call came later', () => {
    const b = bench(), lord = b.s.slices.rivals.powers['w:grey-stairs' as never]! as { head: PersonId }, war = act('call', lord.head, [MARSH], { about: 'l:thin-acre', say: say({ aim: 'take', about: 'l:thin-acre' }) });
    const call = happens(b, 'war.called', null, { by: lord.head, who: [MARSH], act: war });
    b.later(2);
    const march = happens(b, 'order.given', null, { by: lord.head, who: [MARSH], act: { ...war, verb: 'order' } });
    const fight = happens(b, 'field.lost', { of: 'w:you', to: 'w:grey-stairs', men: [40, 80], lost: 0 }, { where: 'l:thin-acre', who: [YOU], cause: [march.id] });
    told(b, call);
    told(b, fight);
    expect(read(b)).toHaveLength(1);
    expect(read(b)[0]!.text).toMatch(/ to war to take .* That was on \d/);
    expect(lines(read(b)[0]!)).toEqual([expect.stringMatching(/you lost the battle at .*\. On your side nobody fell\.$/i)]);
  });
  it('counts only what the leader has heard', () => {
    const b = bench(), f = orders(b), burns = (): Fact => happens(b, 'place.burned', null, { by: MARSH, where: 'l:long-marsh', cause: [f.id] }), one = burns();
    told(b, one);
    b.later(3);
    const two = burns();
    expect(lines(read(b)[0]!)).toHaveLength(1);
    expect(lines(read(b)[0]!)[0]).not.toMatch(/happened again/);
    told(b, two);
    expect(lines(read(b)[0]!)).toEqual([expect.stringMatching(/happened again/)]);
  });
  it('tells what riders brought home, with a word for everything a camp can have', () => {
    const b = bench(), f = orders(b), got = (what: object): void => told(b, happens(b, 'stock.brought', { to: HOME, got: what }, { by: STEWARD, cause: [f.id] }));
    got({ horses: 40, sheep: 1, armour: 2 });
    for (const what of ['cattle', 'wool', 'hides', 'sinew', 'horn', 'wood', 'charcoal', 'iron', 'salt', 'furs', 'cloth', 'felt', 'tents', 'bows', 'arrows', 'lances', 'carts', 'gear']) got({ [what]: 20 });
    expect(lines(read(b)[0]!)).toHaveLength(19);
    expect(lines(read(b)[0]!)[0]).toBe('Your riders brought home 40 horses, one sheep and two coats of armour.');
  });
  it('closes a question that a gift has answered', () => {
    const b = bench(), a = act('promise', YOU, [MARSH], { give: [grain(40, MARSH)] }), made = does(b, 'vow.made', a, { data: { vow: b.vow(a).id } } as never);
    const ask = happens(b, 'asked', null, { by: MARSH, who: [YOU], act: act('ask', MARSH, [YOU], { want: [grain(40, MARSH)] }) });
    told(b, ask);
    does(b, 'shared', act('share', YOU, [MARSH], { give: [grain(40, MARSH)] }));
    book.unanswered(ask.id.slice(2), b.c);
    expect(read(b).map((e) => e.at)).toEqual([made.at]);
  });
  it('stops at a quarrel or a breakdown, and tells of it only if the entry is about that person', () => {
    const b = bench(), f = orders(b), others = quarrel(b, PRIEST, MARSH, { cause: [f.id] }), own = happens(b, 'broke-down', null, { by: STEWARD, who: [STEWARD], cause: [f.id] });
    const after = happens(b, 'left-service', null, { by: STEWARD, who: [STEWARD], cause: [own.id] });
    for (const x of [others, own, after]) told(b, x);
    expect(lines(read(b)[0]!)).toEqual([expect.stringMatching(/ was worn out and could not work for some days\.$/)]);
  });
  it('tells only what the leader has heard, from whom, and as it was told. The rest is added when the reign is over', () => {
    const b = bench(), f = orders(b), marsh = b.s.slices.land.places['l:long-marsh']!.name;
    const burned = happens(b, 'place.burned', { households: 1 }, { where: 'l:long-marsh', by: MARSH, cause: [f.id] }), lost = happens(b, 'moved-house', { households: 30 }, { where: 'l:long-marsh', by: MARSH, cause: [f.id] });
    expect(read(b)[0]!.came).toEqual([]);
    told(b, lost, { as: { households: 4 }, from: PRIEST, how: 'told' });
    expect(read(b)[0]!.came).toMatchObject([{ text: `Because you told ${name(b, STEWARD)} to guard ${marsh}, four families moved away from ${marsh}.`, from: PRIEST }]);
    ends(b);
    expect(read(b)[0]!.came.map((x) => [x.text, x.late ?? false])).toEqual(expect.arrayContaining([[`Four families moved away from ${marsh}.`, false], [`30 families moved away from ${marsh}.`, true]]));
    expect(read(b)[0]!.came.find((x) => x.text.endsWith(`${marsh} was burned down.`))).toMatchObject({ late: true });
    expect(burned.id).toBeTruthy();
  });
  it('says what was left open only if the order was not carried out', () => {
    const b = bench(), f = orders(b);
    told(b, happens(b, 'order.bent', { aim: 'guard' }, { by: STEWARD, who: [], where: 'l:long-marsh', cause: [f.id], act: act('go', STEWARD, [], { about: 'l:long-marsh', say: say() }) }));
    expect(read(b)[0]!.open).toBe('You did not say with what or by when.');
  });
  it('says of the first heavy thing what it came of', () => {
    const b = bench(), f = orders(b), war = happens(b, 'war.called', null, { by: AWAY[4]!, who: [MARSH], act: act('call', AWAY[4]!, [MARSH], { about: HOME }), cause: [f.id] });
    told(b, war);
    b.later(6);
    told(b, happens(b, 'siege.set', { of: 'w:grey-stairs' }, { by: AWAY[4]!, where: HOME, cause: [war.id] }));
    expect(lines(read(b)[0]!)).toEqual([expect.stringMatching(/^Because you told \S+ to guard .+, \S+, who rules .+, called (?:his|her) people to war to take .+ from you\.$/), expect.stringMatching(/^The army of .+ surrounded .+\.$/)]);
  });
  it('puts whoever carried it out in a place of its own', () => {
    const b = bench(), f = orders(b), done = happens(b, 'order.done', { aim: 'guard' }, { by: STEWARD, who: [], where: 'l:long-marsh', cause: [f.id], act: act('go', STEWARD, [], { about: 'l:long-marsh', say: say() }) });
    told(b, done);
    expect(read(b)[0]!.by!.text).toMatch(/ stood guard at /);
    expect(read(b)[0]!.came).toEqual([]);
  });
  it('knows how a promise stands, and finds the open ones', () => {
    const b = bench(), words = act('promise', YOU, [MARSH], { give: [grain(40, MARSH)], say: say({ aim: 'promise', about: null, by: b.s.slices.time.now + 30 * DAY, left: [] }) }), f = does(b, 'vow.made', words);
    does(b, 'vow.made', { ...words, to: [PRIEST], give: [grain(5, PRIEST)] });
    expect(read(b, { open: true }).map((e) => e.vow!.state)).toEqual(['open', 'open']);
    b.later(31);
    told(b, happens(b, 'vow.broken', {}, { by: YOU, who: [MARSH], act: words, cause: [f.id] }));
    expect(read(b).map((e) => e.vow!.state)).toEqual(['open', 'broken']);
    expect(read(b, { open: true })).toHaveLength(1);
  });
});

describe('a promise', () => {
  const words = (b: Bench, give = [grain(40, MARSH)]): Act => act('promise', YOU, [MARSH], { give, say: say({ aim: 'promise', about: null, by: b.s.slices.time.now + 30 * DAY, left: [] }) });
  it('is a threat and no promise, if it was a threat', () => {
    const b = bench(), a = act('threaten', YOU, [MARSH], { give: [{ that: 'loses', who: MARSH, what: 'l:long-marsh' }] }), v = b.vow(a), made = does(b, 'vow.made', a, { data: { vow: v.id } } as never);
    told(b, happens(b, 'vow.broken', { vow: v.id }, { by: YOU, who: [MARSH], act: a, cause: [made.id] }));
    expect(lines(read(b)[0]!)).toEqual(['You did not do what you had threatened.']);
  });
  it('has one entry, and what was handed over for it stands below', () => {
    const b = bench(), w = words(b), f = does(b, 'vow.made', w);
    b.later(20);
    const drawn = happens(b, 'stock.drawn', { from: HOME, stock: 'grain', n: 40, to: null }, { by: YOU });
    does(b, 'shared', act('share', YOU, [MARSH], { give: [grain(40, MARSH)] }));
    told(b, happens(b, 'vow.kept', { got: 40 }, { by: YOU, who: [MARSH], act: w, cause: [f.id, drawn.id] }));
    const [e, ...more] = read(b);
    expect(more).toEqual([]);
    expect(lines(e!)).toEqual([`You gave ${name(b, MARSH)} 40 sacks of grain, as you had promised.`]);
    expect(e!.vow!.state).toBe('kept');
  });
  it('says so, if nobody knows what was promised, and nobody can keep or break that', () => {
    const b = bench(), w = words(b, []), f = does(b, 'vow.made', w);
    told(b, happens(b, 'vow.kept', { got: null }, { by: YOU, who: [MARSH], act: w, cause: [f.id] }));
    expect(read(b)).toMatchObject([{ open: 'You did not say what you would do.', came: [], vow: null }]);
  });
});

describe('the list', () => {
  it('comes in pages of thirty, the newest first, and can be narrowed to a person, a place or a sort', () => {
    const b = bench();
    for (let i = 0; i < 70; i++) { b.later(100); if (i % 10 === 0) orders(b); else does(b, 'judged', act('judge', YOU, [AWAY[i % 4]!])); }
    const one = book.page({}, b.c), two = book.page({ before: one.entries.at(-1)!.n }, b.c), three = book.page({ before: two.entries.at(-1)!.n }, b.c);
    expect([one, two, three].map((p) => [p.entries[0]!.n, p.entries.length, p.more])).toEqual([[70, 30, true], [40, 30, true], [10, 10, false]]);
    expect(read(b, { sort: 'war' })).toHaveLength(7);
    expect(read(b, { about: STEWARD })).toHaveLength(7);
    expect(read(b, { about: MARSH, sort: 'judgement' }).every((e) => e.about.includes(MARSH))).toBe(true);
  });
});

describe('the book of a played reign', () => {
  const r = new Reign(withStubs({ instead: { chronicle: make } }), 3).random(260), mine = r.s.slices.chronicle;
  const b = { s: r.s, mine, c: { s: r.s, mine } } as unknown as Bench;
  const all = (): Written[] => { const got: Written[] = []; for (let before: number | undefined; ;) { const p = book.page(before === undefined ? {} : { before }, b.c); got.push(...p.entries); if (!p.more) return got; before = p.entries.at(-1)!.n; } };

  it('has whole sentences only, and no gap in any of them', () => {
    const got = all();
    expect(got.length).toBeGreaterThan(10);
    for (const t of got.flatMap((e) => [e.text, e.open, e.asked?.text, e.by?.text, ...e.knew.map((x) => x.text), ...lines(e)])) if (typeof t === 'string') expect(t).toMatch(/^[\p{Lu}\d][^{}]*\.$/u);
  });
  it('is where a picture leads: to the decision it came of, and to nothing if it came of none', () => {
    const hem = r.view.hem, led = hem.filter((p) => p.entry !== undefined), got = new Map(all().map((e) => [e.n, e]));
    expect(led.length).toBeGreaterThan(0);
    for (const p of led) expect([YOU, ...got.get(p.entry!)!.about].some((x) => [...p.cast, ...p.places].includes(x as never)), p.shows).toBe(true);
  });
  it('names no fact, or the kernel would keep it for ever', () => {
    expect(JSON.stringify([mine.book, mine.traces, mine.asks])).not.toMatch(/"f:/);
    expect(JSON.parse(JSON.stringify(mine.book))).toEqual(mine.book);
  });
});

describe('the book of a reign in the real country', () => {
  it('gives the years as they were called, and the people their own names', () => {
    const k = whole(steppe, PARTS, { watched: true, instead: { chronicle: make } }), r = new Reign(k, 3).random(40), got = k.book(r.s, {}).entries;
    expect(got.length).toBeGreaterThan(5);
    const texts = got.flatMap((e) => [e.text, e.open, e.asked?.text, e.by?.text, ...lines(e)]).filter((t): t is string => typeof t === 'string');
    for (const t of texts) expect(t).toMatch(/^[\p{Lu}\d][^{}]*\.$/u);
    expect(texts.join(' ')).not.toMatch(/of year/);
  });
});

describe('the sentences of the book', () => {
  const ours = content.lines.filter((l) => l.key.startsWith('book.'));
  it('are short, and every gap in them is named', () => {
    for (const l of ours) {
      expect([...new Set([...l.text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!))].sort(), l.key).toEqual([...new Set(l.slots)].sort());
      for (const sentence of l.text.split(/(?<=\.) /)) expect(sentence.split(' ').length, l.text).toBeLessThanOrEqual(18);
    }
  });
  it('exist for everything a leader can decide', () => {
    for (const verb of ['order', 'offer', 'promise', 'swear', 'threaten', 'refuse', 'tell', 'dismiss', 'seat', 'judge', 'share', 'name', 'call', 'yield', 'go']) expect(ours.some((l) => l.key === `book.you.${verb}`), verb).toBe(true);
  });
});
