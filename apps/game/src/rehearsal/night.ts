/**
 * The first night without rules: the canned views of packages/contracts/canned, joined so that what the player picks leads from one to the next.
 * It stands in until packages/whole can begin a reign, and stays at `?rehearsal` for looking at screens. Nobody here decides anything:
 * a handful of lines answer, and the night goes the same three ways every time.
 */
import type { Act, Face, Form, Line, MeetingScene, PlaceId, Minute, PersonId, Ref, View } from '@holds/contracts';
import { as, form, moment, on, pose } from '@holds/contracts/canned/parts/say';
import { DAWN, TWO, dorrem, harket, nessit, ulpet } from '@holds/contracts/canned/parts/eel-weir';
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

type Step = 'door' | 'name' | 'map' | 'cellar' | 'cellar-close' | 'gate' | 'gate-close' | 'two' | 'late' | 'dawn' | 'asked' | 'afternoon' | 'woken' | 'after';
interface Night {
  step: Step;
  view: View;
  you: string;
  /** Where Nessit was sent before two in the morning, and what for. */
  nessit: { to: Ref; aim: string } | null;
  went: 'cellar' | 'gate' | null;
  people: 'ulpet' | 'harket' | null;
  heardNo: number;
  lines: Line[];
}
const GATE = 'l:eel-weir/gate', CELLAR = 'l:eel-weir/cellar', FAR = 'l:eel-weir/far-bank';

export function rehearsal(): Player {
  let n = opening();
  let acts: Act[] = [];
  const turn = (act: Act | null): Turn => ({ view: named(n), ledger: ledgerOf(n.view).concat(n.lines), hash: `${n.step}-${n.view.now}-${acts.length}`, act, acts: acts.length });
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
const opening = (): Night => ({ step: 'door', view: door, you: '', nessit: null, went: null, people: null, heardNo: 0, lines: [] });
/** The name she shouts, in every View after she has heard it. */
function named({ view, you, step }: Night): View {
  if (step === 'door' || step === 'name') return view;
  const name = you || 'the Warden';
  return { ...view, me: { ...view.me, name }, names: { ...view.names, [view.me.id]: name } };
}

async function go(n: Night, a: Act, day: EachDay): Promise<Night> {
  const say = (who: PersonId | null, text: string, more: Partial<Line> = {}) => moment(n.view.now).line(who, text, 'rehearsal', more);
  // What you said yourself is a line of the talk like any other.
  const own = spoken(n.view, a), said = own === null || n.step === 'door' ? n : withLine(n, moment(n.view.now).line(n.view.me.id, own, 'rehearsal', { at: n.view.now }));
  const answer = (l: Line, more: Partial<View> = {}, minutes = 5): Night => answers(said, l, more, minutes);
  switch (n.step) {
    case 'door':
      return a.verb === 'ask' ? answer(say('p:nessit', 'Nessit. I keep this door. There is no other warden to wake.')) : { ...n, step: 'name', view: naming };
    case 'name': return { ...n, step: 'map', you: a.words?.trim() ?? '', view: night };
    case 'map': return onTheMap(n, a, answer, say);
    case 'cellar':
      if (a.verb === 'offer') return { ...n, view: { ...kept(n, cellarRefused) } };
      if (a.verb === 'see') return { ...n, step: 'cellar-close', view: { ...kept(n, cellarHall), scene: { ...cellarClose.scene, said: cellarHall.scene.said }, now: n.view.now + 5, can: cellarClose.can, vows: [], strip: cellarHall.strip } };
      return a.verb === 'wait' || a.verb === 'judge' ? atTwo(n) : answer(oddoc(a, say));
    case 'cellar-close':
      if (a.verb === 'offer') return { ...n, view: { ...kept(n, cellarClose) } };
      if (a.verb === 'ask' && a.about === 'f:drowned') return answer(say('p:oddoc', 'The small boat leaks. I knew, and I lent it to him. Will that have to be said aloud?', { because: say('p:oddoc', 'He asked for a boat, and it was the only one tied up.') }), { scene: { ...n.view.scene, leaving: true } as View['scene'] });
      return a.verb === 'wait' || a.verb === 'judge' ? atTwo(n) : answer(oddoc(a, say));
    case 'gate':
    case 'gate-close':
      if (a.verb === 'see') return { ...n, step: 'gate-close', view: gate(n, 'table', [say('p:dorrem', 'You came down yourself. The last one never did.')]) };
      if (a.verb === 'order') return answer(say('p:dorrem', 'You heard. Open it, and count them as they come.', { because: say('p:dorrem', 'You said it in front of the men, so it is said.') }), { matters: n.view.matters.filter((m) => m.about !== 'f:shut-gate') });
      return a.verb === 'wait' ? atTwo({ ...n, nessit: n.nessit ?? { to: GATE, aim: 'open' } }) : answer(say('p:dorrem', a.verb === 'ask' ? 'Sixty. I counted from the wall. No spears that I could see.' : 'I need an order. Not talk.'));
    case 'two': {
      const who = a.to[0];
      if (a.verb === 'ask' || a.verb === 'order' || a.verb === 'tell') return answer(say('p:nessit', a.verb === 'ask' ? 'Drusk is no fool. He asked twice who is warden now.' : 'I will see to it.'));
      return who && LATE[who] ? late(n, who, a) : atDawn(n);
    }
    case 'late': {
      const who = (n.view.scene as MeetingScene).who[0]!, known = LATE[who]!;
      return a.verb === 'wait' ? atDawn({ ...n, people: who === 'p:ulpet' ? 'ulpet' : who === 'p:harket' ? 'harket' : null }) : answer(say(who, (a.about && known.about[a.about]) ?? known.other));
    }
    case 'dawn':
      if (a.verb === 'offer' || a.verb === 'promise' || a.verb === 'yield' || n.heardNo > 1) return { ...n, step: 'asked', view: { ...asked, scene: { ...asked.scene, behind: behindYou(n).filter((b) => !asked.scene.who.some((p) => p === b.who)) } } };
      if (a.verb === 'wait') return { ...n, step: 'asked', view: asked };
      return { ...answer(say('p:drusk', a.verb === 'ask' ? 'My mother is buried on that side. I know where the grass is.' : 'Say that again when they stand in your yard.'), { scene: { ...n.view.scene, leaving: n.heardNo > 0 } as View['scene'] }), heardNo: n.heardNo + 1 };
    case 'asked': return { ...n, step: 'afternoon', view: { ...afternoon, vows: a.verb === 'promise' ? [...afternoon.vows, sworn(a)] : afternoon.vows } };
    case 'afternoon':
      if (a.verb !== 'wait') return answer(say('p:dorrem', a.verb === 'ask' ? 'Ulpet has them in her barn. She has said nothing. That is not like her.' : 'As you say.'));
      return run(n, a, day, woken.now, { ...n, step: 'woken', view: { ...woken, vows: n.view.vows } });
    case 'woken':
    case 'after': {
      if (a.verb !== 'wait') return a.venue === 'letter' ? { ...n, view: { ...n.view, riders: { free: 2, back: [on(18, 6), on(19, 12)] }, matters: [] } } : answer(say('p:nessit', 'Next time I wake you.'));
      const till = typeof a.until === 'number' ? a.until : n.view.now + 20 * 1440;
      const view: View = { ...n.view, scene: { kind: 'map' }, woken: null, gear: 'run', now: till, door: [], can: waits(till), strip: n.view.strip.filter((p) => p.at > till), matters: n.view.matters.filter((m) => (m.due?.value ?? till + 1) > till) };
      return run(n, a, day, till, { ...n, step: 'after', view });
    }
  }
}

type Say = (who: PersonId | null, text: string, more?: Partial<Line>) => Line;
function oddoc(a: Act, say: Say): Line {
  if (a.verb === 'ask') return a.about === 'p:caught' ? say('p:oddoc', 'He will not say where he is from. He is wet to the neck.') : say('p:oddoc', 'Ask the men who carried him.', { couldSay: ['p:caught'] });
  return a.verb === 'refuse' ? say('p:oddoc', 'Then you come up with me and tell them that.') : say('p:oddoc', 'They heard you. It does not dry their clothes.', { because: say('p:oddoc', 'They stand behind me, and they have not been asked anything.') });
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
/** What the errand of the night has changed stays changed in the next canned View. */
function kept(n: Night, v: View): View {
  if (n.nessit) return v;
  const gate = night.matters.filter((m) => m.about === 'f:shut-gate');
  return { ...v, table: [nessit, null, null, null, null, null, null], strip: v.strip.filter((p) => p.label.key !== 'night.nessit.back'), matters: [...gate, ...v.matters] };
}

function onTheMap(n: Night, a: Act, answer: (l: Line, more?: Partial<View>, minutes?: number) => Night, say: Say): Night {
  const { view } = n;
  if (a.verb === 'see') {
    if (a.at === CELLAR) return { ...n, step: 'cellar', went: 'cellar', view: kept(n, cellarHall) };
    return { ...n, step: 'gate', went: 'gate', view: gate(n, 'hall', [say('p:dorrem', 'Sixty, and not one of them from here. I open when somebody says so.')]) };
  }
  if (a.verb === 'order' && a.say) {
    const to = a.say.about ?? GATE;
    const about = to === GATE ? 'f:shut-gate' : to === CELLAR ? 'f:cellar' : 'f:far-bank';
    return {
      ...n, nessit: { to, aim: a.say.aim },
      view: {
        ...view, table: [null, null, null, null, null, null, null],
        people: view.people.map((p) => (p.who.id === 'p:nessit' ? { ...p, at: moment(view.now).saw(to as PlaceId) } : p)),
        matters: view.matters.filter((m) => m.about !== about), can: view.can.filter((f) => !f.to.includes('p:nessit')),
        strip: [{ at: TWO, label: say('p:nessit', 'I am back when it is done.'), sure: 'told' as const }, ...view.strip],
        meanwhile: [...view.meanwhile, say('p:nessit', 'Then you sit here without a lamp until I am back.')],
      },
    };
  }
  if (a.verb === 'ask') {
    const about: Record<string, string> = {
      'p:dorrem': 'He does what he is told. He has not been told.', 'p:oddoc': 'The ferrymen listen to him. Mostly he does not have to say anything.',
      'p:drusk': 'He leads the riders. My aunt sold him a goat once and he brought it back.', 'l:long-table': 'Two days upriver. The old warden went there every harvest, and came home quiet.',
    };
    return answer(say('p:nessit', about[a.about ?? ''] ?? 'I keep a door. Ask Ulpet.', { couldSay: ['p:ulpet'] }));
  }
  return a.verb === 'wait' ? atTwo(n) : answer(say('p:nessit', 'If you say so.'), {}, 0);
}

/** Two people who come in with news, and who have no canned face. */
const second: Face = { ...dorrem, id: 'p:second', name: "Dorrem's second", seed: 9133, age: 31, bearing: pose('looking-down', { tired: 2 }), wears: [] };
const cook: Face = { ...ulpet, id: 'p:cook', name: 'the cook', seed: 2718, age: 48, bearing: pose('looking-down', { tired: 2 }), wears: [] };

/** The gate has no canned view of its own. It borrows the cellar's, with Dorrem and his order. */
function gate(n: Night, venue: 'hall' | 'table', said: Line[]): View {
  const now = venue === 'hall' ? 1325 : n.view.now + 5, m = moment(now);
  const talk = (verb: Form['verb'], more: Partial<Form>) => form(verb, GATE, venue, ['p:dorrem'], 5, { seenBy: venue === 'hall' ? ['p:second'] : [], ...more });
  const face = as(dorrem, pose(venue === 'hall' ? 'jaw-set' : 'hands-busy'));
  const v = kept(n, cellarHall);
  return {
    ...v, now, at: GATE,
    people: v.people.map((p) => (p.who.id === 'p:dorrem' ? { ...p, who: face, at: m.saw(GATE as PlaceId) } : p)),
    matters: [...night.matters.filter((x) => x.about === 'f:cellar' && n.nessit?.to !== CELLAR), ...v.matters.filter((x) => x.about !== 'f:shut-gate')],
    scene: { kind: 'meeting', venue, who: ['p:dorrem'], leaving: false, said: [...(n.view.scene.kind === 'meeting' ? n.view.scene.said : []), ...said], ...(venue === 'hall' ? { behind: [{ of: 'p:dorrem' as const, who: 'p:second' as const, men: m.saw(4) }] } : {}) },
    can: [
      talk('order', { about: [GATE], aims: ['open', 'hold', 'guard'], parts: ['aim', 'means', 'doNot', 'tellMe'], full: 5, nots: [{ aim: 'take', about: 's:grain' }], means: { stock: { grain: 8 }, bands: [], people: [] } }),
      talk('ask', { about: ['f:shut-gate', 'p:ulpet', 'l:nearly-there'], parts: ['about'] }),
      ...(venue === 'hall' ? [form('see', GATE, 'table', ['p:dorrem'], 5)] : []),
      form('wait', GATE, venue, [], TWO - now, { untils: [TWO] }),
    ],
  };
}

function atTwo(n: Night): Night {
  const opened = n.nessit?.to === GATE && n.nessit.aim !== 'hold';
  const { line } = moment(TWO);
  const other = n.went === 'cellar' ? null
    : n.nessit?.to === CELLAR ? line('p:nessit', 'I got between them. He is alive, and I have a cut lip.', 'rehearsal', { because: line('p:nessit', 'You said nothing about how.', 'rehearsal') })
    : line('p:cook', 'They took him down to the water. I went back in.', 'rehearsal', { because: line('p:cook', 'Six of them, and I had a ladle.', 'rehearsal') });
  const gateLine = opened ? two.meanwhile
    : n.went === 'gate' ? [line('p:dorrem', 'Sixty-one. One was born on the road.', 'rehearsal')]
    : [line('p:second', 'They are still out there. All but two.', 'rehearsal', { because: line('p:second', 'It froze. Dorrem had no order.', 'rehearsal') })];
  const heard = n.view.vows.some((v) => v.vow.id === 'v:hearing');
  // Two people are dead, or one is. Somebody comes in and says so. The rest are lines.
  const worst = !opened && n.went !== 'gate' ? gateLine[0]! : other?.who === 'p:cook' ? other : null, came = worst?.who === 'p:second' ? second : cook;
  const meanwhile = [...gateLine, ...(other ? [other] : [])].filter((l) => l !== worst);
  return {
    ...n, step: 'two', heardNo: 0, lines: [...n.lines, ...meanwhile],
    view: {
      ...two, meanwhile, woken: worst ? { by: worst.who, news: worst, came: TWO } : null,
      people: worst ? [...two.people.filter((p) => p.who.id !== came.id), { who: came, at: moment(TWO).saw('l:eel-weir' as PlaceId), post: null, heard: [] }] : two.people, vows: two.vows.filter((v) => (v.vow.id === 'v:barn' ? opened : heard)), strip: two.strip.filter((p) => heard || p.label.fact !== 'f:hearing'),
      can: two.can.map((f) => ({ ...f, about: f.about.filter((r) => opened || (r !== 'v:barn' && r !== 'f:gate-open')) })),
    },
  };
}
/** The one talk there is time for before it gets light. */
const LATE: Partial<Record<PersonId, { first: string; about: Record<string, string>; other: string }>> = {
  'p:ulpet': {
    first: "You want people behind you at first light. I'll stand there, and thirty with me. What else?",
    about: { [FAR]: 'They came for grass in my mother\u2019s time too. She let them have the low meadow, and nobody died of it.', 'f:far-bank': 'They came for grass in my mother\u2019s time too. She let them have the low meadow, and nobody died of it.', 'v:barn': 'My beans last sixty people nine days. After that they are your beans.' },
    other: 'Say it to them in the morning, and say it so that my people hear it too.',
  },
  'p:ferryman': {
    first: "I've sold Drusk rope for ten years. He counts it, and he pays. What do you want to know?",
    about: { 'f:far-bank': "Their grass is finished. He won't say that first, because it shames him. Ask him about it and he will talk." },
    other: 'I only know the river.',
  },
  'p:harket': {
    first: 'I can bring ten men into the yard. They are old, but nobody sees that from the far bank.',
    about: { 'f:far-bank': 'I stood beside the old warden when they came six years ago. He gave them one day to graze, and they took one day.' },
    other: 'Ten men, at first light. I said it, so they will be there.',
  },
};
function late(n: Night, who: PersonId, a: Act): Night {
  const now = TWO + 10, m = moment(now), f = two.can.find((x) => x.verb === 'see' && x.to.some((p) => p === who))!;
  return {
    ...n, step: 'late',
    view: {
      ...n.view, now, at: a.at, woken: null, meanwhile: n.view.meanwhile, scene: { kind: 'meeting', venue: 'hall', who: [who], leaving: false, said: [m.line(who, LATE[who]!.first, 'rehearsal', { at: now })] },
      can: [form('ask', a.at, 'hall', [who], 5, { about: f.about.filter((r) => LATE[who]!.about[r]), parts: ['about'] }), form('wait', a.at, 'hall', [], DAWN - now, { untils: [DAWN] })],
    },
  };
}
function atDawn(n: Night): Night {
  return { ...n, step: 'dawn', view: { ...dawn, scene: { ...dawn.scene, behind: [dawn.scene.behind[0]!, ...behindYou(n)] }, can: dawn.can.map((f) => (n.people === 'ulpet' ? f : { ...f, to: f.to.filter((p) => p !== 'p:ulpet') })) } };
}
function behindYou(n: Night) {
  const m = moment(DAWN);
  return [
    ...(n.people === 'ulpet' ? [{ of: 'p:you' as const, who: ulpet.id, men: m.saw(30) }] : n.people === 'harket' ? [{ of: 'p:you' as const, who: harket.id, men: m.saw(10) }] : []),
    { of: 'p:you' as const, who: nessit.id, men: null },
  ];
}
function sworn(a: Act): View['vows'][number] {
  return { vow: { id: 'v:what-for', kind: 'promise', by: 'p:you', to: a.to, words: a, heard: a.before, due: null, state: 'open' }, state: moment(DAWN).saw('open' as const), text: 'You said before both families what you came for.' };
}
const waits = (at: Minute): Form[] => [
  form('wait', 'l:eel-weir', 'hall', [], 0, { untils: [at + 7 * 1440, at + 30 * 1440] }),
  form('ask', 'l:eel-weir', 'hall', ['p:nessit'], 5, { about: ['p:dorrem', 'p:ulpet', FAR], parts: ['about'] }),
];
/** The days go by one at a time, so that the strip and *Stop* have something to do. */
async function run(n: Night, a: Act, day: EachDay, till: Minute, then: Night): Promise<Night> {
  const base = named(n);
  for (let at = (Math.floor(base.now / 1440) + 1) * 1440 + 360; at < till; at += 1440) {
    const v: View = { ...base, now: at, gear: 'run', scene: { kind: 'map' }, woken: null, door: [], matters: [], can: waits(at), date: { ...base.date, day: (Math.floor(at / 1440) % 30) + 1, month: Math.floor(at / 43200) % 12 + 1 }, strip: base.strip.filter((p) => p.at > at) };
    if (await day(v)) { a.until = at; return { ...n, step: 'after', view: v }; }
  }
  return { ...then, view: { ...then.view, date: { ...then.view.date, day: (Math.floor(till / 1440) % 30) + 1, month: Math.floor(till / 43200) % 12 + 1 } } };
}
