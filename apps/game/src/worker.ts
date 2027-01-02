/** The rules run here, away from the page. The only file of the game that knows them, and the only one that ever holds a State. */
import type { Act, Kernel, Save, Setup, State } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { whole } from '@holds/whole';
import type { Asked, Told, Turn } from './game/player.ts';

const send = (t: Told) => (self as unknown as { postMessage(t: Told): void }).postMessage(t);
let kernel: Kernel | null = null;
let state: State | null = null;
let reign: { seed: number; setup: Setup; acts: Act[]; snapshot?: Save['snapshot'] } | null = null;
let dayAnswered: ((stop: boolean) => void) | null = null;
/** An act broke the rules half way, so the state cannot be trusted. The act was never written down. */
let spoilt = false;

self.onmessage = (e: MessageEvent<Asked>) => {
  const m = e.data;
  if (m.do === 'day') { dayAnswered?.(m.stop); return; }
  // The book can be read while nothing else is asked, and it changes nothing.
  if (m.do === 'book') { send({ is: 'book', page: kernel && state ? kernel.book(state, m.ask) : { entries: [], more: false } }); return; }
  void answer(m).then((t) => send(t ? { is: 'turn', turn: t } : { is: 'nothing' }), (why: unknown) => {
    send({ is: 'broke', why: why instanceof Error ? `${why.message}\n${why.stack ?? ''}` : String(why) });
  });
};

async function answer(m: Exclude<Asked, { do: 'day' } | { do: 'book' }>): Promise<Turn | null> {
  kernel ??= whole('on' in m && m.on ? (await import('./country/steppe.ts')).mongolia : content);
  switch (m.do) {
    case 'begin':
      reign = { seed: m.seed, setup: m.setup, acts: [] };
      state = kernel.begin(m.seed, m.setup);
      return turn(null);
    case 'open':
      reign = { seed: m.save.seed, setup: m.save.setup, acts: [...m.save.acts], ...(m.save.snapshot ? { snapshot: m.save.snapshot } : {}) };
      state = replay(kernel, reign.acts.length);
      return turn(null);
    case 'act':
      spoilt = true;
      return play(kernel, m.act);
    case 'back': {
      if (!reign || (reign.acts.length === 0 && !spoilt)) return null;
      const keep = m.to === 'midwinter' ? reign.snapshot?.after ?? 0 : spoilt ? reign.acts.length : reign.acts.length - 1;
      reign.acts.length = Math.min(keep, reign.acts.length);
      if (reign.snapshot && reign.snapshot.after > reign.acts.length) delete reign.snapshot;
      state = replay(kernel, reign.acts.length);
      spoilt = false;
      return turn(null);
    }
  }
}
/** From the last midwinter if there is one before that act, otherwise from the beginning. */
function replay(k: Kernel, upTo: number): State {
  const from = reign!.snapshot && reign!.snapshot.after <= upTo ? reign!.snapshot : null;
  let s = from ? structuredClone(from.state) : k.begin(reign!.seed, reign!.setup);
  for (const a of reign!.acts.slice(from?.after ?? 0, upTo)) s = k.play(s, a).state;
  return s;
}
/** The page answers after each day, so *Stop* always means the day that is on the screen, and the page sets the pace. */
async function play(k: Kernel, act: Act): Promise<Turn> {
  const days = k.run(state!, act);
  let day = days.next();
  while (!day.done) {
    const answered = new Promise<boolean>((ok) => { dayAnswered = ok; });
    send({ is: 'day', view: day.value });
    day = days.next(await answered);
  }
  state = day.value.state;
  reign!.acts.push(day.value.act);
  spoilt = false;
  const t = turn(day.value.act);
  if (t.view.pause !== 'midwinter') return t;
  reign!.snapshot = { after: reign!.acts.length, state: structuredClone(state) };
  return { ...t, snapshot: reign!.snapshot };
}
function turn(act: Act | null): Turn {
  const s = state!, who = s.slices.court.leader;
  return { view: kernel!.view(s, who), ledger: kernel!.ledger(s, who), hash: kernel!.hash(s), act, acts: reign!.acts.length };
}
