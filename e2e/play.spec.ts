/** `play`, the testers' browser, tried on a page that holds everything it must cope with, and once as the frozen folder a tester gets. */
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const root = path.resolve(import.meta.dirname, '..');

/** A folder of its own for each test, with the page as the game. */
function desk(at = '') {
  const home = mkdtempSync(path.join(tmpdir(), 'play-test-'));
  mkdirSync(path.join(home, 'game'));
  copyFileSync(path.join(root, 'tools/play/test/page/index.html'), path.join(home, 'game/index.html'));
  writeFileSync(path.join(home, 'build.json'), JSON.stringify({ build: '0.0.1', commit: 'abc', at }));
  const reports = path.join(home, 'shared');
  const run = (...words: string[]) => {
    const r = spawnSync('node', [path.join(root, 'tools/play/src/main.ts'), ...words], { encoding: 'utf8', env: { ...process.env, PLAY_HOME: home, PLAY_REPORTS: reports } });
    return { text: r.stdout.trimEnd() || r.stderr, code: r.status };
  };
  const play = (...words: string[]) => run(...words).text;
  const kept = (name: RegExp) => readdirSync(path.join(reports, '0.0.1/tester')).filter((f) => name.test(f)).map((f) => readFileSync(path.join(reports, '0.0.1/tester', f), 'utf8')).join('');
  const number = (name: string) => play('read').match(new RegExp(`\\[(\\d+)\\] ${name}`))?.[1] ?? 'none';
  const end = () => { play('done', 'bye'); rmSync(home, { recursive: true, force: true }); };
  return { home, run, play, kept, number, end };
}
type Desk = ReturnType<typeof desk>;
const it = (name: string, at: string, body: (d: Desk) => void) => { test(name, () => { const d = desk(at); try { body(d); } finally { d.end(); } }); };

it('reads the page as a person would, and nothing that is hidden', '', ({ play }) => {
  expect(play('open')).toBe('Build 0.0.1, 1280 x 720. Settled.');
  const map = play('read', 'map');
  expect(map).toContain('# Eel Weir');
  expect(map).toContain('Nessit: "They have him in the cellar."');
  expect(map).toMatch(/\[\d+\] The gate {3}\[\d+\] The cellar {3}\[\d+\] The far bank \(cannot be pressed now\)/);
  expect(map).toMatch(/Nessit, \[\d+\] What to do, open the gate \(it says "open the gate to them"\)\. \[\d+\] By when, left open/);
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

it('types, chooses, ticks, and walks by keyboard', '', ({ play }) => {
  play('open');
  play('click', 'Your note');
  expect(play('type', 'She lied.')).toContain('Your note: "She lied."');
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
  expect(play('read', 'faulty')).toContain('Under something (something lies over it)');
  expect(play('click', 'under something')).toContain('Something lies over it.');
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
