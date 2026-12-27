/**
 * What the leader came for. They said it before others, on the first morning or when they knew, and that is a picture at once, however little is talked of it.
 * What became of the promise is added behind the picture, and on the last page the two stand below each other. After them stands who would come again.
 */
import type { Fact, FactId, Line, LineKey, PersonId, Said, VoiceApi } from '@holds/contracts';
import type { Deed } from './deeds.ts';
import { DAY, leaderOf, seasonOf, stanceOf, uniq, type C, type S, type Sewn } from './look.ts';

export const WHAT_FOR = 'what-for';
/** So long after the beginning a promise without a date is taken for the answer, even if it says nothing about a question. */
const MORNINGS = 3;
type Vowed = Extract<Fact, { kind: 'vow.made' | 'vow.kept' | 'vow.broken' | 'vow.released' }>;
const isVow = (f: Fact | undefined): f is Vowed => !!f?.kind.startsWith('vow.');
const pictureOf = (s: S): Sewn | undefined => s.slices.chronicle.pictures.find((p) => p.shows === WHAT_FOR);

/** The promise, if nobody has sewn it yet: without a date, before others, and in answer to a question or in the first days. */
export function unsewn(s: S): { f: Fact; d: Deed } | null {
  const leader = leaderOf(s);
  if (pictureOf(s)) return null;
  for (const id of s.about[leader] ?? []) {
    const f = s.facts[id], v = isVow(f) && f.kind === 'vow.made' ? s.slices.court.vows[f.data.vow] : undefined;
    if (f && v && v.kind === 'promise' && v.by === leader && v.due === null && v.to.length + v.heard.length > 1 && (v.words.about?.startsWith('f:') || f.at < MORNINGS * DAY))
      return { f, d: { shows: WHAT_FOR, cast: uniq([leader, ...v.to]), marks: [seasonOf(f.at), 'you'] } };
  }
  return null;
}
/** Voice keeps the leader's words only for a while. They are wanted at the end, so they stay with the picture. */
export function keepWords(p: Sewn, s: S): void {
  const own = s.slices.voice.said.find((x) => x.fact === p.behind[0] && x.who === leaderOf(s) && x.slots.text);
  if (own && p.said) p.said.slots = { ...p.said.slots, spoken: own.slots.text! };
}
/** The promise was kept or broken, or somebody let the leader off it. */
export function became(f: Fact, c: C): void {
  if (!isVow(f) || f.kind === 'vow.made') return;
  const p = pictureOf(c.s), made = p?.behind[0] ? c.s.facts[p.behind[0]] : undefined;
  if (p && isVow(made) && made.data.vow === f.data.vow) c.mine.pictures.find((x) => x.shows === WHAT_FOR)!.behind.push(f.id);
}

export interface Again { would: 'yes' | 'no' | 'unsure'; fact: FactId | null }
/** Somebody who was harmed does not come again, unless they owe something too, and then they do not know. Whoever owes something or thinks well of the leader comes. */
export function again(who: PersonId, s: S): Again | null {
  const x = stanceOf(who, leaderOf(s), s), hurt = x?.injuries.filter((i) => !i.repairedBy).at(-1), owes = x?.owes[0], thinks = x?.sentence;
  if (hurt) return { would: owes ? 'unsure' : 'no', fact: hurt.fact };
  if (owes) return { would: 'yes', fact: owes.fact };
  return thinks && /\.(?:good|bad)$/.test(thinks.line) ? { would: thinks.line.endsWith('.good') ? 'yes' : 'no', fact: thinks.from[0] ?? null } : null;
}

/** The two questions of the last page. Nobody adds them up. `asked`: those who knew the leader, in the order in which they came. */
export function questions(asked: readonly PersonId[], s: S, voice: Pick<VoiceApi, 'text'>): Line[] {
  const p = pictureOf(s), { now } = s.slices.time, { sewer } = s.slices.chronicle;
  const say = (who: PersonId | null, key: LineKey, f: Pick<Said, 'fact'> & { at?: Line['at'] }, slots: Said['slots'] = {}): Line[] => {
    const fact = f.fact && s.facts[f.fact] ? f.fact : null, text = voice.text({ at: now, who, key, slots, fact, because: null }, s);
    return /^\(|\{/.test(text) ? [] : [{ who, text, key, fact, at: f.at ?? now }];
  };
  const made = p?.behind[0] ? s.facts[p.behind[0]] : undefined, last = p?.behind.map((id) => s.facts[id]).findLast((f) => isVow(f) && f.kind !== 'vow.made');
  const said: Line[] = !made ? [] : p?.said?.slots.spoken ? [{ who: made.by, text: p.said.slots.spoken, key: 'end.came-for', fact: made.id, at: made.at }] : say(null, 'back.deed', { fact: made.id, at: made.at }).map((l) => ({ ...l, key: 'end.came-for' }));
  // The words of a goal stand in the promise. If it speaks of a place, the last page says who has that place now.
  const { places } = s.slices.land, at = made?.act?.give.flatMap((g) => [g.who, g.what]).find((x) => x && x in places) as keyof typeof places | undefined, holder = at && places[at]?.holder;
  return [
    ...said,
    ...say(sewer, `end.became.${last ? last.kind.slice('vow.'.length) : made ? 'open' : 'unsaid'}`, { fact: last?.id ?? null, at: last?.at }),
    ...(at && holder && holder !== leaderOf(s) ? say(sewer, 'end.became.holder', { fact: null }, { place: at, holder }) : []),
    ...asked.flatMap((who) => { const x = again(who, s); return x ? say(who, `end.again.${x.would}`, { fact: x.fact }) : []; }),
  ];
}
