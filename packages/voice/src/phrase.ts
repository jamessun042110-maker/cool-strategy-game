/** What Screens calls to put a part of a sentence into words. The leader speaks here, so the leader is "I", and whom they speak to is "you". */
import type { Aim, Bearing, Goal, Int, PersonId, PhrasePart, Phrased, PlaceId, Ref, Sentence, Stock, View, VoiceApi, VoiceLine } from '@holds/contracts';
import { index } from './lines.ts';
import type { Lines } from './lines.ts';
import { words } from './words.ts';
import type { Eyes, Words } from './words.ts';

export type Seen = Parameters<VoiceApi['phrase']>[0];
/** `VoiceApi.phrase`, and whoever knows the listeners names them last: one listener is "you". */
export type Phrase = (v: Seen, part: PhrasePart, value: Phrased, to?: readonly PersonId[]) => string;
/** `phraser(content.lines)`. Lines whose key begins with phrase or month are enough. */
export const phraser = (lines: readonly VoiceLine[]): Phrase => phraseWith(index(lines));

export function phraseWith(lines: Lines): Phrase {
  const part = parts(lines);
  return (v, name, value, to) => part(eyes(v, to), name, value);
}
/** The same for anybody who knows whose eyes it is seen with. */
export function parts(lines: Lines): (e: Eyes, part: PhrasePart, value: Phrased) => string {
  const w = words(lines);
  const aim = (x: Aim): string => w.say('phrase.aim.' + x);
  return (e, part, value) => {
    switch (part) {
      case 'to': case 'about': return w.name(value as Ref, e);
      case 'at': return w.at(value as PlaceId, e);
      case 'aim': return aim(value as Aim);
      case 'by': return w.say('phrase.by', { when: w.time(value as Int, e.now) });
      case 'day': return w.day(value as Int, e.now);
      case 'until': return w.say('phrase.until', { when: typeof value === 'number' ? w.time(value, e.now) : w.goal(value as Goal, e) });
      case 'means': return means(w, value as Sentence['means'], e);
      case 'doNot': return not(w, value as Sentence['doNot'], e);
      case 'ifThen': {
        const x = value as Sentence['ifThen'];
        return x ? w.say('phrase.if', { sign: w.goal(x.sign, e), then: w.say(`phrase.then.${x.then}`) }) : '';
      }
      case 'tellMe': return value ? w.say('phrase.tell.' + String(value)) : '';
      case 'why': return typeof value === 'string' ? w.say('phrase.why.fact', { what: w.name(value as Ref, e) }) : w.say('phrase.why.goal', { goal: w.goal(value as Goal, e) });
      case 'give': case 'want': case 'claim': return w.goal(value as Goal, e);
      case 'pose': return pose(w, value as Bearing, e, lines);
    }
  };
}

/** Names are told to the leader: "what you promised Ulpet". When the leader speaks to Ulpet it is "what I promised you". */
export function eyes(v: Seen, to: readonly PersonId[] = []): Eyes {
  const { me = null, at } = v as Partial<View>, you = to.length === 1 ? to[0] as PersonId : null;
  const known = (ref: Ref): string | undefined =>
    v.names[ref] ?? v.people.find((p) => p.who.id === ref)?.who.name ?? v.places.find((p) => p.id === ref)?.name ?? v.powers.find((p) => p.id === ref)?.name;
  // "The riders of Drusk of Tave" and "Drusk's riders" are both "your riders" to Drusk.
  const called = you && known(you)?.replace(/^(\p{Lu}[\p{L}'-]*) of (?:the )?\p{Lu}.*$/u, '$1');
  return {
    now: v.now, i: me?.id ?? null, you, here: typeof at === 'string' ? at as PlaceId : null,
    name: (ref) => {
      const own = known(ref), mine = me ? own?.replace(/\byour\b/g, 'my').replace(/(^|\b(?:what|how|why|where|when|that|whom?|which|if) )you\b/g, '$1I').replace(/\byou\b/g, 'me').replace(/^(?:the )?(\w+) of me$/, 'my $1') : own;
      if (ref.startsWith('p:')) return mine?.replace(/^(\p{Lu}[\p{L}'-]*) of (?:the )?\p{Lu}.*$/u, '$1');
      if (!called) return mine;
      return mine?.replace(new RegExp(`^(?:the\\s)?(.+)\\sof\\s${called}(?:\\sof\\s(?:the\\s)?\\p{Lu}.*)?$`, 'u'), 'your $1').replace(new RegExp(`\\b${called}'s\\b`), 'your').replace(new RegExp(`\\b${called}\\b`), 'you');
    },
    they: (who) => v.people.find((p) => p.who.id === who)?.who.they,
  };
}
/** Hands, people and riders do the work. Grain and silver do it too, except where they are what the work is for (`phrase.means.collect`): "and bring two hundred sacks". */
export function means(w: Words, m: Sentence['means'], e: Eyes, aim: Aim | null = null): string {
  const and = (all: string[]): string => { const last = all.pop() ?? ''; return all.length > 0 ? w.say('phrase.and', { all: all.join(', '), last }) : last; };
  const stock = (of: Stock[]): string[] => of.flatMap((s) => (m.stock[s] ? [w.amount(s, m.stock[s])] : []));
  const own = `phrase.means.${aim}`, goods = stock([...new Set<Stock>(['grain', 'silver', ...(Object.keys(m.stock) as Stock[]).sort()])].filter((x) => x !== 'hands')), wanted = aim && goods.length > 0 && w.has(own) ? w.say(own, { what: and([...goods]) }) : '';
  const all = [...(m.rights ?? []).map((g) => w.name(g, e)), ...m.people.map((p) => w.name(p, e)), ...m.bands.map((b) => w.name(b, e)), ...stock(['hands']), ...(wanted ? [] : goods)];
  if (all.length === 0) return wanted || w.say('phrase.means.none');
  return [w.say('phrase.means', { what: and(all) }), wanted].filter(Boolean).join(' ');
}
export const not = (w: Words, x: Sentence['doNot'], e: Eyes): string =>
  !x ? '' : x.about && !/^don't/.test(w.aim(x.aim, x.about, e)) ? w.say('phrase.not', { do: w.task(x.aim, x.about, e) }) : w.say(`phrase.not.${x.aim}`);
/** The strongest thing one can see. Somebody who shows nothing shows how tired they are, then how they always stand. */
function pose(w: Words, b: Bearing, e: Eyes, lines: Lines): string {
  if (b.pose === 'hands-busy' && b.hands) { const busy = lines.of(b.hands)[0]?.line.text; if (busy) return busy; }
  if (b.pose === 'still' && b.tired >= 2) return w.say(`phrase.pose.tired.${b.tired}`);
  if (b.pose === 'still' && b.habit) return w.say(`phrase.pose.${b.habit}`);
  return b.at && w.has(`phrase.pose.${b.pose}.at`) ? w.say(`phrase.pose.${b.pose}.at`, { at: w.name(b.at, e) }) : w.say(`phrase.pose.${b.pose}`);
}
