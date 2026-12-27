/**
 * Makes a folder that anybody can play from: the built game, `play` as one file, the prepared saves and the number of the build.
 *
 *   node tools/play/freeze.ts --out=dist/play                          for yourself. Then: dist/play/play open
 *   node tools/play/freeze.ts --out=/tmp/0.1.7 --build=0.1.7           for a release. Harbour copies the folder to /mnt/project-files/play/0.1.7/
 *   node tools/play/freeze.ts --out=/tmp/night --at='?canned=dawn' --dev   one canned view, for a stranger who answers one question
 *
 *   --saves=<folder>   where the prepared saves lie (*.json)
 *   Reports of a numbered build go to /mnt/project-files/play/reports/, all others stay in reports/ beside `play`.
 */
import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { build } from 'vite';

const root = fileURLToPath(new URL('../..', import.meta.url));
const o: Record<string, string> = {};
for (const word of process.argv.slice(2)) {
  const [, name, value] = word.match(/^--(out|build|at|dev|saves)(?:=(.*))?$/s) ?? [];
  if (!name) { console.error(`freeze does not know ${word}`); process.exit(2); }
  o[name] = value ?? 'yes';
}
if (!o['out']) { console.error('Say where: --out=dist/play'); process.exit(2); }
const out = path.resolve(o['out']);
const git = (...args: string[]) => spawnSync('git', args, { cwd: root, encoding: 'utf8' }).stdout.trim();
const commit = git('rev-parse', '--short=9', 'HEAD') + (git('status', '--porcelain') ? '-changed' : '');

mkdirSync(out, { recursive: true });
// What a tester keeps here (kept/, copies/, .play/) stays when the game is made anew.
for (const old of ['game', 'saves', 'play', 'build.json', 'package.json']) rmSync(path.join(out, old), { recursive: true, force: true });

const content = spawnSync('node', ['tools/content.mjs'], { cwd: root, stdio: 'inherit' });
if (content.status !== 0) process.exit(1);
// Each folder is its own, so another build at the same time is no harm, and must not be told that this one is.
const page = spawnSync('npx', ['vite', 'build', 'apps/game', '--bypass-lock', '--outDir', path.join(out, 'game'), '--emptyOutDir', '--logLevel', 'warn', ...(o['dev'] ? ['--mode', 'development'] : [])],
  { cwd: root, stdio: 'inherit', env: { ...process.env, ...(o['dev'] && { NODE_ENV: 'development' }) } });
if (page.status !== 0) process.exit(1);

await build({
  configFile: false, root, logLevel: 'warn',
  build: {
    ssr: path.join(root, 'tools/play/src/main.ts'), outDir: out, emptyOutDir: false, target: 'node22', minify: false, copyPublicDir: false,
    rolldownOptions: { output: { format: 'cjs', entryFileNames: 'play', banner: '#!/usr/bin/env node' } },
  },
});
chmodSync(path.join(out, 'play'), 0o755);
writeFileSync(path.join(out, 'package.json'), '{ "type": "commonjs" }\n');
writeFileSync(path.join(out, 'build.json'), `${JSON.stringify({ build: o['build'] ?? commit, commit, made: new Date().toISOString(), ...(o['build'] && { numbered: true }), ...(o['at'] && { at: o['at'] }) })}\n`);
mkdirSync(path.join(out, 'saves'), { recursive: true });
if (o['saves']) for (const f of readdirSync(o['saves']).filter((x) => x.endsWith('.json'))) cpSync(path.join(o['saves'], f), path.join(out, 'saves', f));
if (!existsSync(path.join(out, 'game', 'index.html'))) { console.error('The game was not built.'); process.exit(1); }
console.log(`Build ${o['build'] ?? commit} stands in ${out}. Play it with ${path.join(o['out'], 'play')} open`);
