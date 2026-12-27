/**
 * War: a band takes the road when its captain sets out. And one breath of a battle, with a captain near breaking. The leaders' acts end just
 * before the breath they belong to, so War keeps them in the field until then, with whoever is on the way and which parts went in the last breath.
 */
import type { Act, Ctx, Emits, Field, FieldPart, Move, NewFact, Outcome, Part, Sentence, State, System } from '@holds/contracts';

/** Asked of Keel as an optional line in `Field`. */
interface Between { acts: Act[]; coming: { side: 0 | 1; act: Act }[]; gone: [Part[], Part[]] }
type Fought = Field & { between?: Between };

const nothing = (c: Ctx<'war'>): Outcome<'war'> => ({ mine: c.mine, facts: [], dues: [], acts: [] });
const FRONTS: readonly (readonly [Part, Part])[] = [['left', 'right'], ['middle', 'middle'], ['right', 'left']];
const EVERY_GAP: Sentence['left'] = ['about', 'at', 'by', 'means', 'doNot', 'ifThen', 'tellMe', 'why'];

/** An act in the field waits for its breath. */
function keep(a: Act, c: Ctx<'war'>): Outcome<'war'> {
  const field: Fought | null = c.mine.field;
  if (field) field.between = { coming: [], gone: [[], []], ...field.between, acts: [...(field.between?.acts ?? []), a] };
  return nothing(c);
}
const sideOf = (c: Ctx<'war'>, field: Field, who: Act['by']): 0 | 1 => (c.s.slices.rivals.powers[field.sides[1]]?.head === who ? 1 : 0);

export const war: System<'war'> = {
  owns: 'war',
  begin: (_setup, c) => nothing(c),
  due: (d, c) => (d.what === 'field.breath' && c.mine.field ? breath(c, c.mine.field) : nothing(c)),
  /** `set-out` puts the bands on the road, `came` takes them off it. */
  hear(f, c) {
    const bands = f.act?.say?.means.bands ?? [];
    if (bands.length === 0 || !f.where) return nothing(c);
    const facts: NewFact<Emits['war']>[] = [];
    for (const id of bands) {
      const band = c.mine.bands[id];
      if (!band) continue;
      const common = { at: f.at, where: f.where, by: band.captain, who: [], act: null, data: { band: id }, charges: [], cause: [f.id], seenBy: f.seenBy };
      if (f.kind === 'set-out') {
        const way = c.ask.land.travel(f.where, f.data.to, 'foot', f.at, c.s);
        if (!way) continue;
        band.at = { road: [f.where, way.via[0] ?? f.data.to], left: f.at, due: f.data.due };
        facts.push({ ...common, kind: 'band.left' });
      } else if (f.kind === 'came') {
        band.at = f.where;
        facts.push({ ...common, kind: 'band.arrived' });
      }
    }
    return { ...nothing(c), facts };
  },
  act: { call: (_a, c) => nothing(c), loose: keep },
  aim: { take: (_a, c) => nothing(c), burn: (_a, c) => nothing(c) },
};

/** At nerve 2 or less a captain stops following the sentence. Mind is asked with every gap open, and with this field in the State. */
function becomes(c: Ctx<'war'>, field: Field, side: 0 | 1, part: Part): Move {
  const p = field.parts[side][part];
  if (!p.captain || !p.told) return 'hold';
  const s: State = { ...c.s, slices: { ...c.s.slices, war: { ...c.mine, field } } };
  const [first] = c.ask.mind.fill(p.captain, { ...p.told, left: EVERY_GAP }, s).does;
  const opposite = FRONTS.find(([mine]) => mine === part)?.[1];
  if (first?.say?.aim === 'take') return first.say.about === `x:${opposite}` ? 'charge' : 'turn';
  return first?.say?.aim === 'come-back' ? 'give' : 'hold';
}

export function breath(c: Ctx<'war'>, now: Fought): Outcome<'war'> {
  const at = c.s.slices.time.now;
  const next: Fought = { ...now, breath: now.breath + 1, parts: [copy(now.parts[0]), copy(now.parts[1])] };
  const facts: NewFact<Emits['war']>[] = [];
  // Whoever was sent in this breath arrives in the next one.
  const between: Between = { acts: [], coming: (now.between?.acts ?? []).filter((act) => act.verb === 'loose').map((act) => ({ side: sideOf(c, now, act.by), act })), gone: [[], []] };
  for (const { side, act } of now.between?.coming ?? []) if (act.verb === 'loose' && act.about) join(next.parts[side], act.about.slice(2) as Part);
  for (const [mine, theirs] of FRONTS) for (const side of [0, 1] as const) {
    const part = side === 0 ? mine : theirs, other = side === 0 ? theirs : mine;
    const me = next.parts[side][part], foe = next.parts[side === 0 ? 1 : 0][other];
    const move = me.nerve <= 2 ? becomes(c, now, side, part) : 'hold';
    me.memo.moves.push(move);
    me.memo.gone ||= move === 'charge' || move === 'turn' || move === 'press';
    if (move !== 'charge') continue;
    foe.nerve = Math.max(0, foe.nerve - 1);
    if (foe.nerve === 0) { foe.state = 'broken'; between.gone[side === 0 ? 1 : 0].push(other); }
    facts.push({
      kind: 'nerve.lost', at, where: now.at, by: me.captain, who: foe.captain ? [foe.captain] : [], act: null,
      data: { side: side === 0 ? 1 : 0, part: other, by: 1, why: 'charged' }, charges: [], cause: [], seenBy: foe.captain ? [foe.captain] : [],
    });
  }
  next.between = between;
  c.mine.field = next;
  return { ...nothing(c), facts, acts: theirAct(c, now), dues: [{ at: at + 30, to: 'war', what: 'field.breath', data: null }] };
}
/** The reserve goes in where somebody still stands. */
function join(side: Field['parts'][0], part: Part): void {
  side[part].men += side.reserve.men;
  side[part].bands.push(...side.reserve.bands);
  side.reserve = { ...side.reserve, bands: [], men: 0, state: 'spent' };
}
/** Their leader follows the same rules, and chooses from what he can see and do. */
function theirAct(c: Ctx<'war'>, field: Field): Act[] {
  const head = c.s.slices.rivals.powers[field.sides[1]]?.head;
  const form = head && c.view(head).can.find((f) => f.verb === 'loose' && !f.blocked);
  if (!head || !form) return [];
  const about = form.about[0] ?? null;
  return [{ by: head, verb: 'loose', to: [], venue: form.venue, at: form.at, before: form.seenBy, about, say: null, give: [], want: [], until: null }];
}
const copy = (side: Field['parts'][0]): Field['parts'][0] =>
  ({ left: fresh(side.left), middle: fresh(side.middle), right: fresh(side.right), reserve: fresh(side.reserve) });
const fresh = (p: FieldPart): FieldPart => ({ ...p, bands: [...p.bands], memo: { ...p.memo, moves: [...p.memo.moves] } });
