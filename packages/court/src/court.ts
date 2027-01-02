/** Court: people, posts, what is said and promised, and the news of all that as it goes from one to the next. */
import type { Act, CourtApi, Fact, FactId, Kit, PersonId, PlaceId, Post, System, Vow, VowId } from '@holds/contracts';
import { about, add, alive, base, type C, DAY, due, isFact, isPerson, leaderOf, nothing, now, once, type Out, ownPower, placeOf, postsOf, powerOf, present, seatOf } from './look.ts';
import { numbers, type Numbers } from './numbers.ts';
import { couldSay, lastHeard, learn } from './news/heard.ts';
import { again, arrives, later, legOf, setsOff, writesHome } from './news/talk.ts';
import { calls, loadOf, reportArrives, reports } from './news/riders.ts';
import { earOf, saw, tells } from './news/tell.ts';
import { answers, letter, ridesBack, say, wordArrives } from './say/speak.ts';
import { belied, dateIn, diedWith, dueNow, endedBy, ends, touched } from './say/vows.ts';
import { blankPost, doorIs, emptied, gives, handsOver, payday, pays, under } from './say/posts.ts';
import { carriedOut } from './say/judge.ts';
import { brings, comesBack, fetches, governs, learns, over, sendsWord, speaksFor, strays } from './say/errands.ts';
import { asked, cast as casts, families, household, officers, surety } from './deal/people.ts';
import { posts } from './deal/posts.ts';
import { begins, comers, step } from './deal/candidates.ts';
import { asksInMarriage, childBorn, comesHome, dies, fallsIll, fosters, takesTheSeat, turns, weds, yearBegins } from './life/house.ts';
import { related } from './life/person.ts';
import { face } from './show/face.ts';
import { type Named, see } from './show/see.ts';
import { questions } from './show/asked.ts';
import { forms } from './show/forms.ts';

/** The doorkeeper brings these to the leader, with the news they are about. */
const FROM_THE_DOOR: ReadonlySet<Fact['kind']> = new Set<Fact['kind']>(['wake', 'met', 'told', 'told-late']);

export function court(kit: Kit): { system: System<'court'>; api: CourtApi } {
  const n = numbers(kit.tune), named: Named = { words: new Map(), things: new WeakMap() };
  const api: CourtApi = {
    knows: (who, fact, s) => lastHeard(who, fact, s),
    under,
    post: postsOf,
    face: (who, by, venue, s) => face(who, by, venue, s, kit.ask, kit.content),
    binds: (vow, who, s) => { const v = s.slices.court.vows[vow]; return v?.state === 'open' && (v.by === who || (v.kind === 'treaty' && v.to.includes(who))); },
  };
  const speaks = (a: Act, c: C): Out => say(a, c, n);
  const system: System<'court'> = {
    owns: 'court',
    begin(_setup, c, cast) {
      c.mine.leader = cast.find((x) => x.as === 'head' && x.of === 'w:you')?.id ?? 'p:you';
      const house = household(c, cast);
      asked(c, cast);
      families(c, cast);
      surety(c, house.seat);
      const from = officers(c, cast, house.seat);
      posts(c, cast, house);
      const out = begins(house, c), last = c.dice.int(12 * 360, 24 * 360, 'end') * DAY + 180;
      out.dues.push(due('body.leader', last), due('month.pay', payday(0)), due('house.strays', 5 * DAY), ...from.map((x) => due('house.home', 1, x as never)));
      return add(out, yearBegins(c, n));
    },
    act: {
      ask: speaks, tell: speaks, show: speaks, order: speaks, offer: speaks, promise: speaks, swear: speaks, threaten: speaks, refuse: speaks, appoint: speaks, dismiss: speaks, seat: speaks,
      judge: speaks, name: speaks,
    },
    letter: (a, c) => letter(a, c, n),
    cast: casts,
    aim: {
      'find-out': (a, c) => learns(a, c, n), count: (a, c) => learns(a, c, n), bring: brings, settle: speaksFor, 'win-over': speaksFor, marry: speaksFor, promise: speaksFor, govern: governs,
      'send-word': (a, c) => sendsWord(a, c, n),
    },

    due(d, c) {
      const a = d.act;
      switch (d.what) {
        case 'arrive.report': case 'arrive.call': { const l = loadOf(d.data); return l.what === 'word' ? nothing(c) : reportArrives(l, c, n); }
        case 'arrive.word': { const l = loadOf(d.data); return a && l.what === 'word' ? wordArrives(a, l, c, n) : nothing(c); }
        case 'arrive.spoken': { const to = d.data as PersonId[]; return a ? wordArrives(a, { what: 'word', by: a.by, to, at: base(a.at), hops: 0, written: {} }, c, n) : nothing(c); }
        case 'arrive.answer': return a ? answers(a, d.data as PersonId, c, n) : nothing(c);
        case 'arrive.talk': case 'arrive.again': case 'arrive.later': { const l = legOf(d.data), next = { 'arrive.talk': arrives, 'arrive.again': again, 'arrive.later': later }[d.what]; return l ? next(l, c, n) : nothing(c); }
        case 'post.back': return a ? isBack(a, d.data as unknown as Back, c) : nothing(c);
        case 'errand.over': return a ? over(a, c) : nothing(c);
        case 'vow.due': return dueNow(d.data as VowId, c);
        case 'vow.ends': {
          const { vow, state, cause, by } = d.data as unknown as { vow: VowId; state: 'kept' | 'broken' | 'released'; cause: FactId[]; by?: PersonId | null }, v = c.mine.vows[vow];
          return v?.state === 'open' ? ends(v, state, cause, c, by ? { by, where: placeOf(by, c.s) } : {}) : nothing(c);
        }
        case 'month.pay': return pays(c);
        case 'year.begins': return yearBegins(c, n);
        case 'body.leader': {
          const me = leaderOf(c.s), at = c.s.slices.time.bodies[me]?.at;
          // Whoever rides with them brings them to where the road goes, and from there people hear of it.
          if (d.data === null && at && typeof at !== 'string') return { ...nothing(c), dues: [due('body.leader', Math.max(at.due, now(c.s)), at.road[1])] };
          return dies([me], 'age', (d.data as PlaceId | null) ?? placeOf(me, c.s) ?? seatOf(me, c.s), [], c);
        }
        case 'body.ill': return fallsIll(d.data as PersonId, c);
        case 'body.turn': return turns((d.data as { who: PersonId }).who, c);
        case 'body.child': { const { mother, father } = d.data as { mother: PersonId; father: PersonId }; return childBorn(mother, father, c); }
        case 'life.asks': return asksInMarriage(d.data as PersonId, c);
        case 'house.strays': return strays(comers(c), c);
        case 'house.home': return settles(d.data as unknown as { who: PersonId; home: PlaceId }, c);
        default: return d.what.startsWith('candidates.') ? step(d.what, d.data, c) : nothing(c);
      }
    },

    hear(f, c) {
      // Who counts for something is asked before a death empties their place.
      const out = nothing(c), talk = f.at < 0 ? nothing(c) : setsOff(f, c, n);
      records(f, c, out);
      add(out, saw(c, n, f));
      // The deal's own past is known to those who were there, and nobody talks of it any more.
      if (f.at < 0) return out;
      handsOver(f, c);
      if (FROM_THE_DOOR.has(f.kind)) add(out, fromTheDoor(f, c, n));
      add(out, ridesBack(f, c, n));
      if (f.kind === 'came') { add(out, fetches(f, c)); comesHome(f, c); }
      if (f.kind === 'judged') add(out, carriedOut(f, c));
      if (f.kind === 'order.done' || f.kind === 'order.bent') add(out, comesBack(f, c, n));
      if (f.kind === 'war.called') add(out, calls(f, c, n));
      if (f.kind === 'starved') add(out, dies(f.who, 'hunger', f.where, [f.id], c));
      if (f.kind === 'vow.made') { const v = c.mine.vows[f.data.vow]; if (v) { add(out, weds(v, f, c, n)); add(out, fosters(v, f, c)); } }
      // Somebody who was not there when it was settled hears of their own wedding first, and from those who were.
      if (f.kind === 'person.married' || f.kind === 'person.fostered') for (const x of f.who) {
        const by = f.who.find((y) => y !== x && f.seenBy.includes(y)) ?? f.seenBy[0];
        if (by && !f.seenBy.includes(x) && !out.dues.some((q) => q.what === 'arrive.report' && loadOf(q.data).to === x)) add(out, reports(c, n, by, x, [f.id]));
      }
      add(out, touched(f, c));
      add(out, writesHome(f, c, n));
      return add(out, talk);
    },
    news(who, h, c) {
      const f = c.s.facts[h.fact];
      if (!f || f.at < 0) return nothing(c);
      const out = add(endedBy(who, h, c, n.keepHeard), belied(who, f, c));
      return f.kind === 'person.died' ? add(out, diedWith(who, f.who, f, c)) : out;
    },
    see: (who, c) => ({ ...see(who, c, n, named), ...(who === c.mine.leader ? { asked: questions(c, n) } : {}) }),
    // Yes and no to what somebody has asked come last, so that whatever else fits is found first.
    can: (who, c) => [...forms(who, c, n), ...(who === c.mine.leader ? questions(c, n).flatMap((q) => [q.yes, q.no]) : [])],
  };
  return { api, system };
}

/** The answer to a post offered by letter is back, and now they have it. */
interface Back { who: PersonId; because: Extract<Fact, { kind: 'answered' }>['because'] }
function isBack(a: Act, b: Back, c: C): Out {
  // The rider is back where the letter was written. There the news begins, wherever whoever wrote it has gone since.
  const by = a.by, at = base(a.at), ear = at !== seatOf(by, c.s) && placeOf(by, c.s) === at ? by : earOf(c, by), id = a.about as Post['id'];
  // It was empty when the letter was written. Whoever has it by now keeps it.
  if (!alive(by, c.s) || !b.because || c.mine.posts[id]?.who) return nothing(c);
  return gives(id, a, b.who, b.because, false, c, { at: now(c.s), where: at, by, who: [b.who], act: a, charges: [], cause: a.cause ?? [], seenBy: once([b.who, ear]).filter((x) => alive(x, c.s)) });
}
/**
 * The leader is told every cause, each by somebody who knows it: whoever is named, or the one at the door. A new keeper of the door has taken over
 * what the last one held, and knows it from them.
 */
function fromTheDoor(f: Fact, c: C, n: Numbers): Out {
  const out = nothing(c), me = leaderOf(c.s), knows = (x: PersonId | null, id: FactId): x is PersonId => x !== null && x !== me && lastHeard(x, id, c.s) !== null;
  for (const id of f.cause) {
    const news = c.s.facts[id], keeper = f.by ?? c.mine.doorkeeper;
    if (!news || lastHeard(me, id, c.s)?.how === 'saw') continue;
    const all = [f.by, c.mine.doorkeeper, heldBy(id, c), ...f.who, ...f.seenBy].filter((x): x is PersonId => knows(x, id));
    let by = all.find((x) => couldSay(x, id, me, c)) ?? (placeOf(me, c.s) === null ? all[0] : undefined);
    // Out on the road the leader has it from the rider whom the last keeper sent. At home the new one says it.
    if (!by && keeper && keeper !== me && placeOf(keeper, c.s) === placeOf(me, c.s)) {
      const line = learn(c, keeper, news, 'told', heldBy(id, c) ?? present(seatOf(me, c.s), c.s).find((x) => knows(x, id)) ?? news.by, news.data, n.keepHeard);
      if (line) { (out.told ??= []).push(line); by = keeper; }
    }
    if (by) add(out, tells(c, n, by, [me], [id]));
  }
  return out;
}
function heldBy(id: FactId, c: C): PersonId | null {
  const held = c.s.slices.affairs.held.find((x) => x.news === id);
  if (held) return held.by;
  for (const f of about(c.mine.doorkeeper, c.s)) if (f.kind === 'held' && f.data.news === id) return f.by;
  return null;
}
/** Somebody who came from elsewhere to work here keeps their home there. They were here when the game began. */
function settles({ who, home }: { who: PersonId; home: PlaceId }, c: C): Out {
  if (c.mine.people[who] && alive(who, c.s)) c.mine.people[who]!.home = home;
  return nothing(c);
}

/** What Court itself has to remember of a fact. */
function records(f: Fact, c: C, out: Out): void {
  const { people, vows } = c.mine;
  switch (f.kind) {
    case 'person.died':
      for (const who of f.who) if (people[who]) { people[who]!.dead = f.at; if (who !== c.mine.leader) delete c.mine.heard[who]; }
      add(out, emptied(f.who, f, c));
      break;
    case 'person.changed': for (const who of f.who) if (people[who]?.code) people[who]!.code = f.data.code; break;
    case 'ruler.named': { const heir = f.who[0], seat = c.s.slices.rivals.powers[f.data.of]?.seat; if (heir && seat) add(out, takesTheSeat(heir, seat, f.id, c)); break; }
    case 'vow.made':
      if (f.act && !vows[f.data.vow]) {
        const a = f.act, kind: Vow['kind'] = a.verb === 'swear' ? 'oath' : a.verb === 'threaten' ? 'threat' : a.verb === 'offer' && a.about?.startsWith('w:') ? 'treaty' : 'promise', date = dateIn(a);
        vows[f.data.vow] = { id: f.data.vow, kind, by: a.by, to: a.to, words: a, heard: a.before, due: date, state: 'open', ...(isFact(a.about) && c.s.facts[a.about]?.kind === 'asked' ? { asked: a.about } : {}) };
        if (date !== null && kind !== 'treaty') out.dues.push(due('vow.due', Math.max(date, now(c.s)), f.data.vow));
      }
      break;
    case 'post.given':
      // One that somebody else has dealt.
      if (f.at < 0 && f.who[0]) {
        const id = f.data.post, at = (id.includes('@') ? id.slice(id.indexOf('@') + 1) : f.where ?? people[f.who[0]]?.home ?? 'l:nowhere') as PlaceId, of = (f.by && powerOf(f.by, c.s)) ?? ownPower(c.s)?.id ?? 'w:you';
        c.mine.posts[id] = { ...(c.mine.posts[id] ?? blankPost(id, of, at)), of, who: f.who[0], since: f.at, givenBy: f.by, handedOver: f.data.faceToFace ? f.at : null };
      }
      break;
    case 'person.married': case 'person.fostered': {
      if (f.at >= 0) break;
      const [a, b] = f.who, other = b ?? f.by;
      if (a && other && isPerson(other)) related(a, other, f.kind === 'person.married' ? 'spouse' : 'foster', c);
      break;
    }
    // A new leader says what they are to be called.
    case 'named': { const name = f.act?.words?.trim().slice(0, 24), me = people[c.mine.leader]; if (name && me && f.by === me.id && f.act?.about === me.id) me.name = name; break; }
    case 'came': case 'set-out': case 'person.taken': doorIs(c); break;
    default:
  }
}
