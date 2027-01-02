/** What two more readers found: who goes along, who comes home, and which date the clock stops for. Each of these was once a real fault. */
import { describe, expect, it } from 'vitest';
import type { Act, Demand, Minute, PersonId, PlaceId, State, Vow } from '@holds/contracts';
import { DAY, HOME, kinds, Reign, say, stubbed, YOU } from './play.ts';

const k = stubbed(), at = (day: number, hour: number, minute = 0): Minute => day * DAY + hour * 60 + minute;
const THIN: PlaceId = 'l:thin-acre', FORD: PlaceId = 'l:red-ford', STAIRS: PlaceId = 'l:grey-stairs', COLD: PlaceId = 'l:cold-kitchen';
const STEWARD: PersonId = 'p:steward', PRIEST: PersonId = 'p:priest', CAPTAIN: PersonId = 'p:captain-you', HOLDER: PersonId = 'p:holder-thin-acre', GUARD = 'b:guard-you';
const from = (minute: Minute): Reign => { const r = new Reign(k); r.until(minute); return r; };
const body = (r: Reign, who: PersonId): NonNullable<State['slices']['time']['bodies'][PersonId]> => r.s.slices.time.bodies[who]!;
const order = (r: Reign, to: PersonId, aim: Parameters<typeof say>[0]['aim'], about: PlaceId, means: { bands?: `b:${string}`[]; people?: PersonId[] } = {}): void => {
  r.do('order', { to: [to], venue: 'table', about, say: say({ aim, about, means: { stock: {}, bands: [], people: [], ...means } }) });
};
const came = (r: Reign, who: PersonId, where: PlaceId): Minute | undefined => r.made('came').find((f) => f.by === who && f.where === where)?.at;
const words = (x: Partial<Act>): Act => ({ by: YOU, verb: 'promise', to: [], venue: 'table', at: HOME, before: [], about: null, say: null, give: [], want: [], until: null, ...x });
const demand = (id: `f:${string}`, closes: Minute, x: Partial<Demand> = {}): Demand => ({ id, from: null, who: PRIEST, at: HOME, about: PRIEST, hurts: 'person', opens: 0, closes, told: closes, nearest: null, state: 'open', ...x });
/** A word that costs no time, so that the clock looks at the dates once more. */
const looksAgain = (r: Reign): void => { r.do('seat', { about: 'j:seat-1', to: [STEWARD] }); };

describe('whoever goes along', () => {
  it('goes at the pace of the riders and not ahead of them', () => {
    const r = from(at(8, 8));
    order(r, CAPTAIN, 'raid', STAIRS, { bands: [GUARD], people: [PRIEST] });
    r.until(at(20, 8));
    expect(came(r, PRIEST, STAIRS)).toBeDefined();
    expect(came(r, PRIEST, STAIRS)).toBe(came(r, CAPTAIN, STAIRS));
  });
  it('stays at work if there is some, and the others go without them', () => {
    const r = from(at(8, 8));
    order(r, PRIEST, 'build', HOME);
    order(r, STEWARD, 'feed', THIN, { people: [PRIEST] });
    expect(r.made('cannot').filter((f) => f.by === PRIEST).map((f) => f.because![0]!.line)).toEqual(['cannot.too-much']);
    r.until(at(30, 8));
    expect([body(r, PRIEST).at, body(r, STEWARD).at]).toEqual([HOME, HOME]);
  });
  it('turns round with the one who is called back', () => {
    const r = from(at(8, 8));
    order(r, STEWARD, 'find-out', STAIRS, { people: [PRIEST] });
    r.until(r.now + 240);
    r.do('order', { to: [STEWARD], venue: 'letter', about: HOME, say: say({ aim: 'come-back', about: HOME }) });
    r.until(at(30, 8));
    expect([came(r, PRIEST, STAIRS), body(r, PRIEST).at, body(r, STEWARD).at]).toEqual([undefined, HOME, HOME]);
  });
});

describe('whoever was sent out', () => {
  it('comes home after a raid that was ridden with the band of somebody else', () => {
    const r = from(at(8, 8));
    order(r, STEWARD, 'raid', FORD, { bands: [GUARD], people: [PRIEST] });
    r.until(at(40, 8));
    expect([body(r, STEWARD).at, body(r, PRIEST).at]).toEqual([HOME, HOME]);
  });
  it('does what came after it first, and then goes home once', () => {
    const r = from(at(8, 8));
    order(r, STEWARD, 'build', THIN);
    r.do('go', { at: THIN }, (f) => f.aims.length === 0);
    while (r.view.at !== THIN) r.wait();
    order(r, STEWARD, 'guard', THIN);
    const then = r.now;
    r.until(at(20, 8));
    expect(body(r, STEWARD).at).toBe(THIN);
    expect(r.made('set-out').filter((f) => f.by === STEWARD && f.at > then)).toEqual([]);
  });
  it('can be told by letter to come back, if they belong to your own house', () => {
    const r = from(at(8, 8));
    order(r, STEWARD, 'guard', THIN);
    r.until(at(12, 8));
    expect(body(r, STEWARD).at).toBe(THIN);
    r.do('order', { to: [STEWARD], venue: 'letter', about: HOME, say: say({ aim: 'come-back', about: HOME }) });
    r.until(at(16, 8));
    expect(body(r, STEWARD).at).toBe(HOME);
  });
  it('gets a band only if it stands where the order is given', () => {
    const r = from(at(8, 8));
    order(r, CAPTAIN, 'hold', FORD, { bands: [GUARD] });
    expect(r.view.can.filter((f) => f.verb === 'order' && f.means?.bands.includes(GUARD))).toEqual([]);
  });
});

describe('the dates of the leader', () => {
  it('stop the clock while there is still time to come where one has promised to be', () => {
    const r = from(at(8, 8)), due = at(14, 12);
    r.do('promise', { to: [STEWARD], venue: 'table', give: [{ that: 'comes', who: YOU, what: COLD }], say: say({ aim: 'promise', by: due }) });
    const way = r.form('go', (f) => f.at === COLD && f.aims.length === 0).costs;
    r.wait(at(30, 6));
    expect(r.now + way + 240).toBeLessThanOrEqual(due);
    expect(r.now).toBe(at(13, 6));
  });
  it('hold no forecast, neither their own nor that of anybody else', () => {
    const forecast = (by: PersonId, to: PersonId, due: Minute): Vow => ({ id: 'v:guess', kind: 'forecast', by, to: [to], words: words({ by, verb: 'tell' }), heard: [], due, state: 'open' });
    const r = from(at(8, 6));
    r.s.slices.affairs.demands = [demand('f:0', at(10, 12))];
    r.s.slices.court.vows['v:guess'] = forecast(HOLDER, YOU, at(10, 18));
    looksAgain(r);
    expect(r.view.gear).toBe('run');
    const own = from(at(8, 6));
    own.s.slices.court.vows['v:guess'] = forecast(YOU, STEWARD, at(14, 18));
    own.wait(at(18, 6));
    expect(own.now).toBeGreaterThan(at(14, 6));
  });
  it('let somebody look into what waits in their own town without paying a week for it', () => {
    const r = from(at(8, 6)), GRANARY: PlaceId = `${HOME}/granary`;
    r.s.slices.affairs.demands = [demand('f:0', at(12, 12), { at: GRANARY, who: null, about: 's:grain' })];
    looksAgain(r);
    const then = r.now;
    expect(kinds(r.do('go', { at: HOME, venue: 'road', about: GRANARY, say: say({ aim: 'count', about: GRANARY }) }, (f) => f.aims.includes('count') && f.about.includes(GRANARY)))).not.toContain('cannot');
    expect(r.now - then).toBeLessThanOrEqual(240);
  });
  it('count a night as worked, also if the work was done while somebody had come in uncalled', () => {
    const r = from(at(8, 20, 30));
    r.s.slices.affairs.meeting = { venue: 'hall', at: HOME, who: [PRIEST], breath: 0, patience: { [PRIEST]: 5 }, said: [], opened: false };
    r.do('ask', { to: [PRIEST], venue: 'hall', about: THIN });
    const f = r.form('swear', (x) => !x.blocked && x.venue === 'hall' && x.to.includes(PRIEST));
    r.do('swear', { to: [PRIEST], venue: f.venue, give: f.goals!.give!.slice(0, 1), say: say({ aim: 'promise' }) }, (x) => !x.blocked);
    if (r.view.scene.kind === 'meeting') r.wait();
    r.until(at(9, 6));
    expect(r.s.slices.time.nightsAwake).toBe(1);
  });
});
