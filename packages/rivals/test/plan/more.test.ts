/** The other nine plans, each in a year in which it is the thing to do. One ruler acts, and the others sit still, so whatever happens is theirs. */
import { expect, it, vi } from 'vitest';
import type { Act, Aim, Fact, FactId, FactKind, Goal, Make, PersonId, PlaceId, PowerId } from '@holds/contracts';
import type { Half } from '../../src/half.ts';
import { league } from '../../src/league/index.ts';
import { plan } from '../../src/plan/index.ts';
import { country, headOf } from '../league/country.ts';
import { court } from '../league/court.ts';
import { mindful, type Answers } from '../league/play.ts';
import { DAY, withRulers, World } from '../play.ts';

vi.mock('../../src/plan/year.ts', () => import('./always-autumn.ts'));

const WELL: PowerId = 'w:white-well', GREY: PowerId = 'w:grey-stairs', me = headOf('white-well'), grey = headOf('grey-stairs'), SEAT: PlaceId = 'l:white-well';
const NOTHING: Goal = { that: 'dies', who: me, what: null };
const only = (who: PowerId): Half => ({ ...plan, due: (d, c) => (d.what.startsWith('turn') && ![d.data, (d.data as { who?: string } | null)?.who].includes(who) ? { mine: c.mine, facts: [], dues: [], acts: [] } : plan.due!(d, c)) });
/** A letter to somebody inside a town can ask them to open it, and an envoy can ask for somebody's hand. Court has been asked for these words. */
const night: Make<'court'> = (kit) => {
  const { api, system } = court(kit);
  return { api, system: { ...system, can: (who, c) => {
    const list = system.can!(who, c).map((f) => (f.verb === 'order' && f.venue !== 'letter' ? { ...f, aims: [...f.aims, 'marry' as const] } : f)), inside = Object.values(c.s.slices.land.places).flatMap((p) => (p.voice && p.voice !== who ? [p.voice] : []));
    return who === me ? [...list, { verb: 'offer', venue: 'letter', at: SEAT, to: inside, about: Object.keys(c.s.slices.land.places) as PlaceId[], aims: ['open'], parts: ['about'], costs: 0, full: null, seenBy: [], goals: { give: inside.map((x) => ({ that: 'gets', who: x, what: 's:silver', n: 30 })), want: [] } }] : list;
  } } };
};
const world = (want: Goal, answers: Answers = () => null): World => new World(withRulers({ instead: { land: country, court: night, mind: mindful(answers) } }, { plan: only(WELL), league })).wants(me, want, NOTHING);
/** Those who would have to do it say no to these things, so that something else has to be thought of. */
const not = (...aims: Aim[]): Answers => (_, a) => (a.say && (a.verb === 'order' || a.say.aim === 'open') && aims.includes(a.say.aim) ? 'refuses' : null);
const said = (w: World): Act[] => Object.values(w.s.facts).filter((f) => f.by === me && (f.kind === 'order.given' || f.kind === 'asked')).map((f) => f.act!);
const words = (w: World): string[] => said(w).map((a) => `${a.verb} ${a.say?.aim} ${a.say?.about ?? a.about}`);
const signs = (w: World): string[] => w.made('sign').map((f) => f.data.line).filter((x) => x.startsWith('sign.rival'));
const gets = (what: Goal['what'], n?: number): Goal => ({ that: 'gets', who: me, what, ...(n ? { n } : {}) });

const pair = (w: World, a: PersonId, b: PersonId): void => { const { people } = w.s.slices.court; for (const p of [a, b]) people[p]!.kin = people[p]!.kin.filter((x) => x.as !== 'spouse'); Object.assign(people[a]!, { sex: 'f', born: -25 * 360 * DAY }); Object.assign(people[b]!, { sex: 'm', born: -27 * 360 * DAY }); };
/** Something that everybody has heard of before the game begins. */
function heard<K extends FactKind>(w: World, kind: K, where: PlaceId, by: PersonId | null, data: Extract<Fact, { kind: K }>['data'], at = -DAY): FactId {
  const id: FactId = `f:old-${Object.keys(w.s.facts).length}`;
  w.s.facts[id] = { id, kind, at, where, by, who: [], act: null, charges: [], cause: [], seenBy: [me], data } as unknown as Fact;
  (w.s.slices.court.heard[me] ??= []).push({ fact: id, as: data as never, from: 'p:pedlar', at, how: 'told' });
  return id;
}
/** Every place behind stone, so that nobody thinks of storming one. */
const stone = (w: World): World => { for (const p of Object.values(w.s.slices.land.places)) p.wall = 2; return w; };

it('raids a store if silver is what they are after and too few men stand by it', () => {
  const w = stone(world(gets('s:silver', 20), not('take', 'hold', 'collect')));
  w.s.slices.land.places['l:last-light']!.wall = 0;
  w.until(60 * DAY);
  expect(words(w)).toContain('order raid l:last-light');
  expect(signs(w)).toEqual(expect.arrayContaining(['sign.rival.raid.horses', 'sign.rival.raid.herds']));
  expect(w.made('raid.done')).toHaveLength(1);
});
it('shuts a way that others need, and it can be seen at the crossing', () => {
  const w = stone(world(gets('s:silver', 20), not('take', 'raid', 'collect'))).until(60 * DAY);
  expect(words(w)).toContain(`order hold ${SEAT}`);
  expect(signs(w)).toContain('sign.rival.shut.toll');
});
it('writes at night to somebody inside, and marches when they have said yes', () => {
  const at: PlaceId = 'l:red-ford', answers = (does: 'as-you-would' | 'refuses'): Answers => (who, a, s) =>
    (a.say?.aim === 'open' && a.verb === 'offer' ? does : a.verb === 'order' && ['win-over', 'feed'].includes(a.say?.aim ?? '') ? 'refuses'
      // Nobody marches against walls that are shut.
      : a.say?.aim === 'take' && !Object.values(s.facts).some((f) => f.kind === 'answered' && f.act?.say?.aim === 'open' && f.act.verb === 'offer' && f.data.does === 'as-you-would') ? 'refuses' : null);
  const [yes, no] = (['as-you-would', 'refuses'] as const).map((does) => { const w = stone(world(gets(at), answers(does))); w.told(me, { that: 'loses', who: at, what: 's:grain' }); return w.until(80 * DAY); }) as [World, World];
  expect(words(yes).filter((x) => !x.includes('find-out')).slice(0, 2)).toEqual([`offer open ${at}`, `order take ${at}`]);
  expect(signs(yes)).toEqual(expect.arrayContaining(['sign.rival.open.letter', 'sign.rival.open.band']));
  expect(words(no)).toContain(`offer open ${at}`);
  expect(words(no)).not.toContain(`order take ${at}`);
});
it('marries, if there is somebody to marry', () => {
  const other = headOf('sarn-ford'), w = stone(world({ that: 'marries', who: me, what: other }, not('take')));
  pair(w, me, other);
  w.until(60 * DAY);
  expect(said(w).find((a) => a.say?.aim === 'marry')).toMatchObject({ say: { about: other } });
  expect(signs(w)).toContain('sign.rival.marry.cloth');
});
it('takes in whoever has lost the place, and gives them a guard once they have come', () => {
  const at: PlaceId = 'l:sarn-ford', guest = headOf('sarn-ford'), w = stone(world(gets(at), not('take', 'win-over', 'open')));
  for (const x of [at, 'l:last-light'] as PlaceId[]) { w.s.slices.land.places[x]!.answersTo = GREY; heard(w, 'place.left', x, null, { from: 'w:sarn-ford', to: GREY }); }
  w.s.slices.land.places[at]!.holder = 'p:holder-red-ford';
  w.until(200 * DAY);
  expect(words(w)).toEqual(expect.arrayContaining([`order bring ${guest}`]));
  expect(signs(w)).toContain('sign.rival.guest');
});
it('calls others together if what they want is too strong for them alone', () => {
  const w = stone(world(gets('l:grey-stairs'))).until(60 * DAY), letters = said(w).filter((a) => a.verb === 'offer');
  expect(letters.length).toBeGreaterThanOrEqual(2);
  for (const a of letters) expect(a).toMatchObject({ about: GREY, say: { aim: 'take', about: 'l:grey-stairs' } });
  expect(signs(w)).toContain('sign.rival.league.envoys');
});
it('marches on what the league was called for, once the others have said yes', () => {
  const w = stone(world(gets('l:grey-stairs'))).until(200 * DAY), made = w.made('league.made')[0]!, marched = w.made('order.given').find((f) => f.by === me && f.act?.say?.aim === 'take');
  expect(marched?.act).toMatchObject({ say: { about: 'l:grey-stairs' } });
  expect(marched!.at).toBeGreaterThan(made.at);
});
it('offers peace to somebody who has hurt them, if peace is what they want', () => {
  const w = stone(world({ that: 'holds', who: SEAT, what: null }, not('take')));
  heard(w, 'raid.done', 'l:ash-hill', grey, { of: GREY, took: { grain: 50 } });
  w.until(60 * DAY);
  expect(said(w).find((a) => a.verb === 'offer')).toMatchObject({ to: [grey], about: GREY, give: [{ that: 'stays', who: me, what: GREY }], want: [{ that: 'stays', who: grey, what: WELL }] });
  expect(Object.values(w.s.slices.court.vows).filter((v) => v.kind === 'treaty' && v.state === 'open')).toHaveLength(1);
  // From then on nobody marches against them. To look is allowed.
  expect(words(w.until(360 * DAY)).filter((x) => x.startsWith('order') && !x.includes('find-out') && (x.includes('grey-stairs') || x.includes('red-ford')))).toEqual([]);
});
it('builds the wall they have set their heart on', () => {
  const w = world(gets(`${SEAT}/wall`), not('take')).until(60 * DAY);
  expect(words(w)).toContain(`order build ${SEAT}`);
  expect(signs(w)).toContain('sign.rival.mend.timber');
});
it('sends for somebody of their own who lives elsewhere', () => {
  const w = world({ that: 'returns', who: 'p:holder-five-elms', what: SEAT }).until(60 * DAY);
  expect(words(w)).toContain('order bring p:holder-five-elms');
});
it('puts somebody else in the place of a holder who has said no twice', () => {
  const at: PlaceId = 'l:five-elms', w = stone(world({ that: 'holds', who: me, what: at }, not('take', 'win-over')));
  for (let n = 0; n < 2; n++) { const id = heard(w, 'answered', at, 'p:holder-five-elms', { does: 'refuses', asksFor: null }); w.s.facts[id]!.who = [me]; }
  w.until(100 * DAY);
  expect(words(w)).toContain(`order govern ${at}`);
  expect(signs(w)).toContain('sign.rival.holder.inspector');
});
