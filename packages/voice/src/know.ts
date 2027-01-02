/**
 * What a speaker can put into a line, as they heard it. Every slot is finished words, so a line can only say what is true of this moment
 * for this person: a wrong number stays wrong. Slots that cannot be filled are missing, and lines that need them are passed over.
 */
import type { Act, Fact, Goal, Int, LineKey, PersonId, PlaceId, Reason, Ref, Services, State, Stock, Venue } from '@holds/contracts';
import type { Lines } from './lines.ts';
import { dateOf, number, words } from './words.ts';
import type { Eyes, Slots, Words } from './words.ts';

const TRAVELS: ReadonlySet<string> = new Set(['set-out', 'moved-house']);
const DAY = 1440, MONTH = 43200, YEAR = 518400;

/** One thing somebody says to somebody. */
export interface Telling {
  who: PersonId | null;
  to: PersonId;
  venue: Venue;
  /** What the words are about: the reason's fact in a reason, the news itself in a report. */
  fact: Fact | null;
  /** The act that is being answered. */
  asked: Act | null;
  asksFor: Goal | null;
  reason: Reason | null;
}
export interface Knows {
  w: Words;
  /** The world as `i` would speak of it to `you`. */
  eyes(i: PersonId | null, you: PersonId | null, s: Readonly<State>): Eyes;
  slots(t: Telling, s: Readonly<State>): Slots;
  /** Whether the speaker knows enough to tell it. "Hesk asked somebody something" is no news. */
  tells(t: Telling, s: Readonly<State>): boolean;
  /** A caller may hand over an id in place of words: `{ who: 'p:nessit' }` also fills he, him and his. */
  named(given: Slots, speaker: PersonId | null, s: Readonly<State>): Slots;
  /** What did it: the act, or the kind of fact. And `told`, if the speaker was not there and has it from others. */
  did(f: Fact | null, speaker: PersonId | null): string[];
}

export function knows(lines: Lines, ask: () => Services): Knows {
  const w = words(lines);
  /** A name is a key, or in a state made by hand the name itself. A key without words is no name: then it is "a town", and never the key. */
  const called = (key: LineKey): string | undefined => lines.of(key)[0]?.line.text ?? (/^[a-z][a-z-]*\.[a-z0-9.-]+$/.test(key) ? undefined : key);

  function eyes(i: PersonId | null, you: PersonId | null, s: Readonly<State>, deep = false): Eyes {
    const { court, land, rivals, war } = s.slices, at = i ? s.slices.time.bodies[i]?.at : null;
    const e: Eyes = {
      now: s.slices.time.now, i, you, here: typeof at === 'string' ? at : null,
      they: (who) => ({ f: 'she', m: 'he' } as const)[court.people[who]?.sex ?? 'm'],
      name(ref) {
        const id = ref as never;
        switch (ref.slice(0, 1)) {
          case 'p': return court.people[id] && called((court.people[id] as { name: LineKey }).name);
          case 'l': return land.places[id] && called((land.places[id] as { name: LineKey }).name);
          case 'w': return rivals.powers[id] ? called((rivals.powers[id] as { name: LineKey }).name) : ref.startsWith('w:own:') ? e.name(`l:${ref.slice(6)}`) : undefined;
          case 'n': return lines.of(`people.${ref}`)[0]?.line.text;
          case 'b': { const b = war.bands[id] as { captain: PersonId; mounted: boolean } | undefined; return b && w.say(`thing.${b.mounted ? 'riders' : 'men'}${b.captain === i || b.captain === you ? '.own' : ''}`, { who: w.name(b.captain, e), whose: whose(b.captain, e) }); }
          case 'r': { const r = land.roads.find((x) => x.id === ref); return r && w.say('thing.road', { a: w.name(r.a, e), b: w.name(r.b, e) }); }
          case 'j': { const p = court.posts[id] as { job: string } | undefined; return p && (w.say(`post.${p.job}`) || undefined); }
          case 'v': { const v = court.vows[id] as { by: PersonId; to: PersonId[]; kind: string } | undefined; return v && w.say(`thing.${v.kind}`, { who: w.name(v.by, e), whose: whose(v.by, e), to: all(v.to, e) }); }
          case 'f': { const f = s.facts[ref as `f:${string}`]; return f && !deep ? w.say(`thing.${f.kind}`, about(f, f.data, eyes(i, you, s, true), s)) || undefined : undefined; }
          default: return undefined;
        }
      },
    };
    return e;
  }
  const whose = (who: PersonId, e: Eyes): string => (who === e.i || who === e.you ? w.subject(who, e).slots.his as string : w.say('thing.whose', { who: w.name(who, e) }));
  const all = (who: PersonId[], e: Eyes): string => (who.length === 0 || who.length > 2 ? w.say('thing.everybody') : who.map((p) => w.name(p, e)).join(` ${w.say('thing.and')} `));
  const goals = (g: Goal[], e: Eyes, would = false): string => g.slice(0, 2).map((x) => w.goal(x, e, would)).join(` ${w.say('thing.and')} `);

  /** `word`, and `word~Vantlet` for a line that has named Vantlet already. */
  const claims = (slot: string, g: Goal[], e: Eyes, would = false): Slots => {
    const text = goals(g, e, would), out: Slots = { [slot]: text };
    for (const { who } of g.slice(0, 2)) {
      const { who: called = '', he = '' } = who.startsWith('p:') && who !== e.i && who !== e.you ? w.subject(who, e).slots : {};
      const and = ` ${w.say('thing.and')} `;
      if (called) out[`${slot}~${called}`] = (text.startsWith(`${called} `) ? he + text.slice(called.length) : text).replace(`${and}${called} `, `${and}${he} `);
    }
    return out;
  };

  /** Everything a fact can say: who, whom, where, when, how many. `{who}` is the doer, and in a deed that may be the listener. */
  function about(f: Fact, data: Fact['data'], e: Eyes, s: Readonly<State>): Slots {
    const doer = f.by ?? f.who[0] ?? null, d = (data ?? {}) as Record<string, unknown>;
    const out: Slots = doer ? { ...w.subject(doer, e).slots } : {};
    const other = f.act?.to.filter((p) => p !== doer) ?? f.who.filter((p) => p !== doer);
    if (other.length > 0) out.to = all(other, e);
    if (f.by && f.who[0] && f.who[0] !== f.by) out.whom = w.name(f.who[0], e);
    // A journey is told by where it goes to, everything else by where it happened. A gate that was opened stands in a town and not at itself.
    const goal = TRAVELS.has(f.kind) && typeof d.to === 'string' ? d.to as PlaceId : null, place = goal ?? f.where ?? f.act?.at;
    if (place) { out.place = w.name(place.split('/')[0] as PlaceId, e); out.at = w.at(f.kind === 'gate.opened' ? place.split('/')[0] as PlaceId : place, e); }
    if (typeof d.from === 'string') out.from = w.name(d.from as Ref, e);
    if (typeof d.to === 'string') out.power = w.name(d.to as Ref, e);
    if (typeof d.of === 'string' && d.of.includes(':')) out.power = w.name(d.of as Ref, e);
    if (typeof d.by === 'string') out.power = w.name(d.by as Ref, e);
    if (typeof d.sent === 'string') out.sent = w.name(d.sent as Ref, e);
    if (typeof d.what === 'string') out.work = w.say('work.' + d.what);
    if (typeof d.band === 'string') out.thing = w.name(d.band as Ref, e);
    if (typeof d.post === 'string') out.thing = w.name(d.post as Ref, e);
    out.when = ago(f.at, e.now);
    const [n, stock] = count(d);
    if (n !== null) { out.n = number(n); if (stock) out.amount = w.amount(stock, n); }
    if (typeof d.due === 'number' && typeof d.sacks === 'number' && d.due > d.sacks) { out.due = number(d.due); out.short = number(d.due - d.sacks); }
    if (typeof d.households === 'number') out.households = w.say(d.households === 1 ? 'thing.household' : 'thing.households', { n: number(d.households) });
    const vow = typeof d.vow === 'string' ? s.slices.court.vows[d.vow as `v:${string}`] : undefined;
    const act = vow?.words ?? f.act;
    if (vow && vow.to.length > 0) out.to = all(vow.to, e);
    if (act) {
      Object.assign(out, asked(act, e));
      if (act.give.length > 0) Object.assign(out, claims('word', act.give, e, true));
      // "Forty sacks, you said. Twenty-eight came."
      const said = act.give.find((g) => (g.n ?? 0) > 0), goods = said?.what?.startsWith('s:') ? said.what.slice(2) as Stock : null;
      if (said && n === null) { out.n = number(said.n as Int); if (goods) out.amount = w.amount(goods, said.n as Int); }
      if (said && typeof d.got === 'number' && d.got > 0 && d.got < (said.n as Int)) out.got = number(d.got);
      // Whom the forty sacks were for says more than where the oath was sworn.
      if (said && said.who.startsWith('l:') && f.kind.startsWith('vow.')) { out.place = w.name(said.who, e); out.at = w.at(said.who, e); }
    }
    return out;
  }
  /** The parts of an act: what is to be done, given and wanted. */
  function asked(a: Act, e: Eyes): Slots {
    const out: Slots = {};
    if (a.about) out.thing = w.name(a.about, e);
    const say = a.say;
    if (say?.about) out.thing = w.name(say.about, e);
    if (say) {
      if (say.about) out.do = w.task(say.aim, say.about, e);
      else if (w.has('phrase.alone.' + say.aim)) { const does = a.to[0] && w.subject(a.to[0], e); out.do = does ? w.say('phrase.alone.' + say.aim, does.slots, does.form) : w.say('phrase.alone.' + say.aim); }
      if (say.at) out.at = w.at(say.at, e);
      if (say.by !== null) out.by = w.time(say.by, e.now);
    }
    if (a.give.length > 0) Object.assign(out, claims('give', a.give, e));
    if (a.want.length > 0) Object.assign(out, claims('want', a.want, e));
    if (a.claims) Object.assign(out, claims('claim', [a.claims], e));
    return out;
  }
  function ago(at: Int, now: Int): string {
    const days = Math.floor(now / DAY) - Math.floor(at / DAY), hours = now - at, night = (x: Int): boolean => { const { hour } = dateOf(x); return hour >= 20 || hour < 5; };
    const key = night(at) && hours < DAY / 2 ? (night(now) ? 'tonight' : 'last-night') : days < 1 ? 'today' : days < 2 ? 'yesterday' : days < 30 ? 'day' : hours < YEAR ? 'far' : 'years';
    return w.say(`thing.when.${key}`, { day: w.day(at, now), n: number(Math.floor(hours / YEAR)), months: number(Math.floor(hours / MONTH)) });
  }

  /** Somebody of whom the line can speak by name: neither the speaker nor the listener. */
  const third = (f: Fact, e: Eyes): PersonId | null =>
    [f.by, ...f.who, ...(f.act?.to ?? [])].find((p): p is PersonId => p !== null && p !== e.i && p !== e.you) ?? null;
  const heard = (who: PersonId | null, f: Fact, s: Readonly<State>): Fact['data'] => (who && ask().court.knows(who, f.id, s)?.as) ?? f.data;

  /** What happened, in a sentence that tells it: what this kind of fact says best, or the act behind it. Empty if too little is known. */
  const whole = (f: Fact, told: Slots, form: Int): string =>
    first([`deed.${f.kind}`, ...(f.act ? [`deed.act.${f.act.verb}.${f.act.want[0]?.that ?? 'nothing'}`, `deed.act.${f.act.verb}`] : [])], told, form);
  /** The first of these for which every word is known. */
  const first = (keys: LineKey[], told: Slots, form: Int): string => keys.map((key) => w.say(key, told, form)).find((x) => x !== '' && !x.includes('{')) ?? '';

  return {
    w, eyes,
    tells(t, s) {
      if (!t.fact) return false;
      const e = eyes(t.who, t.to, s), f = t.fact, doer = f.by ?? f.who[0];
      return whole(f, about(f, heard(t.who, f, s), e, s), doer ? w.subject(doer, e).form : 0) !== '';
    },
    named(given, speaker, s) {
      const e = eyes(speaker, s.slices.court.leader, s), out: Slots = {};
      for (const [slot, word] of Object.entries(given)) {
        if (!/^[a-z]:/.test(word)) out[slot] = word;
        else if (slot === 'who') Object.assign(out, w.subject(word as PersonId, e).slots);
        else out[slot] = slot === 'at' ? w.at(word as PlaceId, e) : w.name(word as Ref, e);
      }
      return out;
    },
    did: (f, speaker) => (f ? [f.kind, ...(f.act ? [f.act.verb] : []), ...(speaker && [f.by, ...f.who, ...(f.act ? [...f.act.to, ...f.act.before] : [])].includes(speaker) ? [] : ['told'])] : []),
    slots(t, s) {
      const e = eyes(t.who, t.to, s), out: Slots = { you: w.say('thing.you') };
      const name = e.name(t.to);
      if (name) out.you = name;
      if (t.asked) Object.assign(out, asked(t.asked, e));
      if (t.asksFor) out.ask = w.goal(t.asksFor, e);
      const f = t.fact;
      if (f) {
        const as = heard(t.who, f, s), told = about(f, as, e, s);
        const doer = f.by ?? f.who[0], form = doer ? w.subject(doer, e).form : 0;
        // "I trust you, because you gave somebody an order" says nothing, so a reason does without.
        const deed = whole(f, told, form) || (t.reason ? '' : first([`deed.short.${f.kind}`], told, form));
        // Who did it and to whom, as they stand in a sentence about the past: "{doer} said", whoever it was. Nobody says so of themselves.
        if (doer && doer !== t.who) { told.doer = w.subject(doer, e).slots.who as string; if (told.to) told.other = told.to; }
        // In a line `{who}` is always somebody with a name. "You" and "I" only stand in the deed, where the verb can follow them.
        for (const x of ['who', 'whom', 'he', 'him', 'his']) delete told[x];
        const other = third(f, e);
        if (other) {
          // Then `{to}` is the one on the other side, also when that is you: "Nessit and you have fallen out".
          if (doer && other !== doer) told.to = w.name(doer, e);
          Object.assign(told, w.subject(other, e).slots);
          // Nobody says of the dead what they do now, or that somebody should look in on them.
          if (t.reason && s.slices.court.people[other]?.dead != null) { delete told.he; delete told.him; }
          const kin = t.who && s.slices.court.people[t.who]?.kin.find((k) => k.who === other)?.as;
          if (kin) told.kin = w.say(`kin.${kin}.${s.slices.court.people[other]?.sex ?? 'f'}`);
        }
        if (deed) told.deed = deed;
        Object.assign(out, told, t.asked ? asked(t.asked, e) : {});
      }
      const card = t.who ? s.slices.mind.cards[t.who] : undefined, r = t.reason?.kind;
      if (card && r === 'want') out.hope = w.goal(card.want, e);
      if (card && r === 'fear') out.fear = w.goal(card.fear, e);
      if (card && r === 'line') out.line = w.goal(card.line, e);
      return out;
    },
  };
}

/** The one number a fact is about, and what is counted. */
function count(d: Record<string, unknown>): [Int | null, Stock | null] {
  if (typeof d.sacks === 'number') return [d.sacks, 'grain'];
  if (typeof d.stock === 'string' && typeof d.n === 'number') return [d.n, d.stock as Stock];
  if (d.took && typeof d.took === 'object') { const [stock, n] = Object.entries(d.took)[0] ?? []; return typeof n === 'number' ? [n, stock as Stock] : [null, null]; }
  if (typeof d.heldFor === 'number' && d.heldFor >= 2 * DAY) return [Math.floor(d.heldFor / DAY), null];
  for (const key of ['men', 'lost', 'households', 'waited']) if (typeof d[key] === 'number') return [d[key] as Int, key === 'men' ? 'hands' : null];
  return [null, null];
}
