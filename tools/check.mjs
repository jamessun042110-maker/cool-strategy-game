/**
 * Types, three times: everything, then the rules, which know neither the page nor Node, then the page, which does not know Node.
 * Last, plain Node loads the whole game, because Vite forgives what Node does not, and the robots run in Node. `npm run check`
 */
import { read, run } from './lib.mjs';

const content = run('node', ['tools/content.mjs']);
if (content.code !== 0) {
  console.log(content.out + content.err);
  process.exit(1);
}
const made = /^packages\/contracts\/\.cache\/(\w+)\.ts\((\d+),\d+\)/;
/** An error in the module made from content/ is shown at the content file it came from. */
const atSource = (line) => line.replace(made, (all, name, n) => read(`packages/contracts/.cache/${name}.ts`).split('\n')[n - 1].match(/\/\* (\S+) \*\//)?.[1] ?? all);

let code = 0;
const told = new Set();
for (const project of ['tsconfig.json', 'tsconfig.rules.json', 'tsconfig.browser.json']) {
  const r = run('node', ['node_modules/typescript/bin/tsc', '-p', project, '--pretty', 'false']);
  if (r.code !== 0) code = 1;
  for (const line of (r.out + r.err).split('\n').filter(Boolean).map(atSource)) if (!told.has(line)) { told.add(line); console.log(line); }
}
if (code === 0) {
  const r = run('node', ['--input-type=module', '--eval', "await import('@holds/whole')"], { env: { ...process.env, NODE_NO_WARNINGS: '1' } });
  if (r.code !== 0) {
    code = 1;
    console.log(`Plain Node cannot load the rules: ${r.err.split('\n').filter((l) => /Error|^file:|\.ts/.test(l)).slice(0, 4).join('\n  ')}`);
  }
}
process.exit(code);
