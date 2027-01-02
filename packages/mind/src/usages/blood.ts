/**
 * Two customs that belong together. Whoever does not avenge a parent, a child, a brother or a sister loses respect, so the family refuses the killer
 * everything and rides with anybody against them. And blood can be paid for, if the family agrees. Forced on them, a price closes nothing.
 */
import type { Act, Aim, Fact, FactId, FactOf, Goal, Int, PersonId, Ref } from '@holds/contracts';
import { ageOf, between, cardOf, holds, homeOf, isFact, isKin, isPerson, isPlace, leaderOf, placeAt, powerOf, type S, serves, YEAR } from '../who.ts';
import { alive, answer, breach, came, custom, type Custom, type Does, dueAt, firstly, hurtBy, isKilling, isRequest, keeps, knows, nothing, said, saysYes, tells, without, wrongs } from './common.ts';

const REVENGE = 'revenge', PRICE = 'blood-price', FAMILY = new Set(['parent', 'child', 'sibling']), ADULT = 15;
type Killing = FactOf<'person.died'> & { by: PersonId };
const victimOf = (f: Fact): PersonId => f.who[0]!;
const family = (whose: PersonId, s: S): PersonId[] => (s.slices.court.people[whose]?.kin ?? []).filter((k) => FAMILY.has(k.as)).map((k) => k.who);
/** Who speaks for the family: a parent if one is alive, and otherwise the eldest of the others who is grown up and has not done it. */
export function headOf(f: Killing, s: S): PersonId | null {
  const dead = victimOf(f), all = family(dead, s).filter((x) => x !== f.by && x !== leaderOf(s) && alive(x, s) && ageOf(x, s) >= ADULT);
  const parent = (x: PersonId): Int => Number(!!s.slices.court.people[dead]!.kin.some((k) => k.who === x && k.as === 'parent'));
  return all.reduce<PersonId | null>((a, b) => (a === null || parent(b) > parent(a) || (parent(b) === parent(a) && ageOf(b, s) > ageOf(a, s)) ? b : a), null);
}
/** What an act has to do with this death: it names the dead one, the killing, or an asking that names it. */
function names(a: Act, f: Killing, s: S): boolean {
  const on = (x: Ref | null | undefined): boolean => x === f.id || x === victimOf(f);
  return on(a.about) || on(a.say?.about) || (isFact(a.about) && !!s.facts[a.about]?.act && on(s.facts[a.about]!.act!.about)) || a.want.some((g) => on(g.what) || on(g.who));
}
/** The family has taken a price for it, or whoever did it is dead. */
function closed(f: Killing, s: S): boolean {
  if (!alive(f.by, s)) return true;
  return (s.about[victimOf(f)] ?? []).concat(s.about[f.id] ?? []).some((id) => { const x = s.facts[id]; return x?.kind === 'answered' && !!x.act && x.act.verb === 'offer' && saysYes(x.data.does) && said(x, PRICE, 'told') && names(x.act, f, s); });
}
/** The deaths in their family that are open, as far as they know who did it. */
function open(who: PersonId, s: S): Killing[] {
  const out: Killing[] = [];
  for (const dead of family(who, s)) for (const id of s.about[dead] ?? []) { const f = s.facts[id]; if (isKilling(f, s) && victimOf(f) === dead && f.by !== who && knows(who, f.id, s) && !closed(f, s)) out.push(f); }
  return out;
}
/** Whoever is asked for the killer and keeps them has taken it on themselves. */
function shelters(by: PersonId, f: Killing, who: PersonId, s: S): boolean {
  if (by === f.by) return true;
  for (const x of between(who, by, s)) {
    if (x.at < f.at) return false;
    const about = x.by === by && x.act?.verb === 'refuse' && isFact(x.act.about) ? s.facts[x.act.about]?.act : undefined;
    if (about?.by === who && (about.want.some((g) => g.who === f.by || g.what === f.by) || about.about === f.by || names(about, f, s))) return true;
  }
  return false;
}
const AGAINST = new Set<Aim>(['take', 'chase', 'raid', 'burn']);
/** They are asked to go against whoever did it, or where those live. */
function hits(a: Act, f: Killing, s: S): boolean {
  const power = powerOf(f.by, s), on = (x: Ref | null | undefined): boolean => !!x && (x === f.by || (x === power && s.slices.rivals.powers[power]?.head === f.by) || (isPlace(x) && (placeAt(x, s)?.holder === f.by || homeOf(f.by, s) === x)));
  return ((a.verb === 'call' || a.verb === 'order' || a.verb === 'ask') && ((!!a.say && AGAINST.has(a.say.aim) && on(a.say.about)) || (a.verb === 'call' && on(a.about)))) || a.want.some((g) => g.that === 'comes' && on(g.what));
}

/** What a herd is worth, counted in sheep. One silver buys one. */
const SHEEP: Readonly<Record<string, Int>> = { 's:horses': 7, 's:cattle': 7, 's:sheep': 1, 's:silver': 1 };
const NINE = 9 * 7;
const kinOf = (f: Killing, s: S): PersonId[] => family(victimOf(f), s);
const paid = (a: Act, f: Killing, s: S): Int => a.give.reduce((n, g) => n + (kinOf(f, s).some((x) => x === g.who || (isPlace(g.who) && placeAt(g.who, s)?.holder === x)) ? (g.n ?? 0) * (SHEEP[g.what ?? ''] ?? 0) : 0), 0);
/** Nine horses for anybody, nine more if they led people, and nine more if the one who speaks for the family loved them. */
const asks = (who: PersonId, f: Killing, s: S): Int => NINE * (1 + Number(f.charges.length > 0 && kinOf(f, s).some((x) => holds(x, s).length > 0)) + Number(cardOf(who, s).caresFor.includes(victimOf(f))));
/** It is offered for this death, to somebody of the family. */
const isOffer = (a: Act, f: Killing, s: S): boolean => a.verb === 'offer' && names(a, f, s) && a.to.some((x) => kinOf(f, s).includes(x));
/** What they want of whoever offers can only be had by a war, so no price is enough. */
const wantsWar = (who: PersonId, by: PersonId, s: S): boolean => {
  const own = powerOf(who, s), want = cardOf(who, s).want, theirs = (x: Ref | null): boolean => isPlace(x) && (placeAt(x, s)?.holder === by || (!!powerOf(by, s) && placeAt(x, s)?.answersTo === powerOf(by, s)));
  return ((want.that === 'loses' || want.that === 'dies') && want.who === by) || (want.that === 'gets' && want.who === who && theirs(want.what))
    || (!!own && s.slices.rivals.powers[own]?.head === who && (s.slices.rivals.plans[own] ?? []).some((p) => !p.doNot && AGAINST.has(p.aim) && (p.about === powerOf(by, s) || theirs(p.about as Ref))));
};

export const revenge: Custom = {
  turns(_k, who, asked, d, s) {
    if (!asked.to.includes(who)) return d;
    const all = open(who, s), hit = all.find((f) => hits(asked, f, s));
    if (hit) return d.because.some((r) => r.kind === 'cannot') ? d : { ...d, does: 'as-you-would', asksFor: null, hides: null, because: firstly(custom(REVENGE, hit.id), d.because) };
    const from = all.find((f) => shelters(asked.by, f, who, s));
    return from && !all.some((f) => isOffer(asked, f, s)) && (isRequest(asked) || asked.verb === 'order' || asked.verb === 'call') ? { ...d, does: 'refuses', asksFor: null, hides: null, because: firstly(custom(REVENGE, from.id), d.because) } : d;
  },
  /** No gift of theirs is one. */
  takes: (_k, who, f, s) => (f.by && f.kind === 'shared' && open(who, s).some((x) => shelters(f.by!, x, who, s)) ? without(who, f, s) : null),
  news(_k, who, f, s): Does | null {
    const you = leaderOf(s);
    if (isKilling(f, s) && knows(you, f.id, s)) return { ...nothing(), facts: tells(REVENGE, isKin(who, victimOf(f), s) ? who : null, [f.id], s) };
    // The leader hears of it from somebody who knew.
    const of = f.kind === 'said' && f.by === who && f.act?.to.includes(you) && isFact(f.act.about) ? s.facts[f.act.about] : undefined;
    return isKilling(of, s) ? { ...nothing(), facts: tells(REVENGE, who, [of.id], s) } : null;
  },
  /** A year has passed since somebody of the leader's own family was killed. */
  dates(s, until) {
    const now = s.slices.time.now, you = leaderOf(s);
    return open(you, s).filter((f) => f.at + YEAR > now && f.at + YEAR <= until).map((f) => dueAt(f.at + YEAR, { id: REVENGE, what: 'waited', fact: f.id }));
  },
  due(_k, d, s): Does | null {
    const you = leaderOf(s), f = d.fact ? s.facts[d.fact] : undefined;
    if (!isKilling(f, s) || !open(you, s).includes(f) || acted(f, s)) return null;
    const own = kinOf(f, s).filter((x) => x !== you && x !== f.by && alive(x, s) && keeps(x, REVENGE, s)), others = (Object.values(s.slices.land.places).map((p) => p.holder)).filter((x): x is PersonId => alive(x, s) && x !== f.by && serves(x, you, s) && keeps(x, REVENGE, s) && knows(x, f.id, s));
    const all = [...new Set([...own, ...others])], first = all[0];
    // They have had a year since somebody said it.
    return first ? { ...nothing(), facts: came(REVENGE, 'told', s) ? [breach(REVENGE, first, you, 2, f.id, s, true, all.slice(1))] : tells(REVENGE, first, [f.id], s) } : null;
  },
};
/** The leader has ridden against them, sent somebody, or judged them. */
function acted(f: Killing, s: S): boolean {
  for (const id of s.about[leaderOf(s)] ?? []) { const x = s.facts[id]; if (x && x.at >= f.at && x.by === leaderOf(s) && x.act && (hits(x.act, f, s) || (x.kind === 'judged' && x.act.to.includes(f.by)))) return true; }
  return false;
}

/** The death that somebody is offered a price for. */
const offered = (who: PersonId, asked: Act, s: S): Killing | null => (asked.to.includes(who) ? open(who, s).find((f) => isOffer(asked, f, s)) ?? null : null);
export const bloodPrice: Custom = {
  instead(_k, who, asked, s) {
    const f = offered(who, asked, s);
    if (!f) return null;
    // Nobody decides it for whoever speaks for the family, and nobody sells a brother for less than he was.
    if (headOf(f, s) !== who) return answer(who, asked, 'refuses', [custom(PRICE, f.id)]);
    if (wantsWar(who, asked.by, s)) return answer(who, asked, 'refuses', [{ ...custom(REVENGE, f.id), kind: 'want' }, custom(PRICE, f.id)]);
    const need = asks(who, f, s), what: Goal = { that: 'gets', who, what: asked.give.find((g) => (SHEEP[g.what ?? ''] ?? 0) > 0)?.what ?? 's:silver' };
    return paid(asked, f, s) >= need ? answer(who, asked, 'as-you-would', [custom(PRICE, f.id)]) : { ...answer(who, asked, 'asks-for', [custom(PRICE, f.id)]), asksFor: { ...what, n: Math.ceil(need / SHEEP[what.what!]!) } };
  },
  /** A yes ends it for all of them. */
  answers(_k, who, f, s): Does | null {
    if (f.kind !== 'answered' || !f.act || !saysYes(f.data.does)) return null;
    for (const dead of family(who, s)) for (const id of s.about[dead] ?? []) {
      const x = s.facts[id];
      if (isKilling(x, s) && victimOf(x) === dead && headOf(x, s) === who && isOffer(f.act, x, s)) return { ...nothing(), heals: kinOf(x, s).filter((y) => alive(y, s)).flatMap((y) => wounds(y, x, s).map((i): [PersonId, FactId, FactId] => [y, i, f.id])) };
    }
    return null;
  },
  /** What a judge makes them take, or somebody sends without asking, is no price and no present. */
  takes: (_k, who, f, s) => (forced(who, f, s) ? without(who, f, s) : null),
  news(_k, who, f, s): Does | null {
    const you = leaderOf(s), a = f.act;
    // Whoever asks the leader for the killer says what else there is.
    if (f.kind === 'asked' && f.by === who && a?.to.includes(you) && open(who, s).some((x) => names(a, x, s) || a.want.some((g) => g.who === x.by || g.what === x.by))) return { ...nothing(), facts: tells(PRICE, who, [f.id], s) };
    const x = forced(who, f, s);
    return x && f.by && headOf(x, s) === who && !hurtBy(PRICE, who, f.id, s) ? { ...nothing(), facts: wrongs(PRICE, who, f.by, 1, f.id, s, [], [x.id]) } : null;
  },
};
/** The injuries this death has left them with, whoever they hold it against. */
const wounds = (who: PersonId, x: Killing, s: S): FactId[] => (s.slices.mind.stances[who] ?? []).flatMap((y) => y.injuries.filter((i) => !i.repairedBy && (i.fact === x.id || !!s.facts[i.fact]?.cause.includes(x.id))).map((i) => i.fact));
/** Something is given for this death that the family has not said yes to. */
const forced = (who: PersonId, f: Fact, s: S): Killing | null =>
  ((f.kind === 'judged' || f.kind === 'shared') && f.act && f.act.give.length > 0 ? open(who, s).find((x) => names(f.act!, x, s) && paid(f.act!, x, s) > 0) ?? null : null);
