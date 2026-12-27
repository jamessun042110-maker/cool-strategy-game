/** Court: people, posts, what is said and promised, and the news of all that as it goes from one to the next. */
import type { Act, CourtApi, Fact, FactId, Kit, PersonId, PlaceId, Post, System, Vow, VowId } from '@holds/contracts';
import { add, alive, base, type C, DAY, due, isPerson, leaderOf, nothing, now, once, type Out, ownPower, placeOf, postsOf, powerOf, seatOf } from './look.ts';
import { numbers } from './numbers.ts';
import { lastHeard } from './news/heard.ts';
import { again, arrives, legOf, setsOff } from './news/talk.ts';
import { calls, loadOf, reportArrives } from './news/riders.ts';
import { earOf, saw, tells } from './news/tell.ts';
import { answers, ridesBack, say, wordArrives } from './say/speak.ts';
import { belied, dateIn, diedWith, dueNow, ends, touched } from './say/vows.ts';
import { blankPost, doorIs, emptied, gives, payday, pays, under } from './say/posts.ts';
import { brings, comesBack, fetches, governs, learns, over, sendsWord, speaksFor } from './say/errands.ts';
import { asked, families, household, surety } from './deal/people.ts';
import { posts } from './deal/posts.ts';
import { begins, step } from './deal/candidates.ts';
import { asksInMarriage, childBorn, dies, fallsIll, fosters, takesTheSeat, turns, weds, yearBegins } from './life/house.ts';
import { related } from './life/person.ts';
import { face } from './show/face.ts';
import { see } from './show/see.ts';
import { forms } from './show/forms.ts';

/** The doorkeeper brings these to the leader, with the news they are about. */
const FROM_THE_DOOR: ReadonlySet<Fact['kind']> = new Set<Fact['kind']>(['wake', 'met', 'told', 'told-late']);

export function court(kit: Kit): { system: System<'court'>; api: CourtApi } {
  const n = numbers(kit.tune);
  const api: CourtApi = {
    knows: (who, fact, s) => lastHeard(who, fact, s),
    under,
    post: postsOf,
    face: (who, by, venue, s) => face(who, by, venue, s, kit.ask, kit.content),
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
      posts(c, cast, house);
      const out = begins(house, c), last = c.dice.int(12 * 360, 24 * 360, 'end') * DAY + 180;
      out.dues.push(due('body.leader', last), due('month.pay', payday(0)));
      return add(out, yearBegins(c, n));
    },
    act: {
      ask: speaks, tell: speaks, show: speaks, order: speaks, offer: speaks, promise: speaks, swear: speaks, threaten: speaks, refuse: speaks, appoint: speaks, dismiss: speaks, seat: speaks,
      judge: speaks, name: speaks,
    },
    aim: {
      'find-out': (a, c) => learns(a, c, n), count: (a, c) => learns(a, c, n), bring: brings, settle: speaksFor, 'win-over': speaksFor, marry: speaksFor, promise: speaksFor, govern: governs,
      'send-word': (a, c) => sendsWord(a, c, n),
    },

    due(d, c) {
      const a = d.act;
      switch (d.what) {
        case 'arrive.report': case 'arrive.call': { const l = loadOf(d.data); return l.what === 'word' ? nothing(c) : reportArrives(l, c, n); }
        case 'arrive.word': { const l = loadOf(d.data); return a && l.what === 'word' ? wordArrives(a, l, c, n) : nothing(c); }
        case 'arrive.spoken': { const to = d.data as PersonId[]; return a ? wordArrives(a, { what: 'word', by: a.by, to, at: base(a.at), hops: 0 }, c, n) : nothing(c); }
        case 'arrive.answer': return a ? answers(a, d.data as PersonId, c, n) : nothing(c);
        case 'arrive.talk': case 'arrive.again': { const l = legOf(d.data); return !l ? nothing(c) : d.what === 'arrive.talk' ? arrives(l, c, n) : again(l, c, n); }
        case 'post.back': return a ? isBack(a, d.data as unknown as Back, c) : nothing(c);
        case 'errand.over': return a ? over(a, c) : nothing(c);
        case 'vow.due': return dueNow(d.data as VowId, c);
        case 'vow.ends': {
          const { vow, state, cause } = d.data as unknown as { vow: VowId; state: 'kept' | 'broken' | 'released'; cause: FactId[] }, v = c.mine.vows[vow];
          return v?.state === 'open' ? ends(v, state, cause, c) : nothing(c);
        }
        case 'month.pay': return pays(c);
        case 'year.begins': return yearBegins(c, n);
        case 'body.leader': return dies([leaderOf(c.s)], 'age', placeOf(leaderOf(c.s), c.s) ?? seatOf(leaderOf(c.s), c.s), [], c);
        case 'body.ill': return fallsIll(d.data as PersonId, c);
        case 'body.turn': return turns((d.data as { who: PersonId }).who, c);
        case 'body.child': { const { mother, father } = d.data as { mother: PersonId; father: PersonId }; return childBorn(mother, father, c); }
        case 'life.asks': return asksInMarriage(d.data as PersonId, c);
        default: return d.what.startsWith('candidates.') ? step(d.what, d.data, c) : nothing(c);
      }
    },

    hear(f, c) {
      const out = nothing(c);
      records(f, c, out);
      add(out, saw(c, n, f));
      // The deal's own past is known to those who were there, and nobody talks of it any more.
      if (f.at < 0) return out;
      if (FROM_THE_DOOR.has(f.kind)) add(out, tells(c, n, bringer(f, c), [leaderOf(c.s)], f.cause));
      add(out, ridesBack(f, c, n));
      if (f.kind === 'came') add(out, fetches(f, c));
      if (f.kind === 'order.done' || f.kind === 'order.bent') add(out, comesBack(f, c, n));
      if (f.kind === 'war.called') add(out, calls(f, c, n));
      if (f.kind === 'starved') add(out, dies(f.who, 'hunger', f.where, [f.id], c));
      if (f.kind === 'vow.made') { const v = c.mine.vows[f.data.vow]; if (v) { add(out, weds(v, f, c)); add(out, fosters(v, f, c)); } }
      add(out, touched(f, c));
      return add(out, setsOff(f, c, n));
    },
    news(who, h, c) {
      const f = c.s.facts[h.fact];
      if (!f || f.at < 0) return nothing(c);
      return f.kind === 'person.died' ? add(diedWith(who, f.who, f, c), belied(who, f, c)) : belied(who, f, c);
    },
    see: (who, c) => see(who, c, n),
    can: (who, c) => forms(who, c, n),
  };
  return { api, system };
}

/** The answer to a post offered by letter is back, and now they have it. */
interface Back { who: PersonId; because: Extract<Fact, { kind: 'answered' }>['because'] }
function isBack(a: Act, b: Back, c: C): Out {
  const by = a.by, at = placeOf(by, c.s) ?? base(a.at), id = a.about as Post['id'];
  // Somebody else may have it by now.
  if (!alive(by, c.s) || !b.because || (c.mine.posts[id]?.who && c.mine.posts[id]!.since > now(c.s) - DAY)) return nothing(c);
  return gives(id, a, b.who, b.because, false, c, { at: now(c.s), where: base(at), by, who: [b.who], act: a, charges: [], cause: a.cause ?? [], seenBy: once([b.who, earOf(c, by)]).filter((x) => alive(x, c.s)) });
}
/** Whoever tells the leader has to know it. That is whoever is named, or the one at the door. */
function bringer(f: Fact, c: C): PersonId {
  const known = (x: PersonId | null): x is PersonId => x !== null && x !== leaderOf(c.s) && f.cause.some((id) => lastHeard(x, id, c.s) !== null);
  return [f.by, c.mine.doorkeeper, ...f.who, ...f.seenBy].find(known) ?? f.by ?? c.mine.doorkeeper ?? leaderOf(c.s);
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
        vows[f.data.vow] = { id: f.data.vow, kind, by: a.by, to: a.to, words: a, heard: a.before, due: date, state: 'open' };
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
    case 'came': case 'set-out': case 'person.taken': doorIs(c); break;
    default:
  }
}
