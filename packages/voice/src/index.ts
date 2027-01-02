/**
 * Voice: a fact, a person, a room and a reason become a line that somebody says. Lines stand in content/lines, never here.
 * lines.ts finds them, know.ts fills their slots with what the speaker has heard, choose.ts picks one, and here it is decided who speaks of what.
 */
import type { Act, Ctx, Dice, Fact, Heard, Int, Kit, Letter, Line, LineKey, Make, Outcome, PersonId, Reason, ReasonKind, Said, State } from '@holds/contracts';
import { choose } from './choose.ts';
import type { Memory, Speaks } from './choose.ts';
import { differs } from './differ.ts';
import { knows } from './know.ts';
import type { Telling } from './know.ts';
import { hash, index } from './lines.ts';
import type { Member } from './lines.ts';
import { phraseWith } from './phrase.ts';
import { speechWith } from './speech.ts';
import { fill, mention } from './words.ts';
import type { Slots } from './words.ts';

export { phraser } from './phrase.ts';
export { speaker } from './speech.ts';
export type { Piece, Speech, Spoken } from './speech.ts';

const DAY = 1440, MONTH = 43200, KEPT = 60;
/** With this many more of one kind of manner than of the other, a council of five to seven can feel it. */
const FELT = 3;
/** What the leader said has no family, only words. */
const OWN = 'own';
const LITTLE = 'answer.says-yes-does-little', GREETS = 'tell.came.me', TALK: ReadonlySet<string> = new Set(['said', 'asked', 'shown']), YES: ReadonlySet<string> = new Set(['as-you-would', 'says-yes-does-little']);
/** What the leader did with their own hands or mouth is no news to them. That a word of theirs was kept or broken is. */
const MINE: ReadonlySet<string> = new Set(['asked', 'said', 'told', 'shown', 'named', 'order.given', 'met', 'wake', 'waited', 'set-out', 'came']);
/** And this only comes from somebody whom it was done to. */
const DONE_TO: ReadonlySet<string> = new Set(['judged', 'shared', 'vow.made', 'post.given', 'post.taken', 'seat.moved']);
/** Done, and not said. */
const DEEDS: ReadonlySet<string> = new Set(['go', 'wait', 'see', 'seat', 'stand', 'ride', 'send-rider', 'loose', 'break-off']);
/**
 * The same reason sounds different under another question. "I always do" is what somebody says of a town that stays, and no answer to "Go after them":
 * there it is their work anyway. And whoever changed an order speaks of the change.
 */
const ASKED: Readonly<Partial<Record<ReasonKind, string>>> = { habit: 'because.theirs', order: 'because.asked' };
const BENT: typeof ASKED = { habit: 'why.bent.habit', order: 'why.bent.order', manner: 'why.bent.manner', want: 'why.bent.want', load: 'why.bent.load', line: 'why.bent.line' };
const heard = (r: Reason | null, under: typeof ASKED): Reason | null => {
  // A custom has words of its own.
  const family = r && !r.line.startsWith('custom.') ? under[r.kind] : undefined;
  return r && family ? { ...r, line: [family, ...(/[FSERITPL][1-8]$/.exec(r.line) ?? [])].join('.') } : r;
};
/** Somebody who has heard this has to be told something: a line that was used already is better than none. */
const NEEDED = /^(?:answer|done\.(?!gap)|bent\.(?!part)|tell|sign|door|night|unknown|again)(?:\.|$|\b)/;
/** What makes two questions the same question. */
const question = (f: Fact | undefined): string | null => (f?.kind === 'answered' && f.act && f.act.by !== f.by
  ? JSON.stringify([f.data.does, f.act.verb, f.act.to, f.act.about, f.act.say, f.act.claims, f.act.want, f.act.give]) : null);

export const make: Make<'voice'> = (kit: Kit) => {
  const lines = index(kit.content.lines), know = knows(lines, () => kit.ask), speech = speechWith(lines);

  /** Everything the choice looks at, for one thing somebody says. */
  function speaks(t: Telling, s: Readonly<State>): Speaks {
    const person = t.who ? s.slices.court.people[t.who] : undefined;
    return {
      manner: t.who ? kit.ask.mind.manner(t.who, t.venue, s, t.to) : null, venue: t.venue, people: person?.people ?? null,
      reason: t.reason, did: know.did(t.fact, t.who), slots: know.slots(t, s),
      kin: person?.kin.map((k) => `${k.as}.${s.slices.court.people[k.who]?.sex ?? 'f'}`) ?? [],
    };
  }

  /**
   * Chooses a line and records it. An answer carries its reason in the same breath, a report keeps it for *Why?*, and one line in four that has
   * neither gets a tail from the strained function. Everything is chosen once, so *Why?* also says the same whenever it is opened.
   */
  function speak(c: Ctx<'voice'>, t: Telling, family: LineKey, from: Fact, because: Reason | null, more: Slots = {}): void {
    const seen = speaks(t, c.s), x = { ...seen, slots: { ...seen.slots, ...more } }, { manner } = x, key = [from.id, t.who ?? 'nobody'];
    if (manner?.state === 'broken') return;
    const used = new Set(usedIn(c.mine.said)), opens = c.mine.said.slice(-3).flatMap((past) => past.key.split('+').flatMap((id) => lines.one(id)?.opens ?? []));
    const parts: string[] = [], slots: Record<string, string> = {};
    const most = manner?.speaks.words[1] ?? 30;
    let said: Int = 0;
    const add = (name: string, m: Member | null, more: Speaks): boolean => {
      if (!m) return false;
      const has = mention(m.line.text, more.slots);
      for (const slot of m.line.slots) slots[`${name}:${slot}`] = has[slot] ?? '';
      if (name === 'why') slots.why = m.id; else parts.push(m.id);
      used.add(m.id);
      said += fill(m.line.text, has).split(/\s+/).length;
      return true;
    };
    const broken = (): boolean => !/[.?!]$/.test(lines.one(parts[0] as string)?.line.text ?? '.');
    const pick = (of: LineKey, more: Speaks, room: Int): Member | null => choose(lines, of, more, { used, opens }, c.dice, key, room);
    if (!add('0', pick(family, x, 30) ?? (NEEDED.test(family) ? choose(lines, family, x, NOTHING, c.dice, key) : null), x)) return;
    const answers = family.startsWith('answer.');
    // A line that asks for a reason by itself has it in its words already.
    if (because && !(answers && x.reason && lines.one(parts[0] as string)?.line.when.reason)) {
      const why = speaks({ ...t, reason: because, fact: because.fact ? c.s.facts[because.fact] ?? null : null }, c.s);
      // Whoever breaks off says no more. Asked why, they do.
      if (answers && !broken()) add('1', pick(because.line, why, most - said) ?? pick(because.line, why, 30 - said), why);
      else add('why', pick(because.line, why, 30), why);
    }
    if (parts.length === 1 && !broken() && manner?.pull && manner.state === 'steady' && c.dice.chance(250, 'tail', ...key)) add('1', pick(`tail.${manner.pull}`, x, Math.min(most - said, 10)), x);
    c.mine.said.push({ at: c.s.slices.time.now, who: t.who, key: parts.join('+'), slots, fact: from.id, because });
  }

  /** What the leader sees or is told. Who speaks, and of what, follows from the fact and from how it came. */
  function reaches(h: Heard, c: Ctx<'voice'>): void {
    const { s } = c, f = s.facts[h.fact], leader = s.slices.court.leader;
    if (!f) return;
    const base: Telling = { who: h.from ?? f.by, to: leader, venue: f.act?.venue ?? 'hall', fact: f, asked: null, asksFor: null, reason: null };
    const first = f.because?.[0] ?? null, told = h.from !== null && h.from !== f.by;
    if (f.kind === 'sign') {
      // Nobody says a sign, but for the first night, a custom, and what somebody has caught another at.
      const { line } = f.data, night = line.startsWith('night.');
      const teller = /^(?:night\.(?:door|frame|chosen|name)|sign\.(?:caught|fault))\b/.test(line) ? f.by : night ? h.from : line.startsWith('custom.') ? f.who[0] ?? null : null;
      // On the first night the sentence after it is the one that makes it hard.
      speak(c, { ...base, who: teller === leader ? null : teller }, line, f, night && teller && first ? { ...first, fact: first.fact ?? f.id } : null);
      return;
    }
    // The day has passed and nobody came: the leader works that out alone. Whoever broke their word is not there to say so.
    if (h.how === 'counted' && f.by !== leader) { speak(c, { ...base, who: null }, `tell.${f.kind}`, f, null); return; }
    if (f.kind === 'cannot') { if (first && f.by === leader) speak(c, { ...base, who: null, reason: first }, first.line, f, null); return; }
    // A well gone dry has nobody who did it. Whoever looks out of the window sees it, and it is said once.
    if (!base.who && f.kind.startsWith('stone.')) { speak(c, base, `tell.${f.kind}`, f, null); return; }
    if (!base.who || base.who === leader) return;
    // Nobody has to be told what they did themselves, or that somebody has come who stands in front of them.
    const theirs = h.from !== null && [...f.who, ...(f.act?.to ?? [])].includes(h.from);
    if (told && ((f.by === leader && (MINE.has(f.kind) || (!theirs && DONE_TO.has(f.kind)))) || (f.kind === 'came' && near(f.by, s)))) return;
    // What somebody asked or told the leader, the leader has heard from them.
    if (told && TALK.has(f.kind) && f.act?.to.includes(leader)) return;
    // That somebody has said yes to somebody else is no news. What they then do may be.
    if (told && f.kind === 'answered' && YES.has(f.data.does)) return;
    if (told && c.mine.said.some((x) => x.fact === f.id && x.who === h.from && s.slices.time.now - x.at < DAY / 2)) return;
    if (told) { speak(c, { ...base, venue: near(h.from, s) ? 'table' : 'letter' }, `tell.${f.kind}`, f, aloud(h.from, leader, first, s)); return; }
    const reason = aloud(f.by, leader, first, s);
    switch (f.kind) {
      case 'answered': {
        const asked = f.act?.by === f.by ? null : f.act;
        const { does, asksFor } = f.data;
        // Somebody who means to do little says yes in the same words as everybody else, and so nobody who agrees gives a reason.
        const yes = YES.has(does);
        // Beside a price "you asked, that's all" is one thing too many: the price is the reason. A custom is said, for it is why there is a price.
        const bare = does === 'asks-for' && reason?.weight === 0 && !reason.line.startsWith('custom.');
        // Nobody says the same thing twice in one talk. They say that they have said it.
        const same = question(f);
        if (same && lines.of('again').length > 0 && c.mine.said.some((x) => x.who === f.by && x.fact !== f.id && s.slices.time.now - x.at < DAY / 2 && question(x.fact ? s.facts[x.fact] : undefined) === same)) {
          speak(c, { ...base, fact: null, asked }, 'again', f, null);
          return;
        }
        // Whoever has not heard of it says so, and names somebody who might have. That is no dodge and must not sound like one.
        const of = asked?.verb === 'ask' && !asked.say && asked.about?.startsWith('f:') ? s.facts[asked.about as `f:${string}`] : undefined;
        if (of && yes && f.by && ![of.by, ...of.who, ...of.seenBy].includes(f.by) && !kit.ask.court.knows(f.by, of.id, s)) {
          const might = mightKnow(of, f.by, s), post = might && Object.keys(s.slices.court.posts).find((id) => s.slices.court.posts[id as `j:${string}`]?.who === might);
          speak(c, { ...base, fact: null, asked }, might ? 'unknown.ask.who' : 'unknown.ask', f, null, might ? know.named({ who: might, ...(post && { post }) }, f.by, s) : {});
          return;
        }
        speak(c, { ...base, asked, asksFor, reason: yes ? null : reason, fact: (!yes && reason?.fact && s.facts[reason.fact]) || null }, `answer.${yes ? 'as-you-would' : does}.${asked?.say?.aim ?? asked?.verb ?? 'any'}`, f, yes || bare ? null : heard(reason, ASKED));
        return;
      }
      case 'order.done': case 'order.bent': {
        const part = differs(f, s, know.w, know.eyes(f.by, leader, s)), { said } = c.mine, before = said.length, why = f.kind === 'order.bent' ? heard(reason, BENT) : reason;
        if (part) speak(c, base, part.key, f, why, part.slots);
        // "It isn't as you said" is for when nothing can be compared, or every way to say it has been used.
        if (said.length === before) speak(c, base, `${f.kind === 'order.bent' ? 'bent' : 'done'}.${f.data.aim}`, f, why);
        return;
      }
      case 'told-late': speak(c, { ...base, fact: s.facts[f.data.news] ?? f, reason: first }, first?.line ?? 'quiet', f, null); return;
      // Whoever has just come in says something first, and it is not yet what they came for.
      case 'came': speak(c, base, GREETS, f, null); return;
      default: if (f.act && f.act.by === f.by) says(f, f.act, base, reason, c);
    }
  }
  /** Somebody begins of their own accord. Whoever comes with news tells it, and whoever comes about something they have done says what it was. */
  function says(f: Fact, act: Act, base: Telling, reason: Reason | null, c: Ctx<'voice'>): void {
    const { s } = c, of = act.verb === 'tell' && !act.claims && act.about?.startsWith('f:') ? s.facts[act.about as `f:${string}`] : undefined;
    const why = act.verb === 'offer' && reason?.kind === 'kept-word' ? heard(reason, { 'kept-word': 'because.kept-word.own' }) : reason;
    if (of && of.by !== s.slices.court.leader) {
      if (c.mine.said.some((x) => x.fact === of.id && x.who === f.by && s.slices.time.now - x.at < DAY / 2)) return;
      const t = { ...base, fact: of }, did = of.by === f.by && of.act?.by === f.by ? know.slots(t, s).deed : undefined;
      speak(c, t, did ? 'say.tell.done' : `tell.${of.kind}`, of, why, did ? { did } : {});
    } else speak(c, { ...base, asked: act, reason }, act.verb === 'tell' && act.say?.doNot?.about ? 'say.tell.ban' : act.verb === 'go' && homeward(act, f.by, s) ? 'say.go.home' : `say.${act.verb}`, f, why);
  }
  /** On the way back to where they live. */
  const homeward = (act: Act, who: PersonId | null, s: Readonly<State>): boolean => {
    const town = (at: string | null | undefined): string | undefined => at?.split('/')[0], to = act.say?.at ?? act.say?.about ?? act.about ?? act.at;
    return act.say?.aim === 'come-back' || (!act.say && !!who && town(to) === town(s.slices.court.people[who]?.home));
  };
  /** Somebody at hand who was there, or has it from others. First whoever has a post, for people know what a post hears. */
  function mightKnow(of: Fact, speaker: PersonId, s: Readonly<State>): PersonId | null {
    const { court } = s.slices, held = new Set(Object.values(court.posts).map((p) => p.who));
    const all = Object.keys(court.people).filter((id): id is PersonId => id !== speaker && id !== court.leader && court.people[id as PersonId]?.dead == null && near(id as PersonId, s)
      && ([of.by, ...of.who, ...of.seenBy].includes(id as PersonId) || !!kit.ask.court.knows(id as PersonId, of.id, s)));
    return all.find((id) => held.has(id)) ?? all[0] ?? null;
  }
  /** The leader's own words stand among what was said, whole, in the words of that day. */
  function own(h: Heard, c: Ctx<'voice'>): void {
    const f = c.s.facts[h.fact], { leader } = c.s.slices.court, act = f?.act;
    if (!f || !act || h.from !== null || f.by !== leader || act.by !== leader || DEEDS.has(act.verb) || c.mine.said.some((x) => x.fact === f.id && x.who === leader)) return;
    const text = speech(know.eyes(leader, act.to.length === 1 ? act.to[0] as PersonId : null, c.s), act).map((x) => x.text).join('');
    c.mine.said.push({ at: c.s.slices.time.now, who: leader, key: OWN, slots: { text }, fact: f.id, because: null });
  }
  /** The first time in a reign that the mixture of a council can be felt, somebody who sits there says so, after somebody else has spoken. */
  function room(h: Heard, c: Ctx<'voice'>): void {
    const { s } = c, f = s.facts[h.fact], m = s.slices.affairs.meeting, { leader } = s.slices.court;
    if (!f || f.kind !== 'answered' || m?.venue !== 'hall') return;
    const seats = m.who.filter((p) => p !== leader), said = new Set(c.mine.said.flatMap((x) => x.key.split('#')[0] ?? []));
    if (seats.length < 5 || c.mine.said.some((x) => x.key.startsWith('room.') && s.slices.time.now - x.at < DAY)) return;
    const is = kit.ask.mind.room(seats, s), side = (n: Int): string => (n > 0 ? 'high' : 'low');
    const of = (['heat', 'closure', 'hearing'] as const).filter((k) => Math.abs(is[k]) >= FELT).sort((a, b) => Math.abs(is[b]) - Math.abs(is[a])).map((k) => `room.${k}.${side(is[k])}`).find((key) => !said.has(key));
    const who = seats.filter((p) => p !== f.by);
    if (of) speak(c, { who: c.dice.pick(who, 'room', f.id), to: leader, venue: 'hall', fact: null, asked: null, asksFor: null, reason: null }, of, f, null);
  }
  /** Somebody who dodges or denies does not name what they are hiding as their reason. */
  function aloud(who: PersonId | null, leader: PersonId, reason: Reason | null, s: Readonly<State>): Reason | null {
    const silent = who && reason?.fact && s.slices.mind.silences[who]?.some((x) => x.fact === reason.fact && x.about === leader && x.rung >= 3);
    return silent ? null : reason;
  }

  /**
   * `said.key` is what was recorded, or `why` for the reason recorded with it, or a family. A member of a family is found by what never changes
   * about the speaker, so it is the same whenever it is asked for.
   */
  function text(said: Said, s: Readonly<State>): string {
    if (said.key === OWN) return said.slots.text ?? '';
    // Somebody who means to do little says yes in the same words as everybody else, also where a screen asks for it by its name.
    if (said.key.startsWith(LITTLE)) return text({ ...said, key: said.key.replace(LITTLE, 'answer.as-you-would') }, s);
    if (said.key === 'why') return said.slots.why ? part(said.slots.why, 'why', said, s) : '';
    return said.key.split('+').map((id, k) => part(id, String(k), said, s)).join(' ');
  }
  /** The very line that was said about this fact, if one of this family was. */
  function recall(family: string, { fact, who }: Said, s: Readonly<State>): string | null {
    for (const x of fact ? s.slices.voice.said : []) {
      if (x.fact !== fact || (who && x.who && x.who !== who)) continue;
      const ids = x.key.split('+'), k = ids.findIndex((id) => id.startsWith(`${family}#`));
      if (k >= 0) return part(ids[k] as string, String(k), x, s);
      if (x.slots.why?.startsWith(`${family}#`)) return part(x.slots.why, 'why', x, s);
    }
    return null;
  }
  function part(id: string, name: string, said: Said, s: Readonly<State>): string {
    const own: Slots = {};
    for (const [slot, word] of Object.entries(said.slots)) if (slot.startsWith(`${name}:`)) own[slot.slice(name.length + 1)] = word; else if (!slot.includes(':')) own[slot] = word;
    const recorded = lines.one(id);
    if (recorded) return polish(fill(recorded.line.text, own));
    const family = id.split('#')[0] as string, fact = said.fact ? s.facts[said.fact] ?? null : null, told = /^(?:tell|ledger|done|bent)\./.test(family);
    const before = recall(family, said, s);
    if (before) return before;
    // Whatever comes up again is said again in the words it was said in. Nobody reports that they answered, asked or told.
    if (fact && said.who && said.who !== s.slices.court.leader && family.startsWith('tell.')) {
      const again = (id: Fact['id']): Said | undefined => s.slices.voice.said.find((x) => x.fact === id && x.who === said.who), own = fact.by === said.who, { act } = fact;
      const given = again(fact.id) ?? (own && act?.verb === 'tell' && act.about?.startsWith('f:') ? again(act.about as Fact['id']) : undefined);
      if (given) return text(given, s);
      if (own && fact.kind === 'answered') return text({ ...said, key: `answer.${fact.data.does}.${act?.say?.aim ?? act?.verb ?? 'any'}` }, s);
      if (own && act && TALK.has(fact.kind)) return text({ ...said, key: `say.${act.verb}` }, s);
    }
    // What a fact is called, as one asks about it: "the answer Hesk gave". Without the fact it is "an answer".
    if (family === 'thing') return fact ? know.w.name(fact.id, know.eyes(null, s.slices.court.leader, s)) : '';
    if (!said.who && !fact && told) return lines.of(family.replace(/^tell/, 'thing')).find((m) => m.line.slots.length === 0)?.line.text ?? `(${family})`;
    const x = speaks({ who: said.who, to: s.slices.court.leader, venue: 'hall', fact, asked: null, asksFor: null, reason: said.because }, s);
    const letter = (said.who && s.slices.court.people[said.who]?.code?.slice(4, 5)) as Letter | null;
    const always = { ...x, slots: { ...x.slots, ...know.named(own, said.who, s) }, manner: x.manner && { ...x.manner, letter, state: 'steady' as const } };
    // Nobody says it, or the leader to themselves: then it is what happened and no more.
    const plain = told && x.slots.deed && (!said.who || said.who === s.slices.court.leader) ? polish([x.slots.deed, '.'].join('')) : null;
    if (plain) return plain;
    if (family === 'tell.sign' && fact?.kind === 'sign') return part(fact.data.line, name, said, s);
    const m = choose(lines, family === 'tell.came' && fact && fact.by === said.who ? GREETS : family, always, NOTHING, byHash, [String(said.who), String(said.fact), String(said.at)]);
    if (m) return polish(fill(m.line.text, mention(m.line.text, always.slots)));
    // What happened, in the plainest words there are. Whoever plays before any are written sees what is missing.
    return x.slots.deed && told ? polish([x.slots.deed, '.'].join('')) : `(${family})`;
  }

  const nothing = (c: Ctx<'voice'>): Outcome<'voice'> => ({ mine: c.mine, facts: [], dues: [], acts: [] });
  return {
    api: { text, phrase: phraseWith(lines) },
    system: {
      owns: 'voice',
      begin: (_setup, c) => nothing(c),
      due: (_d, c) => nothing(c),
      hear: (_f, c) => nothing(c),
      /** News comes after every system has heard the fact, so Voice speaks about what the others have settled. */
      news(who, h, c) {
        if (who === c.s.slices.court.leader) { own(h, c); reaches(h, c); room(h, c); }
        return nothing(c);
      },
      see(who, c) {
        if (who !== c.s.slices.court.leader) return { meanwhile: [] };
        const { now } = c.s.slices.time;
        return { meanwhile: c.mine.said.slice(-KEPT).filter((x) => now - x.at < MONTH).map((x) => line(x, c.s)) };
      },
    },
  };

  function line(x: Said, s: Readonly<State>): Line {
    const key = x.key.split('+').map((id) => id.split('#')[0]).join('+'), why = x.because;
    const because = why && x.slots.why ? { who: x.who, text: text({ ...x, key: 'why' }, s), key: why.line, fact: why.fact } : null;
    return { who: x.who, text: text(x, s), key, fact: x.fact, at: x.at, ...(because && { because }) };
  }
};

/** Whoever is under the same roof says it, everybody else writes. */
function near(who: PersonId | null, s: Readonly<State>): boolean {
  const { bodies } = s.slices.time, here = bodies[s.slices.court.leader]?.at, there = who ? bodies[who]?.at : undefined;
  return typeof here === 'string' && typeof there === 'string' ? here.split('/')[0] === there.split('/')[0] : here === there;
}
/** A slot may stand at the beginning of a sentence. */
const polish = (text: string): string => text.replace(/(^|[.?!]\s+)(\p{Ll})/gu, (_, before: string, letter: string) => before + letter.toUpperCase());

const NOTHING: Memory = { used: new Set(), opens: [] };
/** Dice for whoever records nothing. */
const byHash: Dice = {
  chance: (perMille, ...key) => hash(key.join('|')) % 1000 < perMille,
  pick: (from, ...key) => from[hash(key.join('|')) % from.length] as (typeof from)[number],
  int: (low, high, ...key) => low + (hash(key.join('|')) % (high - low + 1)),
};
/** What has been said in this reign. The list only grows, so each line of it is read once. */
const known = new WeakMap<Said[], { n: Int; used: Set<string> }>();
function usedIn(said: Said[]): Set<string> {
  let m = known.get(said);
  if (!m || m.n > said.length) known.set(said, (m = { n: 0, used: new Set() }));
  for (; m.n < said.length; m.n++) {
    const { key, slots } = said[m.n] as Said;
    for (const id of [...key.split('+'), ...(slots.why ? [slots.why] : [])]) m.used.add(id);
  }
  return m.used;
}
