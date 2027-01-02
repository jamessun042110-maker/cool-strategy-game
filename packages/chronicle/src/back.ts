/**
 * The corner of a picture, turned: up to three things that led to the deed, each with whoever did it and the first reason they had. It is always true, and so
 * it holds only what has come out. What somebody still keeps from the leader is absent, and so is whatever the leader was told wrongly. Otherwise turning
 * corners would find out every lie for nothing. When the reign is over nothing is hidden any more.
 */
import type { CourtApi, Fact, FactId, Int, Line, PersonId, Reason, Said, VoiceApi } from '@holds/contracts';
import { leaderOf, type S, type Sewn } from './look.ts';

const FEW = 3, ALL = 5;
export interface Asks { court: Pick<CourtApi, 'knows'>; voice: Pick<VoiceApi, 'text'> }

const same = (a: Fact['data'], b: Fact['data']): boolean => JSON.stringify(a) === JSON.stringify(b);
/** Whether somebody alive still keeps this from the leader. */
function kept(id: FactId, s: S): boolean {
  const { silences } = s.slices.mind, leader = leaderOf(s);
  for (const who in silences) if (s.slices.court.people[who as PersonId]?.dead === null && silences[who as PersonId]!.some((x) => x.fact === id && x.about === leader)) return true;
  return false;
}
/** Whether the leader could know this without having found anybody out. */
export function isOut(f: Fact, s: S, ask: Asks): boolean {
  const leader = leaderOf(s), told = ask.court.knows(leader, f.id, s), reason = f.because?.[0].fact;
  if (told ? !same(told.as, f.data) : kept(f.id, s)) return false;
  if (reason && !ask.court.knows(leader, reason, s) && kept(reason, s)) return false;
  // What somebody claimed may be untrue. What only its doer knows has not come out.
  return !(f.kind === 'said' && f.by !== leader) && (!!told || f.by === leader || f.by === null || [s.slices.chronicle.sewer, ...s.slices.court.seats].some((p) => p !== null && p !== f.by && ask.court.knows(p, f.id, s)));
}

export function back(p: Sewn, s: S, ask: Asks, over: boolean): Line[] {
  const facts = p.behind.flatMap((id) => s.facts[id] ?? []).filter((f) => over || isOut(f, s, ask)), leader = leaderOf(s);
  const lines = facts.flatMap((f, i): (Line & { near: Int })[] => {
    const deed = f.id === p.behind[0], line = deed || !proposes(f) ? saying(f, f.by !== leader ? f.because?.[0] ?? null : null, s, ask) : null;
    // The picture shows the deed already, so its own line is worth something only if it brings a reason.
    return line && (line.key !== 'back.deed' || !deed) ? [{ ...line, near: i + (line.key === 'back.deed' ? ALL : 0) }] : [];
  });
  return lines.sort((a, b) => a.near - b.near).slice(0, over ? ALL : FEW).sort((a, b) => a.at! - b.at! || (a.fact! < b.fact! ? -1 : 1)).map(({ near: _, ...line }) => line);
}
/** That two people meant to marry can be seen from the wedding. */
const proposes = (f: Fact): boolean => { const all = [...(f.act?.give ?? []), ...(f.act?.want ?? [])]; return all.length > 0 && all.every((g) => g.that === 'marries'); };
/** The reason in the words of whoever had it. Without one, or without words for it, what they did. */
function saying(f: Fact, reason: Reason | null, s: S, ask: Asks): Line | null {
  const say = (said: Pick<Said, 'who' | 'key' | 'fact' | 'because'>): string => { const text = ask.voice.text({ at: f.at, slots: {}, ...said }, s); return /^\(|\{/.test(text) ? '' : text; };
  // On the back "you" is the leader. How somebody else spoke to them is no reason that can be told in these words.
  const other = reason?.kind === 'manner' && (f.act?.by ?? s.facts[reason.fact!]?.by) !== leaderOf(s);
  const own = reason && !other ? say({ who: f.by, key: reason.line, fact: reason.fact, because: reason }) : '';
  if (reason && own) return { who: f.by, text: own, key: reason.line, fact: f.id, at: f.at };
  const deed = say({ who: null, key: 'back.deed', fact: f.id, because: null });
  return deed ? { who: f.by, text: deed, key: 'back.deed', fact: f.id, at: f.at } : null;
}
