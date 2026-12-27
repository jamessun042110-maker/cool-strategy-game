/** What has happened between two people, looked up in the facts that name them. */
import type { Act, Fact, Int, PersonId } from '@holds/contracts';
import { relate } from './shs/rules.ts';
import { nearer, outcome } from './person/goals.ts';
import { between, codeOf, DAY, type S, YEAR } from './who.ts';

/** They saw this person keep a word when it hurt, within two years. */
export function keptAtCost(who: PersonId, by: PersonId, s: S): Fact | null {
  const now = s.slices.time.now, heard = s.slices.court.heard[who] ?? [];
  for (let i = heard.length - 1; i >= 0; i--) {
    const f = s.facts[heard[i]!.fact];
    if (f?.kind === 'vow.kept' && f.by === by && now - f.at <= 2 * YEAR && f.charges.some((c) => c.act === 'word_kept_at_cost')) return f;
  }
  for (const f of between(who, by, s)) if (f.kind === 'vow.kept' && f.by === by && now - f.at <= 2 * YEAR && f.charges.some((c) => c.act === 'word_kept_at_cost')) return f;
  return null;
}
/** A word to them that was broken and never released or made good. */
export function brokenWord(who: PersonId, by: PersonId, s: S): Fact | null {
  const settled = new Set<string>();
  for (const f of between(who, by, s)) {
    if (f.kind === 'vow.released' || f.kind === 'vow.kept') settled.add(f.data.vow);
    if (f.kind !== 'vow.broken' || f.by !== by || settled.has(f.data.vow)) continue;
    const vow = s.slices.court.vows[f.data.vow], injury = s.slices.mind.stances[who]?.find((x) => x.about === by)?.injuries.find((i) => i.fact === f.id);
    if (vow?.state !== 'released' && !injury?.repairedBy && (f.who.includes(who) || vow?.to.includes(who))) return f;
  }
  return null;
}
/** The same thing asked for: the same aim about the same thing, or the same verb about it. */
export const sameAsk = (a: Act, b: Act): boolean => a.by === b.by && a.verb === b.verb && a.about === b.about && a.say?.aim === b.say?.aim && a.say?.about === b.say?.about;
const YES = new Set(['as-you-would', 'own-way', 'usual']);
/** What somebody answered to this last, within `days`, as far as `who` has heard. */
export function answered(whom: PersonId, asked: Act, who: PersonId, s: S, days: Int = 30): { yes: boolean; fact: Fact } | null {
  const heard = s.slices.court.heard[who] ?? [], since = s.slices.time.now - days * 1440;
  for (let i = heard.length - 1; i >= 0; i--) {
    const h = heard[i]!, f = s.facts[h.fact];
    if (!f || f.at < since) { if (h.at < since) break; continue; }
    if (f.kind === 'answered' && f.by === whom && f.act && f.act.by === asked.by && (sameAsk(f.act, asked) || (f.act.verb === 'call' && asked.verb === 'call'))) return { yes: YES.has(f.data.does), fact: f };
  }
  return null;
}
/** They named a price for this, and have since heard of a deed by which it was paid. */
export function pricePaid(who: PersonId, asked: Act, s: S, pays: (f: Fact) => boolean): Fact | null {
  const heard = s.slices.court.heard[who] ?? [];
  let paid: Fact | null = null;
  for (let i = heard.length - 1; i >= 0; i--) {
    const f = s.facts[heard[i]!.fact];
    if (!f || s.slices.time.now - f.at > 90 * 1440) return null;
    if (f.kind === 'answered' && f.by === who && f.data.asksFor && f.act && sameAsk(f.act, asked)) return paid;
    if (f.by === asked.by && pays(f)) paid = f;
  }
  return null;
}
/**
 * What my customer begins I carry on as if it were mine. A ban, a wish to hear about it, or a second order on one matter ends this for 90 days.
 */
export function carriesOn(who: PersonId, by: PersonId, asked: Act | null, s: S): boolean {
  const c = codeOf(who, s), other = codeOf(by, s);
  if (!c || !other || relate(c, other, 'hall').relation !== 'customer') return false;
  const cools = (a: Act): boolean => !!a.say && (a.say.doNot !== null || a.say.tellMe !== null), before: Act[] = asked ? [asked] : [];
  if (asked && cools(asked)) return false;
  for (const f of between(who, by, s)) {
    if (s.slices.time.now - f.at > 90 * DAY) break;
    if (f.kind !== 'order.given' || f.by !== by || !f.act || f.act === asked) continue;
    if (cools(f.act) || before.some((a) => a !== f.act && sameAsk(a, f.act!) && f.at < s.slices.time.now)) return false;
    before.push(f.act);
  }
  return true;
}

/**
 * What the threats of one person are still worth to another. `fresh`: one came within thirty days. `empty`: one has run out, and what they threatened
 * with was done neither by them nor on their orders, and nobody gave way to it.
 */
export function threats(who: PersonId, by: PersonId, s: S, but?: Fact): { fresh: boolean; empty: boolean } {
  const now = but?.at ?? s.slices.time.now, mine = s.about[who] ?? [];
  let fresh = false;
  const came = (f: Fact): boolean => {
    for (let i = mine.length - 1; i >= 0; i--) {
      const x = s.facts[mine[i]!];
      if (!x || x.at < f.at) return false;
      if (x.act?.verb === 'threaten' || x.at > now) continue;
      const does = outcome(x, s), theirs = x.by === by || x.cause.some((id) => s.facts[id]?.by === by);
      if ((theirs && f.act!.give.some((g) => nearer(g, does))) || f.act!.want.some((g) => nearer(g, does))) return true;
    }
    return false;
  };
  for (const f of between(who, by, s)) {
    if (f === but || f.id === but?.id || f.at > now || (f.at === now && f.kind === 'vow.made')) continue;
    if ((f.kind === 'vow.released' || (f.kind === 'vow.kept' && f.by === by)) && s.slices.court.vows[f.data.vow]?.words.verb === 'threaten') return { fresh, empty: false };
    if (f.act?.verb !== 'threaten' || f.by !== by || !f.act.to.includes(who) || f.kind === 'vow.broken' || f.kind === 'vow.released') continue;
    if (came(f)) return { fresh, empty: false };
    if (now - f.at < 30 * DAY) fresh = true;
    if (now > (f.act.say?.by ?? f.at + 30 * DAY)) return { fresh, empty: true };
  }
  return { fresh, empty: false };
}
