/**
 * Chronicle: the story the game leaves behind. An old woman of the leader's house sews the deeds people talk about along the hem of the map, and a child
 * sews what the kitchen says beside them. deeds.ts knows which deed gets which picture, talk.ts how much it is talked about, caption.ts finds the words.
 */
import type { EndScene, Fact, FactId, Heard, Int, Kit, Make, Outcome, PersonId, Picture, Said, System } from '@holds/contracts';
import { back } from './back.ts';
import { behind } from './behind.ts';
import { bookOf } from './book/keep.ts';
import type { BookAsk, BookPage } from './book/types.ts';
import { byNames } from './bynames.ts';
import { captions } from './caption.ts';
import { ending } from './end.ts';
import { scrapsOf, type Deed } from './deeds.ts';
import { alive, DAY, homeOf, leaderOf, MIDWINTER, nothing, stanceOf, sure, toneOf, YEAR, yearOf, type C, type S, type Sewn } from './look.ts';
import { gossip, whose } from './margin.ts';
import { forget, heard, listen, waiting } from './talk.ts';
import { theirCloth, theirsOf } from './theirs.ts';
import { became, keepWords, unsewn, WHAT_FOR } from './whatfor.ts';

const OLD = 45 * YEAR, YOUNG = 14 * YEAR;
/** So much may a deed have lost by having been sewn before. */
const AGAIN = 8;

export const make: Make<'chronicle'> = (kit: Kit) => {
  const words = captions(kit.content.lines), names = byNames(kit.content.lines, words), theirs = theirCloth(words, names), book = bookOf(kit.content.lines), { tune } = kit;

  /** Whoever sews lives under the leader's roof and has no work that gives orders. */
  function people(c: C): void {
    const { s } = c, { court } = s.slices, leader = leaderOf(s), home = homeOf(leader, s), busy = new Set(Object.values(court.posts).map((p) => p.who));
    const house = (Object.keys(court.people) as PersonId[]).filter((p) => p !== leader && alive(p, s) && homeOf(p, s) === home).sort((a, b) => court.people[a]!.born - court.people[b]!.born || (a < b ? -1 : 1));
    const free = house.filter((p) => !busy.has(p)), age = (p: PersonId): Int => s.slices.time.now - court.people[p]!.born;
    const has = (p: PersonId): boolean => p !== leader && alive(p, s);
    if (!has(c.mine.sewer)) c.mine.sewer = has(c.mine.child) && c.mine.child !== c.mine.sewer ? c.mine.child : free.find((p) => age(p) >= OLD) ?? free[0] ?? house[0] ?? c.mine.sewer;
    if (!has(c.mine.child) || c.mine.child === c.mine.sewer) c.mine.child = free.filter((p) => p !== c.mine.sewer && age(p) < YOUNG)[0] ?? (c.mine.pictures.length === 0 ? free.filter((p) => p !== c.mine.sewer).at(-1) : null) ?? c.mine.sewer;
  }

  /** All are finished at the first midwinter after the deed, so that an unfinished one betrays nothing. What is heard of later is finished as it is sewn. */
  const late = (at: Int, s: S): boolean => yearOf(at) < yearOf(s.slices.time.now);
  /** One deed becomes a picture. She makes those she likes a tenth larger and those she does not a fifth smaller, and at the edge she may leave somebody out. */
  function sew(f: Fact, d: Deed, known: Heard | null, c: C): void {
    const { s, mine } = c, { sewer } = mine, chain = behind(f, s), cast = [...d.cast];
    const loathed = (p: PersonId): boolean => { const x = stanceOf(sewer, p, s); return !!x && x.sentence.line.endsWith('.bad') && x.injuries.some((i) => !i.repairedBy); };
    while (cast.length > 1 && loathed(cast.at(-1)!)) cast.pop();
    const twice = cast.length > 0 && mine.pictures.some((p) => p.shows === d.shows && p.cast[0] === cast[0]);
    const tone = toneOf(sewer, cast[0], s), said = words.choose({ ...d, cast, marks: twice ? [...d.marks, 'again'] : d.marks }, tone, f, c);
    mine.pictures.push({
      at: f.at, shows: d.shows, scrap: c.dice.pick(scrapsOf(d.shows), 'scrap', f.id), cast, sizes: cast.map((p) => ({ fond: 11, flat: 10, sour: 8 })[toneOf(sewer, p, s)]),
      places: f.where ? [f.where] : [], loose: known !== null && !sure(known) && f.by !== leaderOf(s) && !f.seenBy.includes(leaderOf(s)), sewnBy: sewer,
      margin: gossip(chain.flatMap((id) => s.facts[id] ?? []), cast, c), behind: chain, finished: late(f.at, s), said,
    });
  }
  /** What the leader came for is sewn as soon as she takes up the needle, or at the latest when the leader is gone, with whatever has become of it by then. */
  function answer(c: C): void {
    const said = unsewn(c.s);
    if (!said) return;
    sew(said.f, said.d, null, c);
    keepWords(c.mine.pictures.at(-1)!, c.s);
    for (const id of c.s.about[leaderOf(c.s)] ?? []) if (c.s.facts[id]) became(c.s.facts[id], c);
  }
  /** She works on one picture at a time. `rest`: it is midwinter, and the year must not stand empty. */
  function needle(c: C, rest: boolean): void {
    const { now } = c.s.slices.time, others = c.mine.pictures.filter((p) => p.shows !== WHAT_FOR), last = others.at(-1)?.said?.at, year = yearOf(now - (rest ? 1 : 0));
    answer(c);
    // What she sews is counted by when she sews it, but whether a year stands empty by what hangs in it: some news arrives late.
    const inYear = (at: Int): boolean => yearOf(at - (rest ? 1 : 0)) === year, sewn = others.filter((p) => inYear(rest ? p.at : p.said?.at ?? p.at)).length;
    if (!rest && (sewn >= tune('chronicle.sew.year') || (last !== undefined && now - last < tune('chronicle.sew.days') * DAY))) return;
    if (rest && sewn > 0) return;
    // What is talked of enough is sewn, the freshest first. Only the same thing of the same person is left out when it happens for the fourth time in a year.
    const next = waiting(c, tune), enough = tune('chronicle.sew.points'), best = rest ? next.find((w) => w.rather >= 0 && inYear(w.f.at)) : next.find((w) => w.points >= enough && w.rather >= enough - AGAIN);
    if (best) sew(best.f, best.d, best.known, c);
    else if (rest) quiet(c);
  }
  /** Nothing happened all year, or nothing but the same again. That is a picture too. */
  function quiet(c: C): void {
    const { now } = c.s.slices.time, d: Deed = { shows: 'nothing', cast: [], marks: [] }, at = now - 1;
    const said: Said = { ...words.choose(d, 'flat', { id: `f:${now}` as FactId, at, where: null, kind: 'told', act: null } as Fact, c), fact: null };
    c.mine.pictures.push({ at, shows: d.shows, scrap: scrapsOf(d.shows)[0]!, cast: [], sizes: [], places: [], loose: false, sewnBy: c.mine.sewer, margin: null, behind: [], finished: false, said });
  }
  /** The leader's own words, on a cloak of theirs. If she cannot sew them without a word of her own, hers hangs beside it. */
  function lastOf(said: Said | null, c: C): void {
    const { s } = c, leader = leaderOf(s), dead = [...(s.about[leader] ?? [])].reverse().map((id) => s.facts[id]).find((f) => f?.kind === 'person.died' && f.who.includes(leader)), at = s.slices.time.now;
    const fight = dead?.kind === 'person.died' && dead.data.of === 'battle', tone = toneOf(c.mine.sewer, leader, s);
    const common = { at, scrap: 'cloak', cast: [leader], sizes: [{ fond: 11, flat: 10, sour: 8 }[tone]], places: dead?.where ? [dead.where] : [], loose: false, sewnBy: c.mine.sewer, margin: null, behind: dead ? behind(dead, s) : [], finished: false };
    if (said) c.mine.pictures.push({ ...common, shows: fight ? 'the-dead' : 'old-age', said });
    if (dead?.kind !== 'person.died' || (said && tone !== 'sour')) return;
    const d: Deed = { shows: fight ? 'the-dead' : 'burial', cast: [leader], marks: ['you', dead.data.of] };
    c.mine.pictures.push({ ...common, shows: d.shows, scrap: 'shroud', said: words.choose(d, tone, dead, c) });
  }
  const end = ending(kit, words, {
    sewOwn: (said, c) => lastOf(said, c),
    sewHers: (c) => lastOf(null, c),
    /** A stretch of years in which nothing was told is one picture, however long it was. */
    sewBest(c) { const best = waiting(c, tune)[0]; if (best) sew(best.f, best.d, best.known, c); else if (c.mine.pictures.at(-1)?.shows !== 'nothing') quiet(c); },
    forget: (c) => forget(c, tune),
    finish(c) { for (const p of c.mine.pictures) p.finished = true; },
    /** The thirty years are the child's to sew. */
    handOver(c) { if (alive(c.mine.child, c.s) && c.mine.child !== leaderOf(c.s)) c.mine.sewer = c.mine.child; },
  });
  const due = (what: string, at: Int): Outcome<'chronicle'>['dues'][number] => ({ at, to: 'chronicle', what, data: null });

  function picture(p: Sewn, s: S): Picture {
    const { said, ...rest } = p, key = said?.key.split('#')[0] ?? 'caption', hers = whose(p.margin, s, kit.ask.voice);
    return { ...rest, ...(hers && { whose: hers }), caption: { who: p.sewnBy, text: words.text(said), key, fact: said?.fact ?? null, at: p.at }, back: p.finished ? back(p, s, kit.ask, s.slices.chronicle.end?.stage === 'the-back') : [] };
  }

  /** Beside the back of the leader's own cloth hangs the other one. */
  function other(s: S): Pick<EndScene, 'theirs'> {
    const t = theirsOf(s);
    return t && s.slices.chronicle.end?.stage === 'the-back' ? { theirs: { of: t.of, hem: t.pictures.map((p) => picture(p, s)) } } : {};
  }

  const system: System<'chronicle'> & { book(ask: BookAsk, c: C): BookPage } = {
      owns: 'chronicle',
      begin(_setup, c) {
        const { now } = c.s.slices.time;
        c.mine.talk = [];
        people(c);
        return { ...nothing(c), dues: [due('needle', now + tune('chronicle.sew.look') * DAY), due('midwinter', now + (((MIDWINTER - now) % YEAR) + YEAR) % YEAR)] };
      },
      due(d, c) {
        if (d.what === 'unanswered') {
          if (!c.mine.end) book.unanswered(d.data as string, c);
          return nothing(c);
        }
        if (c.mine.end) {
          // The other house hears of the end, too.
          if (d.what === 'end.year') theirs.midwinter(c);
          return end.due(d, c);
        }
        if (d.what === 'needle') {
          needle(c, false);
          names.call(c, tune);
          forget(c, tune);
          return { ...nothing(c), dues: [due('needle', d.at + tune('chronicle.sew.look') * DAY)] };
        }
        needle(c, true);
        book.forget(c);
        for (const p of c.mine.pictures) p.finished = true;
        theirs.midwinter(c);
        return { ...nothing(c), dues: [due('midwinter', d.at + YEAR)] };
      },
      hear(f, c) {
        const leader = leaderOf(c.s);
        book.quote(c);
        if (!c.mine.end) book.hear(f, c);
        if (f.kind === 'named' && c.mine.end && f.by === leader) return end.named(f, c);
        // The leader has died, or has handed the seat to somebody else.
        if (!c.mine.end && ((f.kind === 'person.died' && f.who.includes(leader)) || (f.kind === 'post.given' && f.by === leader && f.data.post.startsWith('j:warden@')))) { answer(c); return end.begin(c); }
        if (f.kind === 'person.died') {
          if (f.who.includes(c.mine.sewer) || f.who.includes(c.mine.child)) people(c);
        }
        became(f, c);
        listen(f, c);
        return nothing(c);
      },
      news(who, h, c) {
        heard(who, h, c, tune);
        theirs.hears(who, h, c);
        const waits = c.mine.end ? null : book.news(who, h, c);
        return waits ? { ...nothing(c), dues: [{ ...due('unanswered', waits.at), data: waits.num }] } : nothing(c);
      },
      /** A page of the book. With nothing asked for, the newest. */
      book: (ask: BookAsk, c: C): BookPage => book.page(ask, c),
      see(who, c) {
        if (who !== leaderOf(c.s)) return {};
        // In the order in which she sews, so the last one is new. Some news arrives late: whoever hangs them up goes by the day of the deed.
        const hem = c.mine.pictures.map((p) => picture(p, c.s));
        return { hem, myByNames: names.of(who, c.s), ...(c.mine.end && { scene: { ...end.scene(c.s), ...other(c.s) } }) };
      },
      can: (who, c) => (who === leaderOf(c.s) && c.mine.end ? end.can(c.s) : []),
  };
  return { system };
};
