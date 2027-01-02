/**
 * The first night without rules: the canned views of packages/contracts/canned, joined so that what the player picks leads from one to the next.
 * It stands in until packages/whole can begin a reign that speaks, and stays at `?rehearsal` for looking at screens. Nobody here decides anything:
 * the night goes the same few ways every time. What the player has done stays done, in the seats, the promises and the days ahead (`truly`).
 */
import type { FactId, PhrasePart, Act, Aim, Face, Form, Goal, Line, MeetingScene, Minute, PersonId, PlaceId, Ref, View } from '@holds/contracts';
import { as, form, moment, on, pose } from '@holds/contracts/canned/parts/say';
import { DAWN, HEARING, TWO, caught, dorrem, hangs, harket, heard, nessit, oddoc, pays, sentAway, ulpet } from '@holds/contracts/canned/parts/eel-weir';
import { view as door } from '@holds/contracts/canned/night-door';
import { view as naming } from '@holds/contracts/canned/night-name';
import { view as night } from '@holds/contracts/canned/night-map';
import { view as cellarHall } from '@holds/contracts/canned/cellar-hall';
import { view as cellarRefused } from '@holds/contracts/canned/cellar-refused';
import { view as cellarClose } from '@holds/contracts/canned/cellar-close';
import { view as two } from '@holds/contracts/canned/night-two';
import { view as dawn } from '@holds/contracts/canned/dawn';
import { view as asked } from '@holds/contracts/canned/dawn-asked';
import { view as afternoon } from '@holds/contracts/canned/afternoon';
import { view as woken } from '@holds/contracts/canned/woken';
import { spoken } from '../read.ts';
import { ledgerOf, type EachDay, type Player, type Turn } from '../game/player.ts';
import { CAME_FOR, HEARD, JUDGED, answerOf, type Verdict } from './lines.ts';

type Step = 'door' | 'name' | 'map' | 'cellar' | 'cellar-close' | 'caught' | 'gate' | 'gate-close' | 'report' | 'two' | 'late' | 'dawn' | 'asked' | 'afternoon' | 'hearing' | 'woken' | 'after';
interface Night {
  step: Step;
  view: View;
  you: string;
  /** Where Nessit was sent before two in the morning, and what for. */
  nessit: { to: Ref; aim: Aim; given: Act; at: Minute } | null;
  /** She has come back and told it to your face. */
  reported?: true;
  went: 'cellar' | 'gate' | null;
  /** Whoever stands behind you at dawn with people of their own. */
  people: 'ulpet' | 'harket' | null;
  /** How Drusk was answered. */
  let: 'over' | 'not' | null;
  verdict: Verdict | null;
  /** What you gave your word on. */
  hearing: boolean;
  boat: 'aloud' | 'kept' | null;
  barn: boolean | null;
  sworn: View['vows'];
  asked: string[];
  lines: Line[];
}
const HOME = 'l:eel-weir', GATE = 'l:eel-weir/gate', CELLAR = 'l:eel-weir/cellar', FAR = 'l:eel-weir/far-bank', YARD = 'l:eel-weir/yard' as PlaceId;

export function rehearsal(): Player {
  let n = opening(), acts: Act[] = [];
  const turn = (act: Act | null): Turn => ({ view: truly(n, n.view), ledger: ledgerOf({ ...n.view, meanwhile: [...n.lines, ...n.view.meanwhile] }), hash: `${n.step}-${n.view.now}-${acts.length}`, act, acts: acts.length });
  const redo = async (list: Act[]) => { n = opening(); acts = []; for (const a of list) { n = await go(n, a, () => Promise.resolve(false)); acts.push(a); } };
  return {
    kind: 'rehearsal',
    begin: () => { n = opening(); acts = []; return Promise.resolve(turn(null)); },
    open: async (save) => { await redo(save.acts); return turn(null); },
    act: async (a, day) => { n = await go(n, a, day); acts.push(a); return turn(a); },
    back: async () => { if (acts.length === 0) return null; await redo(acts.slice(0, -1)); return turn(null); },
    close: () => {},
  };
}
const opening = (): Night => ({
  step: 'door', you: '', nessit: null, went: null, people: null, let: null, verdict: null, hearing: false, boat: null, barn: null, sworn: [], asked: [], lines: [],
  // Whoever hammers at a door is asked who it is, and nobody picks from a list what to ask.
  view: { ...door, can: door.can.map((f) => (f.verb === 'ask' ? { ...f, about: [], parts: [] } : f)) },
});

/** Where the sixty lie. Said by you, or found by her. */
const HALL = 'l:eel-weir/hall' as PlaceId, BARN = 'l:eel-weir/barn' as PlaceId;
const beds = (n: Night): PlaceId => (n.nessit?.aim === 'open' ? n.nessit.given.say!.at : null) ?? BARN;
const opened = (n: Night): boolean => n.went === 'gate' || (n.nessit?.to === GATE && (n.nessit.aim === 'open' || n.nessit.aim === 'decide-yourself'));
/** A line beside a peg is read on its own, so it names whoever it is about. */
const PEGS: Record<string, string> = {
  'night.far-bank.until': 'Drusk brings the horses over at first light.', 'night.cellar.until': 'The ferrymen will not wait longer than that.', 'night.nessit.back': 'I am back when it is done.',
  'strip.vow': 'The man they caught is heard before everybody.',
};
/** A canned View knows one way through the night. This makes it the way that was gone. */
function truly(n: Night, v: View): View {
  const name = n.you || 'the Warden', known = n.step !== 'door' && n.step !== 'name';
  const line = (l: Line): Line => (PEGS[l.key] ? { ...l, text: PEGS[l.key]! } : l);
  return {
    ...v,
    names: { ...v.names, [HALL]: 'the hall', ...(known ? { [v.me.id]: name } : {}) }, ...(known ? { me: { ...v.me, name } } : {}),
    // Whoever was sent away is not at the table.
    table: n.nessit && v.now < TWO ? v.table.map(() => null) : v.table,
    // Whoever keeps a gate shut has something round the town to keep it in.
    places: v.places.map((p) => (p.id === HOME && p.wall ? { ...p, wall: { ...p.wall, value: 1 } } : p)),
    people: v.people.filter((p) => p.who.id !== caught.id || n.verdict === null || v.scene.kind === 'meeting').map((p) => (p.who.id === ulpet.id ? { ...p, post: 'head of one family' } : p)),
    vows: [...v.vows.filter((w) => (w.vow.id === 'v:hearing' ? n.hearing && n.verdict === null : w.vow.id === 'v:barn' ? opened(n) && n.went !== 'gate' && n.barn !== false && beds(n) === BARN : false)), ...n.sworn],
    strip: [...v.strip, ...(v.now < HEARING && !v.strip.some((p) => p.label.key === 'strip.vow') ? [afternoon.strip[0]!] : [])].filter((p) => (p.label.key === 'strip.vow' ? n.hearing && n.verdict === null : p.label.key === 'night.nessit.back' ? n.nessit !== null : p.at > v.now)).map((p) => ({ ...p, label: line(p.label) })),
  };
}

type Say = (who: PersonId | null, text: string, more?: Partial<Line>) => Line;
type Answer = (l: Line, more?: Partial<View>, minutes?: Minute) => Night;

/** A canned View knows its own minute, and whoever talked for longer is later than that. */
async function go(n: Night, a: Act, day: EachDay): Promise<Night> {
  const next = await does(n, a, day);
  return next.view.now < n.view.now ? { ...next, view: { ...next.view, now: n.view.now } } : next;
}
async function does(n0: Night, a: Act, day: EachDay): Promise<Night> {
  const say: Say = (who, text, more = {}) => moment(n0.view.now).line(who, text, 'rehearsal', more);
  // What you said yourself is a line of the talk like any other.
  const own = n0.step === 'door' || n0.step === 'name' ? null : spoken(n0.view, a);
  const n = own === null ? n0 : withLine(n0, moment(n0.view.now).line(n0.view.me.id, own, 'rehearsal'));
  const answer: Answer = (l, more = {}, minutes = 5) => answers(n, l, more, minutes);
  const to = a.to[0] ?? null;
  /** A question, answered. Nobody says the same thing twice in the same words. */
  const told = (venue: Act['venue'] | 'late', more: Partial<Line> = {}, view: Partial<View> = {}): Night => {
    const key = `${to} ${venue} ${a.about}`;
    return { ...answer(say(to, answerOf(to!, venue, a.about, n.asked.includes(key)), n.asked.includes(key) ? {} : more), view), asked: [...n.asked, key] };
  };
  switch (n.step) {
    case 'door':
      return a.verb === 'ask' ? answer(say('p:nessit', 'Nessit. I keep this door. There is no other warden to wake.'), { can: n.view.can.filter((f) => f.verb !== 'ask') }) : { ...n, step: 'name', view: naming };
    case 'name': return { ...n, step: 'map', you: a.words?.trim() ?? '', view: { ...night, can: nightCan(n) } };
    case 'map': return onTheMap(n, a, answer, say, told);
    case 'cellar':
    case 'cellar-close':
    case 'caught': return inTheCellar(n, a, answer, say, told);
    case 'gate':
    case 'gate-close':
      if (a.verb === 'see') return { ...n, step: 'gate-close', view: gate(n, 'table', [say('p:dorrem', 'You came down yourself. The last one never did.')]) };
      if (a.verb === 'order') {
        const open = a.say?.aim === 'open';
        return answer(say('p:dorrem', open ? 'You heard. Open it, and count them as they come.' : 'Then it stays shut tonight, and I stay here with it.', { because: say('p:dorrem', open ? 'You said it in front of the men, so it is said.' : 'Sixty is more than we are.') }), { matters: n.view.matters.filter((m) => m.about !== 'f:shut-gate'), can: n.view.can.filter((f) => f.verb !== 'order') });
      }
      return a.verb === 'wait' ? atTwo(n) : told(a.venue);
    case 'report':
      return a.verb === 'wait' ? atTwo({ ...n, reported: true }) : reportGoesOn(n, a, answer, say);
    case 'two': {
      if (a.verb === 'ask') return told('late');
      if (a.verb === 'order') return answer(say('p:nessit', a.say?.about === FAR ? 'Then I am at the water until it is light.' : a.say?.about === GATE ? 'Dorrem is there. He will ask me why I am.' : 'She will be asleep, or she will say that she is.'), {}, 0);
      if (a.verb === 'tell') return answer(say('p:nessit', 'I will tell him before it gets light.'), {}, 0);
      return to && LATE[to] ? late(n, to, a) : atDawn(n);
    }
    case 'late': {
      const who = (n.view.scene as MeetingScene).who[0]!;
      if (a.verb === 'promise') return { ...answer(say(who, 'Thirty. They stand in the yard and not on the bank.'), { can: n.view.can.filter((f) => f.verb !== 'promise' && f.verb !== 'refuse') }), people: 'ulpet', sworn: [...n.sworn, vow('v:beans', a, 'Ulpet has her beans back before the sowing.')] };
      if (a.verb === 'refuse') return answer(say(who, 'Then I come down by myself, because I want to see him. My people stay in bed.'), { can: n.view.can.filter((f) => f.verb !== 'promise' && f.verb !== 'refuse') });
      return a.verb === 'wait' ? atDawn({ ...n, people: who === 'p:harket' ? 'harket' : n.people }) : told('hall');
    }
    case 'dawn': {
      if (a.verb === 'ask') return told('hall');
      if (a.verb === 'order') return answer(say(to, 'I heard it.'));
      if (a.verb === 'tell') return answer(say('p:drusk', 'You say so. I came to talk about grass.'));
      const over = a.verb === 'offer' || a.verb === 'promise' || a.verb === 'yield';
      const scene = asked.scene, said = scene.said.map((l, i) => (i > 0 ? l : over ? l : { ...l, text: a.verb === 'threaten' ? 'Say that again when we are across. We come over at noon.' : 'They come over at noon. What you do then is yours to choose.' }));
      return { ...n, step: 'asked', let: over ? 'over' : 'not', lines: [...n.lines, said[0]!], view: { ...asked, scene: { ...scene, said: [...n.view.scene.kind === 'meeting' ? n.view.scene.said.filter((l) => l.who === n.view.me.id).slice(-1) : [], ...said], behind: [...scene.behind.filter((b) => b.of !== 'p:ulpet' || n.people === 'ulpet'), ...behindYou(n).filter((b) => b.who !== nessit.id && !scene.who.some((p) => p === b.who))] } } };
    }
    case 'asked': {
      if (a.verb !== 'promise' && a.verb !== 'tell') return { ...n, step: 'afternoon', view: afterSleep(n) };
      const g = a.give[0], [who, text] = CAME_FOR[g ? (g.who === 'w:you' || g.who === 'l:eel-weir' || g.who === 'w:long-table' || g.who === 'p:you' ? g.who : 'n:river') : ''] ?? CAME_FOR['']!;
      return { ...answer(say(who, text), { can: [form('wait', YARD, 'hall', [], 0)] }), sworn: a.verb === 'promise' ? [...n.sworn, vow('v:what-for', a, `You said before both families what you came for: "${own ?? ''}"`)] : n.sworn };
    }
    case 'afternoon':
      if (a.verb === 'see') return answer(say('p:dorrem', 'Out there I say what the post says. In here I say that I waited for you.'), { scene: { ...(n.view.scene as MeetingScene), venue: 'table', behind: [] }, can: n.view.can.filter((f) => f.verb !== 'see').map((f) => ({ ...f, venue: f.verb === 'wait' ? f.venue : 'table' as const })) });
      if (a.verb === 'ask') return told(a.venue);
      if (a.verb !== 'wait') return answer(say('p:dorrem', a.verb === 'order' ? 'Until you say otherwise.' : 'You could have sent somebody to say so. But now you have said it.'));
      return onward(n, a, day);
    case 'hearing':
      if (a.verb === 'judge') {
        const v = verdictOf(a), it = HEARD[v][n.boat === 'aloud' ? 0 : 1];
        return { ...answer(say('p:oddoc', it), { can: [form('wait', YARD, 'hall', [], 0)] }), verdict: v };
      }
      return a.verb === 'ask' ? told(to === caught.id ? 'table' : 'hall') : { ...n, step: 'after', view: after(n, n.view.now) };
    case 'woken':
    case 'after': {
      if (a.venue === 'letter') return { ...answer(say('p:nessit', a.verb === 'refuse' ? 'He will read that twice. Then he will come and look himself.' : 'The boy is on the road before you have washed.'), { riders: { free: 2, back: [on(18, 6), on(19, 12)] }, matters: [], can: n.view.can.filter((f) => f.venue !== 'letter') }) };
      if (a.verb === 'ask') return told('hall');
      if (a.verb === 'order') return answer(say('p:nessit', a.say?.aim === 'wake-me' ? 'Then I wake you. You will not like me for it.' : a.say?.aim === 'keep-from-me' ? 'Good. You will not hear me on the stair.' : 'I will see to it.'), { can: n.view.can.filter((f) => f.verb !== 'order') });
      if (a.verb !== 'wait') return answer(say('p:nessit', 'Then you will have to find somebody who sleeps less than I do.'));
      return onward(n, a, day);
    }
  }
}

function withLine(n: Night, l: Line): Night {
  const { scene } = n.view;
  return { ...n, lines: [...n.lines, l], view: scene.kind === 'meeting' ? { ...n.view, scene: { ...scene, said: [...scene.said, l] } } : n.view };
}
/** One more line, a breath later. */
function answers(n: Night, l: Line, more: Partial<View>, minutes: Minute): Night {
  const now = n.view.now + minutes, said = { ...l, at: now };
  const v: View = { ...n.view, now, ...more };
  const scene = v.scene.kind === 'meeting' ? { ...v.scene, said: [...v.scene.said, said] } : v.scene;
  return { ...n, lines: [...n.lines, said], view: { ...v, scene, meanwhile: v.scene.kind === 'map' ? [...v.meanwhile, said] : v.meanwhile } };
}
const vow = (id: `v:${string}`, a: Act, text: string): View['vows'][number] =>
  ({ vow: { id, kind: 'promise', by: 'p:you', to: a.to, words: a, heard: a.before, due: null }, state: moment(DAWN).saw('open' as const), text });
const verdictOf = (a: Act): Verdict => { const g = a.want[0] ?? a.give[0]; return g?.that === 'dies' || g?.that === 'pays' || g?.that === 'is-away' ? g.that : 'free'; };
/** Whoever is judged can also go free: then nothing is taken. */
const judging = (at: Form['at'], costs: Minute, seenBy: PersonId[]): Form => form('judge', at, 'hall', [caught.id], costs, { about: [caught.id], goals: { want: [hangs, pays, sentAway] }, seenBy });

// ------------------------------------------------------------------ ten in the evening until two

/** Each thing Nessit could be sent about has a sentence of its own, with what can be done there. */
function nightCan(n: Night): Form[] {
  const order = night.can.find((f) => f.verb === 'order')!;
  const to = (about: Ref, aims: Aim[]): Form => ({ ...order, about: [about], aims, parts: order.parts.filter((p) => p !== 'about'), nots: [{ aim: 'promise', about: null }, ...(about === GATE ? [{ aim: 'open' as const, about: GATE as Ref }] : [])], leaves: {},
    // The first order of a reign leaves one decision open, where they sleep, and an hour later it comes back.
    ...(about === GATE ? { parts: ['aim' as const, 'at' as const, 'doNot' as const], ats: { open: [{ at: HALL, because: moment(night.now).line(null, 'Then the hall is full tomorrow.', 'rehearsal') }, { at: YARD, because: moment(night.now).line(null, 'It freezes until morning.', 'rehearsal') }] } } : {}) });
  return night.can.flatMap((f) => (f.verb !== 'order' ? [f] : n.nessit ? [] : [to(GATE, ['open', 'find-out', 'decide-yourself']), to(CELLAR, ['guard', 'find-out', 'decide-yourself']), to(FAR, ['find-out', 'guard', 'decide-yourself'])]));
}
/** What the errand of the night has changed stays changed in the next canned View. */
function kept(n: Night, v: View): View {
  if (n.nessit?.to === GATE) return v;
  const others = night.matters.filter((m) => m.about === 'f:shut-gate');
  return { ...v, matters: [...others, ...v.matters].filter((m) => !(m.about === 'f:far-bank' && n.nessit?.to === FAR)) };
}

function onTheMap(n: Night, a: Act, answer: Answer, say: Say, told: (venue: Act['venue']) => Night): Night {
  const { view } = n;
  if (a.verb === 'see') {
    if (a.at === CELLAR) return { ...n, step: 'cellar', went: 'cellar', view: cellar(n, cellarHall) };
    return { ...n, step: 'gate', went: 'gate', view: gate(n, 'hall', [say('p:dorrem', 'Sixty, and not one of them from here. I open when somebody says so.')]) };
  }
  if (a.verb === 'order' && a.say) {
    const to = a.say.about ?? a.about ?? GATE, about = to === GATE ? 'f:shut-gate' : to === CELLAR ? 'f:cellar' : 'f:far-bank', sent: Night = { ...n, nessit: { to, aim: a.say.aim, given: a, at: view.now } };
    return answers(sent, say('p:nessit', 'Then you sit here without a lamp until I am back.'), {
      people: view.people.map((p) => (p.who.id === 'p:nessit' ? { ...p, at: moment(view.now).saw(to as PlaceId) } : p)),
      matters: view.matters.filter((m) => m.about !== about), can: view.can.filter((f) => !f.to.includes('p:nessit')),
      strip: [{ at: TWO, label: moment(view.now).line('p:nessit', 'I am back when it is done.', 'night.nessit.back'), sure: 'told' as const }, ...view.strip],
    }, 0);
  }
  if (a.verb === 'ask') return told('table');
  return a.verb === 'wait' ? (typeof a.until === 'number' && a.until >= DAWN ? atDawn(atTwo({ ...n, reported: true })) : atTwo(n)) : answer(say('p:nessit', 'If you say so.'), {}, 0);
}

/** Two people who come in with news, and who have no canned face. */
const second: Face = { ...dorrem, id: 'p:second', name: "Dorrem's second", seed: 9133, age: 31, bearing: pose('looking-down', { tired: 2 }), wears: [] };
const cook: Face = { ...ulpet, id: 'p:cook', name: 'the cook', seed: 2718, age: 48, bearing: pose('looking-down', { tired: 2 }), wears: [] };

/** The man they caught is in the room, so he can be spoken to, and there is one more thing to do with him than to punish him. */
function cellar(n: Night, v: View): View {
  const alone = v.scene.kind === 'meeting' && v.scene.venue === 'table', left = TWO - v.now;
  const can = v.can.filter((f) => f.verb !== 'judge' && !(alone && f.verb === 'tell'));
  const out = kept(n, { ...v, can: alone ? can : [
    ...can.filter((f) => f.verb !== 'wait'), judging(CELLAR, 5, ['p:oddoc', 'p:ferrymen']),
    form('ask', CELLAR, 'hall', [caught.id], 5, { about: ['f:drowned', 'p:old-warden'], parts: ['about'], seenBy: ['p:oddoc', 'p:ferrymen'] }), form('see', CELLAR, 'table', [caught.id], 5, { about: ['f:cellar'] }),
    form('wait', CELLAR, 'hall', [], left, { untils: [TWO] }),
  ] });
  return out;
}
function inTheCellar(n: Night, a: Act, answer: Answer, say: Say, told: (venue: Act['venue'], more?: Partial<Line>, view?: Partial<View>) => Night): Night {
  const v = n.view, m = moment(v.now), without = (...verbs: Form['verb'][]) => v.can.filter((f) => !verbs.includes(f.verb));
  const so = v.scene.kind === 'meeting' ? v.scene.said : [];
  if (a.verb === 'wait') return atTwo(n);
  if (a.verb === 'judge') {
    const it = verdictOf(a);
    return { ...answer(say('p:oddoc', JUDGED[it]), { can: v.can.filter((f) => f.verb === 'wait') }), verdict: it, hearing: false };
  }
  if (a.verb === 'see') {
    // Taken aside, Oddoc comes closer. The other one has a question of his own.
    if (a.to[0] === caught.id) {
      const q = m.line(caught.id, 'Are you going to ask me, or is it decided?', 'rehearsal', { fact: 'f:cellar', at: v.now + 5 });
      return { ...n, step: 'caught', lines: [...n.lines, q], view: { ...kept(n, cellarHall), now: v.now + 5, scene: { kind: 'meeting', venue: 'table', who: [caught.id], leaving: false, said: [q] }, can: [
        form('promise', CELLAR, 'table', [caught.id], 5, { about: ['f:cellar'], aims: ['promise'], goals: { give: [heard] } }), form('refuse', CELLAR, 'table', [caught.id], 5, { about: ['f:cellar'] }),
        form('ask', CELLAR, 'table', [caught.id], 5, { about: ['f:drowned', 'p:old-warden', 'f:shut-gate'], parts: ['about'] }), form('wait', CELLAR, 'table', [], TWO - v.now - 5, { untils: [TWO] }),
      ] } };
    }
    const first = m.line(oddoc.id, 'Good. Out there I am six people.', 'rehearsal', { at: v.now + 5 });
    const close = cellar(n, { ...cellarHall, scene: { ...cellarClose.scene, said: [...so, first] }, can: cellarClose.can, now: v.now + 5 });
    return { ...n, step: 'cellar-close', lines: [...n.lines, first], view: { ...close, people: cellarClose.people } };
  }
  if (a.verb === 'ask') {
    if (a.to[0] !== oddoc.id || n.step !== 'cellar-close' || a.about !== 'f:drowned' || n.boat) return told(a.venue, a.venue === 'hall' && a.about === 'f:drowned' && a.to[0] === oddoc.id ? { couldSay: ['p:caught'] } : {});
    // He asks something back, and that can be answered.
    const learns: Goal = { that: 'learns', who: HOME, what: 'f:drowned' };
    return told('table', { fact: 'f:drowned', because: say('p:oddoc', 'He asked for a boat, and it was the only one tied up.') }, { can: [form('promise', CELLAR, 'table', [oddoc.id], 5, { about: ['f:drowned'], aims: ['promise'], goals: { give: [learns, { ...learns, not: true }] } }), ...without('promise')] });
  }
  if (a.verb === 'offer') {
    if (n.step === 'cellar') return { ...answer({ ...cellarRefused.scene.said[1]! }) };
    const yes = cellarClose.scene.said[1]!;
    return { ...answer(yes, { can: [form('promise', CELLAR, 'table', [oddoc.id], 5, { about: ['f:hearing'] }), form('refuse', CELLAR, 'table', [oddoc.id], 5, { about: ['f:hearing'] }), ...without('promise', 'refuse', 'offer')], names: cellarClose.names, vows: cellarClose.vows }), hearing: a.give.some((g) => g.that === 'is-asked') };
  }
  if (a.about === 'f:hearing') return answer(say('p:oddoc', a.verb === 'promise' ? 'Then he sleeps under our roof, and nobody touches him till the 4th.' : 'Then put somebody at that door who does not drink with mine.'), { can: without('promise', 'refuse') });
  if (a.about === 'f:drowned' && a.verb === 'promise') {
    const aloud = !a.give[0]?.not;
    return { ...answer(say('p:oddoc', aloud ? 'Then let me be the one who says it.' : 'Then there are two of us who know.'), { can: without('promise') }), boat: aloud ? 'aloud' : 'kept', sworn: [...n.sworn, vow('v:boat', a, aloud ? 'It is said before everybody that the small boat leaked.' : 'You keep it to yourself that the small boat leaked.')] };
  }
  if (a.to[0] === caught.id) {
    return a.verb === 'promise' ? { ...answer(say(caught.id, 'Then I sleep, if they let me.'), { can: without('promise', 'refuse'), vows: cellarClose.vows, names: cellarClose.names }), hearing: true }
      : answer(say(caught.id, 'Then be quick. My feet are cold.'), { can: without('promise', 'refuse') });
  }
  const text: Partial<Record<Act['verb'], [string, string]>> = {
    refuse: ['Then you come up with me and tell them that.', 'I had to ask. They will want to know that I asked.'], threaten: ['They heard you. It does not dry their clothes.', 'You do not need that in here.'],
    promise: ['They heard you. It does not dry their clothes.', 'I will tell them. In my own words.'], tell: ['That is for the families to say.', 'I know who you are.'],
  };
  return answer(say('p:oddoc', text[a.verb]?.[n.step === 'cellar' ? 0 : 1] ?? 'As you say.'), { can: without(a.verb) });
}

/** The gate has no canned view of its own. It borrows the cellar's, with Dorrem and his order. */
function gate(n: Night, venue: 'hall' | 'table', said: Line[]): View {
  const now = venue === 'hall' ? 1325 : n.view.now + 5, m = moment(now), ordered = n.step === 'gate' && !n.view.can.some((f) => f.verb === 'order');
  const talk = (verb: Form['verb'], more: Partial<Form>) => form(verb, GATE, venue, ['p:dorrem'], 5, { seenBy: venue === 'hall' ? ['p:second'] : [], ...more });
  const face = as(dorrem, pose(venue === 'hall' ? 'jaw-set' : 'hands-busy')), v = cellarHall;
  return {
    ...v, now, at: GATE,
    people: v.people.map((p) => (p.who.id === 'p:dorrem' ? { ...p, who: face, at: m.saw(GATE as PlaceId) } : p)),
    matters: [...night.matters.filter((x) => x.about === 'f:cellar' && n.nessit?.to !== CELLAR), ...v.matters.filter(() => n.nessit?.to !== FAR)],
    scene: { kind: 'meeting', venue, who: ['p:dorrem'], leaving: false, said: [...(n.view.scene.kind === 'meeting' ? n.view.scene.said : []), ...said], ...(venue === 'hall' ? { behind: [{ of: 'p:dorrem' as const, who: 'p:second' as const, men: m.saw(4) }] } : {}) },
    can: [
      ...(ordered ? [] : [talk('order', { about: [GATE], aims: ['open', 'hold', 'guard'], parts: ['aim', 'means', 'doNot', 'tellMe'], full: 5, nots: [{ aim: 'take', about: 's:grain' }], means: { stock: { grain: 8 }, bands: [], people: [] } })]),
      talk('ask', { about: ['f:shut-gate', 'p:ulpet', 'l:nearly-there'], parts: ['about'] }),
      ...(venue === 'hall' ? [form('see', GATE, 'table', ['p:dorrem'], 5)] : []),
      form('wait', GATE, venue, [], TWO - now, { untils: [TWO] }),
    ],
  };
}

// ------------------------------------------------------------------ two in the morning until dawn

/** What Nessit did where she was sent, in her words and as an order that comes back in two hands. What she keeps back is there to be asked for. */
interface Errand { line: Line; fact: FactId; did: Act; silent: PhrasePart[]; told: { text: string; give?: Act['give'] } }
function errand(n: Night): Errand | null {
  if (!n.nessit) return null;
  const { to, aim, given, at } = n.nessit, { line } = moment(TWO), said = given.say!, promised = said.doNot?.aim !== 'promise', grain = (many?: number): Act['give'] => (promised ? [{ that: 'gets', who: 'p:ulpet', what: 's:grain', ...(many ? { n: many } : {}) }] : []);
  const make = (fact: FactId, text: string, silent: PhrasePart, told: Errand['told'], does: Aim = aim, give: Act['give'] = [], more: Partial<Line> = {}): Errand => {
    const did: Act = { ...given, by: 'p:nessit', say: { ...said, aim: does, about: to, at: does === 'open' ? beds(n) : said.at, doNot: null, left: [] }, give };
    return { fact, did, silent: [silent], told, line: line('p:nessit', text, 'rehearsal', { fact, ...more, order: { given, at, did, silent: [silent] } }) };
  };
  if (to === GATE && aim === 'find-out') return make('f:shut-gate', 'Sixty, and one more since dusk. A woman had her child on the road. Dorrem opens when you say it, and he did not take it from me.', 'give', { text: 'Nothing. One of them kissed my hand all the same, and I let her.' });
  const inside: Record<string, [string, string]> = {
    [HALL]: ["They're in your hall, all of them. You can't get to the hearth without stepping on somebody.", 'Two sacks of yours. I had the key, and nobody else was awake.'],
    [YARD]: ["They're in the yard. I hung the big sail over the small ones, and it's already stiff.", 'Nothing yet. They asked me, and I said in the morning.'],
  };
  if (to === GATE && inside[beds(n)]) return make('f:gate-open', inside[beds(n)]![0], 'means', { text: inside[beds(n)]![1] }, 'open');
  if (to === GATE) return promised ? make('f:gate-open', two.meanwhile[0]!.text, 'means', { text: 'Four sacks. I said four, so that it has an end. Does it stand?', give: grain(4) }, 'open', grain(), two.meanwhile[0]!.because ? { because: two.meanwhile[0]!.because } : {})
    : make('f:gate-open', "They're in, in Ulpet's barn. I promised her nothing, and she has heard that I promised her nothing.", 'means', { text: 'Four sacks so far. She counts them aloud.' }, 'open');
  if (to === CELLAR) return aim === 'find-out' ? make('f:cellar', 'He says that he went in after him. They did not like me asking, but he is alive.', 'means', { text: 'The good lamp. One of them trod on it.' })
    : make('f:cellar', 'I stood between them. He is alive, and I have a cut lip.', 'give', { text: 'That you come yourself, in the morning. I had to say something.' }, 'guard', [], { because: line('p:nessit', 'You said nothing about how.', 'rehearsal') });
  return make('f:far-bank', 'The horses are thin. They have eaten that side bare, and nobody there will say it. Drusk asked me twice who is warden now.', 'give', { text: 'Nothing. I said that you sleep badly, and he laughed.' }, aim === 'decide-yourself' ? 'find-out' : aim);
}
/** She comes back, sits down and says it. Nothing else happens until that is heard. */
function report(n: Night, e: Errand): Night {
  const ask = form('ask', HOME, 'table', ['p:nessit'], 5, { about: [e.fact] }), right = e.fact === 'f:gate-open' && e.did.give.length > 0;
  return {
    ...n, step: 'report', lines: [...n.lines, e.line],
    view: {
      ...two, woken: null, meanwhile: [], names: { ...two.names, 'v:beans': 'what you promised Ulpet' }, vows: two.vows.filter((w) => w.vow.id !== 'v:barn' || right),
      scene: { kind: 'meeting', venue: 'table', who: ['p:nessit'], leaving: false, said: [e.line] },
      can: [
        ...(right ? [form('promise', HOME, 'table', ['p:nessit'], 5, { about: [e.fact] }), form('refuse', HOME, 'table', ['p:nessit'], 5, { about: [e.fact] })] : []),
        ask, form('wait', HOME, 'table', [], 0),
      ],
    },
  };
}
function reportGoesOn(n: Night, a: Act, answer: Answer, say: Say): Night {
  const e = errand(n)!;
  // What was missing on the sheet stands there now.
  if (a.verb === 'ask') return answer(say('p:nessit', e.told.text, { fact: e.fact, order: { given: n.nessit!.given, at: n.nessit!.at, did: { ...e.did, give: e.told.give ?? e.did.give }, silent: [] } }), { can: n.view.can.filter((f) => f.verb !== 'ask') });
  return { ...answer(say('p:nessit', a.verb === 'promise' ? 'Good. Then I can look at her tomorrow.' : 'Then I go over tonight, and tell her that it was only me who said it.'), { can: n.view.can.filter((f) => f.verb !== 'promise' && f.verb !== 'refuse') }), barn: a.verb === 'promise' };
}
function atTwo(n: Night): Night {
  const back = errand(n);
  if (back && !n.reported) return report(n, back);
  const { line, saw } = moment(TWO), did = back?.line ?? null, open = opened(n) && !(n.went === 'gate' && n.lines.some((l) => l.text.startsWith('Then it stays shut')));
  // Nobody was there, and nobody who was sent there kept them off him.
  const drowned = n.went !== 'cellar' && n.nessit?.to !== CELLAR;
  const dead: Line[] = [
    ...(!open ? [line('p:second', 'They are still out there. All but two.', 'rehearsal', { because: line('p:second', n.went === 'gate' ? 'It froze, and you had said that it stays shut.' : 'It froze. Dorrem had no order.', 'rehearsal') })] : []),
    ...(drowned ? [line('p:cook', 'They took him down to the water. I went back in.', 'rehearsal', { because: line('p:cook', 'Six of them, and I had a ladle.', 'rehearsal') })] : []),
    ...(n.verdict === 'dies' ? [line('p:cook', 'He asked for his mother. Then it was done, as you said.', 'rehearsal', { because: line('p:cook', 'I held the light. Nobody else wanted to.', 'rehearsal') })] : []),
  ];
  const gateNews = n.nessit?.to !== GATE && n.went === 'gate' && open ? [line('p:dorrem', 'Sixty-one. One was born on the road.', 'rehearsal')] : [];
  // Two people are dead, or one is. Somebody comes in and says so. The rest are lines.
  const worst = dead[0] ?? null, came = worst?.who === 'p:second' ? second : cook, meanwhile = [...gateNews, ...dead.slice(1)];
  return {
    ...n, step: 'two', verdict: drowned ? 'dies' : n.verdict, lines: [...n.lines, ...meanwhile, ...(worst ? [worst] : [])],
    view: {
      ...two, meanwhile, woken: worst ? { by: worst.who, news: worst, came: TWO } : null, matters: n.nessit?.to === FAR ? two.matters.map((m) => ({ ...m, line: did! })) : two.matters,
      people: worst ? [...two.people, { who: came, at: saw(HOME as PlaceId), post: null, heard: [] }] : two.people,
      names: { ...two.names, 'v:beans': 'what you promised Ulpet' },
      can: [...two.can.map((f) => ({ ...f, about: f.about.filter((r) => open || (r !== 'v:barn' && r !== 'f:gate-open') && (r !== 'v:barn' || beds(n) === BARN)) }))],
    },
  };
}
/** The one talk there is time for before it gets light. */
const LATE: Partial<Record<PersonId, (n: Night) => string>> = {
  'p:ulpet': (n) => `${n.barn === false ? 'Nessit says it was never you who promised me my beans. So say it now. ' : 'You want people behind you at first light. '}${beds(n) === BARN || !opened(n) ? 'Give me my beans back before the sowing' : 'Give us one sack for the sowing'}, and thirty of us stand there.`,
  'p:ferryman': () => 'I have sold Drusk rope for ten years. He counts it, and he pays.',
  'p:harket': () => 'I can bring ten men into the yard. They are old, but nobody sees that from the far bank.',
};
function late(n: Night, who: PersonId, a: Act): Night {
  const now = TWO + 10, m = moment(now), f = two.can.find((x) => x.verb === 'see' && x.to.some((p) => p === who))!;
  const first = m.line(who, LATE[who]!(n), 'answer.asks-for.settle', { fact: who === 'p:ulpet' ? 'f:far-bank' : null });
  const asks = who !== 'p:ulpet' ? [] : [
    form('promise', a.at, 'hall', [who], 5, { about: ['f:far-bank'], aims: ['promise'], goals: { give: [beds(n) === BARN || !opened(n) ? { that: 'returns', who: 's:grain', what: 'p:ulpet' } : { that: 'gets', who: 'p:ulpet', what: 's:grain', n: 1 }] } }),
    form('refuse', a.at, 'hall', [who], 5, { about: ['f:far-bank'] }),
  ];
  return {
    ...n, step: 'late', lines: [...n.lines, first],
    view: {
      ...n.view, now, at: a.at, woken: null, scene: { kind: 'meeting', venue: 'hall', who: [who], leaving: false, said: [first] },
      can: [form('ask', a.at, 'hall', [who], 5, { about: f.about.filter((r) => r !== 'v:barn' || (opened(n) && beds(n) === BARN)), parts: ['about'] }), ...asks, form('wait', a.at, 'hall', [], DAWN - now, { untils: [DAWN] })],
    },
  };
}
function atDawn(n: Night): Night {
  const first = dawn.scene.said[0]!;
  return { ...n, step: 'dawn', lines: [...n.lines, first], view: { ...dawn, scene: { ...dawn.scene, behind: [dawn.scene.behind[0]!, ...behindYou(n)] }, can: dawn.can.map((f) => (n.people === 'ulpet' ? f : { ...f, to: f.to.filter((p) => p !== 'p:ulpet') })) } };
}
function behindYou(n: Night) {
  const m = moment(DAWN);
  return [
    ...(n.people === 'ulpet' ? [{ of: 'p:you' as const, who: ulpet.id, men: m.saw(30) }] : n.people === 'harket' ? [{ of: 'p:you' as const, who: harket.id, men: m.saw(10) }] : []),
    { of: 'p:you' as const, who: nessit.id, men: null },
  ];
}

// ------------------------------------------------------------------ the days after

function afterSleep(n: Night): View {
  const { line } = moment(afternoon.now), open = opened(n);
  const said = [
    ...(open ? afternoon.scene.said : [line('p:dorrem', 'Fifty-eight are in the barn. I opened it when it was light, and nobody had told me to.', 'rehearsal', { fact: 'f:gate-open' })]),
    ...(n.verdict === 'dies' ? [line('p:dorrem', 'A woman stands at the gate and wants her son. I have told her to ask you.', 'rehearsal')] : []),
  ];
  return {
    ...afternoon, scene: { ...afternoon.scene, said }, names: { ...afternoon.names, 'v:boat': 'the small boat' },
    // To say what something means you have to have something to say about it.
    can: [...afternoon.can.filter((f) => f.verb !== 'name' && f.verb !== 'wait' && (f.verb !== 'tell' || n.went !== 'gate')), form('wait', HOME, 'hall', [], 0, { untils: [on(3, 6), HEARING, { that: 'comes', who: 'l:long-table', what: HOME }] })],
  };
}
const waits = (at: Minute): Form[] => [
  form('wait', HOME, 'hall', [], 0, { untils: [at + 7 * 1440, at + 30 * 1440] }),
  form('ask', HOME, 'hall', ['p:nessit'], 5, { about: ['p:dorrem', 'p:ulpet', FAR], parts: ['about'] }),
];
const after = (n: Night, now: Minute): View => {
  const base = n.view.table.some(Boolean) ? n.view : { ...n.view, table: woken.table };
  return { ...base, scene: { kind: 'map' }, at: HOME, woken: null, gear: 'run', now, date: dateOf(now), door: [], can: waits(now), meanwhile: [], strip: later(n).filter((p) => p.at > now), matters: base.matters.filter((m) => (m.due?.value ?? now + 1) > now) };
};
const dateOf = (at: Minute): View['date'] => { const day = Math.floor(at / 1440); return { year: 1 + Math.floor(day / 360), season: 'spring', month: (Math.floor(day / 30) % 12) + 1, day: (day % 30) + 1 }; };
const later = (n: Night): View['strip'] => [...afternoon.strip, ...(n.view.now < woken.now ? [] : woken.strip)];

/** On the 4th, before everybody, if you gave your word that he is heard. */
function hearing(n: Night): Night {
  const m = moment(HEARING);
  const said = [
    m.line(caught.id, 'His boat filled under him. I went in after him, and the cloak is what I got hold of.', 'rehearsal'),
    m.line('p:oddoc', n.boat === 'aloud' ? 'It was my boat. It leaks. I knew that, and I lent it to him.' : 'We found him with the cloak. That is what we saw.', 'rehearsal', { because: m.line('p:oddoc', n.boat === 'kept' ? 'You know what I could say. You said that it stays with us.' : 'Six of us saw the same.', 'rehearsal') }),
  ];
  return {
    ...n, step: 'hearing', lines: [...n.lines, ...said],
    view: {
      ...after(n, HEARING), at: YARD, gear: 'breath', people: [...afternoon.people.filter((p) => p.who.id !== 'p:oddoc' && p.who.id !== caught.id), { who: oddoc, at: m.saw(YARD as PlaceId), post: 'speaks for the ferrymen', heard: [] }, { who: caught, at: m.saw(YARD as PlaceId), post: null, heard: [] }],
      scene: { kind: 'meeting', venue: 'hall', who: ['p:oddoc', caught.id], leaving: false, behind: [{ of: 'p:oddoc', who: null, men: m.saw(5) }, { of: 'p:you', who: 'p:ulpet', men: m.saw(20) }], said },
      can: [judging(YARD, 5, ['p:oddoc', 'p:ulpet', 'p:dorrem']), form('ask', YARD, 'hall', [caught.id], 5, { about: ['f:shut-gate', 'p:old-warden'], parts: ['about'] }), form('ask', YARD, 'hall', ['p:oddoc'], 5, { about: ['p:caught', 'p:old-warden'], parts: ['about'] }), form('wait', YARD, 'hall', [], 0)],
    },
  };
}
/** The days go by one at a time until something comes, so that the strip and *Stop* have something to do. */
async function onward(n: Night, a: Act, day: EachDay): Promise<Night> {
  const from = n.view.now, wish = typeof a.until === 'number' ? a.until : from + 30 * 1440;
  const comes: [Minute, () => Night][] = [[HEARING, () => hearing(n)], [woken.now, () => ({ ...n, step: 'woken', lines: [...n.lines, woken.scene.said[0]!, woken.woken.news], view: { ...woken, vows: [], can: woken.can.filter((f) => f.verb !== 'name') } })]];
  const next = comes.find(([at]) => at > from && at <= wish && (at !== HEARING || (n.hearing && n.verdict === null))), till = next?.[0] ?? wish;
  for (let at = (Math.floor(from / 1440) + 1) * 1440 + 360; at < till; at += 1440) {
    const v: View = { ...after(n, at), can: waits(at) };
    if (await day(truly(n, v))) { a.until = at; return { ...n, step: 'after', view: v }; }
  }
  return next ? next[1]() : { ...n, step: 'after', view: after(n, till) };
}
