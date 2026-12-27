/**
 * play: a browser for somebody who works with a command line. Every command says what a person at the screen would have seen.
 * `node tools/play/freeze.ts` packs this and the game into one folder.
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, openSync, realpathSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sizeOf } from './keep.ts';
import { type Answer, type Ask, type Opening, keep } from './keeper.ts';

const HELP = `./play open [--as name] [--size 1440x900@2] [--save file] [--still] [--frame]
                          starts the game, in a window of its usual size. Again: closes the page and opens it anew
                          --size: @2 or @1.25 behind it is how many dots of the screen make one point, as on a laptop
                          --save: begins from a saved copy   --still: without movement   --frame: inside another page
./play look               saves a picture of the screen and says where. Open the picture to see it
./play read [part]        prints what can be read, and everything that can be pressed, with a number. [part]: only that part of the page
./play click <number or "name">
                          clicks, and prints what changed. ./play click 400,300 clicks at a point of the picture
./play type "text"        types where the focus is
./play type <number> "text"
                          presses it first, and puts your words in place of what stood there
./play key <key> [times]  presses a key: Tab, Enter, Escape, ArrowDown, a, Shift+Tab
./play point <number or 400,300>
                          holds the mouse there without clicking
./play scroll down|up [number]
                          turns the wheel of the mouse, over the page or over the list in which [number] stands
./play wait [seconds]     waits until nothing moves, 30 seconds at most. After click, type and key this happens by itself
./play note "text"        keeps your words, with the moment in the game
./play report "text"      when something is wrong: keeps your words, a picture and the state of the game
./play done ["text"]      ends, with a last note`;

const me = realpathSync(fileURLToPath(import.meta.url));
const home = process.env['PLAY_HOME'] ? path.resolve(process.env['PLAY_HOME']) : path.dirname(me);
/** The name of a socket may not be long, and every folder has a game of its own. */
const socket = path.join(tmpdir(), `play-${createHash('sha256').update(home).digest('hex').slice(0, 12)}.sock`);

function tell(ask: Ask): Promise<Answer | null> {
  return new Promise((done, fail) => {
    const r = request({ socketPath: socket, method: 'POST' }, (answer) => {
      let text = '';
      answer.on('data', (d) => { text += String(d); });
      answer.on('end', () => { done(JSON.parse(text) as Answer); });
    });
    r.on('error', (e: NodeJS.ErrnoException) => { if (['ENOENT', 'ECONNREFUSED', 'ECONNRESET', 'EPIPE'].includes(e.code ?? '')) done(null); else fail(e); });
    r.end(JSON.stringify(ask));
  });
}

function opening(words: string[]): Opening {
  const o: Opening = { as: 'tester', size: null, save: null, still: false, frame: false };
  for (let i = 0; i < words.length; i++) {
    const [name, joined] = words[i]!.split(/=(.*)/s) as [string, string | undefined];
    const value = () => joined ?? words[++i] ?? stop(`${name} needs a value.`);
    if (name === '--as') o.as = value().replace(/[^\w-]+/g, '-').slice(0, 40) || 'tester';
    else if (name === '--size') {
      o.size = sizeOf(value()) ?? stop('Say the size like this: --size 1440x900 or --size 1440x900@2');
    } else if (name === '--save') o.save = value();
    else if (name === '--still') o.still = true;
    else if (name === '--frame') o.frame = true;
    else stop(`open does not know ${name}. ./play help shows what it knows.`);
  }
  return o;
}
function stop(why: string): never {
  console.log(why);
  process.exit(1);
}

void main(process.argv.slice(2));
async function main([cmd = 'help', ...words]: string[]): Promise<void> {
  if (cmd === 'help' || cmd === '--help' || cmd === '-h') console.log(HELP);
  else if (cmd === 'keep') await keep(home, socket);
  else {
    const ask: Ask = cmd === 'open' ? { cmd, words, opening: opening(words) } : { cmd, words };
    let answer = await tell(ask);
    if (!answer && cmd === 'open') {
      mkdirSync(path.join(home, '.play'), { recursive: true });
      const log = openSync(path.join(home, '.play', 'keeper.log'), 'a');
      spawn(process.execPath, [me, 'keep'], { cwd: home, detached: true, stdio: ['ignore', log, log], env: { ...process.env, PLAY_HOME: home } }).unref();
      for (let i = 0; i < 100 && !answer; i++) {
        await new Promise((ok) => setTimeout(ok, 100));
        answer = await tell(ask);
      }
      if (!answer) stop('The browser did not start.');
    }
    if (!answer) stop('The game is not open. First: ./play open --as <name>');
    console.log(answer.text);
    process.exitCode = answer.ok ? 0 : 1;
  }
}
