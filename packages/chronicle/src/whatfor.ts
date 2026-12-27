/**
 * What the leader came for. The heads of the families ask it on the first morning, and whenever it is answered, that is a picture at once, however little is
 * talked of it. What became of the promise is added behind the picture, and on the last page the two stand below each other. After them stands who would come again.
 */
import type { Fact, FactId, Line, LineKey, PersonId, Said, VoiceApi } from '@holds/contracts';
import type { Deed } from './deeds.ts';
import { leaderOf, seasonOf, stanceOf, uniq, type C, type S, type Sewn } from './look.ts';

export const WHAT_FOR = 'what-for';
/** What the first question is called wherever it is asked and answered. */
const QUESTION = 'f:what-for';
type Vowed = Extract<Fact, { kind: 'vow.made' | 'vow.kept' | 'vow.broken' | 'vow.released' }>;
const isVow = (f: Fact | undefined): f is Vowed => !!f?.kind.startsWith('vow.');
const pictureOf = (s: S): Sewn | undefined => s.slices.chronicle.pictures.find((p) => p.shows === WHAT_FOR);

/** The answer, if nobody has sewn it yet. */
export function unsewn(s: S): { f: Fact; d: Deed } | null {
  const leader = leaderOf(s);
  if (pictureOf(s)) return null;
  const f = (s.about[leader] ?? []).map((id) => s.facts[id]).find((x) => x?.kind === 'vow.made' && x.by === leader && s.slices.court.vows[x.data.vow]?.words.about === QUESTION);
  return f ? { f, d: { shows: WHAT_FOR, cast: uniq([leader, ...f.who]), marks: [seasonOf(f.at), 'you'] } } : null;
}
/** What became of this promise and of no other. */
const outcome = (f: Fact | undefined, made: Fact | undefined): f is Vowed => isVow(f) && f.kind !== 'vow.made' && isVow(made) && made.data.vow === f.data.vow;
/** Voice keeps the leader's words only for a while. They are wanted at the end, so they stay with the picture. */
export function keepWords(p: Sewn, s: S): void {
  const own = s.slices.voice.said.find((x) => x.fact === p.behind[0] && x.who === leaderOf(s) && x.slots.text);
  if (own && p.said) p.said.slots = { ...p.said.slots, spoken: own.slots.text! };
}
/** The promise was kept or broken, or somebody let the leader off it. */
export function became(f: Fact, c: C): void {
  const p = c.mine.pictures.find((x) => x.shows === WHAT_FOR);
  if (p?.behind[0] && outcome(f, c.s.facts[p.behind[0]]) && !p.behind.includes(f.id)) p.behind.push(f.id);
}

type Would = { would: 'yes' | 'no' | 'unsure'; fact: FactId | null };
export type Again = Would & { who: PersonId };
/** Somebody who was harmed does not come again, unless they owe something too, and then they do not know. Whoever owes something or thinks well of the leader comes. */
export function again(who: PersonId, s: S): Would | null {
  const x = stanceOf(who, leaderOf(s), s), hurt = x?.injuries.filter((i) => !i.repairedBy).at(-1), owes = x?.owes[0], thinks = x?.sentence;
  if (hurt) return { would: owes ? 'unsure' : 'no', fact: hurt.fact };
  if (owes) return { would: 'yes', fact: owes.fact };
  return thinks && /\.(?:good|bad)$/.test(thinks.line) ? { would: thinks.line.endsWith('.good') ? 'yes' : 'no', fact: thinks.from[0] ?? null } : null;
}

/** Asked when the last visitor has left. Thirty years later people have forgotten, or are dead. */
export const wouldCome = (asked: readonly PersonId[], s: S): Again[] => uniq(asked).flatMap((who) => { const x = again(who, s); return x ? [{ who, ...x }] : []; });

/** The two questions of the last page. Nobody adds them up. */
export function questions(asked: readonly Again[], s: S, voice: Pick<VoiceApi, 'text'>): Line[] {
  const p = pictureOf(s), { now } = s.slices.time, { sewer } = s.slices.chronicle;
  const say = (who: PersonId | null, key: LineKey, f: Pick<Said, 'fact'> & { at?: Line['at'] }, slots: Said['slots'] = {}): Line[] => {
    const fact = f.fact && s.facts[f.fact] ? f.fact : null, text = voice.text({ at: now, who, key, slots, fact, because: null }, s);
    return /^\(|\{/.test(text) ? [] : [{ who, text, key, fact, at: f.at ?? now }];
  };
  const made = p?.behind[0] ? s.facts[p.behind[0]] : undefined, last = p?.behind.map((id) => s.facts[id]).findLast((f) => outcome(f, made));
  const said: Line[] = !made ? [] : p?.said?.slots.spoken ? [{ who: made.by, text: p.said.slots.spoken, key: 'end.came-for', fact: made.id, at: made.at }] : say(null, 'back.deed', { fact: made.id, at: made.at }).map((l) => ({ ...l, key: 'end.came-for' }));
  // The words of a goal stand in the promise. If it speaks of a place, the last page says who has that place now.
  const { places } = s.slices.land, at = made?.act?.give.flatMap((g) => [g.who, g.what]).find((x) => x && x in places) as keyof typeof places | undefined, holder = at && places[at]?.holder;
  return [
    ...said,
    ...say(sewer, `end.became.${last ? last.kind.slice('vow.'.length) : made ? 'open' : 'unsaid'}`, { fact: last?.id ?? null, at: last?.at }),
    ...(at && holder && holder !== leaderOf(s) ? say(sewer, 'end.became.holder', { fact: null }, { place: at, holder }) : []),
    ...asked.flatMap((x) => say(x.who, `end.again.${x.would}`, { fact: x.fact })),
  ];
}
