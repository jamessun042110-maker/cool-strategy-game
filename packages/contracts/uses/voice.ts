/**
 * Voice: twelve sacks were held back, and Teske answers for them. Voice hears what reaches the leader, chooses a line, and records it in its slice.
 * Everybody else only turns records and keys into words.
 */
import type { Fact, Goal, Line, LineKey, PersonId, Reason, Ref, Said, State, VoiceApi, VoiceLine } from '@holds/contracts';

/** What was said about one fact, for a meeting. An answer has its reason in it, a report keeps it for *Why?*, under the key `why`. */
export const saidAbout = (v: VoiceApi, f: Fact, s: Readonly<State>): Line[] => s.slices.voice.said.filter((x) => x.fact === f.id).map((x) => {
  const why = x.because && x.slots.why ? { who: x.who, text: v.text({ ...x, key: 'why' }, s), key: x.because.line, fact: x.because.fact } : null;
  return { who: x.who, text: v.text(x, s), key: x.key, fact: x.fact, at: x.at, ...(why && { because: why }) };
});

/**
 * Any key can be put into words without a record: a reason why something cannot be done, a line at the door, somebody's sentence about you.
 * Slots that the caller knows are handed over as finished words. What stands in the fact is filled by Voice, as the speaker has heard it.
 */
export function inWords(v: VoiceApi, s: Readonly<State>, key: LineKey, who: PersonId | null, about: Fact | null = null, slots: Record<string, string> = {}, because: Reason | null = null): Line {
  const said: Said = { at: about?.at ?? s.slices.time.now, who, key, slots, fact: about?.id ?? null, because };
  return { who, text: v.text(said, s), key, fact: said.fact };
}
/**
 * A question to the leader comes with its yes and its no, and both are the leader's own words. The two of them are the buttons. Whoever puts the
 * question makes true what the yes says: `quiet` it stays between the two, `in-your-name` the promise is the leader's, `woken` such news wakes them
 * from now on, `bargain` a deal. `{give}`, `{ask}`, `{to}` and `{who}` are filled from the slots.
 */
export const question = (v: VoiceApi, s: Readonly<State>, key: 'quiet' | 'in-your-name' | 'woken' | 'bargain', who: PersonId, about: Fact | null, slots: Record<string, string> = {}): { asks: Line; yes: Line; no: Line } => {
  const say = (end: string, by: PersonId): Line => inWords(v, s, `ask.${key}${end}`, by, about, slots);
  return { asks: say('', who), yes: say('.yes', s.slices.court.leader), no: say('.no', s.slices.court.leader) };
};
export const noRider = (v: VoiceApi, s: Readonly<State>, back: string): Line => inWords(v, s, 'blocked.no-rider', s.slices.court.doorkeeper, null, { when: back });

/** Who does not have a word can hand over an id. `who` also fills {he}, {him} and {his}. */
export const atTheDoor = (v: VoiceApi, s: Readonly<State>, kind: string, visitor: PersonId): Line => inWords(v, s, 'door.' + kind, null, null, { who: visitor });

/**
 * The words stand in content/lines/phrase. No package reads content by itself, so a screen hands them over: `const phrase = phraser(content.lines)`.
 * Names come out of the View, and a View with `me` in it makes the leader say "I".
 */
export const phraser = (lines: readonly VoiceLine[]): VoiceApi['phrase'] => {
  const words = (key: string): string => lines.find((l) => l.key === key)?.text ?? '';
  return (v, part, value) => {
    if (part === 'aim') return words('phrase.aim.' + String(value));
    if (part === 'to' || part === 'about') return v.names[value as Ref] ?? '';
    if (part === 'give' || part === 'want' || part === 'claim') return goal(v, value as Goal, words);
    return words(`phrase.${part}`);
  };
};
const goal = (v: Parameters<VoiceApi['phrase']>[0], g: Goal, words: (key: string) => string): string =>
  words(`phrase.goal.${g.that}${g.not ? '.not' : ''}`).replace('{who}', v.names[g.who] ?? '').replace('{what}', (g.what && v.names[g.what]) ?? '');
