/**
 * The stand-in of Court, with what leagues and succession need of Court and nothing else. It is also the exact form of what Rivals has asked for:
 * where the real Court does one of these things otherwise, a test here says which.
 */
import { stubs } from '@holds/stubs';
import type { Act, Ctx, Fact, FactId, Form, Goal, Kin, Make, NewFact, Outcome, PersonId, PlaceId, Power, Vow, VowId } from '@holds/contracts';

type C = Ctx<'court'>;
type Out = Outcome<'court'>;
const DAY = 1440, YES = ['as-you-would', 'own-way', 'usual'];
const base = (at: PlaceId): PlaceId => at.split('/')[0] as PlaceId;
const headed = (c: C, who: PersonId): Power | null => Object.values(c.s.slices.rivals.powers).find((w) => w.head === who) ?? null;
const placeOf = (c: C, who: PersonId): PlaceId | null => { const at = c.s.slices.time.bodies[who]?.at ?? c.mine.people[who]?.home; return typeof at === 'string' ? base(at) : null; };
const alive = (c: C, who: PersonId): boolean => c.mine.people[who]?.dead === null;
const other: Record<Kin, Kin> = { child: 'parent', parent: 'child', sibling: 'sibling', spouse: 'spouse', foster: 'foster' };
/** Two heads speak about a power: a third one, or one of the two. Somebody who is only asked to break another treaty makes no new one. */
const isTreaty = (a: Act | null | undefined, c: C): a is Act =>
  a?.verb === 'offer' && !!a.about?.startsWith('w:') && !!headed(c, a.by) && a.to.some((p) => headed(c, p)) && !(a.want.length > 0 && a.want.every((g) => g.that === 'breaks'));

export const court: Make<'court'> = (kit) => {
  const { api, system } = stubs.court(kit);
  return {
    api,
    system: {
      ...system,
      /** Kin stands on both sides, each entry says what the other one is to its owner, and the ages fit. */
      begin(setup, c, cast) {
        const out = system.begin(setup, c, cast);
        for (const p of Object.values(c.mine.people)) p.kin = [];
        for (const x of cast) {
          const p = c.mine.people[x.id], k = x.kinOf && c.mine.people[x.kinOf.who];
          if (!p || !k || !x.kinOf) continue;
          k.kin.push({ who: p.id, as: x.kinOf.as });
          p.kin.push({ who: k.id, as: other[x.kinOf.as] });
          const [low, high] = x.kinOf.as === 'child' ? [18, 34] : x.kinOf.as === 'parent' ? [-34, -20] : [-9, 9];
          p.born = Math.min(k.born + c.dice.int(low * 360, high * 360, 'kin', p.id) * DAY, 0);
        }
        return out;
      },
      due(d, c) {
        const a = d.act;
        if (d.what === 'vow.ends') {
          const { vow, state, cause, by } = d.data as unknown as { vow: VowId; state: 'kept' | 'broken' | 'released'; cause: FactId[]; by: PersonId | null }, v = c.mine.vows[vow];
          return v?.state === 'open' ? close(c, v, state, cause, by) : none(c);
        }
        if (d.what === 'test.wed') {
          const [a, b] = d.data as [PersonId, PersonId], where = placeOf(c, a), seenBy = (Object.keys(c.mine.people) as PersonId[]).filter((x) => alive(c, x) && placeOf(c, x) === where);
          return { ...none(c), facts: [{ kind: 'person.married', at: c.s.slices.time.now, where, by: null, who: [a, b], act: null, data: null, charges: [], cause: [], seenBy }] };
        }
        if (d.what === 'test.dies') {
          const who = d.data as PersonId, where = placeOf(c, who);
          const seenBy = (Object.keys(c.mine.people) as PersonId[]).filter((x) => x !== who && alive(c, x) && placeOf(c, x) === where);
          return { ...none(c), facts: [{ kind: 'person.died', at: c.s.slices.time.now, where, by: null, who: [who], act: null, data: { of: 'illness' }, charges: [], cause: [], seenBy }] };
        }
        if (d.what === 'arrive.answer' && isTreaty(a, c)) {
          const who = d.data as PersonId, out = system.due(d, c), says = out.facts.find((f) => f.kind === 'answered');
          if (!says || !YES.includes((says.data as { does: string }).does)) return { ...out, acts: [] };
          return { ...out, acts: [], facts: [...out.facts, treaty(c, a, who, says.cause)] };
        }
        // Any other offer between two heads binds both, each with a word of their own, and the second one has the words turned round.
        if (d.what === 'arrive.answer' && a?.verb === 'offer' && headed(c, a.by) && headed(c, d.data as PersonId)) {
          const who = d.data as PersonId, out = system.due(d, c), says = out.facts.find((f) => f.kind === 'answered');
          if (!says || !YES.includes((says.data as { does: string }).does)) return out;
          const turned: Act = { ...a, by: who, to: [a.by], give: a.want, want: a.give };
          return { ...out, facts: [...out.facts, promise(c, turned, a.by, says.cause), promise(c, a, who, says.cause)] };
        }
        if (d.what === 'arrive.word' && a?.verb === 'promise' && a.about?.startsWith('f:')) {
          const f = c.s.facts[a.about as FactId];
          if (isTreaty(f?.act, c)) return { ...none(c), facts: [treaty(c, f.act, a.by, [f.id])] };
        }
        return system.due(d, c);
      },
      hear(f, c) {
        const out = system.hear(f, c), a = f.act, { now } = c.s.slices.time;
        // What somebody answered to a letter rides back to whoever wrote it.
        if ((f.kind === 'answered' || (f.kind === 'vow.made' && c.mine.vows[f.data.vow]?.kind === 'treaty')) && a?.venue === 'letter' && f.where) {
          const goal = placeOf(c, a.by), way = goal && c.ask.land.travel(f.where, goal, 'rider', now, c.s);
          if (way) out.dues.push({ to: 'court', what: 'arrive.back', at: now + way.minutes, data: { to: a.by, facts: [f.id], from: f.by } });
        }
        if (f.kind === 'person.died') for (const v of Object.values(c.mine.vows)) if (v.state === 'open' && v.kind === 'treaty' && f.who.some((x) => x === v.by || v.to.includes(x))) {
          const o = close(c, v, 'released', [f.id]);
          out.facts.push(...o.facts);
        }
        if (f.kind === 'ruler.named') for (const who of f.who) { const p = c.mine.people[who]; if (p && f.where) p.home = f.where; }
        return out;
      },
      can: (who, c) => [...(system.can?.(who, c) ?? []), ...words(who, c)],
    },
  };
};
const none = (c: C): Out => ({ mine: c.mine, facts: [], dues: [], acts: [] });

function treaty(c: C, offer: Act, who: PersonId, cause: NewFact['cause']): NewFact<'vow.made'> {
  const { now } = c.s.slices.time;
  let n = 1;
  while (c.mine.vows[`v:${now}-${n}`]) n++;
  const vow: Vow = { id: `v:${now}-${n}`, kind: 'treaty', by: offer.by, to: [who], words: offer, heard: offer.before, due: offer.say?.by ?? null, state: 'open' };
  c.mine.vows[vow.id] = vow;
  return { kind: 'vow.made', at: now, where: placeOf(c, who), by: offer.by, who: [who], act: offer, data: { vow: vow.id }, charges: [], cause, seenBy: [who] };
}
function promise(c: C, words: Act, to: PersonId, cause: NewFact['cause']): NewFact<'vow.made'> {
  const f = treaty(c, words, to, cause), v = c.mine.vows[f.data.vow]!;
  v.kind = 'promise';
  const asked = cause.find((x): x is FactId => typeof x === 'string' && c.s.facts[x]?.kind === 'asked');
  if (asked) v.asked = asked;
  return f;
}
function close(c: C, v: Vow, state: 'kept' | 'broken' | 'released', cause: FactId[], who: PersonId | null = null): Out {
  v.state = state;
  const kind = state === 'kept' ? 'vow.kept' : state === 'broken' ? 'vow.broken' : 'vow.released';
  // Rivals says who broke it. Everybody else learns of it from people, the other side too.
  const by = who ?? cause.map((id) => c.s.facts[id]?.by).find((x) => x === v.by || v.to.includes(x!)) ?? v.by, where = placeOf(c, by);
  const seenBy = (Object.keys(c.mine.people) as PersonId[]).filter((x) => alive(c, x) && placeOf(c, x) === where);
  return { ...none(c), facts: [{ kind, at: c.s.slices.time.now, where, by, who: [v.by, ...v.to].filter((x) => x !== by), act: v.words, data: { vow: v.id }, charges: [], cause, seenBy } as NewFact<'vow.kept'>] };
}

/** What one head of a power can write or say to another about a power, how an heir is named, and how the leader says yes. */
function words(who: PersonId, c: C): Form[] {
  const me = headed(c, who), here = placeOf(c, who), s = c.s, { now } = s.slices.time;
  if (!me || !here || s.slices.affairs.meeting || s.slices.chronicle.end) return [];
  const heads = Object.values(s.slices.rivals.powers).filter((w) => w.head && w.id !== me.id && alive(c, w.head)).sort((a, b) => (a.id < b.id ? -1 : 1));
  const places = Object.keys(s.slices.land.places).sort() as PlaceId[], out: Form[] = [];
  const blank = { aims: [], parts: [], costs: 0, full: null, seenBy: [], at: here } satisfies Partial<Form>;
  const open = Object.values(c.mine.vows).filter((v) => v.kind === 'treaty' && v.state === 'open'), away = (c.mine.riders[who] ?? []).filter((x) => x > now).length >= 4;
  for (const venue of ['letter', 'table'] as const) {
    const to = heads.filter((w) => (venue === 'letter' ? placeOf(c, w.head!) !== here : placeOf(c, w.head!) === here));
    if (to.length === 0 || (venue === 'letter' && away)) continue;
    const goal = (that: Goal['that'], x: PersonId, what: Goal['what']): Goal => ({ that, who: x, what });
    const people = to.map((w) => w.head!), about: Form['about'] = [me.id, ...heads.map((w) => w.id), ...places];
    out.push({
      ...blank, verb: 'offer', venue, to: people, about, aims: ['take', 'guard'], parts: ['aim', 'about', 'by', 'means', 'why'],
      means: { stock: {}, bands: [], people: [who, ...heads.map((w) => w.head!)] },
      goals: {
        give: [
          ...people.flatMap((p) => places.map((x) => goal('gets', p, x))), ...to.map((w) => goal('stays', who, w.id)),
          ...to.flatMap((w) => [w.head!, w.seat].flatMap((x) => (['silver', 'grain'] as const).map((g): Goal => ({ that: 'gets', who: x, what: `s:${g}`, n: s.slices.land.places[me.seat]?.stock[g] ?? 0 })))),
        ],
        want: [...people.map((p) => goal('stays', p, me.id)), ...open.flatMap((v) => people.filter((p) => v.by === p || v.to.includes(p)).map((p) => goal('breaks', p, v.id)))],
      },
    }, { ...blank, verb: 'refuse', venue, to: people, about },
      { ...blank, verb: 'refuse', venue, to: people, about, aims: ['promise'], parts: ['why'], goals: { why: (c.mine.heard[who] ?? []).slice(-40).map((h) => h.fact) } },
      // Somebody without land asks to stay, and anybody who heads a power can say that another one is theirs.
      { ...blank, verb: 'ask', venue, to: people, about: [who], goals: { want: to.map((w) => goal('stays', who, w.seat)) } });
    const asked = (c.mine.heard[who] ?? []).map((h) => s.facts[h.fact]).filter((f): f is Fact => f?.kind === 'asked' && !!f.act && people.includes(f.act.by) && (f.act.want.some((g) => g.that === 'stays' && g.what?.startsWith('l:')) || isTreaty(f.act, c))).map((f) => f.id);
    if (asked.length > 0) out.push({ ...blank, verb: 'promise', venue, to: people, about: asked });
  }
  for (const venue of ['letter', 'table'] as const) {
    const to = [...new Set(Object.values(s.slices.land.places).flatMap((p) => p.holder ?? []))].filter((p) => p !== who && alive(c, p) && (placeOf(c, p) === here) === (venue === 'table')).sort();
    if (to.length > 0) out.push({ ...blank, verb: 'tell', venue, to, about: heads.map((w) => w.id), goals: { claim: heads.map((w) => ({ that: 'holds', who, what: w.id })) } });
  }
  const house = Object.keys(c.mine.people).filter((p) => p !== who && alive(c, p as PersonId) && placeOf(c, p as PersonId) === here) as PersonId[];
  if (house.length > 0) out.push({ ...blank, verb: 'name', venue: 'hall', to: house, about: [me.id], seenBy: house });
  return out;
}
