/**
 * The end of a reign. The leader may leave a last caption. Then six to nine people come, one at a time, and each does one thing to the cloth, out of what they
 * really hold for or against the leader. Then thirty years go by, with a picture every few years by the apprentice, and at last the cloth is turned over.
 */
import type { Code, Due, EndScene, Fact, Form, Int, Kit, Line, Minute, Outcome, PersonId, Picture, PlaceId, Said, Stance } from '@holds/contracts';
import { fits, type Captions } from './caption.ts';
import { questions, wouldCome } from './whatfor.ts';
import { alive, byId, homeOf, leaderOf, nothing, stanceOf, uniq, YEAR, type C, type S } from './look.ts';

/** Between two visitors, and the time for finding the last words. */
const WATCH = 240, YEARS = 30, EVERY = 4;
/** Visitors, and how old the youngest of them is. */
const LEAST = 6, GROWN = 14 * YEAR;
type End = NonNullable<C['mine']['end']>;
type Did = EndScene['did'][number];

/** What the end needs from the rest of the package. `sew`: the most talked-of deed that waits, also if it is midwinter. */
export interface Hands { sewOwn(said: Said, c: C): void; sewHers(c: C): void; sewBest(c: C): void; forget(c: C): void; finish(c: C): void; handOver(c: C): void }
export interface Ending {
  begin(c: C): Outcome<'chronicle'>;
  /** The leader has said something for the cloth. */
  named(f: Fact, c: C): Outcome<'chronicle'>;
  due(d: Due, c: C): Outcome<'chronicle'>;
  scene(s: S): EndScene;
  can(s: S): Form[];
}

const due = (what: string, at: Minute): Due => ({ at, to: 'chronicle', what, data: null });
const nextOf = (s: S): Minute | null => { const q = s.slices.time.queue.find((x) => 'due' in x.what && x.what.due.to === 'chronicle' && ['end.next', 'end.years'].includes(x.what.due.what)); return q?.at ?? null; };

/** Somebody has a debt, or an injury that nobody made good, or thinks well or badly of the leader. */
interface Feels { owes: Stance['owes'][number] | undefined; hurt: Stance['injuries'][number] | undefined; thinks: -1 | 0 | 1 }
function feels(who: PersonId, s: S): Feels {
  const x = stanceOf(who, leaderOf(s), s);
  return { owes: x?.owes[0], hurt: x?.injuries.filter((i) => !i.repairedBy).at(-1), thinks: x?.sentence.line.endsWith('.good') ? 1 : x?.sentence.line.endsWith('.bad') ? -1 : 0 };
}

/**
 * Six to nine. Those come to whom it means most, some of them from the table and some whom the leader had long forgotten. Where that leaves room, those who
 * hold a town or lead a people come to be seen there, and after them whoever has nothing for or against the leader. The lightest comes first.
 */
export function visitors(c: C): PersonId[] {
  const { s, dice } = c, { court, war } = s.slices, leader = leaderOf(s), many = dice.int(LEAST, 9, 'visitors'), then = s.slices.time.now - 8 * YEAR;
  const inCloth = new Set(c.mine.pictures.flatMap((p) => p.cast)), rank = new Set([...Object.values(s.slices.land.places).map((p) => p.holder), ...Object.values(s.slices.rivals.powers).map((w) => w.head)]);
  const all = (Object.keys(court.people) as PersonId[]).filter((p) => p !== leader && p !== c.mine.sewer && p !== c.mine.child && alive(p, s) && !war.taken[p] && s.slices.time.now - court.people[p]!.born >= GROWN).sort(byId).map((who) => {
    const x = feels(who, s), seat = court.seats.includes(who), since = Math.min(...[x.owes?.fact, x.hurt?.fact].map((id) => (id && s.facts[id]?.at) || s.slices.time.now));
    const old = !seat && since < then;
    return { who, seat, old, hurt: !!x.hurt, weight: 3 * (x.owes?.size ?? 0) + (x.hurt ? 6 : 0) + 2 * Math.abs(x.thinks) + (seat ? 4 : 0) + (old ? 4 : 0) + (inCloth.has(who) ? 2 : 0) + (rank.has(who) ? 1 : 0) };
  }).sort((a, b) => b.weight - a.weight || byId(a.who, b.who));
  const chosen: typeof all = [], take = (from: typeof all, n: Int): void => { for (const x of from) if (n > 0 && chosen.length < many && !chosen.includes(x)) { chosen.push(x); n--; } };
  take(all.filter((x) => x.old), 2);
  take(all.filter((x) => x.hurt), 2);
  take(all.filter((x) => x.seat), 3);
  take(all.filter((x) => !x.seat && x.weight > 0), many);
  take(all.filter((x) => x.weight > 0), many);
  take(all, LEAST - chosen.length);
  return chosen.sort((a, b) => a.weight - b.weight || byId(a.who, b.who)).map((x) => x.who);
}

/** One gesture. Whoever was hurt cuts their town out, or unpicks words if they hold none. Whoever owes something mends what another has cut, or sews a stitch. */
export function gesture(who: PersonId, done: readonly Did[], s: S): Did {
  const x = feels(who, s), { places } = s.slices.land, held = (Object.keys(places) as PlaceId[]).sort(byId).find((p) => places[p]!.holder === who) ?? null;
  const hole = done.find((d) => d.how === 'cut' && !done.some((e) => e.how === 'mended' && e.at === d.at));
  if (x.hurt && x.owes) return { who, how: 'stood', at: null };
  if (x.hurt) return held ? { who, how: 'cut', at: held } : { who, how: 'unpicked', at: null };
  if (x.owes || x.thinks > 0) return hole ? { who, how: 'mended', at: hole.at } : { who, how: 'sewed', at: held ?? homeOf(who, s) };
  return { who, how: 'stood', at: null };
}

/** The words are gone, and the picture stays. It is the last one that tells of what was done to them, or else the last they stand in, or the leader's last. */
const GONE = 'caption.unpicked';
function unpick(who: PersonId, c: C): void {
  const hurt = feels(who, c.s).hurt?.fact, still = c.mine.pictures.filter((p) => p.said && p.said.key !== GONE).reverse();
  const p = still.find((x) => hurt && x.behind.includes(hurt)) ?? still.find((x) => x.cast.includes(who)) ?? still.find((x) => x.cast.includes(leaderOf(c.s)));
  if (p) p.said = { ...p.said!, key: GONE, slots: p.said!.slots.spoken ? { spoken: p.said!.slots.spoken } : {} };
}

export function ending(kit: Kit, words: Captions, hands: Hands): Ending {
  const last = (s: S): Said => ({ at: s.slices.time.now, who: leaderOf(s), key: 'caption.own', slots: {}, fact: null, because: null });

  /** Whoever's turn it is does what they came for. */
  function visit(c: C): boolean {
    const end = c.mine.end!, who = end.visitors[end.gone];
    if (!who) return false;
    const did = gesture(who, end.did ??= [], c.s);
    end.did.push(did);
    if (did.how === 'unpicked') unpick(who, c);
    return true;
  }
  function comes(c: C): Outcome<'chronicle'> {
    const end = c.mine.end!, { now } = c.s.slices.time;
    if (visit(c)) {
      return { ...nothing(c), dues: [due('end.next', now + WATCH)] };
    }
    end.stage = 'years-after';
    end.again = wouldCome([...end.visitors, ...c.s.slices.court.seats.flatMap((p) => p ?? [])], c.s);
    hands.handOver(c);
    return { ...nothing(c), dues: [due('end.years', now + YEARS * YEAR), ...Array.from({ length: YEARS - 1 }, (_, i) => due(i % EVERY === EVERY - 2 ? 'end.picture' : 'end.year', now + (i + 1) * YEAR))] };
  }
  function theyCome(c: C): Outcome<'chronicle'> {
    Object.assign(c.mine.end!, { stage: 'they-come', visitors: visitors(c), gone: 0, did: [] } satisfies End);
    return comes(c);
  }

  return {
    begin(c) {
      c.mine.end = { stage: 'last-words', visitors: [], gone: 0, did: [] };
      return { ...nothing(c), dues: [due('end.next', c.s.slices.time.now + WATCH)] };
    },
    named(f, c) {
      const own = sewable(f.act?.words ?? '');
      if (c.mine.end?.stage !== 'last-words' || !own) return nothing(c);
      hands.sewOwn({ ...last(c.s), slots: { words: own } }, c);
      Object.assign(c.mine.end, { stage: 'they-come', visitors: visitors(c), gone: 0, did: [] } satisfies End);
      // The watch that was left for finding the words is the first visitor's.
      visit(c);
      return nothing(c);
    },
    due(d, c) {
      const { end } = c.mine;
      if (!end) return nothing(c);
      if (d.what === 'end.picture') hands.sewBest(c);
      if (d.what === 'end.picture' || d.what === 'end.year') { hands.forget(c); return nothing(c); }
      if (d.what === 'end.years') { end.stage = 'the-back'; hands.finish(c); return nothing(c); }
      if (d.what !== 'end.next') return nothing(c);
      if (end.stage === 'last-words') { hands.sewHers(c); return theyCome(c); }
      end.gone++;
      return comes(c);
    },
    scene(s) {
      const end = s.slices.chronicle.end!, leader = leaderOf(s), who = end.stage === 'they-come' ? end.visitors[end.gone] : undefined, over = end.stage === 'the-back';
      const shown = over ? uniq([...s.slices.chronicle.pictures.flatMap((p) => [...p.cast, p.sewnBy]), ...s.slices.court.seats, ...end.visitors, s.slices.chronicle.sewer, s.slices.chronicle.child]).filter((p): p is PersonId => !!p && p !== leader).sort(byId) : [];
      return {
        kind: 'end', stage: end.stage, who: who ? [kit.ask.court.face(who, leader, 'hall', s)] : [], said: who ? saying(who, s) : over ? questions(end.again ?? [], s, kit.ask.voice) : [], did: end.did ?? [],
        codes: Object.fromEntries(shown.flatMap((p): [PersonId, Code][] => { const code = s.slices.court.people[p]?.code; return code ? [[p, code]] : []; })),
        nearest: over ? kit.ask.mind.nearestCode(end.visitors.flatMap((p) => stanceOf(p, leader, s)?.picture ?? [])) : null,
      };
    },
    /** When the cloth lies on its face there is nothing left to wait for. But a page that finds nothing at all to do takes it for a fault. */
    can(s) {
      const end = s.slices.chronicle.end, leader = leaderOf(s), body = s.slices.time.bodies[leader]?.at, next = nextOf(s);
      if (!end) return [];
      const form: Form = { verb: 'wait', at: typeof body === 'string' ? body : body?.road[1] ?? 'l:nowhere', venue: typeof body === 'string' ? 'hall' : 'road', to: [], about: [], aims: [], parts: [], costs: 0, full: null, seenBy: [] };
      return [...(end.stage === 'last-words' ? [{ ...form, verb: 'name' as const }] : []), next === null ? form : { ...form, untils: [next] }];
    },
  };

  /** One sentence over what their hands do, with the deed they came for, if there is one. It stays the same for as long as they stand there, and nobody repeats another. */
  function saying(who: PersonId, s: S): Line[] {
    const did = s.slices.chronicle.end?.did ?? [], now = (nextOf(s) ?? s.slices.time.now) - WATCH, said = new Set<string>();
    let line: Line | null = null;
    for (const [i, x] of did.entries()) {
      line = sentence(x, now - (did.length - 1 - i) * WATCH, said, s);
      if (line) said.add(line.text);
    }
    return line?.who === who ? [line] : [];
  }
  function sentence({ who, how }: Did, at: Int, said: ReadonlySet<string>, s: S): Line | null {
    const x = feels(who, s), about = x.hurt ?? x.owes, kind = x.hurt ? 'injury' as const : 'owed' as const, fact = about && s.facts[about.fact] ? about.fact : null, key = `end.visit.${how}`;
    // Their own words first. If somebody like them has said those already, what anybody could say: Voice picks by the minute, so a minute earlier it is another line.
    for (let back = 0; back < 9; back++) {
      const text = kit.ask.voice.text({ at: at - back, who: back === 0 ? who : null, key, slots: {}, fact, because: fact ? { kind, weight: 1, fact, fn: null, line: key } : null }, s);
      if (/^\(|\{/.test(text)) return null;
      if (!said.has(text)) return { who, text, key, fact, at };
    }
    return null;
  }
}

/** What can be sewn: capitals, and three lines of eighteen. Words that find no room are left out, from the last one. */
export function sewable(text: string): string {
  const all = text.toUpperCase().replace(/[’`]/g, "'").replace(/[^A-Z0-9 .,'?&-]/g, ' ').split(' ').filter(Boolean);
  while (all.length > 0 && !fits(all.join(' '))) all.pop();
  return all.join(' ');
}
export type { Picture };
