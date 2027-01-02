/** The whole way of a report, on the real page with the real rules: a tester plays and reports, and somebody else stands in the same moment. */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const root = path.resolve(import.meta.dirname, '..');

test('a report becomes the same moment again, in the rules and on the page', () => {
  const to = mkdtempSync(path.join(tmpdir(), 'replay-test-'));
  const made = spawnSync('node', ['tools/play/freeze.ts', `--out=${to}`, '--at=?rules'], { cwd: root, encoding: 'utf8' });
  expect(made.stdout).toContain('stands in');
  const play = (...words: string[]) => spawnSync('./play', words, { cwd: to, encoding: 'utf8', env: { ...process.env, PLAY_REPORTS: path.join(to, 'shared') } }).stdout.trimEnd();
  /** Numbers of controls differ from one opening to the next. */
  const screen = () => play('read').replace(/\[\d+\]/g, '[]').replace(/ {2,}/g, ' ');
  try {
    expect(play('open', '--as', 'first')).toContain('Settled.');
    const press = (words: RegExp) => { const number = play('read').match(words)?.[1]; if (number) play('click', number); return Boolean(number); };
    expect(press(/\[(\d+)\] New (?:reign|game)/)).toBe(true);
    // A page that says what you run may lie before the first one.
    press(/\[(\d+)\] Begin the first night/);
    // Whatever stands there: one act on somebody, and then time goes on until something comes.
    for (const pattern of [/\[(\d+)\] (?:Take (?:him|her|them) aside|Talk to [^[\n]+ alone)/, /\[(\d+)\] (?:Let me sleep|Let time (?:run|pass))/, /\[(\d+)\] Until (?:the middle|first light|mid-morning)/]) {
      const number = play('read').match(pattern)?.[1];
      expect(number, `${pattern} in\n${play('read')}`).toBeTruthy();
      expect(play('click', number!)).toContain('Clicked');
    }
    const seen = screen();
    expect(play('report', 'I do not know why this came.')).toContain('Saved:');
    play('done', 'bye');

    const folder = path.join(to, 'shared', readdirSync(path.join(to, 'shared'))[0]!, 'first');
    const file = path.join(folder, readdirSync(folder).find((f) => /^r-\d+\.json$/.test(f))!);
    const report = JSON.parse(readFileSync(file, 'utf8')) as { page: { save: { acts: unknown[] } } };
    expect(report.page.save.acts.length).toBeGreaterThan(1);
    const again = spawnSync('node', ['tools/play/replay.ts', file, '--here'], { cwd: root, encoding: 'utf8' });
    expect(again.stdout + again.stderr).toContain('The same moment.');
    expect(again.stdout).toContain('"I do not know why this came."');
    expect(again.status).toBe(0);

    writeFileSync(path.join(to, 'saves/moment.json'), JSON.stringify(report.page.save));
    expect(play('open', '--as', 'second', '--save', 'saves/moment.json')).toContain('Opened moment.json.');
    expect(screen()).toBe(seen);
  } finally { play('done', 'bye'); rmSync(to, { recursive: true, force: true }); }
});
