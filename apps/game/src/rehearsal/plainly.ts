/** What the page itself says in the first night: who somebody is to you, how things stand, what happens if you do nothing, what you could answer, and what came of it. */
import type { Act, Form, Goal, Line, PersonId, Ref, View } from '@holds/contracts';
import { moment } from '@holds/contracts/canned/parts/say';
import { caught, hangs, harket, heard, nessit, oddoc, pays, sentAway, ulpet } from '@holds/contracts/canned/parts/eel-weir';
import { begin, lacks, toAct } from '../game/draft.ts';
import type { Draft } from '../game/types.ts';
import type { Plain } from '../plainly.ts';
import type { Night } from './night.ts';

const GATE = 'l:eel-weir/gate', CELLAR = 'l:eel-weir/cellar';
/** Nobody in the town says these. */
const says = (v: View, text: string): Line => moment(v.now).line(null, text, 'rehearsal');
const withHim = (n: Night): PersonId => (n.view.scene.kind === 'meeting' ? n.view.scene.who[0]! : nessit.id);

/** Who somebody is to you, and what you need to know to follow them. */
function whoIs(n: Night): string | null {
  switch (n.step) {
    case 'name': return 'Your doorkeeper. She has worked in this house for years.';
    case 'cellar': return 'He leads the ferrymen. He and five of his men pulled the old warden out of the river tonight.';
    case 'cellar-close': return 'He leads the ferrymen. You are alone with him now.';
    case 'caught': return "The ferrymen caught him tonight with the old warden's cloak. You have never seen him before.";
    case 'gate': case 'gate-close': return 'He is the captain of your guard. He has eleven men on duty tonight.';
    case 'report': return 'Your doorkeeper. You sent her out at ten.';
    case 'late': return { [ulpet.id]: "She and Harket are the heads of the two big families. She keeps the town's grain.", [harket.id]: 'He and Ulpet are the heads of the two big families. They made you warden last night.' }[withHim(n)] ?? 'He takes people over the river at night. He has sold rope to Drusk for ten years.';
    case 'dawn': return 'He leads the horse herders on the other side of the river. You have never met him.';
    case 'asked': return 'They are the heads of the two big families. They made you warden last night.';
    case 'afternoon': return `He is the captain of your guard. ${n.went === 'gate' ? 'You were with him at the gate last night.' : 'You did not go to the gate last night.'}`;
    case 'hearing': return 'Oddoc leads the ferrymen. He says that the prisoner killed the old warden.';
    case 'woken': return 'Your doorkeeper. She decides what reaches you while you sleep or work.';
    default: return null;
  }
}
/** How things stand, and what happens if you do nothing. */
function stands(n: Night, v: View): string[] {
  const can = (verb: Form['verb']) => v.can.some((f) => f.verb === verb);
  switch (n.step) {
    case 'map':
      if (!n.nessit) return ['Three things cannot wait until morning. You can go to one of them yourself, and that takes until two. You can send Nessit, your doorkeeper, to another.'];
      return [`Nessit is ${n.nessit.to === GATE ? 'at the gate' : n.nessit.to === CELLAR ? 'in the cellar' : 'down at the river'} and comes back at two. Until then you can go to one of the other two yourself.`];
    case 'cellar':
      if (n.verdict) return ['You have decided what happens to the prisoner. There is nothing more to do here.'];
      return ['The old warden promised that nobody in Eelford is punished without a hearing. You are the judge now.', 'If you leave without a decision, he stays locked up here, and the ferrymen still want him dead.'];
    case 'cellar-close':
      if (v.can.some((f) => f.about.includes('f:hearing'))) return ["Until the 4th the prisoner would live in the ferrymen's house, and none of your people could talk to him."];
      if (v.can.some((f) => f.verb === 'promise' && f.about.includes('f:drowned'))) return ['Oddoc lent the old warden a boat, and he knew that it was leaking. Only he and you know this. His men believe that the prisoner killed the old warden.'];
      if (n.hearing) return ['The prisoner lives until the 4th. Then you hear his case, in front of the whole town.'];
      return ['You have to decide about the prisoner, but now nobody else is listening.', 'If you leave without a decision, the ferrymen still want him dead tonight.'];
    case 'caught': {
      const told = n.asked.some((k) => k.startsWith(`${caught.id} table f:drowned`)), mother = n.asked.some((k) => k.startsWith(`${caught.id} table f:shut-gate`));
      return [told ? 'He says that he tried to save the old warden. You have only his word for it.' : 'The ferrymen say that he killed the old warden, and they want to hang him tonight.', ...(mother ? ['His mother is one of the sixty farmers outside the gate.'] : []), ...(n.hearing ? ['You have promised him a hearing on the 4th.'] : [])];
    }
    case 'gate': case 'gate-close':
      if (!can('order')) return ['Gorvin has his order. There is nothing more to do here.'];
      return ['Sixty farmers stand outside in the frost, some of them with children. The river has flooded their farms.', 'If you give no order, the gate stays shut all night.'];
    case 'report':
      if (can('promise')) return ['Nessit has promised Ulpet something in your name. You had not told her what she may promise. Ulpet will want to be paid.'];
      if (n.nessit?.to === CELLAR) return ['The prisoner is alive.'];
      if (n.nessit?.to === GATE) return [n.nessit.aim === 'find-out' ? 'Nothing has changed at the gate. Gorvin opens it only if you order it yourself.' : 'The sixty farmers are safe for tonight.'];
      return ["The riders' horses are thin, and the grass on their side is gone. Now you know it before Drusk comes."];
    case 'two': return ['It is two in the morning. At dawn Drusk comes with forty riders. Your guards have to stay at the gate, so they will not stand beside you. There is time for one more talk. Open the note about the riders and choose with whom.'];
    case 'late': {
      const who = withHim(n);
      if (who === harket.id) return ['He offers you ten men and asks for nothing. They will stand beside you when Drusk comes at dawn.'];
      if (who !== ulpet.id) return ['He knows why the riders are here. You can ask him. Drusk comes at dawn.'];
      return can('refuse') ? ['She offers you thirty people for the morning, and she wants something for it. Without her you have only Nessit beside you when Drusk comes.'] : ['Drusk comes at dawn.'];
    }
    case 'dawn': return [`He has come with a few of his 40 riders. The others wait at the river with the horses. Your guards have to stay at the gate. You have ${BESIDE[n.people ?? 'nobody'][0]}.`, 'The way up from the river goes through a field where your grain is growing.', 'If you do nothing, all his animals are across by noon.'];
    case 'asked': return can('promise') ? ['Both families are standing here. By tonight the whole town knows your answer, and people will measure you by it.'] : ['Your first night as warden is over. Now you can sleep.'];
    case 'afternoon': return ["You slept until after midday. All of Drusk's animals are across the river.", 'Nothing has to be decided now. When you are done here, end the talk and let time pass.'];
    case 'hearing': return n.verdict ? ['Everybody has heard what you decided.'] : [n.boat === 'aloud' ? 'Oddoc has said that his boat was leaking, and that he knew it.' : n.boat === 'kept' ? 'Oddoc has said nothing about the leaking boat. You and he are the only ones who know of it.' : 'You promised that the prisoner is heard today. Both of them have spoken.', 'Now you decide, and the whole town is listening.'];
    case 'woken': return v.can.some((f) => f.venue === 'letter') ? ['Marroc rules Oxwait, the big town two days\' walk up the river. Every year he takes part of your harvest. He has not agreed that you are the warden.', 'The true number is 420, one for each house. If you do not answer by the 20th, he hears nothing from you.'] : ['She held the letter back for ten days and has told you herself. What she does next time depends on what you tell her now.'];
    case 'after': return [n.verdict === null && n.hearing ? 'Nothing has to be decided before the hearing on the 4th. You can let time pass, or ask Nessit something.' : 'Nothing has to be decided today. You can let time pass, or ask Nessit something.'];
    default: return [];
  }
}
/** Who stands beside you at dawn, as it is said of them, and as it is held against his forty. */
const BESIDE = { ulpet: ["thirty of Ulpet's people with you", 'thirty people with you'], harket: ["ten of Harket's men with you", 'ten men with you'], nobody: ['only Nessit with you', 'one person with you'] } as const;

type Answers = NonNullable<Plain['answers']>;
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
  const hearing = (to: PersonId, text = 'Give him a hearing before the whole town, in three days') => answer(v, 'offer', to, { give: [heard] }, text, 'he stays alive until the 4th');
  switch (n.step) {
    case 'cellar': {
      if (n.verdict) return [];
      // Before his men he has said no to a hearing already.
      const no = n.lines.some((l) => l.key === 'answer.refuses.settle'), aside = alone(oddoc.id, 'Talk to Oddoc alone', 'his men will not hear what he says');
      return [
        ...(no ? aside : hearing(oddoc.id)), ...answer(v, 'judge', null, { want: [hangs] }, 'Hang him tonight', 'he dies without a hearing'), ...answer(v, 'judge', null, { want: [pays] }, 'Make him pay 30 pieces of silver', 'he has no money, so he has to work for the ferrymen until it is paid'),
        ...answer(v, 'judge', null, { want: [sentAway] }, 'Send him away over the river tonight', 'he may never come back'), ...answer(v, 'judge', null, { want: [] }, 'Let him go', 'the ferrymen still believe that he did it'),
        ...(no ? [] : aside), ...alone(caught.id, 'Talk to the prisoner alone', 'the ferrymen wait outside'),
      ];
    }
    case 'cellar-close':
      if (v.can.some((f) => f.about.includes('f:hearing'))) return [...answer(v, 'promise', oddoc.id, {}, 'Yes, I accept both conditions', 'the ferrymen keep him until the 4th', 'f:hearing'), ...answer(v, 'refuse', oddoc.id, {}, 'No, he stays in my cellar', 'one of your guards has to watch the door', 'f:hearing')];
      if (v.can.some((f) => f.verb === 'promise' && f.about.includes('f:drowned'))) return [
        ...answer(v, 'promise', oddoc.id, { give: goal(v, 'promise', 'give', (g) => g.that === 'learns' && !g.not) }, 'Yes, the whole town has to hear it', "everybody learns that it was Oddoc's boat", 'f:drowned'),
        ...answer(v, 'promise', oddoc.id, { give: goal(v, 'promise', 'give', (g) => g.that === 'learns' && !!g.not) }, 'No, this stays between us', 'his men go on believing that it was the prisoner', 'f:drowned')];
      return [...hearing(oddoc.id), ...(n.boat ? [] : answer(v, 'ask', oddoc.id, {}, 'Ask him how the old warden drowned', 'his men cannot hear it', 'f:drowned'))];
    case 'caught': return [...answer(v, 'promise', caught.id, { give: [heard] }, 'Promise him a hearing in three days', 'until the 4th nobody may hurt him'), ...answer(v, 'refuse', caught.id, {}, 'Say that there will be no hearing', 'the ferrymen still want him dead'), ...(n.asked.some((k) => k.startsWith(`${caught.id} table f:drowned`)) ? [] : answer(v, 'ask', caught.id, {}, 'Ask him what happened at the river', 'the ferrymen cannot hear it', 'f:drowned'))];
    case 'gate': case 'gate-close': return [
      ...answer(v, 'order', 'p:dorrem', { aim: 'open' }, 'Open the gate', 'sixty people need a warm place and food', GATE), ...answer(v, 'order', 'p:dorrem', { aim: 'hold' }, 'Keep it shut', 'they stay out in the frost until morning', GATE),
      ...alone('p:dorrem', 'Talk to Gorvin alone', 'his men will not hear what he says')];
    case 'report': return [...answer(v, 'promise', nessit.id, {}, 'Yes, I will pay Ulpet back', 'about four sacks of grain, out of your store'), ...answer(v, 'refuse', nessit.id, {}, 'No, I did not promise that', 'Nessit has to tell Ulpet tonight')];
    case 'late': { const give = v.can.find((x) => x.verb === 'promise')?.goals?.give?.slice(0, 1) ?? []; return [...answer(v, 'promise', ulpet.id, { give }, give[0]?.that === 'returns' ? 'Yes, I will pay you back' : 'Yes, you get a sack of grain', 'thirty of her people stand beside you at dawn'), ...answer(v, 'refuse', ulpet.id, {}, 'No', 'her people stay at home')]; }
    case 'dawn': {
      const all = goal(v, 'offer', 'give', (g) => g.that === 'moves' && g.n === undefined), ten = goal(v, 'offer', 'give', (g) => g.that === 'moves' && g.n !== undefined), silver = goal(v, 'offer', 'want', (g) => g.that === 'pays'), stop = goal(v, 'threaten', 'want', () => true), lose = goal(v, 'threaten', 'give', () => true), against = `he has 40 riders, and you have ${BESIDE[n.people ?? 'nobody'][1]}`;
      return [
        ...answer(v, 'yield', drusk, { give: all }, 'Yes, cross now', 'the animals trample part of your grain'), ...answer(v, 'offer', drusk, { give: ten }, 'Cross, but only ten at a time', 'the grain is safe, and Drusk has to agree'),
        ...answer(v, 'offer', drusk, { give: all, want: silver }, 'Cross, and pay 12 pieces of silver for the grass', 'Drusk has to agree'), ...answer(v, 'refuse', drusk, {}, 'No, stay on your side', against), ...answer(v, 'threaten', drusk, { give: lose, want: stop }, 'If you cross, we will fight you', 'he may take you at your word'),
      ];
    }
    case 'asked': {
      const why: Record<string, [string, string]> = {
        'l:eel-weir': ['Nobody in Eelford will go hungry', 'you promise it in front of both families'], 'w:long-table': ['Oxwait will never rule this town', 'you promise it, and Marroc of Oxwait will hear of it'],
        'n:river': ['Nothing is decided here without asking you', 'you promise it in front of both families'], 'w:you': ['Eelford will rule all the towns on this river', 'you promise it, and your neighbours will hear of it'], 'p:you': ['I will stay your warden, whatever happens', 'you promise it in front of both families'],
      };
      const give = v.can.find((x) => x.verb === 'promise')?.goals?.give ?? [], claim = goal(v, 'tell', 'claim', () => true)[0];
      return [...Object.keys(why).flatMap((k) => { const g = give.find((x) => x.who === k); return g ? answer(v, 'promise', null, { give: [g] }, ...why[k]!) : []; }), ...(claim ? answer(v, 'tell', null, { claims: claim }, 'I will tell you when I know it myself', 'they tell everybody that you gave no answer') : [])];
    }
    case 'hearing': return n.verdict ? [] : [
      ...answer(v, 'judge', null, { want: [] }, 'He is free', 'he can go home'), ...answer(v, 'judge', null, { want: [pays] }, 'He pays 30 pieces of silver', 'he works for the ferrymen until it is paid'),
      ...answer(v, 'judge', null, { want: [sentAway] }, 'He has to leave Eelford', 'he may never come back'), ...answer(v, 'judge', null, { want: [hangs] }, 'He is hanged', 'nobody can undo it')];
    case 'woken': {
      const count = (more: boolean) => goal(v, 'tell', 'claim', (g) => ((g.n ?? 0) > 400) === more)[0], write = (g: Goal | undefined, text: string, follows: string) => (g ? answer(v, 'tell', 'p:marroc', { claims: g }, text, follows) : []);
      return [...write(count(true), 'Write him the true number, 420', 'he knows how many men he can ask for'), ...write(count(false), 'Write 300', 'it is a lie, and he can send somebody to count'), ...answer(v, 'refuse', 'p:marroc', {}, 'Refuse to give him a number', 'he gets your letter tomorrow')];
    }
    default: return [];
  }
}

/** One line from the page after every act: what came of it. */
export function cameOf(was: Night, a: Act, is: Night): string | null {
  const reply = is.lines.at(-1), yes = a.verb === 'promise' || a.verb === 'offer';
  if (a.verb === 'ask') return reply && /all I'm going to say/.test(reply.text) ? 'He did not tell you everything, because his men are listening.' : null;
  if (is.step !== was.step && !['cellar-close', 'caught', 'gate-close', 'asked'].includes(is.step)) return null;
  if (a.verb === 'see') return 'You are alone together now. Nobody else hears you.';
  const judged = (today: boolean) => ({
    dies: today ? 'The prisoner is hanged tonight.' : 'You have ordered that the prisoner is hanged tonight.', pays: 'The prisoner has to work for the ferrymen until he has paid 30 pieces of silver.',
    'is-away': 'The ferrymen take the prisoner over the river tonight. He may never come back.', free: today ? 'The prisoner is free.' : 'The prisoner is free. Oddoc wants you to tell his men yourself.',
  })[is.verdict!] ?? null;
  switch (was.step) {
    // Where Nessit is now stands in the page's sentence already.
    case 'map': return null;
    case 'cellar': case 'cellar-close': case 'caught':
      if (a.verb === 'judge') return judged(false);
      if (a.verb === 'offer') return was.step === 'cellar' ? 'Oddoc says no. His men are listening. The prisoner is still alive.' : 'Oddoc agrees to the hearing, but he has two conditions.';
      if (a.about === 'f:hearing') return yes ? 'Oddoc agrees. The prisoner lives until the 4th.' : 'Oddoc agrees to the hearing. The prisoner stays in your cellar, under guard.';
      if (a.about === 'f:drowned') return is.boat === 'aloud' ? 'Oddoc will say in front of everybody that his boat was leaking.' : 'You have promised Oddoc to tell nobody about the boat.';
      if (a.to[0] === caught.id) return yes ? 'You have promised the prisoner a hearing on the 4th. Oddoc does not know it yet.' : 'You have refused him a hearing.';
      return a.verb === 'threaten' ? 'Oddoc does not give in.' : null;
    case 'gate': case 'gate-close': return a.verb !== 'order' ? null : a.say?.aim === 'open' ? 'The gate is open. The farmers come in, and they will sleep in Ulpet\'s barn.' : 'The gate stays shut. The farmers are still outside.';
    case 'report': return a.verb === 'promise' ? 'You owe Ulpet the grain that Nessit promised her.' : a.verb === 'refuse' ? 'Nessit goes to Ulpet and takes the promise back.' : null;
    case 'late': return a.verb === 'promise' ? 'Ulpet brings thirty people at dawn. You owe her what you promised.' : a.verb === 'refuse' ? 'Ulpet comes alone. Her people stay at home.' : null;
    case 'dawn': return is.step !== 'asked' ? null : is.let === 'over' ? (a.give.some((g) => g.n === 10) ? 'Drusk agrees. Ten animals at a time go over now. The last are across by noon.' : 'Drusk agrees. All his animals go over now, straight through the field with your grain.') : 'Drusk does not accept it. He crosses at noon without your permission.';
    case 'asked': return a.verb === 'promise' ? 'Both families have heard your promise.' : a.verb === 'tell' ? 'You have promised nothing. Both families have heard that too.' : null;
    case 'hearing': return a.verb === 'judge' ? judged(true) : null;
    default: return null;
  }
}

export function plainly(n: Night, v: View): Pick<Plain, 'plainly' | 'answers'> {
  const line = (text: string | null) => (text ? says(v, text) : null), means = stands(n, v);
  return { plainly: { who: line(whoIs(n)), means: line(means.join('\n') || null), came: line(n.came) }, answers: couldSay(n, v) };
}
