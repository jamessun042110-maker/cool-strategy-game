import type {
  Act, Aim, Claim, CourtApi, Ctx, Emits, Face, Fact, FactId, FactKind, Form, Goal, Heard, Make, NewFact, Outcome, Person, PersonId, PlaceId, Post, PostId, Question, Ref, Venue,
  VowId, Stock,
} from '@holds/contracts';
import { act, base, byId, DAY, due, form, goal, nothing, placeOf, powerOf, present, seatOf, under, YEAR, type S } from './common.ts';
import { wanting } from './camp.ts';

type C = Ctx<'court'>;
type Made = NewFact<Emits['court']>;
/** Four people keep your house, and the captain of the guard lives there too. */
const HOUSE: [id: PersonId, job: string][] = [['p:doorkeeper', 'doorkeeper'], ['p:steward', 'steward'], ['p:boatmaster', 'factor'], ['p:priest', 'priest']];
const NAMES = ['Ossa', 'Teske', 'Oddoc', 'Bannet', 'Tibbroc', 'Hesk', 'Vennick', 'Luzeme', 'Marroc', 'Ilvane', 'Daro', 'Kolmet', 'Sunnet', 'Yessa'];
const RIDERS = 4, KEPT = 60;
const SPOTS = ['bridge', 'bank', 'wall', 'granary', 'gate', 'crossing', 'field', 'store', 'mill', 'shrine'] as const;
/** Where else somebody can be found in a town, or an affair can have its place. */
const CORNERS = ['cellar', 'yard', 'hall', 'barn', 'market', 'harbour', 'temple', 'camp', 'kitchen', 'stable', 'far-bank', 'near-bank', 'stair', 'ferry', 'ford', 'weir', 'well'] as const;
/** What people talk about, wherever it comes from. Everything else is known to those who were there. */
const TALK: readonly FactKind[] = [
  'place.left', 'place.joined', 'raid.done', 'field.won', 'field.lost', 'place.burned', 'war.called', 'war.over', 'person.died', 'person.married', 'vow.broken',
  'league.made', 'league.ended', 'claim.made', 'ruler.named', 'starved',
];
/** The doorkeeper brings these to the leader, with the news they are about. */
const FROM_THE_DOOR: readonly FactKind[] = ['wake', 'met', 'told', 'told-late'];
const ANSWERED: readonly Act['verb'][] = ['order', 'ask', 'offer', 'appoint'];
const OTHER_SIDE = { parent: 'child', child: 'parent', sibling: 'sibling', spouse: 'spouse', foster: 'foster' } as const;
const ALL_AIMS: readonly Aim[] = [
  'hold', 'open', 'guard', 'find-out', 'count', 'bring', 'feed', 'collect', 'spend', 'build', 'win-over', 'settle', 'govern', 'send-word', 'take', 'raid', 'burn', 'chase',
  'escort', 'cross', 'come-back', 'leave', 'wake-me', 'keep-from-me', 'decide-yourself',
];

/** Nobody is born, hired by anybody but you, or promoted. News travels at foot pace, letters as fast as a horse. */
export const court: Make<'court'> = () => {
  const api: CourtApi = {
    knows: (who, fact, s) => (s.slices.court.heard[who] ?? []).filter((h) => h.fact === fact).at(-1) ?? null,
    under: (roof, s) => Object.values(s.slices.court.people).filter((p) => p.dead === null && base(p.home) === base(roof)).map((p) => p.id),
    post: (who, s) => Object.values(s.slices.court.posts).filter((p) => p.who === who),
    face,
  };
  return {
    api,
    system: {
      owns: 'court',
      begin(setup, c, cast) {
        const me = cast.find((x) => x.as === 'head' && x.of === 'w:you')?.id ?? 'p:you', seat = cast.find((x) => x.id === me)?.at ?? 'l:two-ovens';
        const people = cast.find((x) => x.id === me)?.people ?? 'n:river';
        c.mine.leader = me;
        const make = maker(c);
        make(me, seat, people);
        if (setup.you) Object.assign(c.mine.people[me]!, { name: setup.you.name, sex: setup.you.they === 'she' ? 'f' : 'm' });
        for (const [id] of HOUSE) make(id, seat, people);
        for (const x of [...cast].sort((a, b) => Number(b.at === seat) - Number(a.at === seat))) if (x.id !== me) make(x.id, x.at, x.people, x.kinOf ? [{ who: x.kinOf.who, as: OTHER_SIDE[x.kinOf.as] }] : []);
        for (const x of cast) if (x.kinOf) c.mine.people[x.kinOf.who]?.kin.push({ who: x.id, as: x.kinOf.as });
        const captain = cast.find((x) => x.as === 'captain' && x.at === seat)?.id;
        for (const [who, job] of [...HOUSE, ...(captain ? [[captain, 'watch_captain'] as const] : [])]) {
          const id: PostId = `j:${job}@${seat}`;
          c.mine.posts[id] = { id, of: 'w:you', at: [seat], job, who, since: 0, givenBy: null, handedOver: 0, unpaid: 0 };
        }
        const empty: PostId = `j:tollmaster@${seat}`;
        c.mine.posts[empty] = { id: empty, of: 'w:you', at: [seat], job: 'tollmaster', who: null, since: 0, givenBy: null, handedOver: null, unpaid: 0 };
        c.mine.seats = [...HOUSE.map(([id]) => id), captain ?? null, null, null];
        c.mine.doorkeeper = 'p:doorkeeper';
        const last = c.dice.int(12 * 360, 24 * 360, 'end') * DAY + 180;
        return { ...nothing(c), dues: [due('court', 'body.leader', last)] };
      },
      cast(list, c) {
        for (const x of list) maker(c)(x.id, x.at, x.people, x.kinOf ? [{ who: x.kinOf.who, as: OTHER_SIDE[x.kinOf.as] }] : []);
        for (const x of list) if (x.kinOf) c.mine.people[x.kinOf.who]?.kin.push({ who: x.id, as: x.kinOf.as });
        return nothing(c);
      },

      act: {
        ask: say, tell: say, show: say, order: say, offer: say, promise: say, swear: say, threaten: say, refuse: say, appoint: say, dismiss: say, judge: say, name: say,
        seat(a, c) {
          const n = Number(a.about?.slice('j:seat-'.length)) - 1, who = a.to[0] ?? null, was = who === null ? -1 : c.mine.seats.indexOf(who);
          c.mine.seats = c.mine.seats.map((x, i) => (i === n ? who : x === who ? null : x));
          return { ...nothing(c), facts: [{ ...spoken(a, c, a.to), kind: 'seat.moved', data: { from: was < 0 ? null : `j:seat-${was + 1}` as PostId } }] };
        },
      },
      aim: {
        'find-out': learnt, count: learnt,
        bring(a, c) {
          const home = seatOf(a.by, c.s), goods = a.say?.about?.startsWith('s:') ? (a.say.about.slice(2) as Stock) : null, who = a.say?.about;
          const acts = who?.startsWith('p:') && c.mine.people[who as PersonId]?.dead === null ? [act({ by: who as PersonId, verb: 'go', venue: 'road', at: placeOf(a.by, c.s) ?? home, cause: a.cause ?? [] })] : [];
          const facts: Made[] = goods ? [{ ...plain(a, c), kind: 'stock.drawn', data: { from: base(a.at), stock: goods, n: a.say?.means.stock[goods] ?? 20, to: home } }] : [];
          return { ...done(a, c), facts: [...facts, ...done(a, c).facts], acts };
        },
        settle: done, 'win-over': done, marry: done, promise: done, govern: done, 'send-word': done,
      },

      due(d, c) {
        const { now } = c.s.slices.time, a = d.act;
        if (d.what === 'body.leader') return { ...nothing(c), facts: [{ ...nobody(c, placeOf(c.mine.leader, c.s)), kind: 'person.died', who: [c.mine.leader], data: { of: 'age' } }] };
        if (d.what === 'arrive.news') return tell(c, present(d.data as PlaceId, c.s), d.act?.cause ?? [], null);
        if (d.what === 'arrive.back') { const { to, facts, from } = d.data as { to: PersonId; facts: FactId[]; from: PersonId }; return tell(c, [atTheDoor(c, to)], facts, from); }
        if (d.what === 'vow.due') {
          const v = c.mine.vows[d.data as VowId];
          if (!v || v.state !== 'open') return nothing(c);
          v.state = v.words.give.every((g) => kept(g, v.id, c.s)) ? 'kept' : 'broken';
          return { ...nothing(c), facts: [{ ...nobody(c, base(v.words.at)), kind: v.state === 'kept' ? 'vow.kept' : 'vow.broken', by: v.by, who: v.to, act: v.words, data: { vow: v.id }, cause: madeBy(v.id, c.s), seenBy: [v.by, ...v.to, ...v.heard].filter((x) => alive(x, c.s)) }] };
        }
        if (!a) return nothing(c);
        if (d.what === 'arrive.word') return word(a, d.data as PersonId[], c);
        if (d.what === 'arrive.answer') return answer(a, d.data as PersonId, now, c);
        return nothing(c);
      },

      hear(f, c) {
        const out = tell(c, f.seenBy.filter((who) => alive(who, c.s) || who === c.mine.leader), [f.id], null, 'saw');
        const more = (o: Outcome<'court'>): void => { out.dues.push(...o.dues); out.facts.push(...o.facts); out.told!.push(...(o.told ?? [])); out.acts.push(...o.acts); };
        record(f, c);
        if (FROM_THE_DOOR.includes(f.kind)) more(tell(c, [c.mine.leader], f.cause, f.by));
        // The rider who took a letter brings back that it was read, or what was answered.
        if (f.act?.venue === 'letter' && f.by && f.kind !== 'cannot') {
          if (f.by !== f.act.by) more({ ...nothing(c), dues: back(c, f.where, f.act.by, [...f.cause.filter((x): x is FactId => typeof x === 'string'), f.id], f.by) });
          else if (!ANSWERED.includes(f.act.verb)) more({ ...nothing(c), dues: back(c, f.where, f.by, [f.id], f.who[0] ?? f.by) });
        }
        if (TALK.includes(f.kind) && f.where) more(spread(f, c));
        if (f.kind === 'war.called' && f.act) for (const to of f.act.to) if (!f.seenBy.includes(to)) more({ ...nothing(c), dues: back(c, f.where, to, [f.id], f.act.by) });
        if ((f.kind === 'order.done' || f.kind === 'order.bent') && f.by) {
          const given = f.cause.map((id) => c.s.facts[id]).find((x) => x?.kind === 'order.given');
          // Whoever was sent brings the word back, with everything they have learnt there.
          if (given?.by && given.by !== f.by) more({ ...nothing(c), dues: back(c, placeOf(f.by, c.s), given.by, [f.id, ...justHeard(f.by, c)], f.by) });
          // Whoever has done what they went out for goes home, whether somebody sent them or not.
          more({ ...nothing(c), acts: homeward(f, c) });
        }
        if (f.kind === 'starved') out.facts.push({ ...nobody(c, f.where), kind: 'person.died', who: f.who, data: { of: 'hunger' }, cause: [f.id] });
        return out;
      },

      see(who, c) {
        const here = placeOf(who, c.s), { now } = c.s.slices.time, me = who === c.mine.leader, own = seatOf(who, c.s), heads = holders(c.s);
        const seats = me ? c.mine.seats : [], known = Object.values(c.mine.people).filter((p) => p.dead === null && p.id !== who && (p.home === own || heads.has(p.id) || placeOf(p.id, c.s) === here));
        const text = (key: string): string => c.ask.voice.text({ at: now, who: null, key, slots: {}, fact: null, because: null }, c.s);
        const names: Partial<Record<Ref, string>> = {};
        for (const p of Object.values(c.mine.people)) names[p.id] = p.name;
        for (const p of Object.values(c.s.slices.land.places)) names[p.id] = p.name;
        // A work is named by its spot, so somebody can want one before anything has happened there.
        for (const x of SPOTS) { const said = text(`phrase.spot-name.${x}`); for (const p in c.s.slices.land.places) names[`${p}/${x}` as PlaceId] = said; }
        for (const x of CORNERS) { const said = text(`phrase.spot-name.${x}`); for (const p of [here, own]) if (p) names[`${p}/${x}` as PlaceId] = said; }
        for (const x in c.s.slices.affairs.spots) names[x as PlaceId] ??= text(`phrase.spot-name.${x.slice(x.indexOf('/') + 1)}`);
        for (const w of Object.values(c.s.slices.rivals.powers)) names[w.id] = w.name;
        for (const b of Object.values(c.s.slices.war.bands)) names[b.id] = c.mine.people[b.captain]?.name ?? b.id;
        for (const p of Object.values(c.mine.posts)) names[p.id] = text(`post.${p.job}`);
        for (const h of c.mine.heard[who] ?? []) names[h.fact] = text(`tell.${c.s.facts[h.fact]?.kind ?? 'old'}`);
        for (let i = 1; i <= 7; i++) names[`j:seat-${i}`] = text(`post.seat-${i}`);
        for (const stock of ['s:grain', 's:silver', 's:hands'] as const) names[stock] = text(`phrase.name.${stock}`);
        if (c.s.slices.war.field) for (const part of ['x:left', 'x:middle', 'x:right', 'x:reserve'] as const) names[part] = text(`phrase.name.${part}`);
        for (const x of Object.values(c.s.slices.affairs.open)) if (x.kind === 'undertaking') names[x.id] = text('phrase.undertaking');
        const out = (c.mine.riders[who] ?? []).filter((x) => x > now).sort((a, b) => a - b);
        return {
          me: face(who, who, 'hall', c.s),
          table: seats.map((x) => (x && placeOf(x, c.s) === here ? face(x, who, 'hall', c.s) : null)),
          people: known.map((p) => {
            const there = placeOf(p.id, c.s), post = Object.values(c.mine.posts).find((x) => x.who === p.id);
            const at: Claim<PlaceId> = there === here && here !== null ? { value: here, saidBy: null, asOf: now, how: 'saw' } : { value: base(p.home), saidBy: null, asOf: now, how: 'told' };
            return { who: face(p.id, who, 'hall', c.s), at, post: post ? text(`post.${post.job}`) : null, heard: [] };
          }),
          vows: Object.values(c.mine.vows).filter((v) => v.by === who || v.to.includes(who) || v.heard.includes(who)).map((v) => ({
            vow: v, state: { value: v.state, saidBy: null, asOf: now, how: 'told' as const }, text: text(`vow.${v.kind}`),
          })),
          names,
          riders: { free: Math.max(0, RIDERS - out.length), back: out },
          ...(me ? { asked: questions(c) } : {}),
        };
      },
      can,
    },
  };
};

/** Makes somebody, if there is nobody with that id. */
const maker = (c: C) => (id: PersonId, at: PlaceId, of: Person['people'], kin: Person['kin'] = []): void => {
  const real = c.content.figures?.find((x) => x.id === id);
  const known = c.content.peoples.find((x) => x.id === of)?.names ?? [], taken = Object.values(c.mine.people).map((p) => p.name);
  const free = (known.length > 0 ? known : NAMES).filter((x) => !taken.includes(x)), name = free.length === 0 ? id : known.length > 0 ? c.dice.pick(free, 'name', id) : free[0]!;
  c.mine.people[id] ??= {
    id, name, sex: c.dice.chance(500, 'sex', id) ? 'f' : 'm', people: of, born: c.s.slices.time.now - c.dice.int(22 * 360, 55 * 360, 'born', id) * DAY, dead: null,
    home: at, kin, code: id === c.mine.leader ? null : c.ask.mind.drawCode(id, 'town', c.dice), skill: {}, honesty: 3, courage: 3,
    // Somebody who lived is who they were. Only the code is dealt.
    ...(real ? { name: real.name, sex: real.sex, born: -((c.content.sheets?.find((x) => x.begins)?.begins?.year ?? 0) - real.born) * YEAR, kin: real.kin.map((x) => ({ ...x })), skill: { ...real.skill } } : {}),
  };
};

/** What somebody asked of the leader within the last three days and has not been answered. */
function questions(c: C): Question[] {
  const { now } = c.s.slices.time, me = c.mine.leader, done = new Set((c.s.about[me] ?? []).slice(-200).map((id) => c.s.facts[id]).filter((f) => f?.by === me).map((f) => f!.act?.about));
  return (c.mine.heard[me] ?? []).slice(-60).flatMap((h) => {
    const f = c.s.facts[h.fact], a = f?.act;
    if (f?.kind !== 'asked' || !a || !f.by || a.want.length === 0 || !a.to.includes(me) || h.at <= now - 3 * DAY || done.has(f.id) || !alive(f.by, c.s)) return [];
    const near = placeOf(f.by, c.s) === placeOf(me, c.s), common = { at: placeOf(me, c.s) ?? HERE, venue: near ? 'table' as const : 'letter' as const, to: [f.by], about: [f.id] };
    return [{ fact: f.id, by: f.by, since: h.at, want: a.want, give: a.give, yes: form({ verb: 'promise', ...common, goals: { give: a.want } }), no: form({ verb: 'refuse', ...common }) }];
  });
}
const HERE: PlaceId = 'l:nowhere';

// ------------------------------------------------------------------ saying and hearing

const alive = (who: PersonId, s: S): boolean => s.slices.court.people[who]?.dead === null;
/** Everybody who holds a place or heads a power. */
const holders = (s: S): Set<PersonId | null> => new Set([...Object.values(s.slices.land.places).map((p) => p.holder), ...Object.values(s.slices.rivals.powers).map((w) => w.head)]);
const nobody = (c: C, where: PlaceId | null) => ({ at: c.s.slices.time.now, where, by: null as PersonId | null, who: [] as PersonId[], act: null as Act | null, charges: [], cause: [] as (FactId | number)[], seenBy: where ? present(where, c.s) : [] });
const plain = (a: Act, c: C) => ({ ...nobody(c, placeOf(a.by, c.s) ?? base(a.at)), by: a.by, act: a, cause: a.cause ?? [], seenBy: [a.by] });
const madeBy = (id: VowId, s: S): FactId[] => { const v = s.slices.court.vows[id]; return (s.about[v?.by ?? 'p:'] ?? []).filter((x) => { const f = s.facts[x]; return f?.kind === 'vow.made' && f.data.vow === id; }); };

/** Somebody speaks. In one place it is heard at once, and a letter takes as long as a rider. */
function say(a: Act, c: C): Outcome<'court'> {
  const { now } = c.s.slices.time, here = placeOf(a.by, c.s), to = a.to.filter((p) => alive(p, c.s));
  if (a.venue !== 'letter') return { ...nothing(c), dues: [due('court', 'arrive.word', now, to.filter((p) => placeOf(p, c.s) === here), a)] };
  const dues: Outcome<'court'>['dues'] = [], places = [...new Set(to.map((p) => placeOf(p, c.s) ?? c.mine.people[p]!.home))].sort();
  for (const place of places) {
    const way = here ? c.ask.land.travel(here, place, 'rider', now, c.s) : null;
    if (!way) continue;
    (c.mine.riders[a.by] ??= []).push(now + 2 * way.minutes);
    dues.push(due('court', 'arrive.word', now + way.minutes, to.filter((p) => (placeOf(p, c.s) ?? c.mine.people[p]!.home) === place), a));
  }
  c.mine.riders[a.by] = (c.mine.riders[a.by] ?? []).filter((x) => x > now);
  return { ...nothing(c), dues };
}
/** Whoever is spoken to hears it, and so does everybody else in the room. What comes to the leader from outside comes to the door first. */
function spoken(a: Act, c: C, to: PersonId[]) {
  const inRoom = a.venue === 'letter' ? [] : [a.by, ...a.before], talk = c.s.slices.affairs.meeting;
  const hears = to.map((p) => (p === c.mine.leader && a.by !== p && !talk?.who.includes(a.by) ? atTheDoor(c, p) : p));
  return { ...nobody(c, base(a.at)), by: a.by, who: to, act: a, charges: c.ask.mind.charge(a, c.s), cause: a.cause ?? [], seenBy: [...new Set([...inRoom, ...hears])] };
}
/** The doorkeeper, while the leader is at home or away. Anybody else is their own. */
const atTheDoor = (c: C, to: PersonId): PersonId => (to === c.mine.leader ? (c.mine.doorkeeper ?? to) : to);

function word(a: Act, to: PersonId[], c: C): Outcome<'court'> {
  const { now } = c.s.slices.time, common = spoken(a, c, to), out = nothing(c), one = to[0] ?? null;
  const add = (f: Made): void => { out.facts.push(f); };
  switch (a.verb) {
    case 'ask': case 'offer': add({ ...common, kind: 'asked', data: null }); break;
    case 'appoint': add({ ...common, kind: 'asked', data: null, charges: [] }); break;
    case 'order': add({ ...common, kind: 'order.given', data: null }); break;
    case 'show': add({ ...common, kind: 'shown', data: null }); break;
    case 'judge': add({ ...common, kind: 'judged', data: null }); break;
    case 'name': add({ ...common, kind: 'named', data: null }); break;
    case 'promise': case 'swear': case 'threaten': {
      let n = 1;
      // Whoever was asked for it and gives their word within a season gives it because of that.
      const asking = (c.s.about[one ?? a.by] ?? []).slice(-80).filter((x) => { const f = c.s.facts[x]; return f?.kind === 'asked' && f.by === one && f.who.includes(a.by) && f.at > now - 90 * DAY; }).at(-1);
      while (c.mine.vows[`v:${now}-${n}`]) n++;
      const id: VowId = `v:${now}-${n}`, until = a.say?.by ?? (typeof a.until === 'number' ? a.until : null);
      c.mine.vows[id] = { id, kind: a.verb === 'swear' ? 'oath' : a.verb === 'threaten' ? 'threat' : 'promise', by: a.by, to, words: a, heard: [...a.before], due: until, state: 'open', ...(asking ? { asked: asking } : {}) };
      if (until !== null) out.dues.push(due('court', 'vow.due', until, id));
      add({ ...common, kind: 'vow.made', data: { vow: id }, cause: [...new Set([...(asking ? [asking] : []), ...common.cause])] });
      break;
    }
    case 'dismiss': {
      const post = c.mine.posts[a.about as PostId];
      if (!post) break;
      Object.assign(post, { who: null, since: now } satisfies Partial<Post>);
      add({ ...common, kind: 'post.taken', data: { post: post.id, judged: null } });
      doorIs(c);
      break;
    }
    default: add({ ...common, kind: 'said', data: { claims: a.claims ?? null } });
  }
  // It is heard and read first, and answered in the same minute. The leader answers with an act, and nobody does it for them.
  if (ANSWERED.includes(a.verb)) for (const p of to) if (p !== c.mine.leader) out.dues.push(due('court', 'arrive.answer', now, p, a));
  return out;
}
function answer(a: Act, who: PersonId, now: number, c: C): Outcome<'court'> {
  if (!alive(who, c.s)) return nothing(c);
  const heard = (c.s.about[who] ?? []).filter((id) => { const f = c.s.facts[id]; return f?.at === now && (f.kind === 'order.given' || f.kind === 'asked') && f.by === a.by; }).at(-1);
  const asked: Act = { ...a, cause: heard ? [heard] : (a.cause ?? []) }, says = c.ask.mind.decide(who, asked, c.s);
  const goes = says.does === 'as-you-would' || says.does === 'own-way' || says.does === 'usual' || says.does === 'says-yes-does-little';
  const room = a.venue === 'letter' ? [] : [a.by, ...a.before].filter((p) => p !== c.mine.leader || a.by === p);
  const fact: Made = {
    ...nobody(c, placeOf(who, c.s)), kind: 'answered', by: who, who: [a.by], act: asked, data: { does: says.does, asksFor: says.asksFor }, because: says.because, cause: asked.cause ?? [],
    seenBy: [...new Set([who, ...room])],
  };
  const out: Outcome<'court'> = { ...nothing(c), facts: [fact], acts: goes && a.say ? c.ask.mind.fill(who, a.say, c.s, says).does.map((x) => ({ ...x, cause: asked.cause ?? [] })) : [], told: [] };
  // A post is theirs once they have said yes to it.
  const post = a.verb === 'appoint' && goes ? c.mine.posts[a.about as PostId] : undefined, face = a.venue !== 'letter';
  if (post) {
    Object.assign(post, { who, since: now, givenBy: a.by, handedOver: face ? now : null } satisfies Partial<Post>);
    out.facts.push({ ...fact, kind: 'post.given', who: [who], by: a.by, act: a, data: { post: post.id, faceToFace: face }, charges: c.ask.mind.charge(a, c.s), cause: [0] });
    doorIs(c);
  }
  // Somebody asked about a thing says what they have heard of it.
  if (a.verb === 'ask' && a.about && heard) {
    const ids = (c.s.about[a.about] ?? []).filter((id) => id !== heard && !knows(a.by, id, c) && knows(who, id, c)).slice(-3);
    if (a.venue === 'letter') out.dues.push(...back(c, placeOf(who, c.s), a.by, ids, who)); else out.told!.push(...(tell(c, [a.by], ids, who).told ?? []));
  }
  return out;
}

const knows = (who: PersonId, id: FactId, c: C): boolean => (c.mine.heard[who] ?? []).some((h) => h.fact === id);
/** Writes it down for each of them and hands it on. Nobody hears the same thing twice. */
function tell(c: C, to: PersonId[], facts: readonly (FactId | number)[], from: PersonId | null, how: Heard['how'] = 'told'): Outcome<'court'> & { told: { who: PersonId; news: Heard }[] } {
  const told: { who: PersonId; news: Heard }[] = [];
  for (const who of new Set(to)) for (const id of facts) {
    const f = typeof id === 'string' ? c.s.facts[id] : undefined;
    if (!f || knows(who, f.id, c)) continue;
    const news: Heard = { fact: f.id, as: f.data, from, at: c.s.slices.time.now, how }, list = (c.mine.heard[who] ??= []);
    list.push(news);
    if (list.length >= 2 * KEPT) list.splice(0, list.length - KEPT);
    told.push({ who, news });
  }
  return { ...nothing(c), told };
}
/** A rider goes to them with it. */
function back(c: C, from: PlaceId | null, to: PersonId, facts: FactId[], by: PersonId): Outcome<'court'>['dues'] {
  const goal = to === c.mine.leader ? seatOf(to, c.s) : (placeOf(to, c.s) ?? c.mine.people[to]?.home), { now } = c.s.slices.time;
  const way = from && goal && facts.length > 0 ? c.ask.land.travel(from, goal, 'rider', now, c.s) : null;
  return way ? [due('court', 'arrive.back', now + way.minutes, { to, facts, from: by })] : [];
}
/** Talk goes on foot, to every place there is. */
function spread(f: Fact, c: C): Outcome<'court'> {
  const { now } = c.s.slices.time, dues: Outcome<'court'>['dues'] = [];
  for (const p of Object.values(c.s.slices.land.places).sort(byId)) {
    const way = p.id === f.where ? null : c.ask.land.travel(base(f.where!), p.id, 'foot', now, c.s);
    if (way) dues.push(due('court', 'arrive.news', now + way.minutes, p.id, act({ by: f.by ?? c.mine.leader, verb: 'tell', at: p.id, cause: [f.id] })));
  }
  return { ...nothing(c), dues };
}
const STAYS: readonly Aim[] = ['hold', 'guard', 'govern', 'settle', 'open', 'take'];
/** Whoever has done what they were sent for goes home, with everybody who went along. A band stays where it is, and so does its captain. */
function homeward(f: Fact, c: C): Act[] {
  const here = placeOf(f.by!, c.s), say = f.act?.say;
  if (!here || !say || STAYS.includes(say.aim)) return [];
  const leads = (p: PersonId): boolean => say.means.bands.some((b) => c.s.slices.war.bands[b]?.captain === p);
  // A newer order waits for them, and after that they see to their own way home.
  const sentOn = (p: PersonId): boolean => (c.s.slices.time.bodies[p]?.then ?? []).some((x) => (x.cause ?? []).some((id) => c.s.facts[id]?.kind === 'order.given' && !f.cause.includes(id)));
  return [f.by!, ...say.means.people].filter((p) => p !== c.mine.leader && !leads(p) && !sentOn(p) && alive(p, c.s) && placeOf(p, c.s) === here && base(c.mine.people[p]!.home) !== here)
    .map((p) => act({ by: p, verb: 'go', venue: 'road', at: base(c.mine.people[p]!.home), cause: [f.id] }));
}
const justHeard = (who: PersonId, c: C): FactId[] => (c.mine.heard[who] ?? []).filter((h) => h.at === c.s.slices.time.now && h.how === 'told').map((h) => h.fact).slice(-5);

/** What Court itself has to remember of a fact. */
function record(f: Fact, c: C): void {
  if (f.kind === 'person.died') for (const who of f.who) {
    const p = c.mine.people[who];
    if (!p) continue;
    p.dead = f.at;
    c.mine.seats = c.mine.seats.map((x) => (x === who ? null : x));
    for (const post of Object.values(c.mine.posts)) if (post.who === who) post.who = null;
    if (who !== c.mine.leader) delete c.mine.heard[who];
  }
  if (f.kind === 'vow.made' && f.act && !c.mine.vows[f.data.vow])
    c.mine.vows[f.data.vow] = { id: f.data.vow, kind: f.act.verb === 'swear' ? 'oath' : 'promise', by: f.act.by, to: f.act.to, words: f.act, heard: f.act.before, due: null, state: 'open' };
  if (f.kind === 'post.given' && !c.mine.posts[f.data.post]) {
    const id = f.data.post, at = f.where ?? 'l:nowhere', who = f.who[0] ?? null;
    c.mine.posts[id] = { id, of: (f.by && under(f.by, c.s)) ?? 'w:you', at: [at], job: id.slice(2, id.includes('@') ? id.indexOf('@') : undefined), who, since: f.at, givenBy: f.by, handedOver: f.data.faceToFace ? f.at : null, unpaid: 0 };
  }
  if (['set-out', 'came', 'person.died', 'person.taken'].includes(f.kind)) doorIs(c);
}
/** The door is never empty: while the doorkeeper is out, whoever has lived there longest keeps it. */
function doorIs(c: C): void {
  const home = c.mine.people[c.mine.leader] && seatOf(c.mine.leader, c.s), named = Object.values(c.mine.posts).find((p) => p.job === 'doorkeeper' && p.of === 'w:you')?.who;
  const inside = Object.values(c.mine.people).filter((p) => p.id !== c.mine.leader && p.home === home && p.dead === null && placeOf(p.id, c.s) === base(home ?? 'l:')).map((p) => p.id);
  c.mine.doorkeeper = named && inside.includes(named) ? named : (inside[0] ?? null);
}

function done(a: Act, c: C): Outcome<'court'> { return { ...nothing(c), facts: [{ ...plain(a, c), kind: 'order.done', data: { aim: a.say!.aim } }] }; }
/** Whoever looks round a place hears what the people there have heard. */
function learnt(a: Act, c: C): Outcome<'court'> {
  const here = base(a.at), others = present(here, c.s).filter((p) => p !== a.by), ids = (c.s.about[here] ?? []).filter((id) => others.some((p) => knows(p, id, c)) && !knows(a.by, id, c)).slice(-5);
  return { ...done(a, c), told: tell(c, [a.by], ids, others[0] ?? null).told };
}
/** Whether what was sworn has come to pass since. */
function kept(g: Goal, id: VowId, s: S): boolean {
  const v = s.slices.court.vows[id]!, since = madeBy(id, s)[0], from = since ? (s.facts[since]?.at ?? 0) : 0;
  const lately = (s.about[g.who] ?? []).map((x) => s.facts[x]).filter((f): f is Fact => f !== undefined && f.at >= from);
  if (g.that === 'comes') return placeOf(g.who as PersonId, s) === g.what || lately.some((f) => f.kind === 'came' && f.by === g.who && f.where === g.what);
  if (g.that === 'gets' && g.what?.startsWith('s:')) return (s.about[v.by] ?? []).some((x) => { const f = s.facts[x]; return f !== undefined && f.at >= from && f.kind === 'shared' && f.who.some((w) => w === g.who || v.to.includes(w)); });
  return true;
}

/** How many people were made before this one. Nobody is ever taken out of the list, so it has to be counted again only for somebody new. */
const lines = new WeakMap<object, Map<string, number>>();
function placeInLine(who: PersonId, s: S): number {
  const { people } = s.slices.court;
  let line = lines.get(people);
  if (!line?.has(who)) lines.set(people, (line = new Map(Object.keys(people).map((id, i) => [id, i]))));
  return line.get(who)!;
}
function face(who: PersonId, by: PersonId, venue: Venue, s: S): Face {
  const p = s.slices.court.people[who];
  if (!p) return { id: who, name: who, they: 'she', seed: 0, age: 30, people: 'n:river', bearing: { pose: 'still', at: null, tired: 0, hands: null }, wears: [] };
  const i = placeInLine(who, s), end = p.dead ?? s.slices.time.now;
  // Fourteen heads: people who were made one after the other never look alike.
  return {
    id: who, name: p.name, they: p.sex === 'f' ? 'she' : 'he', seed: 14 * (3 * i + 100) + (i % 14),
    age: Math.floor((end - p.born) / YEAR), people: p.people, bearing: { pose: 'still', at: null, tired: 0, hands: null, ...(who === by ? {} : { habit: venue === 'hall' ? 'upright' as const : 'good-seat' as const }) }, wears: [],
  };
}

// ------------------------------------------------------------------ what can be said now

function can(who: PersonId, c: C): Form[] {
  const s = c.s, { now } = s.slices.time, here = placeOf(who, s), me = who === c.mine.leader, own = powerOf(who, s);
  if (s.slices.chronicle.end && me) return [];
  if (here === null || (!me && !own)) return [];
  const answers = me ? questions(c).flatMap((q) => [q.yes, q.no]) : [];
  const talk = me ? s.slices.affairs.meeting : null, spot = talk?.at ?? here, room = present(here, s).filter((p) => p !== who);
  const near = talk ? talk.who : room, mine = near.filter((p) => under(p, s) === own?.id), strangers = near.filter((p) => !mine.includes(p));
  const venue: Venue = talk?.venue ?? 'table', others = (to: PersonId[]): PersonId[] => (talk ? talk.who.filter((p) => !to.includes(p)) : []);
  const places = Object.values(s.slices.land.places).sort(byId), facts = (c.mine.heard[who] ?? []).slice(-8).map((h) => h.fact);
  const about: Ref[] = [...places.map((p) => p.id), ...(Object.keys(s.slices.affairs.spots) as PlaceId[]).filter((x) => x.includes('/') && base(x) === here).sort()];
  const heads = holders(s), people = Object.values(c.mine.people).filter((p) => p.dead === null && p.id !== who && (heads.has(p.id) || p.home === here)).map((p) => p.id);
  const stock = (own && s.slices.land.places[own.seat]?.stock) ?? { grain: 0, silver: 0, hands: 0 };
  const bands = Object.values(s.slices.war.bands).filter((b) => b.of === own?.id && typeof b.at === 'string' && base(b.at) === here).sort(byId).map((b) => b.id);
  const means = { stock: { grain: stock.grain, silver: stock.silver, hands: Math.min(40, stock.hands) }, bands, people: mine };
  const goals = { sign: places.slice(0, 3).map((p) => goal('comes', who, p.id)), why: [...facts.slice(-3), goal('holds', own?.id ?? who, here)] };
  const parts: Form['parts'] = ['aim', 'about', 'by', 'means', 'doNot', 'ifThen', 'tellMe', 'why'];
  const list: Form[] = [], add = (f: Form): void => { if (f.to.length > 0) list.push(f); };
  const gives = (to: PersonId[]): Goal[] => [...to.flatMap((p) => [goal('gets', p, 's:grain', Math.max(1, stock.grain)), goal('gets', p, 's:silver', Math.max(1, stock.silver))]), ...places.slice(0, 6).map((p) => goal('comes', who, p.id)), goal('holds', own?.id ?? who, here)];

  add(form({ verb: 'order', at: spot, venue, to: mine, about: [...about, ...people, 's:grain', 's:silver'], aims: [...ALL_AIMS], parts, means, goals, nots: [{ aim: 'burn', about: null }, { aim: 'promise', about: null }, { aim: 'cross', about: null }], seenBy: others(mine) }));
  // Somebody can be sent to give a right to a quarter of the camp, or to take one back.
  const plainly: Form['parts'] = ['about', 'by', 'means', 'why'], lands = { at: spot, venue, to: mine, goals, seenBy: others(mine) };
  for (const { of, rights } of wanting(here, s.slices.land)) {
    const has = (of.rights ?? []).map((x) => x.what), what = { stock: {}, bands: [], people: [] };
    if (rights.length > 0) add(form({ ...lands, verb: 'order', about: [of.id], aims: ['grant'], parts: plainly, means: { ...what, rights } }));
    if (has.length > 0) add(form({ ...lands, verb: 'order', about: [of.id], aims: ['collect'], parts: plainly, means: { ...what, rights: has } }));
  }
  add(form({ verb: 'ask', at: spot, venue, to: near, about: [...about, ...people, ...facts], seenBy: others(near) }));
  add(form({ verb: 'tell', at: spot, venue, to: near, about: facts, goals: { claim: [goal('holds', own?.id ?? who, here), goal('comes', who, here)] } }));
  add(form({ verb: 'promise', at: spot, venue, to: near, aims: ['promise'], parts: ['by'], goals: { give: gives(near) } }));
  add(form({ verb: 'name', at: spot, venue, to: near, upTo: 6, about: facts }));
  add(form({ verb: 'show', at: spot, venue, to: mine, upTo: 6, about: [...about], aims: ['take', 'hold', 'build', 'settle'], parts: ['aim', 'about', 'means'], means }));
  if (talk) add(form({ verb: 'offer', at: spot, venue, to: strangers, about: [here], goals: { give: gives(strangers), want: strangers.map((p) => goal('stays', p, null)) } }));
  if (talk) add(form({ verb: 'refuse', at: spot, venue, to: near }));
  if (!me) return [...list, ...letters()];
  add(form({ verb: 'swear', at: spot, venue: talk ? venue : 'hall', to: near, seenBy: talk ? [] : room, aims: ['promise'], parts: ['by'], goals: { give: gives(near) } }));
  add(form({ verb: 'judge', at: spot, venue: talk ? venue : 'hall', to: mine, seenBy: talk ? [] : room, about: facts }));
  if (talk) return [...list, ...answers];
  const posts = Object.values(c.mine.posts).filter((p) => p.of === own?.id).sort(byId), free = posts.filter((p) => p.who === null).map((p) => p.id);
  if (free.length > 0) add(form({ verb: 'appoint', at: here, venue, to: mine.filter((p) => !posts.some((x) => x.who === p)), about: free }));
  for (const p of posts) if (p.who && mine.includes(p.who)) add(form({ verb: 'dismiss', at: here, venue, to: [p.who], about: [p.id] }));
  if (here === own?.seat) add(form({ verb: 'seat', at: here, venue, to: mine, about: [1, 2, 3, 4, 5, 6, 7].map((n): PostId => `j:seat-${n}`) }));
  return [...list, ...letters(), ...answers];

  /** Letters to those who hold something elsewhere. Without a rider at home none can go. */
  function letters(): Form[] {
    const far = places.filter((p) => p.holder && p.holder !== who && placeOf(p.holder, s) !== here).map((p) => p.holder!), to = [...new Set(far)];
    // Those of your own house who are out somewhere can be told to come back.
    const house = Object.values(c.mine.people).filter((p) => p.dead === null && p.id !== who && p.home === own?.seat && placeOf(p.id, s) !== here).map((p) => p.id).sort();
    const ours = to.filter((p) => under(p, s) === own?.id), theirs = to.filter((p) => !ours.includes(p));
    const out = (c.mine.riders[who] ?? []).filter((x) => x > now), home = Math.min(...out);
    const arrives = (list: PersonId[]): NonNullable<Form['arrives']> => Object.fromEntries(list.flatMap((p) => {
      const way = c.ask.land.travel(here!, placeOf(p, s) ?? c.mine.people[p]!.home, 'rider', now, s);
      return way ? [[p, { value: now + way.minutes, saidBy: null, asOf: now, how: 'guessed' as const }]] : [];
    }));
    const shut = out.length >= RIDERS ? { blocked: { who: null, key: 'blocked.no-rider', fact: null, at: home, text: c.ask.voice.text({ at: home, who: null, key: 'blocked.no-rider', slots: {}, fact: null, because: null }, s) } } : {};
    const letter = (verb: Form['verb'], list: PersonId[], more: Partial<Form>): Form[] => (list.length > 0 ? [form({ verb, at: here!, venue: 'letter', to: list, arrives: arrives(list), ...more, ...shut })] : []);
    return [
      ...letter('order', [...new Set([...ours, ...house])], { about: [...about, 's:grain', 's:silver'], aims: ['hold', 'guard', 'build', 'send-word', 'come-back', 'decide-yourself'], parts, means: { stock: {}, bands: [], people: [] }, goals }),
      ...letter('ask', to, { about }),
      ...letter('tell', to, { goals: { claim: [goal('holds', own?.id ?? who, here!)] } }),
      ...letter('offer', theirs, { goals: { give: gives(theirs), want: theirs.map((p) => goal('stays', p, null)) } }),
      ...letter('promise', to, { aims: ['promise'], parts: ['by'], goals: { give: gives(to) } }),
      ...letter('threaten', theirs, { aims: ['promise'], parts: ['by'], goals: { give: theirs.map((p) => goal('loses', p, c.mine.people[p]!.home)) } }),
    ];
  }
}
