/**
 * What must hold for every piece of news in every campaign, looked for by walking over all that happened and all that was heard.
 * Each function gives back what it found, in words, and an empty list if nothing is wrong. They see only facts, news and the way from place to place.
 */
import type { Act, Fact, FactId, FactKind, Goal, Minute, PersonId, Ref, View, Whereabouts } from '@holds/contracts';
import { DAY, MONTH, same, YOU, type Stage, type Told } from './stage.ts';

/** Since when somebody has known something. What they knew at the deal counts from the beginning. */
export type Known = (who: PersonId, id: FactId) => Minute | null;
export function known(g: Stage): Known {
  const first = new Map<string, Minute>();
  for (const [who, list] of Object.entries(g.knew)) for (const h of list ?? []) first.set(`${who} ${h.fact}`, h.at);
  for (const x of g.told) if (!first.has(`${x.who} ${x.news.fact}`)) first.set(`${x.who} ${x.news.fact}`, x.now);
  return (who, id) => first.get(`${who} ${id}`) ?? null;
}
const by = (at: Minute | null, now: Minute): boolean => at !== null && at <= now;
const isFact = (x: unknown): x is FactId => typeof x === 'string' && /^f:\d+$/.test(x);
const on = (now: Minute): string => `on day ${Math.floor(now / DAY)}`;

/** Whoever has done a thing knows of it, whether they have heard of it or not. */
const doers = (g: Stage): ((who: PersonId, id: FactId) => boolean) => {
  const facts = new Map(g.facts.map((f) => [f.id, f]));
  return (who, id) => { const f = facts.get(id); return f !== undefined && (f.by === who || f.act?.by === who); };
};

/** Whoever passed something on had heard it by then, or had done it. */
export function sources(g: Stage, since = known(g)): string[] {
  const did = doers(g);
  return g.told.filter((x) => x.news.from !== null && x.news.from !== x.who && !by(since(x.news.from, x.news.fact), x.now) && !did(x.news.from, x.news.fact))
    .map((x) => `${x.who} has ${x.news.fact} from ${x.news.from} ${on(x.now)}, who had not heard of it`);
}

/** What somebody brings up when they say something: the facts it is about, why they say so, and the reasons they give for an answer. */
const SPOKEN: readonly FactKind[] = ['said', 'asked', 'answered', 'shown', 'judged', 'named', 'order.given', 'order.bent', 'vow.made', 'post.given', 'post.taken', 'held'];
const inAct = (a: Act | null): (Ref | Goal | null | undefined)[] => (a ? [a.about, a.say?.about, a.say?.why] : []);
/** The letter was written before it was read, so its writer has known at least since then. */
export function mentions(f: Fact): { who: PersonId; what: FactId }[] {
  if (!SPOKEN.includes(f.kind)) return [];
  const out: { who: PersonId; what: FactId }[] = [];
  for (const x of inAct(f.act)) if (isFact(x) && f.act) out.push({ who: f.act.by, what: x });
  if (f.by && f.by !== YOU) for (const r of f.because ?? []) if (r.fact) out.push({ who: f.by, what: r.fact });
  return out;
}
export function unheardOf(g: Stage, since = known(g)): string[] {
  const did = doers(g);
  return g.facts.flatMap((f) => mentions(f).filter((m) => !by(since(m.who, m.what), f.at) && !did(m.who, m.what)).map((m) => `${m.who} brings up ${m.what} in "${f.kind}" ${on(f.at)} and has never heard of it`));
}

/** Nobody hears of anything before a rider could have brought it from somebody who knew, or from where it happened. Nothing in this world is faster. */
export function tooSoon(g: Stage): string[] {
  const wrong: string[] = [], knew = new Map<FactId, { at: Whereabouts | null; now: Minute }[]>(), facts = new Map(g.facts.map((f) => [f.id, f]));
  /** Tempo chooses the minute in which the door lets something through to you, and Court only passes it on. */
  const door = new Set(g.facts.filter((f) => ['wake', 'met', 'told', 'told-late'].includes(f.kind)).flatMap((f) => f.cause.map((id) => `${id} ${f.at}`)));
  /** A frozen marsh can make winter shorter, so the better half of the year counts. */
  const ride = (from: Whereabouts, x: Told, then: Minute): Minute =>
    Math.min(...(typeof from === 'string' ? [0, 10 * MONTH] : [then]).map((t) => (typeof x.at === 'string' ? (g.ask.land.travel(from, x.at, 'rider', t, g.s)?.minutes ?? 0) : 0)));
  for (const x of g.told) {
    const f = facts.get(x.news.fact), others = knew.get(x.news.fact) ?? [];
    if (f && typeof x.at === 'string' && !(f.seenBy.includes(x.who) && x.now === f.at) && !(x.who === YOU && door.has(`${f.id} ${x.now}`))) {
      const from = [...others, ...(f.where ? [{ at: f.where, now: f.at }] : [])];
      if (from.length > 0 && !from.some((k) => k.at === null || k.now + ride(k.at, x, k.now) <= x.now))
        wrong.push(`${x.who} in ${x.at} hears of ${f.id} (${f.kind}, ${f.where}) ${x.now - f.at} minutes after it happened`);
    }
    knew.set(x.news.fact, [...others, { at: x.at, now: x.now }]);
  }
  return wrong;
}

/** Whoever saw it has it as it was. A version that differs came from somebody. */
export function changed(g: Stage): { saw: string[]; differs: Told[]; fromNobody: string[] } {
  const facts = new Map(g.facts.map((f) => [f.id, f]));
  const differs = g.told.filter((x) => { const f = facts.get(x.news.fact); return f !== undefined && !same(x.news.as, f.data); });
  return {
    differs, saw: differs.filter((x) => x.news.how === 'saw').map((x) => `${x.who} saw ${x.news.fact} and has it wrong`),
    fromNobody: differs.filter((x) => x.news.from === null).map((x) => `${x.who} has ${x.news.fact} otherwise than it was, from nobody`),
  };
}

/** Every fact that a piece of a View points to. */
export function pointsTo(x: unknown): FactId[] {
  if (isFact(x)) return [x];
  return x && typeof x === 'object' ? Object.values(x).flatMap(pointsTo) : [];
}
/** The verbs Court answers, and so the forms it makes. */
export const ITS_VERBS = ['ask', 'tell', 'show', 'order', 'offer', 'promise', 'swear', 'threaten', 'refuse', 'appoint', 'dismiss', 'seat', 'judge', 'name'];
/** What Court's part of your screen names and you have never heard of: in its forms, and in what others say about people. */
export function onScreen(v: View, now: Minute, since: Known): string[] {
  const forms = v.can.filter((f) => ITS_VERBS.includes(f.verb)).flatMap((f) => pointsTo([f.about, f.goals ?? null]).map((id) => ({ id, where: `a form for "${f.verb}"` })));
  const lines = v.people.flatMap((p) => p.heard.flatMap((l) => (l.fact ? [{ id: l.fact, where: `what is said about ${p.who.id}` }] : [])));
  const unknown = [...forms, ...lines].filter((x) => !by(since(YOU, x.id), now)).map((x) => `${x.id} stands in ${x.where} ${on(now)}, and you have never heard of it`);
  const mute = v.people.flatMap((p) => p.heard).filter((l) => l.who && l.who !== YOU && l.fact && !by(since(l.who, l.fact), now))
    .map((l) => `${l.who} speaks of ${l.fact} ${on(now)} and has never heard of it`);
  return [...unknown, ...mute];
}
