/** What the page itself says in the first night: who somebody is to you, how things stand, what happens if you do nothing, what you could answer, and what came of it. */
import type { Act, Form, Goal, Line, PersonId, Ref, View } from '@holds/contracts';
import { moment } from '@holds/contracts/canned/parts/say';
import { caught, hangs, harket, heard, nessit, oddoc, pays, sentAway, ulpet } from '@holds/contracts/canned/parts/eel-weir';
import { begin, lacks, toAct } from '../game/draft.ts';
import type { Draft } from '../game/types.ts';
import type { Night } from './night.ts';

const GATE = 'l:eel-weir/gate', CELLAR = 'l:eel-weir/cellar';
/** Nobody in the town says these. */
const says = (v: View, text: string): Line => moment(v.now).line(null, text, 'rehearsal');
const withHim = (n: Night): PersonId => (n.view.scene.kind === 'meeting' ? n.view.scene.who[0]! : nessit.id);

/** Who somebody is to you, and what you need to know to follow them. */
function whoIs(n: Night): string | null {
  const alone = n.view.scene.kind === 'meeting' && n.view.scene.venue === 'table';
  switch (n.step) {
    case 'name': case 'report': return 'Your doorkeeper. She wakes you, brings you the news, and carries your orders.';
    case 'cellar': return 'Leader of the ferrymen. Five of his men stand behind him.';
    case 'cellar-close': return 'Leader of the ferrymen. His men are outside and cannot hear you.';
    case 'caught': return 'A stranger. The ferrymen caught him tonight. They are outside and cannot hear you.';
    case 'gate': case 'gate-close': return `He commands your guard and keeps the gate. ${alone ? 'His men cannot hear you.' : 'Four of his men stand behind him.'}`;
    case 'late': return { [ulpet.id]: 'Head of one of the two families that own most of the land.', [harket.id]: 'Head of one of the two families that own most of the land.' }[withHim(n)] ?? 'He takes people and goods across the river, and he sells things to the riders.';
    case 'dawn': return 'Leader of the riders who camp across the river. You have never met him before.';
    case 'asked': return 'The heads of the two families that own most of the land. They chose you as warden last night.';
    case 'afternoon': return 'He commands your guard and keeps the gate.';
    case 'hearing': return 'The prisoner is accused of killing the old warden. Oddoc, the leader of the ferrymen, accuses him.';
    case 'woken': return 'Your doorkeeper. She has a letter for you.';
    default: return null;
  }
}
/** How things stand, and what happens if you do nothing. */
function stands(n: Night, v: View): string[] {
  const can = (verb: Form['verb']) => v.can.some((f) => f.verb === verb), ordered = !can('order');
  switch (n.step) {
    case 'map': {
      if (!n.nessit) return ['Three things cannot wait until morning. You can go to one of them yourself and send Nessit to another. Press one on the map.'];
      return [`Nessit ${n.nessit.to === GATE ? 'is at the gate' : n.nessit.to === CELLAR ? 'is in the cellar' : 'is down at the river'} and comes back at two in the morning. Until then you can go to one of the other two things yourself.`];
    }
    case 'cellar':
      if (n.verdict) return ['You have decided what happens to the prisoner. There is nothing more to do here.'];
      return ['You have heard only one side, and nobody says that he saw this man kill the old warden.', 'Nessit thinks they will hang him tonight if you don\'t stop them.'];
    case 'cellar-close':
      if (v.can.some((f) => f.about.includes('f:hearing'))) return ['If you agree, the trial is on the 4th, in front of the whole town. Nobody harms the prisoner until then.'];
      if (n.hearing) return ['The trial is on the 4th. The prisoner is safe until then.'];
      return ['If you go now, his men will still want to hang the prisoner tonight.'];
    case 'caught':
      return n.hearing ? ['The trial is on the 4th. The prisoner is safe until then.'] : ['The ferrymen want to hang him tonight for killing the old warden.'];
    case 'gate': case 'gate-close':
      if (ordered) return ['Dorrem has his order. There is nothing more to do here.'];
      return ['Sixty farmers and their families stand outside in the cold. At night the gate opens only if the warden orders it, and that is you.', 'If you do nothing, it stays shut until morning.'];
    case 'report':
      return can('promise') ? ['You said nothing about where the farmers should sleep or what they should eat, so Nessit decided that herself.', 'She made a promise to Ulpet in your name.'] : ['It is two in the morning. Drusk and his riders come at dawn.'];
    case 'two': return ['It is two in the morning. Drusk and his riders come at dawn. You have time for one talk, or you can sleep until then.'];
    case 'late': return can('refuse') ? ['Drusk comes at dawn with forty riders. So far you have only Nessit with you.'] : ['This is the last talk you have time for. Drusk and his riders come at dawn.'];
    case 'dawn': {
      const mine = n.people === 'ulpet' ? '30 people with you' : n.people === 'harket' ? '10 people with you' : 'only Nessit with you';
      return [`He has 40 riders here. You have ${mine}. Your eleven guards have to stay at the gate.`, 'If you do nothing, his riders and all their horses are across by noon.'];
    }
    case 'asked': return can('promise') ? ['The whole town will hear what you answer, and both families will remind you of it.'] : ['Your first night as warden is over. You can sleep now.'];
    case 'afternoon': return ['You have slept until the afternoon. Nothing has to be decided today. When you are done here, let time pass.'];
    case 'hearing': return n.verdict ? ['You have decided, and everybody has heard it.'] : ['The whole town is here and hears what you decide. Nobody has said that he saw this man kill the old warden.', ...(n.boat === 'kept' ? ['You promised Oddoc to keep it secret that his boat leaked.'] : [])];
    case 'woken': return v.can.some((f) => f.venue === 'letter') ? ['Marroc rules Oxwait, a much bigger town two days up the river. He has not agreed that you are the warden.', 'He wants your answer by the 20th.'] : ['Your answer is on its way to Oxwait.'];
    case 'after': return [n.verdict === null && n.hearing ? 'Nothing has to be decided before the trial on the 4th. Let time pass, or ask Nessit something.' : 'Nothing has to be decided now. Let time pass, or ask Nessit something.'];
    default: return [];
  }
}

type Answers = NonNullable<View['answers']>;
/** One answer, if there is a form for it. */
function answer(v: View, verb: Form['verb'], to: PersonId | null, known: Partial<Draft>, text: string, follows: string | null = null, about?: Ref): Answers {
  const form = v.can.find((f) => f.verb === verb && !f.blocked && (to === null || f.to.includes(to)) && (about === undefined || f.about.includes(about)));
  if (!form) return [];
  const d = begin(form, { ...known, ...(about ? { about } : {}), ...(to ? { to: [to] } : {}) });
  return lacks(form, d) === null ? [{ act: toAct(v, form, d), says: says(v, text), follows: follows ? says(v, follows) : null }] : [];
}
const goal = (v: View, verb: Form['verb'], side: 'give' | 'want' | 'claim', is: (g: Goal) => boolean): Goal[] => v.can.find((f) => f.verb === verb && f.goals?.[side]?.some(is))?.goals![side]!.filter(is).slice(0, 1) ?? [];

function couldSay(n: Night, v: View): Answers {
  const drusk: PersonId = 'p:drusk', alone = (to: PersonId, text: string, why: string) => answer(v, 'see', to, {}, text, why);
  const judged = (free: boolean) => [
    ...answer(v, 'judge', null, { want: [hangs] }, 'Hang him', n.step === 'hearing' ? 'he dies today, and you cannot undo it' : 'he dies tonight, and you cannot undo it'),
    ...(n.step === 'hearing' ? [] : answer(v, 'offer', oddoc.id, { give: [heard] }, 'Hold a trial on the 4th, in front of everybody', 'the ferrymen have to wait three days')),
    ...answer(v, 'judge', null, { want: [pays] }, 'Let him pay the ferrymen 30 silver', 'then he goes free'),
    ...answer(v, 'judge', null, { want: [sentAway] }, 'Send him away across the river', 'he may not come back'),
    ...(free ? answer(v, 'judge', null, { want: [] }, 'Let him go free', 'the ferrymen get nothing') : []),
  ];
  switch (n.step) {
    case 'cellar': {
      if (n.verdict) return [];
      // Before his men he has said no to a trial already.
      const no = n.lines.some((l) => l.key === 'answer.refuses.settle'), first = judged(false), aside = alone(oddoc.id, 'Talk to Oddoc alone', 'his men cannot hear you then');
      return [...(no ? aside : []), ...first.filter((a) => !(no && a.act.verb === 'offer')), ...answer(v, 'ask', caught.id, {}, 'Ask the prisoner what happened', null, 'f:drowned'), ...(no ? [] : aside)];
    }
    case 'cellar-close':
      if (v.can.some((f) => f.about.includes('f:hearing'))) return [...answer(v, 'promise', oddoc.id, {}, 'Say yes to both', null, 'f:hearing'), ...answer(v, 'refuse', oddoc.id, {}, 'Say no', 'he wants the prisoner to stay in his house', 'f:hearing')];
      if (v.can.some((f) => f.verb === 'promise' && f.about.includes('f:drowned'))) return [
        ...answer(v, 'promise', oddoc.id, { give: goal(v, 'promise', 'give', (g) => g.that === 'learns' && !g.not) }, 'Everybody has to hear it', null, 'f:drowned'),
        ...answer(v, 'promise', oddoc.id, { give: goal(v, 'promise', 'give', (g) => g.that === 'learns' && !!g.not) }, 'Promise him to keep it secret', null, 'f:drowned')];
      return [...answer(v, 'offer', oddoc.id, { give: [heard] }, 'Hold a trial on the 4th, in front of everybody', 'Oddoc has to agree'),
        ...(n.boat ? [] : answer(v, 'ask', oddoc.id, {}, 'Ask him how the old warden drowned', null, 'f:drowned'))];
    case 'caught': return [...answer(v, 'promise', caught.id, { give: [heard] }, 'Promise him a trial on the 4th', 'the ferrymen have to wait three days'), ...answer(v, 'refuse', caught.id, {}, 'Say no'), ...answer(v, 'ask', caught.id, {}, 'Ask him what happened in the river', null, 'f:drowned')];
    case 'gate': case 'gate-close': return [
      ...answer(v, 'order', 'p:dorrem', { aim: 'open' }, 'Open the gate and let them in', 'you have to feed sixty more people', GATE), ...answer(v, 'order', 'p:dorrem', { aim: 'hold' }, 'Keep the gate shut tonight', 'it freezes until morning', GATE),
      ...answer(v, 'ask', 'p:dorrem', {}, 'Ask who these people are', null, 'f:shut-gate'), ...alone('p:dorrem', 'Talk to Dorrem alone', 'his men cannot hear you then')];
    case 'report': return [...answer(v, 'promise', nessit.id, {}, 'Say yes, you will keep that promise'), ...answer(v, 'refuse', nessit.id, {}, 'Say no, you never promised that', 'then Nessit has broken her word to Ulpet')];
    case 'late': { const f = v.can.find((x) => x.verb === 'promise'), give = f?.goals?.give?.slice(0, 1) ?? []; return [...answer(v, 'promise', ulpet.id, { give }, 'Promise her that', 'thirty of her people stand with you at dawn'), ...answer(v, 'refuse', ulpet.id, {}, 'Say no', 'her people stay at home')]; }
    case 'dawn': {
      const all = goal(v, 'offer', 'give', (g) => g.that === 'gets'), ten = goal(v, 'offer', 'give', (g) => g.that === 'moves'), silver = goal(v, 'offer', 'want', (g) => g.that === 'pays'), stop = goal(v, 'threaten', 'want', () => true), lose = goal(v, 'threaten', 'give', () => true);
      const mine = n.people === 'ulpet' ? 'your 30 against his 40' : n.people === 'harket' ? 'your 10 against his 40' : 'you are alone against his 40';
      return [
        ...answer(v, 'yield', drusk, { give: all }, 'Let them cross now', 'the horses will trample part of your young grain'), ...answer(v, 'offer', drusk, { give: ten }, 'Let them cross, but only ten at a time', 'Drusk has to agree, and your people can count them'),
        ...answer(v, 'offer', drusk, { give: all, want: silver }, 'Let them cross if they pay 12 silver', 'Drusk may not agree'), ...answer(v, 'refuse', drusk, {}, 'Say no', 'his 40 riders can cross without your permission'), ...answer(v, 'threaten', drusk, { give: lose, want: stop }, 'Warn him that you will fight them', mine),
      ];
    }
    case 'asked': {
      const f = v.can.find((x) => x.verb === 'promise'), why: Record<string, [string, string | null]> = {
        'w:long-table': ['Free the town from Marroc of Oxwait', 'you would stop paying him a part of every harvest'], 'l:eel-weir': ['Make sure that nobody here goes hungry', null],
        'w:you': ['Rule all the towns on the river', null], 'n:river': ['Ask the people before you decide things', null], 'p:you': ['Stay in power', null],
      };
      return [...(f?.goals?.give ?? []).flatMap((g) => { const it = why[g.who]; return it ? answer(v, 'promise', null, { give: [g] }, it[0], it[1]) : []; }), ...answer(v, 'tell', null, { claims: goal(v, 'tell', 'claim', () => true)[0]! }, 'Say that you don\'t know yet')];
    }
    case 'hearing': return n.verdict ? [] : judged(true);
    case 'woken': { const count = (more: boolean) => goal(v, 'tell', 'claim', (g) => (more ? (g.n ?? 0) > 400 : (g.n ?? 0) < 400))[0]; const write = (g: Goal | undefined, text: string, follows: string | null) => (g ? answer(v, 'tell', 'p:marroc', { claims: g }, text, follows) : []);
      return [...write(count(true), 'Write him the true number: 420', null), ...write(count(false), 'Write him a smaller number: 300', 'that is a lie, and he may find out'), ...answer(v, 'refuse', 'p:marroc', {}, 'Write that you won\'t tell him')]; }
    default: return [];
  }
}

/** One line from the page after every act: what came of it. */
export function cameOf(was: Night, a: Act, is: Night): string | null {
  const reply = is.lines.at(-1), yes = a.verb === 'promise' || a.verb === 'offer';
  if (a.verb === 'ask') return reply && /I don't know|That's all I'm going to say/.test(reply.text) ? 'You did not get an answer to your question.' : null;
  if (is.step !== was.step && !['cellar-close', 'caught', 'gate-close', 'asked'].includes(is.step)) return null;
  if (a.verb === 'see') return 'You are alone together now. The others cannot hear you.';
  switch (was.step) {
    case 'map': return a.verb === 'order' ? 'Nessit is on her way.' : null;
    case 'cellar': case 'cellar-close': case 'caught':
      if (a.verb === 'judge') return { dies: 'You have decided: the prisoner hangs tonight.', pays: 'You have decided: the prisoner pays 30 silver and goes free.', 'is-away': 'You have decided: the prisoner is taken across the river.', free: 'You have decided: the prisoner goes free.' }[is.verdict!] ?? null;
      if (a.verb === 'offer') return was.step === 'cellar' ? 'Oddoc says no to the trial, in front of his men.' : 'Oddoc agrees to the trial, but he wants two things for it.';
      if (a.about === 'f:hearing') return yes ? 'You have agreed. Oddoc will wait for the trial.' : 'You have not agreed on where the prisoner stays.';
      if (a.about === 'f:drowned') return is.boat === 'aloud' ? 'Oddoc will tell everybody about the boat himself.' : 'You have promised to keep the secret of the boat.';
      if (a.to[0] === caught.id) return yes ? 'He gets his trial on the 4th.' : 'You have said no to him.';
      return a.verb === 'threaten' ? 'Oddoc does not give in.' : null;
    case 'gate': case 'gate-close': return a.verb === 'order' ? (a.say?.aim === 'open' ? 'Dorrem opens the gate and lets the farmers in.' : 'The gate stays shut tonight.') : null;
    case 'report': return a.verb === 'promise' ? 'You will pay Ulpet what Nessit promised her.' : a.verb === 'refuse' ? 'You owe Ulpet nothing, and Nessit has to tell her that.' : null;
    case 'late': return a.verb === 'promise' ? 'Ulpet says yes. Thirty of her people will stand with you at dawn.' : a.verb === 'refuse' ? 'Ulpet will come alone.' : null;
    case 'dawn': return is.step !== 'asked' ? null : is.let === 'over' ? 'Drusk agrees and rides back to his people.' : 'Drusk does not agree. His riders will cross the river at noon without your permission.';
    case 'asked': return a.verb === 'promise' ? 'You have told both families what you will do as warden.' : a.verb === 'tell' ? 'You have told both families that you don\'t know yet.' : null;
    case 'hearing': return a.verb === 'judge' ? { dies: 'You have decided: the prisoner dies.', pays: 'You have decided: the prisoner pays 30 silver.', 'is-away': 'You have decided: the prisoner has to leave the town for ever.', free: 'You have decided: the prisoner goes free.' }[is.verdict!] ?? null : null;
    default: return null;
  }
}

export function plainly(n: Night, v: View): Pick<View, 'plainly' | 'answers'> {
  const line = (text: string | null) => (text ? says(v, text) : null), means = stands(n, v);
  return { plainly: { who: line(whoIs(n)), means: line(means.join('\n') || null), came: line(n.came) }, answers: couldSay(n, v) };
}
