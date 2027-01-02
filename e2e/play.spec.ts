/** `play`, the testers' browser, tried on a page that holds everything it must cope with, and once as the frozen folder a tester gets. */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const root = path.resolve(import.meta.dirname, '..');

/** A folder of its own for each test, with the page as the game. */
function desk(at = '', more: Record<string, string> = {}) {
  const home = mkdtempSync(path.join(tmpdir(), 'play-test-'));
  cpSync(path.join(root, 'tools/play/test/page'), path.join(home, 'game'), { recursive: true });
  writeFileSync(path.join(home, 'build.json'), JSON.stringify({ build: '0.0.1', commit: 'abc', at }));
  const reports = path.join(home, 'shared');
  const run = (...words: string[]) => {
    const r = spawnSync('node', [path.join(root, 'tools/play/src/main.ts'), ...words], { encoding: 'utf8', env: { ...process.env, PLAY_HOME: home, PLAY_REPORTS: reports, ...more } });
    return { text: r.stdout.trimEnd() || r.stderr, code: r.status };
  };
  const play = (...words: string[]) => run(...words).text;
  const kept = (name: RegExp) => readdirSync(path.join(reports, '0.0.1/tester')).filter((f) => name.test(f)).map((f) => readFileSync(path.join(reports, '0.0.1/tester', f), 'utf8')).join('');
  const number = (name: string) => play('read').match(new RegExp(`\\[(\\d+)\\] ${name}`))?.[1] ?? 'none';
  const end = () => { play('done', 'bye'); rmSync(home, { recursive: true, force: true }); };
  return { home, run, play, kept, number, end };
}
type Desk = ReturnType<typeof desk>;
const it = (name: string, at: string, body: (d: Desk) => void, more?: Record<string, string>) => { test(name, () => { const d = desk(at, more); try { body(d); } finally { d.end(); } }); };

it('reads the page as a person would, and nothing that is hidden', '', ({ play }) => {
  expect(play('open')).toBe('Build 0.0.1, 1280 x 720. Settled.');
  const map = play('read', 'map');
  expect(map).toContain('# Eel Weir');
  expect(map).toContain('Nessit: "They have him in the cellar."');
  expect(map).toMatch(/\[\d+\] The gate {3}\[\d+\] The cellar {3}\[\d+\] The far bank \(cannot be pressed now\)/);
  expect(map).toMatch(/Nessit, \[\d+\] open the gate to them\. \[\d+\] _+ by when/);
  expect(map).not.toMatch(/Nobody can read|Nobody hears|aloud only|Settings/);
  expect(play('read', 'cellar')).toContain('There is: Map, Settings, Foot.');
});

it('clicks by number and by name, and says what changed', '', ({ play, number }) => {
  play('open');
  const gate = play('click', number('The gate'));
  expect(gate).toContain('Clicked');
  expect(gate).toMatch(/New:\n {2}LEAF\n {4}# The gate\n {4}Sixty people stand outside\.\n {4}\[\d+\] Go to the gate/);
  expect(gate).not.toContain('Text size');
  expect(play('click', 'gate')).toMatch(/things fit "gate"\. Say the number/);
  expect(play('key', 'esc')).toMatch(/Gone:\n {2}LEAF/);
  expect(play('click', 'far below')).toContain('Pressed, far below');
  expect(play('click', 'far bank')).toContain('cannot be pressed now');
  expect(play('click', 'the moon')).toContain('Nothing to press is called "the moon"');
});

it('does not press a control that has become another one', '', ({ play, number }) => {
  play('open');
  const cellar = number('The cellar');
  play('click', cellar);
  expect(play('click', cellar)).toContain('Clicked');
  play('click', 'the gate');
  const leave = number('Leave it to the cook');
  play('key', 'Escape');
  const again = play('click', leave);
  expect(again).toMatch(/no longer on the page|There is no/);
});

it('waits while the page sews', '', ({ play }) => {
  play('open');
  expect(play('click', 'sew for')).toContain('It is sewn.');
});

it('waits for a page that has drawn nothing yet', 'late.html', ({ play }) => {
  expect(play('open')).toContain('Settled.');
  expect(play('read')).toMatch(/New (?:reign|game)/);
});

it('opens a window as sharp as a laptop, and a point of the picture stays a point of the page', 'late.html', ({ home, play }) => {
  expect(play('open', '--size', '800x600@1.5')).toBe('Build 0.0.1, 800 x 600 at 1.5 dots a point. Settled.');
  expect(play('read')).toContain('Dots 1.5');
  const png = readFileSync(path.join(home, 'kept/tester', path.basename(play('look'))));
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([800, 600]);
  // A folder can have a window of its own.
  writeFileSync(path.join(home, 'build.json'), JSON.stringify({ build: '0.0.1', commit: 'abc', at: 'late.html', size: [900, 500, 2] }));
  play('done', 'bye');
  expect(play('open')).toContain('900 x 500 at 2 dots a point');
  expect(play('open', '--size', '800')).toContain('--size 1440x900@2');
});

it('types, chooses, ticks, and walks by keyboard', '', ({ play, number }) => {
  play('open');
  play('click', 'Your note');
  expect(play('type', 'She lied.')).toContain('Your note: "She lied."');
  expect(play('type', number('Your note'), 'He lied.')).toContain('Your note: "He lied."');
  expect(play('type', number('Text size'), 'middle')).toContain('Chose Middle.');
  expect(play('type', number('The gate'), 'men')).toMatch(/takes no text.*put everything in quotes: \.\/play type "\d+ men"/);
  expect(play('click', 'text size')).toContain('Small / Middle / Large');
  expect(play('type', 'large')).toContain('Chose Large.');
  expect(play('click', 'music')).toContain('Music (on)');
  play('click', 'the gate');
  play('key', 'Escape');
  expect(play('key', 'Tab', '2')).toMatch(/The focus went: .+ > .+\nFocus: \[\d+\]/);
  expect(play('key', 'Flurb')).toBe('There is no key called "Flurb".');
});

it('keeps the browser\'s memory between two openings, and keeps none in a frame', '', ({ play }) => {
  play('open');
  expect(play('click', 'count the visits')).toContain('1 visits kept');
  expect(play('open')).toContain('opened again');
  expect(play('click', 'count the visits')).toContain('2 visits kept');
  expect(play('open', '--frame', '--size', '1440x900')).toContain('1440 x 900');
  expect(play('click', 'count the visits')).toContain('no visits kept');
  expect(play('click', 'the gate')).toContain('Sixty people');
  expect(play('report', 'in a frame')).toContain('Saved: ');
});

it('writes a report with the page\'s own inside, and goes back to where it was', '', ({ play, kept, home }) => {
  play('open');
  const said = play('report', 'He looks at me. I expected words.');
  expect(said).toBe(`Saved: ${path.join(home, 'shared/0.0.1/tester/r-0001.json')}`);
  const r = JSON.parse(kept(/^r-0001\.json$/)) as Record<string, unknown> & { page: { said: string; save: { seed: number } }; screen: string };
  expect(r).toMatchObject({ play: 1, build: '0.0.1', commit: 'abc', tester: 'tester', state: 'map', now: '1325', why: null });
  expect(r.page).toMatchObject({ said: 'He looks at me. I expected words.', save: { seed: 7 } });
  expect(r.screen).toContain('Eel Weir');
  expect(existsSync(path.join(home, 'shared/0.0.1/tester/r-0001.png'))).toBe(true);
  expect(play('read')).not.toContain('LEAF');
});

it('opens a kept copy, on opening and by hand', '', ({ play, home }) => {
  mkdirSync(path.join(home, 'saves'));
  writeFileSync(path.join(home, 'saves/year-3.json'), JSON.stringify({ seed: 33 }));
  expect(play('open', '--save', 'saves/year-3.json')).toContain('Opened year-3.json.');
  expect(play('read', 'map')).toContain('The copy of seed 33');
  expect(play('click', 'keep a copy')).toContain('The page gave you a file: copies/tester-copy.json');
  play('click', 'open a copy');
  expect(play('click', 'the file of a copy')).toContain('waits for a file');
  expect(play('type', 'copies/tester-copy.json')).toContain('Gave the page tester-copy.json');
  play('click', 'open it');
  expect(play('read', 'map')).toContain('The copy of seed 7');
  expect(play('open', '--save', 'nothing.json')).toBe('There is no file nothing.json.');
});

it('tells a tester that something broke, and tells only us what', '', ({ play, kept }) => {
  play('open');
  const broke = play('click', 'break it');
  expect(broke).toContain('Something on the page broke');
  expect(broke).not.toContain('secret');
  expect(play('click', 'ask loudly')).toContain('The browser showed a message: "Are you sure?"');
  play('click', 'nothing happens');
  play('note', 'odd');
  const faults = kept(/faults/);
  for (const kind of ['error', 'dialog', 'dead-click']) expect(faults).toContain(`"kind":"${kind}"`);
  expect(faults).toContain('secret-file.ts');
});

it('finds by itself what a careful eye would find', '?faulty', ({ play, kept }) => {
  play('open');
  const seen = play('read', 'faulty');
  expect(seen).toContain('Half under (something lies over it)');
  expect(seen).toContain('A sheet');
  expect(seen).toContain('These ...');
  expect(seen).not.toMatch(/Under something|longer than their place/);
  expect(play('click', 'half under')).toContain('Something lies over it.');
  expect(play('click', 'twice')).toContain('2 things fit "twice"');
  play('note', 'done');
  const faults = kept(/faults/);
  for (const kind of ['covered', 'same-name', 'no-name', 'cut', 'small-text', 'code', 'raw-key', 'broken-text']) expect(faults, kind).toContain(`"kind":"${kind}"`);
  expect(faults).not.toMatch(/"after":"[^"]*","kind":"covered","what":"[^"]*Twice/);
});

it('never prints an attribute or an id, and says so when nothing is open', '', ({ run, play }) => {
  expect(run('read')).toEqual({ text: 'The game is not open. First: ./play open --as <name>', code: 1 });
  play('open');
  const all = [play('read'), play('click', 'the gate'), play('look'), play('wait'), play('key', 'Tab')].join('\n');
  expect(all).not.toMatch(/data-|1325|"map"|aria-|<\w+/);
  expect(play('done')).toContain('One last note');
  expect(play('done', 'A gate and a cellar.')).toMatch(/^Closed after 0 minutes\. Transcript: .+s01-transcript\.txt$/);
});

it('reads what is seen, however it is built, and nothing that is not', 'hard.html', ({ play }) => {
  play('open');
  const all = play('read');
  for (const line of [
    /CONTENTS\n {2}He wants 40 sacks\.\n {2}\[\d+\] Pay him\n {2}Seen in a hidden house\./, /Words under linen\.\n {2}\[\d+\] Through the linen\n/, /\] Bread \(on\) {3}\[\d+\] Swords \(off\)/,
    /Grain for the poor, at most 40 sacks \[\d+\] Grain: empty field/, /Your name: empty field \(it suggests "At most 12 letters"\) {3}\[\d+\] Clear it/,
    /House 1 {3}.*House 9 \(further down\)/, /Send men \(cannot be pressed now\)\n/, /The mill \(cannot be pressed now\)\n/, /A label that lets the mouse through/, /Why\?\n/, /\] Nessit\n/,
  ]) expect(all).toMatch(line);
  expect(all).not.toMatch(/Not seen|ferryman|grudge|trait|Scaled|Clipped|secret|Shut the drawer|traitor|betray|CNHD/);
  expect(play('read', 'matter')).toMatch(/He waits\.\nWHAT YOU KNOW\n {2}He lied twice\.\n {2}\[\d+\] Ask him/);
  expect(play('read', 'yard')).toContain('The yard is quiet.');
  expect(play('click', 'why')).toContain('Because the ferryman lied.');
  expect(play('click', 'go to the yard')).not.toMatch(/traitor|betray|CNHD/);
});

it('tells every change that an eye would see', 'hard.html', ({ play, number, kept }) => {
  play('open');
  expect(play('click', 'swords')).toMatch(/Swords \(on\)/);
  expect(play('click', 'largest first')).toMatch(/In another order now:\n {2}ORDER\n {4}Nessit owes 40\n {4}Orrin owes 3/);
  expect(play('click', 'how many men')).toMatch(/\[\d+\] 6 men/);
  expect(play('click', 'sew a stitch')).toBe(`Clicked [${number('Sew a stitch')}] Sew a stitch.\nNo words changed, but the drawing did. ./play look shows it.`);
  expect(play('point', 'a heron')).toContain('It stands on one leg.');
  expect(play('click', 'house 9')).toContain('Went to House 9');
  expect(play('scroll', 'down')).toContain('Scrolled down.');
  play('note', 'done');
  expect(kept(/faults/)).not.toContain('dead-click');
});

it('keeps the numbers when a page draws its buttons anew, or says which are new', 'hard.html', ({ play, number }) => {
  play('open');
  const [mill, twin] = [number('The mill wheel'), number('Twin')];
  expect(play('click', 'the gate')).toMatch(new RegExp(`Other numbers now: \\[\\d+\\] Twin \\(was ${twin}\\)`));
  expect(play('click', mill)).toContain('Pressed 2');
  expect(number('The mill wheel')).toBe(mill);
});

it('finds what nobody can get to, and presses nothing in its place', 'stuck.html', ({ play, kept }) => {
  play('open');
  const leaf = play('read', 'leaf');
  expect(leaf).toContain('Seven.');
  expect(leaf).not.toMatch(/answer stands|Agree/);
  expect(play('click', 'agree')).toContain('Nothing to press');
  expect(play('click', 'the gate')).toContain('Nothing to press');
  expect(play('click', '60,240')).toContain('The letters are burnt.');
  play('note', 'done');
  expect(kept(/faults/)).toMatch(/"kind":"off-page","what":"\\"Agree/);
  expect(kept(/faults/)).toMatch(/"kind":"cut","what":"\\"The answer/);
});

it('tells and keeps what happens while a tester thinks', 'stuck.html', ({ play, kept }) => {
  play('open');
  play('click', 'send the rider');
  play('wait', '1');
  play('click', 'ask the cook');
  spawnSync('sleep', ['1']);
  expect(play('read')).toContain('The browser showed a message: "The cook says no"');
  play('click', 'send the rider');
  spawnSync('sleep', ['1']);
  expect(play('read')).toContain('Something on the page broke.');
  play('report', 'late');
  const r = JSON.parse(kept(/^r-0001\.json$/)) as { errors: { after: string; what: string }[] };
  expect(r.errors.at(-1)).toMatchObject({ after: 'click send the rider' });
});

it('makes a report of a page that hangs, and opens it again', 'stuck.html', ({ play, kept }) => {
  play('open');
  play('click', 'let time run');
  expect(play('read')).toContain('The page has not answered');
  expect(play('report', 'It stands still.')).toMatch(/^Saved: .+r-0001\.json\nThe page could not be asked/);
  expect(JSON.parse(kept(/^r-0001\.json$/))).toMatchObject({ said: 'It stands still.', page: null, stuck: expect.stringContaining('not answered') as unknown, screen: expect.stringContaining('Hall') as unknown });
  expect(play('open')).toContain('Settled.');
  expect(play('read')).toContain('Hall');
}, { PLAY_LIMIT: '6000' });

it('takes every store away in a frame, from the page and from its workers', 'stuck.html', ({ play }) => {
  play('open');
  expect(play('click', 'try to remember')).toContain('kept, kept, kept, kept, kept, kept, try: kept');
  play('open', '--frame');
  expect(play('click', 'try to remember')).toContain('refused, refused, refused, refused, refused, refused, try: refused');
});

it('writes down the steps that were taken, and says when a report changed the page', '', ({ play, kept, home }) => {
  writeFileSync(path.join(home, 'year.json'), '{"seed":33}');
  play('open', '--save', 'year.json');
  play('key', 'Tab', '3');
  play('click', 'the gate');
  expect(play('report', 'The cook frightens me.')).toMatch(/^Saved: .+\nMaking the report changed the page:\nGone:\n {2}LEAF/);
  expect(JSON.parse(kept(/^r-0001\.json$/))).toMatchObject({ save: 'year.json', session: 's01', commands: [{ cmd: 'open' }, { cmd: 'key', words: ['Tab', '3'] }, { name: 'The gate' }, { cmd: 'report' }] });
  expect(kept(/transcript/)).toContain('$ ./play key Tab 3');
});

it('copies everything as soon as the shared folder is back, and opens again right after the end', '', ({ play, home }) => {
  const shared = path.join(home, 'shared');
  writeFileSync(shared, 'in the way');
  play('open');
  play('look');
  expect(play('report', 'away')).toContain(path.join(home, 'kept/tester/r-0001.json'));
  expect(play('done', 'bye')).toContain('The shared folder could not be reached');
  expect(play('open')).toContain('Settled.');
  rmSync(shared);
  play('note', 'back');
  expect(readdirSync(path.join(shared, '0.0.1/tester'))).toEqual(expect.arrayContaining(['p-0001.png', 'r-0001.json', 'r-0001.png', 's01-transcript.txt', 's02-notes.jsonl']));
});

test('the frozen folder plays from anywhere', () => {
  const to = mkdtempSync(path.join(tmpdir(), 'play-frozen-'));
  const made = spawnSync('node', ['tools/play/freeze.ts', `--out=${to}`, '--build=9.9.9'], { cwd: root, encoding: 'utf8' });
  expect(made.stderr + made.stdout).toContain('Build 9.9.9');
  const play = (...words: string[]) => spawnSync('./play', words, { cwd: to, encoding: 'utf8', env: { ...process.env, PLAY_REPORTS: path.join(to, 'shared') } }).stdout.trimEnd();
  try {
    expect(play('help')).toContain('./play open');
    expect(play('open', '--as', 'tester-3')).toBe('Build 9.9.9, 1280 x 720. Settled.');
    expect(play('read').length).toBeGreaterThan(200);
    expect(play('done', 'bye')).toContain('9.9.9/tester-3');
  } finally { play('done', 'bye'); rmSync(to, { recursive: true, force: true }); }
});
