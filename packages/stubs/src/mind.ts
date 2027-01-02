import type { Act, Because, Decision, Fact, FactId, Fn, Goal, Int, Make, MindApi, PersonId, Reason, ReasonKind, Silence, Slices, Stance } from '@holds/contracts';
import { act, base, DAY, goal, nothing, under, type S } from './common.ts';

/** One code for everybody. */
const MILD = 'SEI-NHCD';
const none = (): Record<Fn, Int> => ({ F: 0, S: 0, E: 0, R: 0, I: 0, T: 0, P: 0, L: 0 });
const because = (kind: ReasonKind, weight: Int = 1, fact: FactId | null = null): Because => [{ kind, weight, fact, fn: null, line: `because.${kind}` } satisfies Reason];
const stranger = (about: PersonId): Stance =>
  ({ about, sentence: { line: 'sentence.none', from: [] }, owes: [], injuries: [], seenDoneToOthers: [], picture: { far: none(), near: none() }, pleased: {} });

const stanceOf = (who: PersonId, about: PersonId, s: S): Stance => s.slices.mind.stances[who]?.find((x) => x.about === about) ?? stranger(about);
const wounds = (x: Stance): Int => x.injuries.filter((y) => y.repairedBy === null).length;
const brings = (g: Goal | undefined, a: Act): boolean => !!g && [...a.give, ...a.want].some((x) => x.that === g.that && x.who === g.who && (g.what === null || x.what === g.what) && !x.not === !g.not);

/** What speaks for it and against it, each once. Whatever a code would make louder or softer is missing here, and so is how it was asked. */
function reasons(who: PersonId, asked: Act, s: S): Reason[] {
  const card = s.slices.mind.cards[who], x = stanceOf(who, asked.by, s), last = x.sentence.from.at(-1) ?? null, out: Reason[] = [];
  if (brings(card?.want, asked) || brings(card?.settlesFor, asked)) out.push(...because('want'));
  if (x.sentence.line.endsWith('.good')) out.push(...because('sentence-good', 1, last));
  if (brings(card?.fear, asked)) out.push(...because('fear', -1));
  if (wounds(x) > 0) out.push(...because('injury', -1, x.injuries.find((y) => y.repairedBy === null)!.fact));
  if (x.sentence.line.endsWith('.bad')) out.push(...because('sentence-bad', -1, last));
  return out;
}
/** Weighs what there is and otherwise does what whoever they belong to says, and asks strangers to be patient. */
function decide(who: PersonId, asked: Act, s: S): Decision {
  const mine = under(who, s), theirs = under(asked.by, s), one = mine !== null && mine === theirs;
  const says = (does: Decision['does'], why: Because, hides: Silence | null = null): Decision => ({ by: who, about: asked, does, asksFor: null, hides, because: why });
  const kept = asked.verb === 'ask' && asked.about ? s.slices.mind.silences[who]?.find((x) => x.about === asked.by && touches(s.facts[x.fact], asked.about!)) : undefined;
  // Rung 2: whoever asks alone is told, and before others they step around it.
  if (kept) return asked.before.length === 0 && asked.venue !== 'letter' ? says('as-you-would', because('order', 1, kept.fact)) : says('stalls', because('fear', -1, kept.fact), kept);
  const all = reasons(who, asked, s), why: Because = [all[0] ?? because('order')[0], ...all.slice(1)], sum = all.reduce((n, r) => n + r.weight, 0), afraid = all.some((r) => r.kind === 'fear');
  if (sum >= 2 && !afraid) return says('as-you-would', why);
  if (sum >= 1) return says('own-way', why);
  if (sum < 0) return says((s.slices.court.people[who]?.courage ?? 2) >= 3 || (s.slices.mind.cards[who]?.elsewhere.length ?? 0) > 0 ? 'refuses' : 'says-yes-does-little', why);
  if (one) return says('usual', because('order'));
  // Between two houses something is given for something, or it takes longer.
  return asked.give.length > 0 ? says('own-way', because('want')) : says('stalls', because('habit'));
}
const touches = (f: Fact | undefined, about: string): boolean => !!f && (f.id === about || f.by === about || f.where === about || f.who.some((x) => x === about));

/** Notices what is done to them, and of what is done to others whatever is not small. It moves their picture and nothing else. */
function look(who: PersonId, f: Fact, was: Stance): Stance {
  const alone = !!f.act && (f.act.venue === 'table' || f.act.venue === 'road') && f.act.before.length === 0, side = alone ? 'near' : 'far', seen = { ...was.picture[side] };
  for (const c of f.charges) {
    if (c.mode === 'asked' || EAR * c.size < (c.on.includes(who) ? 2 : 4)) continue;
    seen[c.fn] = Math.max(-3, Math.min(3, seen[c.fn] + (c.sign || 1) * (c.size === 3 ? 2 : 1)));
  }
  return { ...was, picture: { ...was.picture, [side]: seen } };
}
const EAR = 2;

const BAD: ReadonlySet<string> = new Set(['store.short', 'order.bent', 'raid.done', 'fire', 'field.lost', 'body.ill', 'told-late']);
/** Bad news is kept back out of fear until somebody asks alone, or until it is known anyway. */
function keeps(who: PersonId, f: Fact, mine: Slices['mind'], s: S): void {
  const you = s.slices.court.leader, power = under(you, s);
  if (who === you) {
    for (const id of Object.keys(mine.silences) as PersonId[]) {
      const left = mine.silences[id]!.filter((x) => x.fact !== f.id);
      if (left.length > 0) mine.silences[id] = left; else delete mine.silences[id];
    }
    return;
  }
  if (power === null || under(who, s) !== power || f.by === you || !(BAD.has(f.kind) || f.charges.some((c) => c.harm)) || s.slices.time.now - f.at > 60 * DAY) return;
  if (f.seenBy.includes(you) || s.slices.court.heard[you]?.some((h) => h.fact === f.id) || mine.silences[who]?.some((x) => x.fact === f.id)) return;
  mine.silences[who] = [...(mine.silences[who] ?? []), { fact: f.id, about: you, rung: 2, because: 'fear' } satisfies Silence].slice(-6);
}

/** Everybody is the same mild person: nothing hurts them, nothing delights them, and they do as they are told. */
export const mind: Make<'mind'> = () => {
  const api: MindApi = {
    drawCode: () => MILD,
    drawCircle: (_dice, n) => Array.from({ length: n }, () => MILD),
    makeCard: (who) => ({
      want: goal('stays', who.id, who.home), settlesFor: goal('stays', who.id, null), fear: goal('loses', who.id, who.home), line: goal('dies', who.id, null),
      protects: null, believesWrongly: null, elsewhere: [], ownDate: null, talksTo: [], trusts: [], caresFor: [], watches: [], rolls: { pro: 0, con: 0, silence: 0 },
      goodLeader: 0, cannotRespect: 0,
    }),
    charge: () => [],
    read(who, fact, s) {
      const about = fact.by ?? s.slices.court.leader;
      return {
        who, fact: fact.id, as: 'nothing', stance: fact.by && fact.by !== who ? look(who, fact, stanceOf(who, about, s)) : stanceOf(who, about, s),
        inner: s.slices.mind.inner[who] ?? { load: 0, started: 0, fuel: 1, sore: 0, eased: 0, mood: null }, step: 0, because: because('habit'),
      };
    },
    decide,
    /** Goes there and does it, with whatever was named. */
    fill(who, told, s, answer) {
      const here = s.slices.time.bodies[who]?.at, stands = typeof here === 'string' ? here : (here?.road[1] ?? 'l:nowhere');
      const about = told.about?.startsWith('l:') ? (told.about as `l:${string}`) : null;
      const at = told.at ?? about ?? base(stands), aim = told.aim === 'decide-yourself' ? 'hold' : told.aim;
      const go = act({ by: who, verb: 'go', venue: 'road', at, about: told.about, say: { ...told, aim, at, left: [] }, cause: answer?.about.cause ?? [] });
      return { does: [go], because: answer?.because ?? because('habit') };
    },
    own: (_who, _s, could) => (could?.[0] ? { does: could[0], because: because('want') } : null),
    hold(who, to, ties, burdens, doors, leans, s) {
      const head = s.slices.rivals.powers[to]?.head, hurt = head && wounds(stanceOf(who, head, s)) > 0 ? 2 : 0;
      const margin = ties.reduce((n, t) => n + t.firm, 0) - burdens.length + leans.reduce((n, l) => n + l.weight, 0) - hurt;
      return { who, to, margin, after: 0, ties, burdens, door: doors[0] ?? null, because: because('tie') };
    },
    wake: (_door, news) => ({ wake: true, tellBy: news.at, because: because('habit') }),
    when: (_who, due) => ({ says: due, because: because('habit') }),
    contact: () => 0,
    pace: () => 100,
    room: () => ({ heat: 0, closure: 0, hearing: 0 }),
    fit: () => ({ loadPerSeason: 0, neglects: 'F', frets: 'F', gap: null, says: 0 }),
    bearing: () => ({ pose: 'still', at: null, tired: 0, hands: null }),
    manner: () => ({ fn: 'S', letter: 'N', pull: null, state: 'steady', speaks: { words: [4, 12], directness: 0, asks: 0, reachesFor: ['S'], never: 'F' } }),
    nearestCode: () => null,
  };
  return {
    api,
    system: {
      owns: 'mind',
      begin(_setup, c) {
        for (const p of Object.values(c.s.slices.court.people)) if (p.code !== null && p.dead === null) c.mine.cards[p.id] = c.ask.mind.makeCard(p, c.s, c.dice);
        return nothing(c);
      },
      due: (_d, c) => nothing(c),
      hear(f, c) {
        if (f.kind === 'person.died') for (const who of f.who) { delete c.mine.cards[who]; delete c.mine.silences[who]; }
        return nothing(c);
      },
      news(who, h, c) {
        const f = c.s.facts[h.fact];
        if (!f) return nothing(c);
        keeps(who, f, c.mine, c.s);
        if (!f.by || f.by === who || who === c.s.slices.court.leader || f.charges.length === 0) return nothing(c);
        const all = c.mine.stances[who] ?? [], now = c.ask.mind.read(who, f, c.s).stance;
        c.mine.stances[who] = [...all.filter((x) => x.about !== f.by), now].slice(-12);
        return nothing(c);
      },
    },
  };
};
