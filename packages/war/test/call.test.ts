/** The call from both ends, with answers put into people's mouths: who comes, who only says so, who asks for something, and who tells the enemy. */
import type { Act, Decision, Goal, LandApi, Make, PersonId, PlaceId, PowerId, Vow } from '@holds/contracts';
import { stubs } from '@holds/stubs';
import { describe, expect, it } from 'vitest';
import { DAY, Reign, say, world, YOU } from '../lab/reign.ts';

const HOME: PlaceId = 'l:two-ovens', KITCHEN: PlaceId = 'l:cold-kitchen', STAIRS: PlaceId = 'l:grey-stairs', ACRE: PersonId = 'p:holder-thin-acre', GUARD: PersonId = 'p:captain-you', HEAD: PersonId = 'p:head-grey-stairs', THEM: PowerId = 'w:grey-stairs';
type Says = Partial<Record<PersonId, Decision['does'] | { does: Decision['does']; asksFor: Goal }>>;

/** The real Mind, but these people decide what the test wants. */
const minded = (says: Says): Make<'mind'> => (kit) => {
  const real = stubs.mind(kit);
  return { ...real, api: { ...real.api, decide: (who, asked, s) => { const x = says[who], d = real.api.decide(who, asked, s); return !x ? d : typeof x === 'string' ? { ...d, does: x, asksFor: null } : { ...d, ...x }; } } };
};
const landed = (change: Partial<LandApi>): Make<'land'> => (kit) => { const real = stubs.land(kit); return { ...real, api: { ...real.api, ...change } }; };
function called(says: Says, land: Partial<LandApi> = {}, before: (r: Reign) => void = () => {}): Reign {
  const r = new Reign(world({ instead: { mind: minded(says), land: landed(land) } }));
  r.until(2 * DAY);
  before(r);
  r.do('call', { about: KITCHEN, to: [ACRE], say: say({ aim: 'take', about: KITCHEN }) });
  return r;
}
const answer = (r: Reign) => r.s.slices.war.calls.find((x) => x.by === YOU)!.answers[ACRE];
const levy = (r: Reign) => r.bands.find((b) => b.id === 'b:levy-thin-acre')?.men ?? 0;
const letters = (r: Reign) => Object.values(r.s.facts).filter((f) => f!.by === ACRE && f!.act?.about === r.made('war.called')[0]!.id).map((f) => f!.act!.verb);
const met = (r: Reign) => { const { scene } = r.view; return scene.kind === 'muster' ? scene : null; };
const until = (r: Reign, when: (r: Reign) => boolean): Reign => { for (let i = 0; i < 400 && !when(r); i++) r.do('wait', { until: r.now + 240 }); return r; };

describe('Whoever is called', () => {
  it('comes with half of those at home, if the reason is their own', () => {
    const own: Make<'mind'> = (kit) => { const real = stubs.mind(kit); return { ...real, api: { ...real.api, decide: (who, asked, s) => { const d = real.api.decide(who, asked, s); return who === ACRE ? { ...d, does: 'as-you-would', because: [{ ...d.because[0], kind: 'want' }] } : d; } } }; };
    const r = new Reign(world({ instead: { mind: own } }));
    r.until(2 * DAY);
    r.do('call', { about: KITCHEN, to: [ACRE], say: say({ aim: 'take', about: KITCHEN }) });
    until(r, (x) => answer(x) !== undefined);
    expect([answer(r), levy(r)]).toEqual(['full', 105]);
  });
  it('may promise everything and bring a sixth. You read the promise first and see the men afterwards', () => {
    const r = until(called({ [ACRE]: 'says-yes-does-little' }), (x) => met(x) !== null);
    expect([answer(r), levy(r), letters(r)]).toEqual(['short', 35, ['promise']]);
    expect(met(r)!.came.map((x) => [x.standard, x.men.value, x.men.how])).toEqual([[GUARD, 200, 'guessed'], [ACRE, 35, 'counted']]);
    expect(met(r)!.missing).toEqual([]);
  });
  it('writes if they refuse, says nothing if they put it off, and is missing on the day', () => {
    const no = called({ [ACRE]: 'refuses' }), late = called({ [ACRE]: 'stalls' });
    for (const r of [no, late]) until(r, (x) => met(x) !== null);
    expect([answer(no), letters(no), met(no)!.missing]).toEqual(['excuse', ['refuse'], [ACRE]]);
    expect([answer(late), letters(late), met(late)!.missing]).toEqual(['silent', [], [ACRE]]);
    expect(levy(no) + levy(late)).toBe(0);
  });
  it('comes if they get what they asked for', () => {
    const wish: Goal = { that: 'gets', who: ACRE, what: 's:grain' }, r = called({ [ACRE]: { does: 'asks-for', asksFor: wish } });
    until(r, (x) => letters(x).length > 0);
    expect([letters(r), levy(r)]).toEqual([['ask'], 0]);
    r.do('promise', { to: [ACRE], give: r.form('promise', (f) => f.to.includes(ACRE)).goals!.give!.filter((g) => g.what === wish.what && g.who === ACRE).slice(0, 1), say: say({ aim: 'promise' }) }, (f) => f.goals?.give?.some((g) => g.what === wish.what && g.who === ACRE) === true);
    until(r, (x) => levy(x) > 0);
    expect([answer(r), levy(r)]).toEqual(['full', 70]);
  });
  it('does no more than their place would bear', () => {
    const thin = called({}, { margins: () => ({ holder: 1, voice: 0 }) }), gone = called({}, { margins: () => ({ holder: 1, voice: -1 }) });
    for (const r of [thin, gone]) until(r, (x) => answer(x) !== undefined);
    expect([answer(thin), levy(thin)]).toEqual(['short', 35]);
    expect([answer(gone), levy(gone)]).toEqual(['excuse', 0]);
  });
  it('may let the enemy know, if they have a door there', () => {
    const r = new Reign(world({ instead: { land: landed({ doors: (who) => (who === ACRE ? [THEM] : []) }), mind: minded({ [ACRE]: 'usual' }) } }));
    r.until(2 * DAY);
    r.do('call', { about: STAIRS, to: [ACRE], say: say({ aim: 'take', about: STAIRS }) });
    until(r, (x) => letters(x).length > 1);
    expect(letters(r)).toEqual(['promise', 'tell']);
    expect(r.made('said').find((f) => f.by === ACRE)!.who).toEqual([HEAD]);
  });
});

describe('Whoever is not at home, or is called too late', () => {
  it('has his men brought to him, or fetches them', () => {
    for (const voice of [true, false]) {
      const r = called({ [ACRE]: 'usual' }, {}, (x) => { x.s.slices.time.bodies[ACRE]!.at = HOME; if (!voice) x.s.slices.land.places['l:thin-acre']!.voice = null as never; });
      until(r, (x) => met(x) !== null);
      r.until(r.now + 4 * DAY);
      expect(answer(r)).toBe('full');
      expect(r.bands.find((b) => b.id === 'b:levy-thin-acre')).toMatchObject({ men: 70, at: HOME });
    }
  });
  it('does not promise men who cannot be out before the cut', () => {
    const r = new Reign(world({ instead: { mind: minded({ [ACRE]: 'usual' }) } }));
    r.until(178 * DAY);
    r.do('call', { about: KITCHEN, to: [ACRE], say: say({ aim: 'take', about: KITCHEN }) });
    until(r, (x) => answer(x) !== undefined);
    r.until(r.now + 2 * DAY);
    expect([answer(r), levy(r), letters(r)]).toEqual(['excuse', 0, ['refuse']]);
  });
});

describe('The next call', () => {
  it('is heard of by whoever came the last time and is not asked now', () => {
    const r = until(called({}), (x) => met(x) !== null);
    r.s.slices.land.places['l:red-ford']!.answersTo = 'w:you';
    r.until(60 * DAY);
    r.do('call', { about: STAIRS, to: ['p:holder-red-ford'], say: say({ aim: 'take', about: STAIRS }) });
    r.until(r.now + 5 * DAY);
    expect(r.made('call.not-asked').map((f) => f.who)).toEqual([[ACRE]]);
  });
});

/** You lead a league with your neighbour against somebody else. */
function allied(r: Reign, leads: PersonId): void {
  const words: Act = { by: YOU, verb: 'offer', to: [HEAD], venue: 'hall', at: STAIRS, before: [], about: 'w:nobody', say: say({ aim: 'take', about: KITCHEN, means: { stock: {}, bands: [], people: [leads] } }), give: [], want: [], until: null };
  r.s.slices.court.vows['v:league'] = { id: 'v:league', kind: 'treaty', by: YOU, to: [HEAD], words, heard: [], due: null, state: 'open' } satisfies Vow;
}
describe('A league', () => {
  it('is called by whoever leads it, for what it is about, and its members bring their own men', () => {
    const r = new Reign(world({ instead: { mind: minded({ [HEAD]: 'as-you-would' }) } }));
    r.until(2 * DAY);
    allied(r, YOU);
    const f = r.form('call', (x) => x.to.includes(HEAD));
    // Only the last call of each caller stands, so one call has to reach both.
    expect([f.to, f.about, f.aims]).toEqual([[ACRE, HEAD], [KITCHEN], ['take']]);
    r.do('call', { about: KITCHEN, to: [HEAD], say: say({ aim: 'take', about: KITCHEN }) }, (x) => x.to.includes(HEAD));
    until(r, (x) => met(x) !== null);
    expect(met(r)!.came.map((x) => x.standard)).toContain(HEAD);
    expect(r.bands.find((b) => b.captain === HEAD)).toMatchObject({ of: THEM, at: HOME, from: STAIRS });
    // On the field they stand on your side.
    r.do('go', { at: KITCHEN, say: say({ aim: 'take', about: KITCHEN, means: { stock: {}, bands: ['b:guard-you', 'b:levy-two-ovens'], people: [] } }) }, (x) => x.aims.includes('take'));
    expect(r.view.scene.kind).toBe('field');
    // Nobody had to name them, and they walk under their own captain.
    expect(r.made('set-out').filter((x) => x.by === HEAD).at(-1)?.act?.say).toMatchObject({ aim: 'escort', about: KITCHEN });
    until(r, (x) => x.s.slices.war.field?.standards.some((y) => y.who === HEAD) !== false);
    expect(r.s.slices.war.field?.standards).toContainEqual({ who: HEAD, part: 'reserve' });
    expect(r.s.slices.war.field?.parts[0].reserve.captain).toBe(HEAD);
  });
  it('is answered by its members in a letter, whatever they say', () => {
    for (const [does, verb] of [['usual', 'promise'], ['refuses', 'refuse'], ['asks-for', 'ask']] as const) {
      const says = does === 'asks-for' ? { does, asksFor: { that: 'gets', who: HEAD, what: 's:silver', n: 50 } satisfies Goal } : does, r = new Reign(world({ instead: { mind: minded({ [HEAD]: says }) } }));
      r.until(2 * DAY);
      allied(r, YOU);
      r.do('call', { about: KITCHEN, to: [HEAD], say: say({ aim: 'take', about: KITCHEN }) }, (x) => x.to.includes(HEAD));
      r.until(9 * DAY);
      const id = r.made('war.called')[0]!.id, said = Object.values(r.s.facts).filter((f) => f!.by === HEAD && f!.act?.about === id);
      expect(said.map((f) => [f!.kind === 'cannot', f!.act!.verb])).toEqual([[false, verb]]);
    }
  });
  it('can call you, and you answer like everybody else', () => {
    for (const [verb, answers, men] of [['promise', 'full', 140], ['offer', 'short', 70], ['refuse', 'excuse', 0]] as const) {
      const r = new Reign();
      r.until(2 * DAY);
      r.do('call', { about: KITCHEN, to: [ACRE], say: say({ aim: 'take', about: KITCHEN }) });
      const f = r.made('war.called').at(-1)!;
      Object.assign(f, { by: HEAD, where: STAIRS, act: { ...f.act!, by: HEAD, at: STAIRS, to: [YOU] } });
      r.s.slices.war.bands = Object.fromEntries(Object.entries(r.s.slices.war.bands).filter(([id]) => !id.startsWith('b:levy')));
      r.s.slices.war.calls = [{ fact: f.id, by: HEAD, say: f.act!.say!, answers: {} }];
      const own = (): string[] => [...new Set(r.view.can.filter((x) => x.about.includes(f.id) && x.to.includes(HEAD)).map((x) => x.verb))];
      r.s.slices.court.heard[YOU] = r.s.slices.court.heard[YOU]!.filter((h) => h.fact !== f.id);
      expect(own()).toEqual([]);
      r.s.slices.court.heard[YOU]!.push({ fact: f.id, at: r.now, from: HEAD, how: 'told' } as never);
      expect(own().sort()).toEqual(['ask', 'offer', 'promise', 'refuse']);
      const form = r.form(verb, (x) => x.about.includes(f.id) && x.to.includes(HEAD));
      r.play({ by: YOU, verb, to: [HEAD], venue: form.venue, at: form.at, before: [], about: f.id, say: verb === 'promise' ? say({ aim: 'promise' }) : null, give: verb === 'refuse' ? [] : [form.goals!.give![0]!], want: [], until: null });
      r.until(r.now + DAY);
      expect([r.s.slices.war.calls[0]!.answers[YOU], r.bands.find((b) => b.id === 'b:levy-two-ovens')?.men ?? 0]).toEqual([answers, men]);
    }
  });
  it('that somebody else leads is not called by you', () => {
    const r = new Reign();
    r.until(2 * DAY);
    allied(r, HEAD);
    expect(r.view.can.filter((x) => x.verb === 'call' && x.to.includes(HEAD))).toEqual([]);
  });
});
