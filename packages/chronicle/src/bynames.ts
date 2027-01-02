/**
 * What a people calls somebody, after the one deed they tell most about them. Eight must have heard of it, two of them from somebody else, and it gives
 * way only to a deed that is told half as much again. The names stand in content/lines/world/bynames.json, and which deed is which in content/world/bynames.md.
 */
import type { Act, Fact, Int, Line, PeopleId, PersonId, PlaceId, PowerId, Ref, VoiceLine } from '@holds/contracts';
import { hash, spelled, type Captions } from './caption.ts';
import { alive, byId, DAY, headOf, homeOf, leaderOf, polite, type C, type S } from './look.ts';
import type { Tune } from './talk.ts';

type Named = Record<string, PersonId | null | undefined>;
const sacks = (act: Act | null): Int => (act?.give ?? []).reduce((sum, g) => sum + (g.what === 's:grain' ? g.n ?? 0 : 0), 0);
const rulerOf = (at: PlaceId | null, s: S): PersonId | null => headOf(at && s.slices.land.places[at.split('/')[0] as PlaceId]?.answersTo, s);

/** The deeds of one fact by which somebody could be called, and who that is. */
export function deedsIn(f: Fact, s: S): Named {
  const { by, act } = f, leader = leaderOf(s), other = f.who.find((p) => p !== by);
  switch (f.kind) {
    case 'place.burned': return { burned: by };
    case 'raid.done': return { [f.cause.some((id) => { const x = s.facts[id]; return x?.act?.verb === 'threaten' && f.at - x.at >= 5 * DAY; }) ? 'raid-warned' : 'raid-unwarned']: by ?? headOf(f.data.of, s) };
    case 'gate.opened': return act?.say?.aim === 'take' ? { [f.cause.some((id) => s.facts[id]?.kind === 'siege.set') ? 'gate-opened-to' : 'storm']: by } : {};
    case 'answered': return f.data.does === 'refuses' && !polite(f) && act?.say?.aim === 'open' ? { 'gate-shut': by } : {};
    case 'shared': {
      const homes = f.where ? s.slices.land.places[f.where.split('/')[0] as PlaceId]?.households ?? 0 : 0, n = sacks(act);
      return act?.to.length === 1 ? { gift: by } : homes > 0 && n >= 2 * homes ? { 'shared-much': by } : homes > 0 && n > 0 && 2 * n < homes ? { 'shared-little': by } : {};
    }
    case 'vow.kept': case 'vow.broken': {
      const v = s.slices.court.vows[f.data.vow], dear = v && (v.kind === 'oath' || v.kind === 'treaty' || v.words.give.some((g) => g.that === 'comes' || (g.n ?? 0) >= 40));
      return dear ? { [f.kind === 'vow.kept' ? 'vow-kept' : 'vow-broken']: v.by } : {};
    }
    case 'field.won': return { [3 * f.data.men[0] < 2 * f.data.men[1] ? 'field-won-few' : 'field-won']: by ?? headOf(f.data.of, s) };
    case 'field.lost': return { 'field-lost': by ?? headOf(f.data.of, s) };
    case 'field.refused': return { 'field-refused': by };
    case 'judged': return { [act?.to.includes(by ?? leader) ? 'judged-self' : f.charges.some((c) => c.harm) ? 'judged-hard' : 'judged-well']: by };
    case 'unattended': return f.data.sent ? { 'sent-another': leader } : { 'kept-waiting': (s.about[leader] ?? []).filter((id) => s.facts[id]?.kind === 'unattended').length >= 3 ? leader : null };
    case 'met': return by && f.where && f.where.split('/')[0] !== homeOf(by, s) ? { 'came-in-person': by } : {};
    case 'post.given': return other && f.where && homeOf(other, s) !== f.where.split('/')[0] ? { 'post-to-stranger': by } : {};
    case 'post.taken': return { 'post-taken': by };
    case 'tenth.paid': return f.data.sacks > f.data.due ? { 'tenth-heavy': headOf(f.data.to, s) } : {};
    case 'work.done': return { [({ bridge: 'bridge', granary: 'granary' } as Record<string, string>)[f.data.what] ?? 'wall']: rulerOf(f.where, s) };
    case 'work.stopped': return { 'work-stopped': rulerOf(f.where, s) };
    case 'person.married': return { married: by ?? f.who[0] };
    case 'person.fostered': return { 'fostered-in': by ?? f.who[1] };
    case 'mustered': {
      const call = s.slices.war.calls.find((x) => f.cause.includes(x.fact)), answers = call ? Object.values(call.answers) : [], came = answers.filter((x) => x === 'full' || x === 'short').length;
      return answers.length < 3 ? {} : 5 * came > 4 * answers.length ? { 'call-answered': by } : 3 * came < answers.length ? { 'call-unanswered': by } : {};
    }
    case 'league.made': return { league: by };
    case 'place.left': return f.data.from ? { 'let-go': headOf(f.data.from as PowerId, s) } : {};
    case 'moved-house': return { 'took-us-in': rulerOf(f.data.to, s) };
    default: return {};
  }
}

const idOf = (l: VoiceLine): string => `${l.key}#${hash(l.text).toString(36)}`;
export interface ByNames {
  call(c: C, tune: Tune): void;
  of(who: PersonId, s: S): Line[];
  /** What that people calls them, if it has a name for them. */
  among(people: PeopleId, who: PersonId, s: S): string | null;
}
export function byNames(lines: readonly VoiceLine[], words: Captions): ByNames {
  const all = lines.filter((l) => l.key.startsWith('byname.')), one = new Map(all.map((l) => [idOf(l), l]));
  const fill = (l: VoiceLine, slots: Record<string, string>): string => l.text.replace(/\{(\w+)\}/g, (gap, slot: string) => slots[slot] ?? gap);

  /** A people's own way of putting it is taken two times in three. Nobody carries a name that somebody else has. */
  function find(deed: string, who: PersonId, people: PeopleId, f: Fact, c: C): Pick<C['mine']['byNames'][number], 'line' | 'slots'> | null {
    const data = (f.data ?? {}) as { sacks?: Int; lost?: Int; took?: { grain?: Int } }, n = data.lost ?? data.took?.grain ?? data.sacks ?? 0;
    const first = f.who.find((p) => p !== who), some = (n > 12 && n <= 30) || n < 2 ? null : spelled(n);
    const slots: Record<string, string> = Object.fromEntries(([['place', f.where && words.name(f.where.split('/')[0] as Ref, c.s)], ['who', first && words.name(first, c.s)], ['n', some && some.charAt(0).toUpperCase() + some.slice(1)]] as const).filter((x): x is [('place' | 'who' | 'n'), string] => !!x[1]));
    const taken = new Set(c.mine.byNames.map((x) => fill(one.get(x.line)!, x.slots ?? {})));
    const can = all.filter((l) => l.key === `byname.${deed}` && (!l.when.people || l.when.people === people) && l.slots.every((x) => x in slots) && fill(l, slots).length <= 22 && !taken.has(fill(l, slots)));
    const own = can.filter((l) => l.when.people), rest = can.filter((l) => !l.when.people), key = [who, people, f.id];
    const from = own.length > 0 && (rest.length === 0 || c.dice.chance(667, 'byname-own', ...key)) ? own : rest;
    if (from.length === 0) return null;
    const l = c.dice.pick(from, 'byname', ...key);
    return { line: idOf(l), ...(l.slots.length > 0 && { slots: Object.fromEntries(l.slots.map((x) => [x, slots[x]!])) }) };
  }

  return {
    call(c, tune) {
      const { mine, s } = c;
      for (const t of mine.talk ?? []) for (const people of (Object.keys(t.among) as PeopleId[]).sort(byId)) {
        const [told, again] = t.among[people]!, f = s.facts[t.fact];
        if (!f || told < tune('chronicle.name.heard') || again < tune('chronicle.name.retold')) continue;
        for (const [deed, who] of Object.entries(deedsIn(f, s))) {
          if (!who || !alive(who, s)) continue;
          const old = mine.byNames.find((x) => x.who === who && x.people === people);
          if (old?.from === f.id) { old.told = Math.max(old.told ?? 0, told); continue; }
          if (old && 2 * told < 3 * (old.told ?? 0)) continue;
          const found = find(deed, who, people, f, c);
          if (!found) continue;
          if (old) mine.byNames.splice(mine.byNames.indexOf(old), 1);
          mine.byNames.push({ who, people, ...found, from: f.id, told });
        }
      }
    },
    among(people, who, s) {
      const x = s.slices.chronicle.byNames.find((b) => b.who === who && b.people === people), l = x && one.get(x.line);
      return l ? fill(l, x.slots ?? {}) : null;
    },
    /** `who` in the line is somebody of that people from whom the leader could have it. */
    of(who, s) {
      return s.slices.chronicle.byNames.filter((x) => x.who === who).map((x) => {
        const said = (Object.keys(s.slices.court.people) as PersonId[]).filter((p) => p !== who && alive(p, s) && s.slices.court.people[p]!.people === x.people && (s.slices.court.heard[p] ?? []).some((h) => h.fact === x.from)).sort(byId)[0] ?? null;
        return { who: said, text: fill(one.get(x.line)!, x.slots ?? {}), key: x.line.split('#')[0]!, fact: x.from, at: s.facts[x.from]?.at ?? 0 };
      });
    },
  };
}
