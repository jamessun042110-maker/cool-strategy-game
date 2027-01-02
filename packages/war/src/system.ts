/** War as the kernel sees it: who answers which act, and what follows from what happens elsewhere. */
import type { Act, BandId, Casting, FactId, KnownBand, Make, PersonId, PlaceId, PowerId } from '@holds/contracts';
import { call, called, callsFor, can as canCall, chooses, notAsked, reaches, settles, wouldCome } from './call.ts';
import { can as canAsk, carts, day, first, takesAlong } from './food.ts';
import { bandsFor } from './known.ts';
import { crosses, strangers, trespass, warOf } from './near.ts';
import { boards, can as canFree, deal, gives, month, overWith, peace, rescues } from './held.ts';
import { gathers, mustered, scene as musterScene } from './muster.ts';
import { bent, burns, giver, unwilling } from './day/end.ts';
import { briefed, dawn, evening, far, meets, type Meets, next, said, turnsBack } from './day/field.ts';
import { can as canFight, scene } from './day/look.ts';
import { tempted, walks } from './day/eve.ts';
import { ends } from './over.ts';
import { can as canPay, guardOf, payday, pays, posted, raises, sized } from './pay.ts';
import { came, heirs, leads, leavesWith, setOut, sight, sighted } from './road.ts';
import { begins, can as canSiege, dated, fifth, late, measured, offered, rations, sallies, shut, siegeAt } from './siege.ts';
import { can as canShare, ruled } from './spoils.ts';
import { also, bandsIn, bandsOf, base, byId, type C, DAY, handsAt, lately, leaderOf, menIn, NOBODY, nothing, order, type Out, placeAt, placeOf, present, type S, seatOf, standsAt, under } from './world.ts';

/** What stands at a place if somebody comes: the garrison, half the hands at home, and the wall. */
function strength(at: PlaceId, s: S): number {
  const p = placeAt(at, s);
  if (!p) return 0;
  const men = menIn(bandsOf({ mine: s.slices.war as C['mine'] }, (b) => b.of === p.answersTo && standsAt(b) === p.id)) + Math.floor(handsAt(p, s.slices.war) / 2);
  return Math.floor((men * [125, 150, 200][p.wall]!) / 100);
}

/** Every power has one paid guard at its seat, under a captain who lives there. */
function begin(c: C): Out & { cast: Casting[] } {
  const powers = Object.values(c.s.slices.rivals.powers).sort(byId), cast: Casting[] = [];
  for (const w of powers) {
    const seat = placeAt(w.seat, c.s), captain: PersonId = `p:captain-${w.id.slice(2)}`;
    raises(w, captain, guardOf(w, c), c);
    cast.push({ id: captain, as: 'captain', at: w.seat, people: seat?.people ?? 'n:river', of: w.id });
  }
  return { ...nothing(c), cast, dues: [first(c.s.slices.time.now), payday(c.s.slices.time.now)] };
}

/** Somebody has come to the place they were sent against. */
function attack(a: Act, c: C, how: Meets['how']): Out {
  const place = placeAt(a.at, c.s), ours = bandsIn(a, c), of = ours[0]?.of ?? under(a.by, c.s);
  // It follows from their coming, whoever sent them.
  const cause = [...coming(a, c), ...(place && of ? callsFor([of, place.answersTo ?? NOBODY], place.id, c) : [])];
  if (!place || !of || ours.length === 0) return done(a, c);
  const no = a.say?.aim === 'burn' && place.answersTo === of ? unwilling(a.by, giver(a, of, c), place.id, c) : null;
  if (no) return { ...done(a, c), facts: [bent(a.by, place.id, no, c, cause, a)] };
  if (a.say?.aim === 'burn' && placeOf(a.by, c.s) === place.id && place.answersTo === of) return { ...done(a, c), facts: [burns(place.id, a.by, a, c, cause), order(a, c, 'burn', [0])] };
  if (place.answersTo === of) return siegeAt(place.id, c) && a.say?.aim === 'take' ? sallies(a, of, cause, c) : done(a, c);
  // With a day more than five days off it is a siege.
  if (a.say?.aim === 'take' && (a.say.by ?? 0) > c.s.slices.time.now + 5 * DAY) return begins(a, of, cause, c);
  return meets({ at: place.id, how, cause, act: a, sides: [of, place.answersTo ?? NOBODY] }, c);
}
const coming = (a: Act, c: C): FactId[] => { const [last] = lately(c.s, a.by, c.s.slices.time.now, 'came'); return [...(a.cause ?? []), ...(last ? [last.id] : [])]; };
const done = (a: Act, c: C): Out => ({ ...nothing(c), facts: [order(a, c, a.say?.aim ?? 'hold', coming(a, c))] });

export const make: Make<'war'> = () => ({
  api: { strength, shut, atWar: (a, b, s) => warOf(a, b, { s, mine: s.slices.war } as C), wouldCome: (power: PowerId, _say, s) => wouldCome(power, s) },
  system: {
    owns: 'war',
    begin: (_setup, c) => begin(c),
    due(d, c) {
      switch (d.what) {
        case 'field.eve': return evening(d.data as unknown as Meets, c);
        case 'field.dawn': return dawn(d.data as unknown as Meets, c);
        case 'field.far': return far(d.data as unknown as Meets, c);
        case 'field.breath': return next(c);
        case 'sight': return sight(d.data, c);
        case 'leaves': return d.act ? leavesWith(d.data as BandId, d.act, c) : nothing(c);
        case 'mustered': return mustered(d.data as FactId, c);
        case 'not-asked': { const x = d.data as { who: PersonId; call: FactId }; return notAsked(x.who, x.call, c); }
        case 'day': posted(c); return also(day(c), month(c), ends(c));
        case 'pay': { const paid = pays(c); return also(paid, boards(paid.facts, c)); }
        case 'carts': return carts(d.data, c);
        case 'siege': return fifth(d.data, c);
        case 'siege.set': return late(d.data, d.act, c);
        case 'siege.date': return dated(d.data, c);
        default: return nothing(c);
      }
    },
    hear(f, c) {
      switch (f.kind) {
        case 'set-out': return also(takesAlong(f, c), setOut(f, c), turnsBack(f, c), sighted(f, c), strangers(f, c));
        case 'came': return also(came(f, c), trespass(f, c), crosses(f, c), gathers(f.where ?? 'l:', c));
        case 'war.called': return called(f, c);
        case 'person.died': heirs(f.who, c); for (const who of f.who) delete c.mine.taken[who]; return nothing(c);
        case 'yielded': return f.data.place ? rescues(f.data.place, f.data.to, c.s.slices.rivals.powers[f.data.to]?.head ?? null, [f.id], c) : nothing(c);
        case 'post.given': posted(c); return nothing(c);
        case 'order.given': { const rule = ruled(f, c); if (rule) return rule; } measured(f, c); if (f.act?.say) briefed(f.act.to, f.act.say, c); return sized(f, c);
        case 'claim.made': return chooses(f.data.of, f.data.as, f.id, c);
        case 'ruler.named': return also(nothing(c), ...Object.values(c.s.slices.rivals.powers).filter((w) => w.claims === f.data.of).map((w) => chooses(w.id, f.data.of, f.id, c)));
        case 'vow.made': return also(settles(f, c), deal(f, c), peace(f, c));
        case 'answered': return also(deal(f, c), tempted(f, c));
        case 'order.done': return walks(f, c);
        case 'war.over': return overWith(f, c);
        case 'field.won': return rescues(f.where, f.data.of, f.by, [f.id], c);
        case 'gate.opened': { const of = f.by && under(f.by, c.s); return of ? rescues(f.where, of, f.by, [f.id], c) : nothing(c); }
        case 'said': case 'asked': offered(f, c); return also(settles(f, c), deal(f, c));
        default: return nothing(c);
      }
    },
    news: reaches,
    act: { call, yield: (a, c) => (c.mine.field?.standards.some((x) => x.who === a.by) ? said(a, c) : gives(a, c)), stand: said, ride: said, 'send-rider': said, loose: said, shout: said, 'break-off': said },
    aim: {
      take: (a, c) => attack(a, c, 'assault'), raid: (a, c) => attack(a, c, 'raid'), burn: (a, c) => attack(a, c, 'assault'),
      chase: done, cross: done,
      // Whoever walked beside somebody has nothing to report.
      escort: (a, c) => (a.say?.means.bands.length ? nothing(c) : done(a, c)),
    },
    see(who, c) {
      const taken = c.mine.taken[who], field = scene(who, c) ?? musterScene(who, c);
      return { bands: bandsFor(who, c), captive: taken ? { ...taken } : null, ...(field ? { scene: field } : {}) };
    },
    can: (who, c) => [...canFight(who, c), ...canCall(who, c), ...leads(who, c), ...canAsk(who, c), ...canSiege(who, c), ...rations(who, c), ...canPay(who, c), ...canShare(who, c), ...canFree(who, c)],
  },
});
