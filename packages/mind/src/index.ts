import type { Kit, Make, MindApi } from '@holds/contracts';
import { contact, drawCircle, drawCode, fit, nearestCode, pace, room } from './between/contact.ts';
import { makeCard } from './person/card.ts';
import { charge } from './person/charge.ts';
import { decide } from './person/decide.ts';
import { fill } from './person/fill.ts';
import { hold, wake, when } from './person/hold.ts';
import { own } from './person/own.ts';
import { read } from './person/read.ts';
import { asksBack } from './person/asks.ts';
import { bearing, manner } from './person/show.ts';
import { skillOf } from './person/skill.ts';
import { system } from './system.ts';

const api = (k: Kit): MindApi => ({
  drawCode, drawCircle, makeCard, fit, wake: wake(k), nearestCode,
  charge: (act, s) => charge(act, s, k.tune('mind.gift.month')),
  read: (who, fact, s) => read(k, who, fact, s),
  decide: (who, asked, s) => decide(k, who, asked, s),
  fill: (who, told, s, answer) => fill(k, who, told, s, answer),
  own: (who, s, could) => own(k, who, s, could),
  hold: (who, to, ties, burdens, doors, leans, s) => hold(k, who, to, ties, burdens, doors, leans, s),
  when: (who, due, s) => when(who, due, s),
  contact: (from, to, s) => contact(k, from, to, s),
  pace: (who, beside, s) => pace(k, who, beside, s),
  room: (who, s) => room(who, s),
  bearing: (who, venue, s, to) => bearing(k, who, venue, s, to),
  manner: (who, venue, s, to) => manner(who, venue, s, to),
  asksBack: (who, left, venue, s) => asksBack(who, left, venue, s),
  skill: (who, skill, s) => skillOf(who, skill, s),
});

/** Mind's part of the game: who people are, how they take what happens, and what they do about it. */
export const make: Make<'mind'> | null = (kit) => ({ api: api(kit), system: system(kit) });
