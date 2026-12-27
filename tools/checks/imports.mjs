/** Who may import what: OWNERS.json against every package.json, and every package.json against the code. */
import { isBuiltin } from 'node:module';
import path from 'node:path';
import { has, json, matches } from '../lib.mjs';
import { isRules } from './rules.mjs';
import { CODE, SyntaxKind, walk } from './syntax.mjs';

const TOOLS = ['vite', 'vitest', 'typescript', 'zod', '@playwright/test'];
const short = (name) => name.replace(/^@holds\//, '');

/** The package or folder a file lives in, and whether it ships or only tests and builds. */
function home(file) {
  const [top, name, part] = file.split('/');
  if (top === 'packages' || top === 'apps') return { unit: `${top}/${name}`, ships: part === 'src' || part === 'usages' };
  if (top === 'accept') return { unit: `accept/${name}`, ships: false };
  return { unit: top, ships: top === 'content' && !file.endsWith('.test.ts') };
}
/** The outside name without its inner path: "react/jsx-runtime" is react. */
const library = (from) => from.split('/').slice(0, from.startsWith('@') ? 2 : 1).join('/');

export function packages(files, owners) {
  const wrong = [];
  for (const file of files.filter((f) => /^(?:packages|apps)\/[^/]+\/package\.json$/.test(f))) {
    const unit = path.dirname(file);
    const allowed = owners.mayImport[unit];
    const say = (says) => wrong.push({ file, says });
    if (!allowed) { say(`${unit} is not in the table mayImport of OWNERS.json`); continue; }
    const p = json(file);
    if (p.name !== `@holds/${path.basename(unit)}`) say(`must be named @holds/${path.basename(unit)}`);
    for (const name of Object.keys(p.dependencies ?? {})) {
      const ok = name.startsWith('@holds/') ? allowed.includes(short(name)) : owners.libraries[unit]?.includes(name);
      if (!ok) say(name.startsWith('@holds/') ? `may not use ${name} (PLAN.md 3.3)` : `${name}: no runtime library without Harbour's consent`);
    }
    for (const name of Object.keys(p.devDependencies ?? {})) {
      if (![...allowed, ...owners.tests].includes(short(name))) say(`may not use ${name}, not even in tests`);
    }
  }
  return wrong;
}

export function imports(sources, owners) {
  const wrong = [];
  const listed = {};
  const lists = (unit) => (listed[unit] ??= has(`${unit}/package.json`) ? json(`${unit}/package.json`) : null);

  const look = ({ file, line, node }, from) => {
    const { unit, ships } = home(file);
    const say = (says) => wrong.push({ file, line: line(), says });
    if (ships && /\.(?:test|spec)\.tsx?$/.test(file)) { say(`a test stands in ${unit}/test/`); return; }
    if (from.startsWith('.')) {
      // Vite forgives both, and plain Node, in which the robots run, does not.
      if (from.endsWith('.json') && node.kind !== SyntaxKind.ImportType && !node.attributes && !file.startsWith('apps/')) say(`write: import ... from '${from}' with { type: 'json' }. Plain Node needs it`);
      else if (!/\.\w+(?:\?\w+)?$/.test(from)) say(`"${from}" needs its ending, as in ${from}.ts. Plain Node does not guess`);
      const to = path.posix.normalize(path.posix.join(path.posix.dirname(file), from));
      const top = unit.startsWith('accept/') ? 'accept' : unit;
      if (to !== top && !to.startsWith(`${top}/`)) say(`"${from}" leaves ${top}. Import the package by its name`);
      else if (ships && unit !== 'content' && CODE.test(to) && !home(to).ships) say(`"${from}" is a file that does not ship. What src uses stands in src`);
      return;
    }
    if (isBuiltin(from)) {
      if (!from.startsWith('node:')) say(`write node:${from}`);
      if (ships && !['apps/league', 'packages/robots'].includes(unit)) say(`"${from}" does not exist in a browser`);
      return;
    }
    const p = lists(unit);
    if (!from.startsWith('@holds/')) {
      const name = library(from);
      const ok = p?.dependencies?.[name] || (!ships && TOOLS.includes(name)) || (unit === 'content' && name === 'zod');
      if (!ok) say(`${name} is not a library this folder may use`);
      return;
    }
    if (from === '@holds/contracts/content' && isRules(file)) say('rules get their content from Kit and Ctx');
    const name = library(from);
    if (name === p?.name) return;
    if (p) {
      const names = { ...p.dependencies, ...(ships ? {} : p.devDependencies) };
      if (!names[name]) say(`${name} is not listed in ${unit}/package.json${p.devDependencies?.[name] ? ' for code that ships' : ''}`);
    } else if (!owners.mayImport[unit]?.includes(short(name))) say(`${unit} may not import ${name} (PLAN.md 3.3)`);
    if (unit === 'apps/game' && name === '@holds/whole' && !matches(file, owners.worker)) say('only the worker of the game may import @holds/whole');
  };

  walk(sources.filter((s) => CODE.test(s.file)), (at) => {
    const { node, file } = at;
    const from = node.moduleSpecifier ?? (isImportCall(node) ? node.arguments[0] : node.kind === SyntaxKind.ImportType ? node.argument?.literal : null);
    if (from?.kind === SyntaxKind.StringLiteral || from?.kind === SyntaxKind.NoSubstitutionTemplateLiteral) look(at, from.text);
    if ([SyntaxKind.ImportSpecifier, SyntaxKind.ExportSpecifier].includes(node.kind) && home(file).unit === 'apps/game' && !matches(file, owners.worker)) {
      const source = at.parents.find((p) => p.moduleSpecifier)?.moduleSpecifier.text;
      if (source === '@holds/contracts' && (node.propertyName ?? node.name).text === 'State') wrong.push({ file, line: at.line(), says: 'a screen never sees State, it gets a View' });
    }
  });
  return wrong;
}
const isImportCall = (node) => node.kind === SyntaxKind.CallExpression && node.expression.kind === SyntaxKind.ImportKeyword;
