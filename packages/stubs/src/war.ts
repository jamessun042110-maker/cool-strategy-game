import type { Act, Aim, Band, BandId, Ctx, Emits, FactId, Make, NewFact, Outcome, PersonId, PlaceId, PowerId, Ref } from '@holds/contracts';
import { act, base, byId, DAY, due, form, nothing, placeOf, powerOf, present, say, seatOf, under, type S } from './common.ts';

type C = Ctx<'war'>;
type Made = NewFact<Emits['war']>;
const GUARD = 7, LEVY = 3, SERVICE = 40 * DAY;
const at = (b: Band): PlaceId | null => (typeof b.at === 'string' ? base(b.at) : null);
const bandsAt = (place: PlaceId, of: PowerId | null, s: S): Band[] => Object.values(s.slices.war.bands).filter((b) => b.of === of && at(b) === place).sort(byId);
const menIn = (list: Band[]): number => list.reduce((n, b) => n + b.men, 0);
const strength = (place: PlaceId, s: S): number => {
  const p = s.slices.land.places[base(place)];
  return p ? menIn(bandsAt(p.id, p.answersTo, s)) + Math.floor(p.households / 6) + 50 * p.wall : 0;
};
/** There is war as long as the riders of one are called against a place of the other. */
const warOf = (a: PowerId, b: PowerId, s: S): FactId | null => {
  const heads = [a, b].map((w) => s.slices.rivals.powers[w]?.head), against = (x: Ref | null): PowerId | null => (x?.startsWith('l:') ? (s.slices.land.places[base(x as PlaceId)]?.answersTo ?? null) : null);
  return s.slices.war.calls.find((x) => (x.by === heads[0] && against(x.say.about) === b) || (x.by === heads[1] && against(x.say.about) === a))?.fact ?? null;
};
const plain = (s: S, where: PlaceId | null, by: PersonId | null, cause: NewFact['cause']) =>
  ({ at: s.slices.time.now, where, by, who: [], act: null, charges: [], cause, seenBy: where ? present(where, s) : by ? [by] : [] });

/** A battle is a comparison of numbers. Whoever has more men wins and loses one in ten, the other one in five. */
export const war: Make<'war'> = () => ({
  api: {
    strength,
    atWar: warOf,
    wouldCome: (power, _say, s) => Object.values(s.slices.land.places).filter((p) => p.answersTo === power && p.holder && s.slices.rivals.powers[power]?.seat !== p.id)
      .sort(byId).map((p) => ({ who: p.holder!, men: Math.floor(p.households / LEVY) })),
  },
  system: {
    owns: 'war',
    /** Every power has one paid guard at its seat, under a captain who lives there. */
    begin(_setup, c) {
      const powers = Object.values(c.s.slices.rivals.powers).sort(byId), { places } = c.s.slices.land;
      for (const w of powers) {
        const id: BandId = `b:guard-${w.id.slice(2)}`, men = Math.max(40, Math.floor((places[w.seat]?.households ?? 300) / GUARD));
        c.mine.bands[id] = { id, of: w.id, captain: `p:captain-${w.id.slice(2)}`, from: null, men, mounted: false, at: w.seat, homeBy: null, food: 10 * men, unpaid: 0 };
      }
      return { ...nothing(c), cast: powers.map((w) => ({ id: c.mine.bands[`b:guard-${w.id.slice(2)}`]!.captain, as: 'captain' as const, at: w.seat, people: places[w.seat]?.people ?? 'n:river', of: w.id })) };
    },
    due(d, c) {
      if (d.what === 'mustered' && d.act) {
        const call = c.mine.calls.find((x) => x.by === d.act!.by), of = under(d.act.by, c.s);
        if (!call || !of) return nothing(c);
        const came = bandsAt(base(d.act.at), of, c.s).filter((b) => b.from !== null).map((b) => b.captain);
        return { ...nothing(c), facts: [{ ...plain(c.s, base(d.act.at), d.act.by, [call.fact]), kind: 'mustered', who: came, data: null }] };
      }
      if (d.what === 'home') {
        const b = c.mine.bands[d.data as BandId];
        return b?.from ? { ...nothing(c), acts: [homewards(b, b.from)] } : nothing(c);
      }
      return nothing(c);
    },
    hear(f, c) {
      const facts: Made[] = [];
      if (f.kind === 'war.called' && f.act) {
        c.mine.calls = [...c.mine.calls.filter((x) => x.by !== f.by), { fact: f.id, by: f.act.by, say: f.act.say ?? say({ aim: 'hold' }), answers: {} }];
        return { ...nothing(c), dues: [due('war', 'mustered', f.at + 10 * DAY, null, f.act)] };
      }
      if (f.kind === 'person.died') for (const b of Object.values(c.mine.bands)) if (f.who.includes(b.captain)) {
        const next = present(b.from ?? c.s.slices.rivals.powers[b.of]?.seat ?? 'l:nowhere', c.s).filter((p) => p !== c.s.slices.court.leader && !f.who.includes(p)).sort()[0];
        if (next) b.captain = next; else delete c.mine.bands[b.id];
      }
      // `set-out` puts the bands on the road with whoever leads them, `came` takes them off it.
      if (f.kind !== 'set-out' && f.kind !== 'came') return nothing(c);
      for (const id of f.act?.say?.means.bands ?? []) {
        const b = c.mine.bands[id], body = f.by ? c.s.slices.time.bodies[f.by]?.at : null;
        if (!b || !f.by) continue;
        const common = { ...plain(c.s, f.where, f.by, [f.id]), seenBy: f.seenBy, data: { band: id, of: b.of, men: b.men } };
        if (f.kind === 'came') {
          const from = typeof b.at === 'string' ? null : b.at.road[0], land = f.where ? c.s.slices.land.places[base(f.where)] : null, whose = land?.answersTo ?? null;
          b.at = f.where ?? b.at;
          // Only a country with borders has any to cross.
          if (from && land && land.held !== undefined && whose && whose !== b.of && c.s.slices.land.places[from]?.answersTo !== whose && !warOf(b.of, whose, c.s))
            facts.push({ ...common, kind: 'border.crossed', data: { of: whose, by: b.of, over: c.ask.land.beside?.(land.id, c.s).find((x) => x.at === from)?.over[0] ?? null, men: b.men } });
          facts.push({ ...common, kind: 'band.arrived' });
          if (b.from !== null && b.from === f.where && f.act?.say?.aim === 'come-back') delete c.mine.bands[id];
          continue;
        }
        if (body && typeof body !== 'string') b.at = { ...body, road: [...body.road] };
        facts.push({ ...common, kind: 'band.left' });
        const next = body && typeof body !== 'string' ? body.road[1] : null, place = next ? c.s.slices.land.places[next] : null;
        if (place && HARMS.includes(f.act?.say?.aim ?? 'hold') && place.answersTo !== b.of && base(f.act!.at) === place.id)
          facts.push({ ...plain(c.s, place.id, null, [f.id]), kind: 'enemy-in-sight', data: { of: b.of, men: b.men } });
      }
      return { ...nothing(c), facts };
    },
    /** A call has reached somebody. They decide in that minute, and set out if they will. */
    news(who, h, c) {
      const f = c.s.facts[h.fact];
      if (f?.kind !== 'war.called' || !f.act || !f.act.to.includes(who) || f.by === who) return nothing(c);
      const call = c.mine.calls.find((x) => x.fact === f.id), home = c.s.slices.court.people[who]?.home, p = home ? c.s.slices.land.places[home] : null;
      if (!call || !p || call.answers[who]) return nothing(c);
      const answer = c.ask.mind.decide(who, f.act, c.s).does, comes = answer === 'as-you-would' || answer === 'usual' || answer === 'own-way';
      call.answers[who] = comes ? 'full' : 'excuse';
      const of = under(who, c.s);
      if (!comes || !of) return nothing(c);
      const id: BandId = `b:levy-${p.id.slice(2)}`, men = Math.floor(p.households / LEVY), now = c.s.slices.time.now;
      if (c.mine.bands[id]) return nothing(c);
      c.mine.bands[id] = { id, of, captain: who, from: p.id, men, mounted: false, at: p.id, homeBy: now + SERVICE, food: 10 * men, unpaid: 0 };
      const go = act({ by: who, verb: 'go', venue: 'road', at: f.act.at, about: f.act.about, cause: [f.id], say: say({ aim: 'hold', at: base(f.act.at), means: { stock: {}, bands: [id], people: [] } }) });
      return { ...nothing(c), acts: [go], dues: [due('war', 'home', now + SERVICE, id)] };
    },
    act: {
      call(a, c) {
        const fact: Made = { ...plain(c.s, base(a.at), a.by, a.cause ?? []), kind: 'war.called', who: a.to, act: a, data: null, charges: c.ask.mind.charge(a, c.s), seenBy: [a.by, ...a.before] };
        return { ...nothing(c), facts: [fact] };
      },
      yield: (_a, c) => nothing(c), stand: (_a, c) => nothing(c), ride: (_a, c) => nothing(c), 'send-rider': (_a, c) => nothing(c), loose: (_a, c) => nothing(c),
      shout: (_a, c) => nothing(c), 'break-off': (_a, c) => nothing(c),
    },
    aim: {
      take: (a, c) => attack(a, c, 'take'), raid: (a, c) => attack(a, c, 'raid'), burn: (a, c) => attack(a, c, 'burn'),
      train: (a, c) => done(a, c, 'train'), divide: (a, c) => done(a, c, 'divide'), free: (a, c) => done(a, c, 'free'),
      chase: (a, c) => done(a, c, 'chase'), escort: (a, c) => done(a, c, 'escort'), cross: (a, c) => done(a, c, 'cross'),
    },
    see(who, c) {
      const mine = under(who, c.s), here = placeOf(who, c.s), { now } = c.s.slices.time, taken = c.mine.taken[who];
      const seen = Object.values(c.mine.bands).filter((b) => b.of === mine || (here !== null && at(b) === here)).sort(byId);
      return {
        bands: seen.map((b) => ({
          id: b.id, whose: b.of, men: { value: b.men, saidBy: null, asOf: now, how: 'counted' as const },
          at: { value: typeof b.at === 'string' ? b.at : b.at.road[1], saidBy: null, asOf: now, how: 'told' as const },
        })),
        captive: taken ? { ...taken } : null,
      };
    },
    /** The call goes out from home, to everybody who holds a place of theirs. */
    can(who, c) {
      const own = powerOf(who, c.s), here = placeOf(who, c.s);
      if (!own || here !== own.seat || c.s.slices.affairs.meeting) return [];
      const to = Object.values(c.s.slices.land.places).filter((p) => p.answersTo === own.id && p.holder && p.holder !== who).sort(byId).map((p) => p.holder!);
      const goals = Object.values(c.s.slices.land.places).filter((p) => p.answersTo !== own.id).sort(byId).map((p) => p.id);
      if (to.length === 0 || goals.length === 0) return [];
      const { quarters = {}, crafts = {} } = c.s.slices.land.city ?? {}, stay = [...Object.values(crafts), ...Object.values(quarters)].filter((x) => x.at === here).map((x) => x.id).sort();
      return [form({ verb: 'call', at: here, venue: 'hall', to, upTo: to.length, about: goals, aims: ['take', 'raid', 'hold'], parts: ['aim', 'about', ...(stay.length > 0 ? ['means' as const] : [])], ...(stay.length > 0 ? { means: { stock: {}, bands: [], people: [], stay } } : {}), seenBy: present(here, c.s).filter((p) => p !== who && !to.includes(p)) })];
    },
  },
});
const HARMS: readonly Aim[] = ['take', 'raid', 'burn'];

const homewards = (b: Band, home: PlaceId): Act =>
  act({ by: b.captain, verb: 'go', venue: 'road', at: home, about: home, cause: [], say: say({ aim: 'come-back', at: home, means: { stock: {}, bands: [b.id], people: [] } }) });

function done(a: Act, c: C, aim: Aim, more: Made[] = [], acts: Act[] = []): Outcome<'war'> {
  return { ...nothing(c), acts, facts: [...more, { ...plain(c.s, base(a.at), a.by, a.cause ?? []), kind: 'order.done', act: a, data: { aim }, seenBy: [a.by] }] };
}
/** They have come to the place they were sent against. */
function attack(a: Act, c: C, aim: 'take' | 'raid' | 'burn'): Outcome<'war'> {
  const place = c.s.slices.land.places[base(a.at)], ours = (a.say?.means.bands ?? []).flatMap((id) => (c.mine.bands[id] ? [c.mine.bands[id]!] : []));
  const of = ours[0]?.of ?? under(a.by, c.s);
  if (!place || !of || ours.length === 0 || place.answersTo === of) return done(a, c, aim);
  const theirs = bandsAt(place.id, place.answersTo, c.s).map((b) => c.mine.bands[b.id]!), men: [number, number] = [menIn(ours), strength(place.id, c.s)], wins = aim === 'take' ? men[0] > men[1] : 2 * men[0] > men[1];
  const lose = (list: Band[], part: number): number => list.reduce((n, b) => { const k = Math.floor(b.men / part); b.men -= k; return n + k; }, 0);
  const [lost, fell] = [lose(ours, wins ? 10 : 5), lose(theirs, wins ? 5 : 10)], here = plain(c.s, place.id, a.by, a.cause ?? []);
  // Bands that are only visiting go home again. Whoever has taken a place stays there.
  const back = wins && aim === 'take' ? [] : ours.map((b) => homewards(b, b.from ?? seatOf(c.s.slices.rivals.powers[b.of]?.head ?? b.captain, c.s)));
  const seen = { ...here, cause: here.cause }, won = { of, over: place.answersTo, men, lost }, beaten = { of, to: place.answersTo, men, lost };
  const facts: Made[] = [];
  if (!wins) {
    facts.push({ ...seen, kind: 'field.lost', act: a, data: beaten });
    if (place.answersTo) facts.push({ ...seen, by: place.holder, kind: 'field.won', data: { of: place.answersTo, over: of, men: [men[1], men[0]], lost: fell } });
    facts.push({ ...seen, kind: 'order.bent', act: a, data: { aim }, seenBy: [a.by], because: [{ kind: 'cannot', weight: 1, fact: null, fn: null, line: 'because.outnumbered' }] });
    return { ...nothing(c), facts, acts: back };
  }
  if (aim === 'raid') {
    const grain = Math.min(place.stock.grain, men[0]);
    facts.push({ ...seen, kind: 'raid.done', act: a, data: { of, took: { grain } } });
    facts.push({ ...seen, kind: 'stock.drawn', data: { from: place.id, stock: 'grain', n: grain, to: c.s.slices.rivals.powers[of]?.seat ?? null } });
  } else {
    facts.push({ ...seen, kind: 'field.won', act: a, data: won });
    if (place.answersTo) facts.push({ ...seen, by: place.holder, kind: 'field.lost', data: { of: place.answersTo, to: of, men: [men[1], men[0]], lost: fell } });
    if (aim === 'take') facts.push({ ...seen, kind: 'gate.opened', act: a, data: null });
    else facts.push({ ...seen, kind: 'place.burned', act: a, data: { households: place.households } });
  }
  return done(a, c, aim, facts, back);
}
