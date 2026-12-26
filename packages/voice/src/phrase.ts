/** What Screens calls to put a part of a sentence into words. The leader speaks here, so the leader is "I". */
import type { Aim, Bearing, Goal, Int, PlaceId, Ref, Sentence, Stock, View, VoiceApi, VoiceLine } from '@holds/contracts';
import { index } from './lines.ts';
import type { Lines } from './lines.ts';
import { words } from './words.ts';
import type { Eyes, Words } from './words.ts';

type Seen = Parameters<VoiceApi['phrase']>[0];
/** `phraser(content.lines)` is `VoiceApi.phrase`. Lines whose key begins with phrase or month are enough. */
export const phraser = (lines: readonly VoiceLine[]): VoiceApi['phrase'] => phraseWith(index(lines));

export function phraseWith(lines: Lines): VoiceApi['phrase'] {
  const w = words(lines);
  const aim = (x: Aim): string => w.say('phrase.aim.' + x);
  return (v, part, value) => {
    const e = eyes(v);
    switch (part) {
      case 'to': case 'about': return w.name(value as Ref, e);
      case 'at': return w.at(value as PlaceId, e);
      case 'aim': return aim(value as Aim);
      case 'by': return w.say('phrase.by', { when: w.time(value as Int, v.now) });
      case 'day': return w.day(value as Int, v.now);
      case 'until': return w.say('phrase.until', { when: typeof value === 'number' ? w.time(value, v.now) : w.goal(value as Goal, e) });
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

function eyes(v: Seen): Eyes {
  const me = (v as Partial<View>).me ?? null;
  return {
    now: v.now, i: me?.id ?? null, you: null,
    name: (ref) => v.names[ref] ?? v.people.find((p) => p.who.id === ref)?.who.name ?? v.places.find((p) => p.id === ref)?.name ?? v.powers.find((p) => p.id === ref)?.name,
    they: (who) => v.people.find((p) => p.who.id === who)?.who.they,
  };
}
function means(w: Words, m: Sentence['means'], e: Eyes): string {
  const stock = (['hands', 'grain', 'silver'] as Stock[]).flatMap((s) => (m.stock[s] ? [w.amount(s, m.stock[s])] : []));
  const all = [...m.people.map((p) => w.name(p, e)), ...m.bands.map((b) => w.name(b, e)), ...stock];
  if (all.length === 0) return w.say('phrase.means.none');
  const last = all.pop() as string;
  return w.say('phrase.means', { what: all.length > 0 ? w.say('phrase.and', { all: all.join(', '), last }) : last });
}
const not = (w: Words, x: Sentence['doNot'], e: Eyes): string =>
  !x ? '' : x.about ? w.say('phrase.not', { aim: w.say(`phrase.aim.${x.aim}`), what: w.name(x.about, e) }) : w.say(`phrase.not.${x.aim}`);
/** The strongest thing one can see. Somebody who shows nothing shows how tired they are, then how they always stand. */
function pose(w: Words, b: Bearing, e: Eyes, lines: Lines): string {
  if (b.pose === 'hands-busy' && b.hands) { const busy = lines.of(b.hands)[0]?.line.text; if (busy) return busy; }
  if (b.pose === 'still' && b.tired >= 2) return w.say(`phrase.pose.tired.${b.tired}`);
  if (b.pose === 'still' && b.habit) return w.say(`phrase.pose.${b.habit}`);
  return b.at && w.has(`phrase.pose.${b.pose}.at`) ? w.say(`phrase.pose.${b.pose}.at`, { at: w.name(b.at, e) }) : w.say(`phrase.pose.${b.pose}`);
}
