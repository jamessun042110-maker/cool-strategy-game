import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { count, desk, next, type Answer, type Page } from './understood.ts';

const PAGES: Page[] = [
  { page: 'yard', items: [] },
  { page: 'ford', items: [{ id: 1, kind: 'says', words: 'They are coming over now.', truth: 'The riders cross the river today.' }, { id: 2, kind: 'button', words: 'Yield to him', truth: 'He gets what he wants.' }] },
  { page: 'after', gone: true, items: [{ id: 3, kind: 'you', words: 'What would you do?', truth: 'Anything about the ford.' }] },
];
const said = (id: number, how: Answer['how']): Answer => ({ id, means: `meaning ${id}`, how, from: 'the words' });
function sit(): string {
  const at = mkdtempSync(join(tmpdir(), 'seen-'));
  for (const p of ['yard', 'ford']) writeFileSync(join(at, `${p}.png`), p);
  desk(join(at, '1'), PAGES, at);
  return join(at, '1');
}

describe('does a reader who has never seen the game understand the words', () => {
  it('shows one page after the other, and never what was meant', () => {
    const at = sit();
    expect(readFileSync(join(at, '.pages.json'), 'utf8')).not.toContain('riders');
    expect(next(at)).toMatch(/PAGE 1 of 3\. Picture: .*01\.png[^]*Nothing is asked/);
    expect(next(at, [])).toMatch(/PAGE 2 of 3[^]*1\. SOMEBODY SAYS OR WRITES: They are coming over now\.[^]*2\. BUTTON/);
    expect(next(at, [said(1, 'told')])).toMatch(/Still missing.*2$/);
    expect(next(at, [said(1, 'told'), said(2, 'guess')])).toMatch(/PAGE 3 of 3\.\n.*The page is gone/);
    expect(next(at, [said(3, 'guess'), said(1, 'no idea')])).toMatch(/last page\. All 3 answers/);
    expect(JSON.parse(readFileSync(join(at, '.kept.json'), 'utf8')).answers[0].how).toBe('told');
  });
  it('works as the one command in a folder that knows nothing of the game', () => {
    const at = sit();
    expect(execFileSync(join(at, 'page'), { encoding: 'utf8', cwd: '/' })).toContain('PAGE 1 of 3');
  });
  it('counts a right guess as not understood, and lists the line with what it was taken for', () => {
    const desks = new Map([[1, [said(1, 'told'), said(2, 'guess'), said(3, 'guess')]], [2, [said(1, 'told'), said(2, 'worked out'), said(3, 'no idea')]]]);
    const marks = [1, 2].flatMap((d) => [{ id: 1, desk: d, mark: 'right' as const }, { id: 2, desk: d, mark: d === 1 ? 'right' as const : 'half' as const, missing: 'who gets it' }, { id: 3, desk: d, mark: 'right' as const }]);
    const text = count(PAGES, desks, marks);
    expect(text).toContain('| What people say | 100 | 100 | 0 | 0 | 0 |');
    expect(text).toContain('| Buttons | 0 | 50 | 50 | 0 | 0 |');
    expect(text).toContain('| What they would do | 100 | 100 | 0 | 0 | 0 |');
    expect(text).toMatch(/did not get: 1 of 3\.\n\n\*\*2\. Yield to him\*\*.*told and right 0 of 2, right 1[^]*half, worked out: "meaning 2" \(who gets it\)/);
  });
});
