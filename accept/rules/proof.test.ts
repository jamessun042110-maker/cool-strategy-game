/** The lists of open proofs say what is true: each name stands for one proof in the same folder, so that none is set aside by a slip of the pen or after its name has changed. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Open } from './proof.ts';

const folders = readdirSync(new URL('./', import.meta.url), { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(new URL(`./${d.name}/open.ts`, import.meta.url))).map((d) => d.name);
/** The names of all proofs in a folder, as they stand in the source. */
function named(folder: string): string[] {
  const at = new URL(`./${folder}/`, import.meta.url);
  return readdirSync(at).filter((f) => f.endsWith('.test.ts')).flatMap((f) => [...readFileSync(new URL(f, at), 'utf8').matchAll(/\bproof\(\s*(['"`])((?:\\.|(?!\1).)*)\1/gs)].map((m) => m[2]!.replaceAll(/\\(['"`])/g, '$1')));
}

describe.each(folders)('the open proofs of %s', (folder) => {
  it('are there, each once, and each says what is done instead', async () => {
    const { open } = (await import(/* @vite-ignore */ new URL(`./${folder}/open.ts`, import.meta.url).href)) as { open: Open }, all = named(folder);
    expect(all.length).toBeGreaterThan(10);
    expect(Object.keys(open).filter((x) => all.filter((y) => y === x).length !== 1)).toEqual([]);
    expect(Object.values(open).filter((x) => x.length < 20)).toEqual([]);
  });
});
