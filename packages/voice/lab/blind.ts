/**
 * The question of card 10: can somebody who sees no names tell who is speaking? Eight people live through the same days (hear.ts). A reader gets
 * to know three of them by some of their lines, and is then shown a new line of one of the three, about something that happened to all.
 *   node packages/voice/lab/blind.ts <folder> LSI-NC SEE-CN ...     writes covered.md for the reader and key.md for whoever counts
 */
import { writeFileSync } from 'node:fs';
import { hash } from '../src/lines.ts';
import { DAYS, hear } from './hear.ts';

const [folder = '.', ...codes] = process.argv.slice(2), KNOWN = 5, ROUNDS = 6;
const said = new Map(codes.map((c) => [c, hear(c)]));
const shuffled = <T>(all: readonly T[], key: string): T[] => all.map((x, i) => [hash(`${key}/${i}`), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
const covered: string[] = [], key: string[] = [];
let n = 0;
for (let round = 0; round < ROUNDS; round++) {
  // Everybody is in three groups of three in the course of eight, so that nobody is easier because of the company.
  const order = shuffled(codes, `order${round}`);
  for (let g = 0; g < codes.length; g++) {
    const three = [order[g], order[(g + 1) % order.length], order[(g + 3) % order.length]] as string[], letters = shuffled(three, `letters${round}.${g}`), one = three[0] as string;
    const days = shuffled(DAYS.map((_, i) => i).filter((d) => three.every((c) => said.get(c)![d])), `days${round}.${g}`), asked = days[0] as number, shown = days.slice(1, 1 + KNOWN);
    n++;
    covered.push(`## ${n}\n`, ...letters.flatMap((c, i) => [`**${'ABC'[i]}**`, ...shown.map((d) => `- *${DAYS[d]![0]}* ${said.get(c)![d]}`), '']), `**Who says this?** *${DAYS[asked]![0]}* ${said.get(one)![asked]}\n`);
    key.push(`${n} ${'ABC'[letters.indexOf(one)]} ${one} (A ${letters[0]}, B ${letters[1]}, C ${letters[2]})`);
  }
}
writeFileSync(`${folder}/covered.md`, covered.join('\n'));
writeFileSync(`${folder}/key.md`, `Not for the reader. One in three is chance.\n\n${key.join('\n')}\n`);
console.log(`${n} questions, ${codes.length} people`);
