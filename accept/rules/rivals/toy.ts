/**
 * Five rulers simple enough to be read in a minute. They show that the stage works and that every proof can be passed, and they are no model for the
 * package: they weigh nothing, look no season ahead, know one custom and break most promises of the plan that no proof asks about.
 */
import type {
  Act, Aim, Ctx, Decision, Fact, FactId, Goal, Int, Make, NewFact, Outcome, Person, PersonId, Power, PowerId, Ref, Sentence,
} from '@holds/contracts';

type C = Ctx<'rivals'>;
type Out = Outcome<'rivals'>;
const DAY = 1440, SEASON = 90 * DAY, NOTICE = 12 * DAY;
const HARM: readonly Aim[] = ['take', 'raid', 'burn'];
const YES: readonly Decision['does'][] = ['as-you-would', 'own-way', 'usual'];
const nothing = (c: C): Out => ({ mine: c.mine, facts: [], dues: [], acts: [] });
const say = (aim: Aim, about: Ref, by: Int): Sentence =>
  ({ aim, about, at: about.startsWith('l:') ? (about as `l:${string}`) : null, by, means: { stock: {}, bands: [], people: [] }, doNot: null, ifThen: null,
    tellMe: 'when-done', why: null, left: [] });
const living = (c: C): Person[] => Object.values(c.s.slices.court.people).filter((p) => p.dead === null);
const at = (c: C, w: Power): { at: Int; where: Power['seat']; by: null; act: null; charges: never[]; seenBy: PersonId[] } =>
  ({ at: c.s.slices.time.now, where: w.seat, by: null, act: null, charges: [], seenBy: living(c).filter((p) => p.home === w.seat).map((p) => p.id) });
/** The newest thing somebody has heard about something, or about anything at all. */
const heard = (c: C, who: PersonId, about?: Ref): FactId[] =>
  (c.s.slices.court.heard[who] ?? []).filter((h) => !about || c.s.about[about]?.includes(h.fact)).slice(-1).map((h) => h.fact);
const cause = (c: C, who: PersonId, about: Ref): FactId[] => { const f = heard(c, who, about); return f.length > 0 ? f : heard(c, who); };

export const toy: Make<'rivals'> = () => ({
  system: {
    owns: 'rivals',
    begin(setup, c, cast) {
      const heads = cast.filter((x) => x.as === 'head' && x.of), out: Out = { ...nothing(c), cast: [] };
      c.mine.level = setup.rivals;
      c.mine.moods = {};
      heads.sort((a, b) => Number(b.of === 'w:you') - Number(a.of === 'w:you')).forEach((x, i) => {
        const id = x.of!, council = id === 'w:you' ? [] : [1, 2, 3].map((n): PersonId => `p:council-${id.slice(2)}-${n}`);
        c.mine.powers[id] = { id, name: id.slice(2), head: x.id, seat: x.at, council, heir: null, under: x.under ?? null, custom: 'custom.eldest',
          sewn: { thread: i, mark: i } };
        c.mine.beliefs[id] = [];
        c.mine.plans[id] = [];
        out.cast!.push(...council.map((who, n) => ({ id: who, as: 'council' as const, at: x.at, people: x.people, of: id, job: ['judge', 'steward', 'envoy'][n]! })));
        if (id === 'w:you') return;
        c.mine.moods![id] = { head: x.id, turns: [], overruled: null, scouted: null, begun: null };
        out.dues.push({ at: (3 + 9 * i) * DAY + 600, to: 'rivals', what: 'turn', data: id });
      });
      return out;
    },
    due(d, c) {
      if (d.what === 'turn') {
        const o = early(c, d.data as PowerId) ? nothing(c) : think(c, d.data as PowerId);
        o.dues.push({ ...d, at: d.at + (c.s.slices.chronicle.end ? 4 : 1) * SEASON });
        return o;
      }
      const { of, plan, want, dead } = d.data as unknown as { of: PowerId; plan?: Sentence; want?: Ref; dead?: PersonId }, w = c.mine.powers[of];
      if (d.what === 'strike' && w?.head && plan && JSON.stringify(c.mine.plans[of]?.[0]) === JSON.stringify(plan)) {
        c.mine.plans[of] = [];
        const act = order(c, w.head, `p:captain-${of.slice(2)}`, plan);
        return { ...nothing(c), acts: act ? [act] : [] };
      }
      if (d.what === 'league' && w?.head && want) {
        const others = Object.values(c.mine.powers).filter((x) => x.head && x.id !== of && x.id !== 'w:you' && x.id !== d.act!.about);
        const join = others.filter((x) => YES.includes(c.ask.mind.decide(x.head!, { ...d.act!, by: w.head!, to: [x.head!] }, c.s).does)),
          until = c.s.slices.time.now + 300 * DAY;
        if (join.length === 0) return nothing(c);
        const made: NewFact<'league.made'> = { ...at(c, w), kind: 'league.made', by: w.head, who: join.map((x) => x.head!), act: { ...d.act!, by: w.head },
          cause: d.act!.cause ?? [], data: { against: d.act!.about as PowerId, vows: [], leads: w.head, until } };
        return { ...nothing(c), facts: [made] };
      }
      if (d.what === 'league.date') {
        const f = c.s.facts[d.data as FactId];
        return f?.kind === 'league.made' && !over(c, f.id) ? ends(c, f, 'date', [f.id]) : nothing(c);
      }
      if (d.what === 'funeral' && w && dead) {
        const kin = c.s.slices.court.people[dead]?.kin ?? [];
        const children = living(c).filter((p) => kin.some((k) => k.as === 'child' && k.who === p.id)).sort((a, b) => a.born - b.born);
        const [heir, other] = children, died = c.s.about[dead]!.filter((id) => c.s.facts[id]?.kind === 'person.died').slice(-1), out = nothing(c);
        if (!heir) return out;
        w.head = heir.id;
        c.mine.moods![of] = { head: heir.id, turns: [], overruled: null, scouted: null, begun: null };
        out.facts.push({ ...at(c, w), kind: 'ruler.named', who: [heir.id], cause: died, data: { of, after: dead, custom: w.custom } });
        const second = Object.values(c.s.slices.land.places).find((p) => p.answersTo === of && p.id !== w.seat);
        if (other && second && c.dice.chance(400, 'claim', of, dead)) {
          const as: PowerId = `w:${other.id.slice(2)}`;
          c.mine.powers[as] = { ...w, id: as, name: other.name, head: other.id, seat: second.id, council: [], heir: null, claims: of, sewn: { thread: 9, mark: 9 } };
          c.mine.plans[as] = c.mine.beliefs[as] = [];
          out.facts.push({ ...at(c, w), kind: 'claim.made', by: other.id, who: [heir.id], cause: died, data: { of, as } });
        }
        return out;
      }
      return nothing(c);
    },
    hear(f, c) {
      const out = nothing(c), add = (o: Out): void => { out.facts.push(...o.facts); out.acts.push(...o.acts); };
      if (f.kind === 'league.made') out.dues.push({ at: f.data.until, to: 'rivals', what: 'league.date', data: f.id });
      if (f.kind === 'person.died') for (const w of Object.values(c.mine.powers)) if (w.head && w.id !== 'w:you' && f.who.includes(w.head)) {
        out.dues.push({ at: f.at + 10 * DAY, to: 'rivals', what: 'funeral', data: { of: w.id, dead: w.head } });
        w.head = null;
        c.mine.plans[w.id] = [];
      }
      if (f.kind === 'person.died') for (const w of Object.values(c.mine.powers)) w.council = w.council.filter((p) => !f.who.includes(p));
      if (f.kind === 'person.died') for (const x of Object.values(c.s.facts)) {
        if (x?.kind === 'league.made' && f.who.includes(x.data.leads) && !over(c, x.id)) add(ends(c, x, 'leader-gone', [f.id]));
      }
      const from = f.kind === 'place.joined' && f.data.from ? c.mine.powers[f.data.from] : null;
      if (from?.head && from.id !== 'w:you' && !Object.values(c.s.slices.land.places).some((p) => p.answersTo === from.id)) {
        const to = Object.values(c.mine.powers).find((w) => w.head && w.id !== from.id && w.id !== f.data!['to' as never]);
        if (to) out.acts.push({ by: from.head, verb: 'go', to: [], venue: 'road', at: to.seat, before: [], about: null, say: null, give: [], want: [], until: null,
          cause: [f.id] });
        from.head = null;
      }
      return out;
    },
    /** An attack, a loss or a death makes a ruler sit down the same day, unless they did so within twenty. */
    news(who, h, c) {
      const f = c.s.facts[h.fact], w = Object.values(c.mine.powers).find((x) => x.head === who && x.id !== 'w:you'),
        from = ['raid.done', 'field.lost', 'person.died', 'place.left'];
      return w && f && f.at >= 0 && from.includes(f.kind) && !early(c, w.id) ? think(c, w.id) : nothing(c);
    },
    /** Whoever has not heard of a new ruler still names the old one. */
    see: (who, c) => ({ powers: Object.values(c.mine.powers).filter((w) => w.head).map((w) => {
      const names = (c.s.about[w.id] ?? []).map((id) => c.s.facts[id]).filter((f): f is Fact & { kind: 'ruler.named' } => f?.kind === 'ruler.named');
      const unheard = names.find((f) => f.data.of === w.id && !c.ask.court.knows(who, f.id, c.s));
      return { id: w.id, name: w.name, head: unheard?.data.after ?? w.head, thread: w.sewn?.thread ?? 0, mark: `mark.${w.sewn?.mark ?? 0}` };
    }) }),
  },
});

/** Their last turn is less than twenty days ago. */
const early = (c: C, w: PowerId): boolean => (c.mine.moods?.[w]?.turns.at(-1) ?? -Infinity) > c.s.slices.time.now - 20 * DAY;
const over = (c: C, league: FactId): boolean => Object.values(c.s.facts).some((f) => f?.kind === 'league.ended' && f.data.league === league);
function ends(c: C, league: Fact & { kind: 'league.made' }, how: 'date' | 'leader-gone', why: FactId[]): Out {
  const w = Object.values(c.mine.powers).find((x) => x.id === 'w:kettle')!;
  return { ...nothing(c), facts: [{ ...at(c, w), where: league.where, kind: 'league.ended', who: league.who, cause: why, data: { league: league.id, how } }] };
}
/** The act that a form covers, or nothing. */
function order(c: C, by: PersonId, to: PersonId, plan: Sentence, verb: 'order' | 'show' = 'order'): Act | null {
  const f = c.view(by).can.find((x) => x.verb === verb && !x.blocked && x.venue !== 'letter' && x.to.includes(to) && x.aims.includes(plan.aim) && plan.about !== null
    && x.about.includes(plan.about));
  return f ? { by, verb, to: [to], venue: f.venue, at: f.at, before: f.seenBy, about: plan.about, say: plan, give: [], want: [], until: null,
    cause: cause(c, by, plan.about!) } : null;
}

function think(c: C, id: PowerId): Out {
  const w = c.mine.powers[id], me = w?.head, out = nothing(c), { now } = c.s.slices.time;
  if (!w || !me || !c.s.slices.court.people[me]) return out;
  const v = c.view(me), old = c.mine.beliefs[id] ?? [], mood = c.mine.moods?.[id];
  mood?.turns.push(now);
  if (mood) mood.turns = mood.turns.filter((t) => t > now - 360 * DAY);
  c.mine.beliefs[id] = v.places.map((p) => {
    const was = old.find((b) => b.place === p.id), holder = p.holder?.how === 'guessed' ? (was?.holder ?? null) : (p.holder?.value ?? null),
      men = v.bands.find((b) => b.at.value === p.id && b.men.how !== 'guessed');
    return { place: p.id, holder, voice: p.voice?.value ?? null, ties: holder && p.whose.value ? c.ask.land.ties(holder, p.whose.value, c.s, me) : [], burdens: 0,
      men: men?.men.value ?? was?.men ?? 0, asOf: p.holder?.asOf ?? p.whose.asOf, from: p.holder?.saidBy ?? null };
  });
  const want: Goal | undefined = c.s.slices.mind.cards[me]?.want, place = v.places.find((p) => p.id === want?.what);
  if (!place || (c.mine.plans[id] ?? []).some((p) => HARM.includes(p.aim) || p.aim === 'bring')) return out;
  const mine = v.bands.find((b) => b.whose === id)?.men.value ?? 0;
  const strong = v.bands.filter((b) => b.whose !== id && b.men.value > 3 * mine).sort((a, b) => b.men.value - a.men.value)[0];
  const sign = (line: string): NewFact<'sign'> => ({ ...at(c, w), kind: 'sign', who: [], cause: cause(c, me, place.id), data: { line } });
  const content = place.whose.value === id;
  if (strong && !content && !Object.values(c.s.facts).some((f) => f?.kind === 'league.made')) {
    const plan = say('bring', strong.whose, now + SEASON);
    const words: Act = { by: me, verb: 'offer', to: [], venue: 'letter', at: w.seat, before: [], about: strong.whose,
      say: { ...plan, aim: 'take', about: place.id, at: place.id }, give: [], want: [], until: null, cause: cause(c, me, place.id) };
    c.mine.plans[id] = [plan];
    return { ...out, facts: [sign('sign.envoys')], dues: [{ at: now + NOTICE, to: 'rivals', what: 'league', data: { of: id, want: place.id }, act: words }] };
  }
  const captain: PersonId = `p:captain-${id.slice(2)}`, holder = place.holder?.value;
  // Whoever has what they wanted looks after their own house.
  const ways: { plan: Sentence; who: PersonId | undefined }[] = content ? [{ plan: say('build', w.seat, now + SEASON), who: w.council.at(-1) }]
    : [{ plan: say('take', place.id, now + SEASON), who: captain }, ...(holder ? [{ plan: say('win-over', holder, now + SEASON), who: w.council.at(-1) }] : [])];
  for (const { plan, who } of ways.sort((a, b) => likes(c, me, b.plan) - likes(c, me, a.plan))) {
    if (!who || likes(c, me, plan) < 0) continue;
    const does = order(c, me, who, plan), shown = (p: PersonId): Act => ({ ...does!, verb: 'show', to: [p] });
    if (!does || !YES.includes(c.ask.mind.decide(who, does, c.s).does)) continue;
    if (2 * w.council.filter((p) => !YES.includes(c.ask.mind.decide(p, shown(p), c.s).does)).length >= w.council.length) continue;
    c.mine.plans[id] = [plan];
    if (!HARM.includes(plan.aim)) return { ...out, acts: [does] };
    return { ...out, facts: [sign('sign.hay')], dues: [{ at: now + NOTICE, to: 'rivals', what: 'strike', data: { of: id, plan } as never }] };
  }
  return out;
}
/** What the ruler themselves makes of a plan, from -1 to 1. */
function likes(c: C, me: PersonId, plan: Sentence): Int {
  const { does } = c.ask.mind.decide(me, { by: me, verb: 'order', to: [me], venue: 'table', at: c.mine.powers['w:you']!.seat, before: [], about: plan.about, say: plan,
    give: [], want: [], until: null }, c.s);
  return does === 'as-you-would' ? 1 : YES.includes(does) ? 0 : -1;
}
