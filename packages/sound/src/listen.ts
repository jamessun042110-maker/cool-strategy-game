/**
 * From what the player sees to what can be heard. It is given one View after another, compares each with the one before it, and says
 * who comes in, what thread and shears do, and what the moment asks of the music. It knows nothing that is not in a View, so a sound
 * can never tell the player something that the page does not show.
 */
import type { Face, KnownPlace, Minute, PersonId, View } from '@holds/contracts';
import { hand, hash, pick } from './chance.ts';
import { LOUD, type Making, type Sounding } from './making.ts';
import { SEATS } from './parts.ts';
import { BEAT, type Look, type Mood } from './score.ts';
import { THINGS, THING_NAMES, materialOf, type Thing } from './things.ts';
import { db } from './tone.ts';

/** What has to outlive the page. */
export interface Kept {
  reign: string;
  /** What everybody brings along who ever sat at the table, and on which stool that was the last time. */
  brings: Record<PersonId, Thing>;
  sat: Record<PersonId, number>;
  /** The day on which somebody was heard to be gone, and HEARD when their notes have come back too. */
  gone: Record<PersonId, Minute>;
  /** Gone, but the words about it are not over yet: with the stool on which their part still plays, or -1. */
  going: Record<PersonId, number>;
  /** Out of service, but still on their stool. */
  out: PersonId[];
  /** The thirty years after: since when, and whose parts there were. */
  after: { from: Minute; seats: (PersonId | null)[] } | null;
}
export interface Heard {
  /** Null on the title. A new key begins a new piece. */
  piece: { key: string; look: Look } | null;
  mood: Mood;
  /** `at` counts in seconds from now. Things and music have a slider each, and the strokes of a muster are music. */
  things: Sounding[];
  strokes: Sounding[];
  /** The table has changed. */
  wake: 'coming' | 'going' | null;
  /** Whose notes return once, a year after their stool fell empty, and which stool it was. */
  remember: { who: PersonId; seat: number }[];
  /** The map has been put away. What the needle has not begun yet is not heard any more. */
  rest: boolean;
  /** Whoever comes in is heard first and seen afterwards: after so many seconds. */
  waits: Record<PersonId, number>;
}

const YEAR = 518400, HEARD = -1;
/** An arrival is over after so many seconds, latch and all, and the next person comes in so much later. When a crowd comes, three are heard. */
const COMES = 1, NEXT = 0.8, CROWD = 3;
/** Whoever would have to wait longer than this for a quiet moment comes in unheard. */
const PATIENCE = 1.6;
/** The same numbers as in packages/cloth/src/change.ts, so that eye and ear agree. */
const PULL = { town: 0.9, next: 0.6, wave: 5.5, tail: 1.35 } as const;
/** There is one door, and it is a little to the right. */
const DOOR = 0.28;

export interface Listener {
  /**
   * `running`: time runs, a View for each day. `clock`: seconds, for what may not sound on top of another. `open`: the map lies open, and
   * nobody's words are unread. Whoever knows it says so, and the same View may then come a second time. Otherwise it is read from the View.
   */
  next(view: View | null, running: boolean, clock: number, open?: boolean): Heard;
  kept(): Kept;
}

export function listener(before?: unknown): Listener {
  let kept = whole(before), last: View | null = null, cloth: View | null = null, lay = false, door = 0, needle = 0, sewn = 0, pull = 0, hem = 0;

  function next(v: View | null, running: boolean, clock: number, open = v?.scene.kind === 'map' && v.woken === null && v.pause === null): Heard {
    const heard: Heard = { piece: null, mood: { seats: [], how: 'still' }, things: [], strokes: [], wake: null, remember: [], rest: false, waits: {} };
    if (v === null) { last = cloth = null; lay = false; return heard; }
    // An older copy, or another reign: nobody comes in and nothing is torn, it is simply so.
    const was = last !== null && v.now >= last.now && v.me.id === last.me.id && v.me.seed === last.me.seed ? last : null;
    // Another reign has other people, even if some have the same names.
    const tag = `${v.me.seed}/${v.look.root}`;
    if (tag !== kept.reign) kept = { ...whole(null), reign: tag };
    if (was === null) reopen(v);
    heard.piece = { key: tag, look: { root: 110 + ((((v.look.root - 110) % 38) + 38) % 38), scale: v.look.scale >= 0 && v.look.scale <= 2 ? v.look.scale : 0 } };
    deal(v, was);
    // Whoever puts the map away stops the needle. The same View once more does not, because it brings nothing new.
    const years = v.scene.kind === 'end' && v.scene.stage === 'years-after';
    if (!open && !years && (lay || v !== was)) { heard.rest = true; needle = pull = sewn = Math.min(clock, needle); }
    lay = open;
    const quiet = isDark(v) || v.scene.kind === 'field' || v.scene.kind === 'muster';
    if (isDark(v) && !(was && isDark(was))) heard.things.push({ at: 0.4, make: { does: 'hammering', key: `${v.me.seed}/hammering` }, gain: db(LOUD.hammering), pan: DOOR, where: 'door' });
    if (was && !quiet) comeIn(v, was, clock, heard);
    if (was) stools(v, was, open, heard);
    v.table.forEach((f, i) => { if (f) kept.sat[f.id] = i; });
    needles(v, was, open, years, running, clock, heard);
    if (v.scene.kind === 'end') deeds(v, was, heard);
    if (v.scene.kind === 'muster') muster(v, was, heard);
    heard.mood = mood(v, running);
    last = v;
    return heard;
  }

  /** A reign is opened, or days are taken back. What was kept may be from later than this View, and that has not happened yet. */
  function reopen(v: View): void {
    cloth = null;
    hem = v.hem.length;
    const here = new Set(v.table.flatMap((f) => f?.id ?? [])), serves = new Set(v.people.filter((p) => p.at !== null && p.post !== null).map((p) => p.who.id));
    const isSo = (id: string): boolean => !here.has(id as PersonId) && !serves.has(id as PersonId);
    kept.gone = Object.fromEntries(Object.entries(kept.gone).filter(([id, at]) => isSo(id) && at <= v.now));
    kept.going = Object.fromEntries(Object.entries(kept.going).filter(([id]) => isSo(id)));
    kept.out = kept.out.filter((id) => !serves.has(id));
    if (v.scene.kind !== 'end' || v.scene.stage !== 'years-after' || (kept.after && kept.after.from > v.now)) kept.after = null;
  }

  /** Everybody at the table brings something, and no two of them the same material. It is theirs for life, also while they are away. */
  function deal(v: View, was: View | null): void {
    const { brings, gone, reign } = kept, before = new Set(was?.table.flatMap((f) => f?.id ?? []));
    const material = (id: PersonId) => (brings[id] ? materialOf(brings[id]) : null);
    // If two bring the same after all, whoever has sat here longer keeps it.
    const here = v.table.flatMap((f) => f?.id ?? []).sort((a, b) => Number(before.has(b)) - Number(before.has(a)));
    here.forEach((id, i) => {
      if (brings[id] && !here.slice(0, i).some((x) => material(x) === material(id))) return;
      const others = (Object.keys(brings) as PersonId[]).filter((x) => x !== id);
      const without = (who: readonly PersonId[]) => THING_NAMES.filter((t) => !who.some((x) => material(x) === materialOf(t)));
      // Best is what nobody has ever brought, then what only those brought who are gone.
      brings[id] = pick(hand(`${reign}/brings/${id}`), [others, others.filter((x) => !(x in gone) || here.includes(x)), here.filter((x) => x !== id)].map(without).find((free) => free.length > 0) ?? THING_NAMES);
    });
  }

  function comeIn(v: View, was: View, clock: number, heard: Heard): void {
    const before = isDark(was) ? new Map<PersonId, Face>() : inside(was), come = [...inside(v).values()].filter((f) => !before.has(f.id));
    if (come.length === 0) return;
    // No door on a road, nor in the tent of whoever holds you.
    const latch = typeof v.at === 'string' && v.captive === null && !(v.scene.kind === 'meeting' && v.scene.venue === 'road');
    let at = Math.max(0, door - clock);
    if (at > PATIENCE) return;
    for (const f of come.slice(0, CROWD)) {
      const thing = v.table.some((x) => x?.id === f.id) ? kept.brings[f.id] ?? null : null;
      heard.things.push({ at, make: { does: 'arrival', thing, who: { seed: f.seed, they: f.they, age: f.age }, latch, key: `${f.id}/${v.now}` }, gain: db(LOUD.arrival), pan: DOOR, where: 'door' });
      heard.waits[f.id] = at + COMES;
      at += NEXT;
    }
    door = clock + at + COMES - NEXT;
    // The rest of a crowd comes in behind them.
    for (const f of come.slice(CROWD)) heard.waits[f.id] = at + COMES - NEXT;
  }

  /**
   * An empty stool does not yet mean that somebody is gone: they may be on the road. Gone is whoever is nowhere any more (`at` is null), or
   * has lost the post they had and no longer sits here. The shears come after the words, or they would tell the news in place of the
   * person who brings it: while anybody speaks they wait, and so does the part of whoever is gone, if it was still playing.
   */
  function stools(v: View, was: View, open: boolean, heard: Heard): void {
    if (v.scene.kind === 'end') return;
    const { brings, sat, gone, going } = kept, seats = v.table.flatMap((f) => f?.id ?? []), known = new Map(v.people.map((p) => [p.who.id, p])), then = new Map(was.people.map((p) => [p.who.id, p]));
    const all = Object.keys(brings) as PersonId[], served = (id: PersonId): boolean => (then.get(id)?.post ?? null) !== null;
    // Somebody in service of whom nothing is known from one day to the next is dead. Three at once are not. It is another place, where nobody knows them.
    const lost = all.filter((id) => !known.has(id) && !seats.includes(id) && served(id)), out = new Set(kept.out);
    for (const id of all) {
      const p = known.get(id);
      if (p && p.post !== null) out.delete(id);
      else if (p ? served(id) : lost.length < 3 && lost.includes(id)) out.add(id);
      if (!seats.includes(id) && !(id in gone) && !(id in going) && (out.has(id) || (p && p.at === null))) going[id] = was.table.some((f) => f?.id === id) ? sat[id] ?? -1 : -1;
    }
    if (seats.some((id) => id in gone || !(id in sat))) heard.wake = 'coming';
    for (const id of seats) { delete gone[id]; delete going[id]; }
    const cut = Object.keys(going) as PersonId[];
    if (cut.length > 0 && open) {
      const from = Math.max(0.6, ...Object.values(heard.waits).map((s) => s + 0.7));
      cut.slice(0, CROWD).forEach((id, i) => heard.things.push(one({ does: 'cut', key: `${id}/gone` }, from + 1.3 * i, LOUD.cut, 0, 'table')));
      for (const id of cut) { gone[id] = v.now; delete going[id]; out.delete(id); }
      heard.wake = 'going';
    }
    kept.out = [...out];
    for (const id of Object.keys(gone) as PersonId[]) if (gone[id] !== HEARD && v.now - gone[id]! >= YEAR) { heard.remember.push({ who: id, seat: sat[id] ?? -1 }); gone[id] = HEARD; }
  }

  /** While somebody speaks, and wherever there is no map, the needle rests. What has changed meanwhile is heard when the map lies open again. After the reign the days fly by, and the needle goes on when all the parts have fallen silent. */
  function needles(v: View, was: View | null, open: boolean, years: boolean, running: boolean, clock: number, heard: Heard): void {
    if (!open && !years) { if (v.scene.kind === 'end') { cloth = v; hem = v.hem.length; } return; }
    const then = cloth ?? v;
    cloth = v;
    const of = new Map(then.places.map((p) => [p.id, p])), wasOf = (p: KnownPlace) => of.get(p.id)?.whose.value ?? null;
    const torn = v.places.filter((p) => wasOf(p) !== null && wasOf(p) !== p.whose.value).sort((a, b) => a.whose.asOf - b.whose.asOf || (a.id < b.id ? -1 : 1));
    const step = torn.length < 2 ? 0 : Math.min(PULL.next, (PULL.wave - PULL.town * PULL.tail) / (torn.length - 1)), less = torn.length < 2 ? 0 : 10 * Math.log10(step / PULL.next);
    torn.forEach((p, i) => {
      // On days that fly by they come one after the other as well, and what would come too late is only seen.
      const at = Math.max(i * step, pull - clock), pan = panOf(p), key = `${p.id}/${p.whose.asOf}`;
      if (at > i * step + PATIENCE) return;
      pull = clock + at + PULL.next / 2;
      needle = clock + at + PULL.town * PULL.tail + 0.3;
      heard.things.push(one({ does: 'unpick', key }, at, LOUD.unpick + less, pan, 'cloth'));
      // The new thread follows the old one out.
      if (p.whose.value !== null && !running && (torn.length < 2 || step > 0.4)) heard.things.push(one({ does: 'stitch', tight: p.proven, key: `${key}/new` }, at + PULL.town * 0.75, LOUD.stitch + less, pan, 'cloth'));
    });
    if (was === null) return;
    const row = (tight: boolean, from: number, apart: number, pan: number, key: string): void => {
      for (let i = 0; i < 3; i++) heard.things.push(one({ does: 'stitch', tight, key: `${key}/${i}` }, from + apart * (i + 0.06 * (hash(`${key}/${i}`) % 3)), LOUD.stitch, pan, 'cloth'));
      sewn = clock + from + 3 * apart;
      needle = Math.max(needle, sewn + (running && !years ? 2.5 : 0.3));
    };
    // A deed on the hem is sewn slowly, by somebody who sits with it, and never while days fly by in a reign. Places are sewn side by side.
    const picture = v.hem.length > hem ? v.hem[v.hem.length - 1]! : null;
    if (!running || years) hem = v.hem.length;
    // Thirty years go by in half a minute. There the needle is quicker, and does not wait for the towns that leave, or it would fall behind.
    const from = Math.max(0.3, (years ? sewn : needle) - clock);
    if (picture && (!running || years)) return years && from > 2 * PATIENCE ? undefined : row(!picture.loose, from, years ? 0.6 : 0.85, -0.2, `hem/${picture.at}`);
    if (torn.length > 0 || clock < needle) return;
    v.places.filter((p) => p.whose.value !== null && (wasOf(p) === null || of.get(p.id)!.proven !== p.proven)).slice(0, 2).forEach((p, i) => row(p.proven, i * 0.17, 0.36, panOf(p), `${p.id}/${v.now}`));
  }

  /** At the end each visitor does one thing to the cloth, some time after they have come in. */
  function deeds(v: View, was: View | null, heard: Heard): void {
    if (v.scene.kind !== 'end') return;
    const done = was?.scene.kind === 'end' ? was.scene.did.length : 0;
    if (was === null || v.scene.did.length <= done) return;
    const d = v.scene.did[v.scene.did.length - 1]!, from = Math.max(0, ...Object.values(heard.waits)) + 1.4, key = `${d.who}/end`, p = v.places.find((x) => x.id === d.at), pan = p ? panOf(p) : 0;
    if (d.how === 'cut') heard.things.push(one({ does: 'cut', key }, from, LOUD.cut, pan, 'table'));
    if (d.how === 'unpicked') heard.things.push(one({ does: 'unpick', key }, from, LOUD.unpick, pan, 'cloth'));
    if (d.how === 'sewed' || d.how === 'mended') for (let i = 0; i < 4; i++) heard.things.push(one({ does: 'stitch', tight: true, key: `${key}/${i}` }, from + i * 0.7 + 0.05 * (hash(`${key}/${i}`) % 3), LOUD.stitch, pan, 'cloth'));
  }

  /** One stroke for each standard that came, and a silent beat for each that did not. The last beat is always a stroke. */
  function muster(v: View, was: View | null, heard: Heard): void {
    if (v.scene.kind !== 'muster') return;
    const { came, missing } = v.scene, before = was?.scene.kind === 'muster' ? was.scene.came.length : null;
    const beats: boolean[] = before === null ? came.map(() => true) : came.slice(before).map(() => true), h = hand(`${v.me.seed}/muster/${v.now}`);
    if (before === null) for (const _ of missing) beats.splice(Math.floor(h() * beats.length), 0, false);
    beats.slice(-14).forEach((here, i, all) => { if (here) heard.strokes.push(one({ does: 'drum', at: 0.04, loud: 0.62, key: `${v.now}/standard${i}` }, 0.5 + i * BEAT, -8, all.length < 2 ? 0 : -0.4 + (0.8 * i) / (all.length - 1), 'table')); });
  }

  function mood(v: View, running: boolean): Mood {
    const seats = Array.from({ length: SEATS }, (_, i) => v.table[i]?.id ?? (Object.keys(kept.going) as PersonId[]).find((id) => kept.going[id] === i) ?? null), winter = v.date.season === 'winter', { scene } = v;
    if (scene.kind === 'end') {
      if (scene.stage === 'they-come') return { how: 'vigil', seats: whoCame(scene, seats) };
      if (scene.stage !== 'years-after') return { how: 'still', seats: [] };
      // Thirty years go by, and one after the other falls silent.
      const after = (kept.after ??= { from: v.now, seats: whoCame(last?.scene.kind === 'end' ? last.scene : scene, seats) });
      const left = 1 - (v.now - after.from) / (30 * YEAR), all = after.seats.filter((x) => x !== null).length;
      let stay = Math.ceil(all * left);
      return { how: 'vigil', seats: after.seats.map((x) => (x !== null && stay-- > 0 ? x : null)) };
    }
    if (isDark(v) || scene.kind === 'muster') return { how: 'still', seats };
    if (running) return { how: 'run', seats, winter };
    if (scene.kind === 'field') return { how: 'talk', seats, here: scene.told.flatMap((t) => t.captain ?? []), winter };
    if (scene.kind === 'meeting' && scene.venue !== 'letter') return { how: 'talk', seats, here: [...inside(v).keys()], winter };
    return { how: 'table', seats, winter };
  }
  return { next, kept: () => structuredClone(kept) };
}

/** The base `dark`: it is night, and somebody without a name wants to be let in. */
const isDark = (v: View): boolean => v.woken !== null && v.woken.by === null;
const one = (make: Making, at: number, loud: number, pan: number, where: Sounding['where']): Sounding => ({ at, make, gain: db(loud), pan, where });
/** The country is about 1100 wide. No place lies quite at the side. */
const panOf = (p: KnownPlace): number => Math.max(-0.45, Math.min(0.45, ((p.x - 550) / 550) * 0.45));

/** Everybody who can be seen in the room or at its door, but the leader. */
function inside(v: View): Map<PersonId, Face> {
  const all = new Map<PersonId, Face>(), known = new Map([...v.people.map((p) => p.who), ...v.table.filter((f) => f !== null), ...v.door.map((d) => d.who)].map((f) => [f.id, f]));
  const add = (id: PersonId | null | undefined): void => { const f = id && id !== v.me.id ? known.get(id) ?? { ...v.me, id, seed: hash(id), age: 40 } : null; if (f) all.set(f.id, f); };
  for (const d of v.door) add(d.who.id);
  add(v.woken?.by);
  if (v.scene.kind === 'meeting' && v.scene.venue !== 'letter') { v.scene.who.forEach(add); v.scene.behind?.forEach((b) => add(b.who)); }
  if (v.scene.kind === 'end') for (const f of v.scene.who) if (f.id !== v.me.id) all.set(f.id, f);
  return all;
}
/** Whoever comes at the end brings their part back, on their own stool if they have one. Whoever cuts something out of the cloth does not. */
function whoCame(scene: Extract<View['scene'], { kind: 'end' }>, table: readonly (PersonId | null)[]): (PersonId | null)[] {
  const cut = new Set(scene.did.filter((d) => d.how === 'cut').map((d) => d.who)), came = [...new Set([...scene.did.map((d) => d.who), ...scene.who.map((f) => f.id)])].filter((id) => !cut.has(id));
  const seats = table.map((id) => (id !== null && came.includes(id) ? id : null));
  for (const id of came) { const free = seats.indexOf(null); if (!seats.includes(id) && free >= 0) seats[free] = id; }
  return seats;
}
/** What was kept may be from an older build, or no longer be there. */
function whole(x: unknown): Kept {
  const k = (typeof x === 'object' && x !== null ? x : {}) as { [K in keyof Kept]?: unknown };
  const rows = <T>(o: unknown, is: (t: unknown) => t is T): Record<PersonId, T> => Object.fromEntries((typeof o === 'object' && o !== null ? Object.entries(o) : []).filter((row): row is [string, T] => is(row[1])));
  const isNumber = (t: unknown): t is number => typeof t === 'number', isThing = (t: unknown): t is Thing => typeof t === 'string' && Object.hasOwn(THINGS, t);
  const after = (typeof k.after === 'object' ? k.after : null) as Partial<NonNullable<Kept['after']>> | null, brings = rows(k.brings, isThing);
  return {
    reign: typeof k.reign === 'string' ? k.reign : '', brings, gone: rows(k.gone, isNumber), going: rows(k.going, isNumber),
    sat: { ...Object.fromEntries(Object.keys(brings).map((id) => [id, -1])), ...rows(k.sat, isNumber) },
    out: Array.isArray(k.out) ? k.out.filter((id): id is PersonId => typeof id === 'string') : [],
    after: after && isNumber(after.from) && Array.isArray(after.seats) ? { from: after.from, seats: Array.from({ length: SEATS }, (_, i) => (typeof after.seats![i] === 'string' ? after.seats![i]! : null)) } : null,
  };
}
