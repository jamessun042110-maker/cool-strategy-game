/** Giving up without a storm. By terms: at the accounts a place that stands alone, or a ruler of a few places, gives itself up to the one power that could take it anyway. */
import type { Act, Because, Decision, Fact, FactId, Int, Kit, LandApi, NewFact, Outcome, PersonId, Place, Power, PowerId, State } from '@holds/contracts';
import { numbers } from './numbers.ts';
import type { Wave } from './wave.ts';

type C = Parameters<Wave['accounts']>[0];
type Out = Outcome<'land'>;
const YES: readonly Decision['does'][] = ['as-you-would', 'own-way', 'usual'];
/** Whoever gives up: their power, if they head one, and what they have, the seat first. */
interface Small { ruler: PersonId; power: Power | null; places: Place[] }

export interface Terms { accounts(c: C): Out; hear(f: Fact, c: C): Out | null }
export function terms(kit: Kit, api: Pick<LandApi, 'ties' | 'burdens' | 'doors'>, reckon: Wave['reckon']): Terms {
  const n = numbers(['termsPlaces', 'termsGuards', 'housesPerMan'], kit.tune);
  const living = (s: Readonly<State>, who: PersonId | null): who is PersonId => who !== null && s.slices.court.people[who]?.dead === null;
  /** Men under a call do not count. */
  const guards = (s: Readonly<State>, of: PowerId | undefined): Int => Object.values(s.slices.war.bands).reduce((sum, b) => sum + (b.of === of && b.from === null ? b.men : 0), 0);

  function smallOf(c: C, ruler: PersonId): Small | null {
    const power = Object.values(c.s.slices.rivals.powers).find((w) => w.head === ruler) ?? null, all = Object.values(c.mine.places);
    const places = power ? all.filter((p) => p.answersTo === power.id).sort((a, b) => (a.id === power.seat ? -1 : b.id === power.seat ? 1 : a.id < b.id ? -1 : 1)) : all.filter((p) => p.answersTo === null && p.holder === ruler).slice(0, 1);
    return places.length === 0 || places[0]!.holder !== ruler ? null : { ruler, power, places };
  }
  const ask = (to: Power, x: Small): Act => ({
    by: to.head!, verb: 'ask', to: [x.ruler], venue: 'letter', at: to.seat, before: [], about: null, say: null, give: [], want: [{ that: 'gets', who: to.id, what: x.places[0]!.id }], until: null, cause: [],
  });

  /** The ruler keeps the seat as its holder. The other places go along if both there would hold to that ruler without a power of their own, and stand alone if not. */
  function comeIn(c: C, x: Small, to: Power, cause: FactId | null, line = 'because.terms'): Out {
    const facts: Out['facts'] = [], { now } = c.s.slices.time;
    const because: Because = [{ kind: 'fear', weight: 1, fact: cause, fn: null, line }];
    // They reckon before anything has changed.
    const stay = x.places.slice(1).map((p) => [p.holder, p.voice].every((who) => who === null || (reckon(c, who, p, null)?.margin ?? 1) >= 1));
    x.places.forEach((p, i) => {
      const from = p.answersTo, goes = i === 0 || stay[i - 1]!, who = [...new Set([p.holder, p.voice])].filter((a): a is PersonId => a !== null), at = facts.length;
      const fact = { at: now, where: p.id, by: x.ruler, who, act: null, charges: [], because, cause: i > 0 ? [0] : cause ? [cause] : [], seenBy: who } as Omit<NewFact<'place.left'>, 'kind' | 'data'>;
      p.answersTo = goes ? to.id : null;
      if (from) facts.push({ ...fact, kind: 'place.left', data: { from, to: p.answersTo } });
      if (goes) facts.push({ ...fact, kind: 'place.joined', data: { from, to: to.id }, cause: from ? [at] : fact.cause });
    });
    // The other side swears that the seat stays theirs. The player says so, or does not.
    const swears: Act = { ...ask(to, x), verb: 'swear', want: [], give: [{ that: 'holds', who: x.ruler, what: x.places[0]!.id }], cause: cause ? [cause] : [] };
    return { mine: c.mine, facts, dues: [], acts: to.head === c.s.slices.court.leader || line !== 'because.terms' ? [] : [swears] };
  }

  return {
    accounts(c) {
      const { s } = c, out: Out = { mine: c.mine, facts: [], dues: [], acts: [] };
      const rulers = [...Object.values(s.slices.rivals.powers).map((w) => w.head), ...Object.values(c.mine.places).flatMap((p) => (p.answersTo === null && p.households > 0 ? [p.holder] : []))];
      for (const ruler of new Set(rulers.filter((r) => living(s, r)).sort((a, b) => (a! < b! ? -1 : 1)) as PersonId[])) {
        const x = smallOf(c, ruler);
        if (!x || x.places.length > n.termsPlaces) continue;
        const doors = api.doors(ruler, s), to = doors.length === 1 ? s.slices.rivals.powers[doors[0]!] : undefined;
        if (!to || !living(s, to.head)) continue;
        const theirs = guards(s, to.id);
        if (theirs === 0 || theirs < n.termsGuards * guards(s, x.power?.id) || theirs * n.housesPerMan < x.places.reduce((sum, p) => sum + p.households, 0)) continue;
        const asked = ask(to, x);
        // An envoy goes to the player, who answers when they like.
        if (ruler === s.slices.court.leader) { out.acts.push(asked); continue; }
        if (!YES.includes(kit.ask.mind.decide(ruler, asked, s).does)) continue;
        const came = comeIn(c, x, to, null), before = out.facts.length;
        out.facts.push(...came.facts.map((f) => ({ ...f, cause: f.cause.map((i) => (typeof i === 'number' ? i + before : i)) })));
        out.acts.push(...came.acts);
      }
      return out;
    },
    /** Somebody who rules has said yes to giving up what they rule: by an answer, or by a promise about the request, as the player does. Or somebody has yielded. */
    hear(f, c) {
      if (f.kind === 'yielded') {
        const to = c.s.slices.rivals.powers[f.data.to], p = f.data.place ? c.mine.places[f.data.place] : null;
        if (!to || !f.by || p?.answersTo === to.id) return null;
        if (p) return comeIn(c, { ruler: f.by, power: null, places: [p] }, to, f.id, 'because.yielded');
        // Whoever yields a field gives up nothing else.
        const x = c.s.slices.war.field ? null : smallOf(c, f.by);
        return x && x.power !== to ? comeIn(c, x, to, f.id, 'because.yielded') : null;
      }
      const about = f.kind === 'vow.made' && f.act?.verb === 'promise' ? f.act.about : null;
      const asked = f.kind === 'answered' && YES.includes(f.data.does) ? f.act : about?.startsWith('f:') ? c.s.facts[about as FactId]?.act : null;
      if (asked?.verb !== 'ask' || !f.by || !asked.to.includes(f.by)) return null;
      const to = Object.values(c.s.slices.rivals.powers).find((w) => w.head === asked.by), x = to && smallOf(c, f.by);
      const wish = to && asked.want.find((g) => g.that === 'gets' && !g.not && g.who === to.id && g.what === x?.places[0]?.id);
      return x && to && wish && x.power !== to ? comeIn(c, x, to, f.id) : null;
    },
  };
}
