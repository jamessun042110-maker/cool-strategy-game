/** What code that decides anything may not do: be different on another machine, use broken numbers, remember an earlier campaign, or speak. */
import { engine } from './private.mjs';
import { CODE, SyntaxKind as K, walk } from './syntax.mjs';

/** The usage files of the teams that draw and sound are not rules. */
const RULES = /^packages\/(?:(?:kernel|stubs|whole|mind|land|city|affairs|court|rivals|war|chronicle|voice)\/(?:src|usages)\/|contracts\/(?:src\/|uses\/(?:keel|mind|land|tempo|court|war|rivals|chronicle|voice|robots)(?:-\d+)?\.))/;
export const isRules = (file) => RULES.test(file);
/** Everything that has to come out the same from the same seed, tests and robots included. */
const REPEATS = /^(?:packages\/(?!sound\/)|accept\/|apps\/league\/)/;

const MATH = ['abs', 'ceil', 'clz32', 'floor', 'imul', 'max', 'min', 'round', 'sign', 'sqrt', 'trunc'];
const WHOLE = ['ceil', 'clz32', 'floor', 'imul', 'round', 'sign', 'trunc'];
const GLOBALS = {
  Date: 'the only clock is slices.time.now',
  Intl: 'it depends on the language of the reader',
  performance: 'the only clock is slices.time.now',
  parseFloat: 'numbers in rules are whole',
};
const MEMBERS = { localeCompare: 'it sorts differently in another language. Sort ids with <', parseFloat: 'numbers in rules are whole', toFixed: 'numbers in rules are whole', toPrecision: 'numbers in rules are whole' };
/** Whoever calls one of these talks to a worker and not to the player. */
const ERRORS = /Error$|^(?:assert\w*|invariant|fail|must|never|panic|unreachable)$/;
const NEEDS_REASON = /^(?:Because|Decision|Reading)$/;
const words = (text) => text.match(/\p{L}{2,}/gu) ?? [];
const nameOf = (node) => node?.name?.text ?? node?.text ?? '';

export function rules(sources) {
  const wrong = [];
  walk(sources.filter((s) => isRules(s.file) && CODE.test(s.file)), (at) => {
    const { file, node, parents, code, line, before } = at;
    const say = (says) => wrong.push({ file, line: line(), says });
    const [parent] = parents;
    switch (node.kind) {
      case K.Identifier: {
        // A field may be called Date. Only the thing itself is refused.
        const isField = (parent.kind === K.PropertyAccessExpression && parent.name === node) || (parent.name === node && parent.kind !== K.VariableDeclaration);
        if (!isField && Object.hasOwn(GLOBALS, node.text)) say(`${node.text}: ${GLOBALS[node.text]}`);
        if (!isField && node.text === 'Math' && parent.kind !== K.PropertyAccessExpression) say('Math: name the function directly, as in Math.floor');
        break;
      }
      case K.PropertyAccessExpression: {
        const name = node.name.text;
        if (node.expression.kind === K.Identifier && node.expression.text === 'Math') {
          if (!MATH.includes(name)) say(name === 'random' ? 'Math.random: use c.dice, with a key' : `Math.${name}: machines do not agree on it, and the result is no whole number`);
          else if (name === 'sqrt' && parent.kind === K.CallExpression && !madeWhole(parent, parents.slice(1))) say('Math.sqrt: the result is no whole number. Write Math.floor(Math.sqrt(...))');
        }
        if (Object.hasOwn(MEMBERS, name)) say(`${name}: ${MEMBERS[name]}`);
        if (name.startsWith('toLocale')) say(`${name}: it depends on the language of the reader`);
        break;
      }
      case K.BinaryExpression: {
        const sign = node.operatorToken.kind;
        if (sign === K.AsteriskAsteriskToken || sign === K.AsteriskAsteriskEqualsToken) say('**: machines do not agree on it. Multiply, or use a table');
        if (sign === K.SlashEqualsToken || (sign === K.SlashToken && !madeWhole(node, parents))) say(`${short(code())}: the result is no whole number. Write Math.floor(a / b)`);
        break;
      }
      case K.AsExpression:
        if (NEEDS_REASON.test(node.type.typeName?.text ?? '')) say(`as ${node.type.typeName.text} hides a missing reason. Build it with its first reason, as packages/contracts/uses/mind.ts does`);
        break;
      case K.VariableDeclarationList:
        if (parents[1]?.kind !== K.SourceFile) break;
        if (/^(?:let|var)\b/.test(code())) say('a variable at the top of a file outlives the campaign, and a replay comes out different. Keep it in your slice, or inside make()');
        else for (const d of node.declarations) if (d.initializer?.kind === K.NewExpression && ['Map', 'Set'].includes(d.initializer.expression.text) && !d.initializer.arguments?.length && !/\/\*\*? Remembers what \w/.test(before()))
          say(`${nameOf(d)}: an empty ${d.initializer.expression.text} at the top of a file is filled later and outlives the campaign. Keep it in your slice, or inside make(). If it only spares a second reckoning and the answer never depends on it, say so directly above it: /** Remembers what parse() gives, and nothing else. */`);
        break;
      case K.NumericLiteral:
        if (/^[\d_]*\.[\d_]|e-/i.test(code())) say(`${code()}: numbers in rules are whole. Use per cent or per thousand`);
        break;
      case K.StringLiteral:
      case K.NoSubstitutionTemplateLiteral:
      case K.TemplateExpression: {
        // Of a template only the fixed parts count. What stands between ${ and } is code.
        const fixed = node.kind === K.TemplateExpression ? [node.head.text, ...node.templateSpans.map((s) => s.literal.text)] : [node.text];
        const said = fixed.join('slot');
        if (words(said).length < 3 || words(fixed.join(' ')).length < 2 || !/\p{L}[,.;:]? +\S*\p{L}/u.test(said) || isForWorkers(parents)) break;
        say('a line of prose. Rules hold keys, and the words stand in content/lines. The words of an error stand directly in new Error(...)');
        break;
      }
    }
    if (!file.startsWith('packages/kernel/') && walksAllFacts(node)) say('this walks over all facts. Look in state.about, or keep the id in your own slice');
  });
  walk(sources.filter((s) => REPEATS.test(s.file) && !isRules(s.file) && CODE.test(s.file) && /Math\s*\.\s*random/.test(s.text)), ({ file, node, line }) => {
    if (node.kind === K.PropertyAccessExpression && node.expression.text === 'Math' && node.name.text === 'random') wrong.push({ file, line: line(), says: 'Math.random: the same seed must give the same again, also in a test, a robot or a picture. Use Dice, or a hash of a number' });
  });
  for (const { file, text } of sources) {
    if (isRules(file) && CODE.test(file)) for (const m of text.matchAll(/^.*(?:@ts-nocheck|@ts-ignore|^\s*\/\/\/\s*<reference).*$/gm)) wrong.push({ file, line: lineOf(text, m.index), says: 'this switches a check off. Ask Harbour if a check is wrong' });
    if (!/^(?:tuning|content\/(?!motifs\/|heads\/)).*\.json$/.test(file) && !(isRules(file) && file.endsWith('.json'))) continue;
    // A number inside a text, such as "PLAN.md 2.3 says a tenth", is no number of the rules.
    const bare = text.replace(/"(?:[^"\\]|\\.)*"/g, (s) => `"${' '.repeat(s.length - 2)}"`);
    for (const m of bare.matchAll(/(?<=[[:,\s])-?\d+(?:\.\d+(?:e[+-]?\d+)?|e-\d+)(?=[\s,\]}])/gi)) wrong.push({ file, line: lineOf(text, m.index), says: `${m[0]}: numbers in rules are whole. Use tenths, per cent or per thousand, and say so in the unit` });
  }
  return wrong;
}
const lineOf = (text, index) => text.slice(0, index).split('\n').length;
const short = (code) => (code.length > 50 ? `${code.slice(0, 47).replace(/\s+/g, ' ')}...` : code);

const BITS = [K.BarToken, K.AmpersandToken, K.CaretToken, K.LessThanLessThanToken, K.GreaterThanGreaterThanToken, K.GreaterThanGreaterThanGreaterThanToken];
const COMPARES = [K.LessThanToken, K.LessThanEqualsToken, K.GreaterThanToken, K.GreaterThanEqualsToken, K.EqualsEqualsEqualsToken, K.ExclamationEqualsEqualsToken];
const PASSES = [K.PlusToken, K.MinusToken, K.AsteriskToken, K.SlashToken, K.PercentToken, K.QuestionQuestionToken, K.BarBarToken];
const FUNCTIONS = [K.FunctionDeclaration, K.FunctionExpression, K.ArrowFunction, K.MethodDeclaration, K.Constructor];
/** Is the broken number that comes out of this node rounded, or only compared, before anybody keeps it? */
function madeWhole(node, parents) {
  let child = node;
  for (const p of parents) {
    switch (p.kind) {
      case K.ParenthesizedExpression: case K.NonNullExpression: case K.AsExpression: case K.SatisfiesExpression: case K.PrefixUnaryExpression: break;
      case K.BinaryExpression:
        if (BITS.includes(p.operatorToken.kind) || COMPARES.includes(p.operatorToken.kind)) return true;
        if (!PASSES.includes(p.operatorToken.kind)) return false;
        break;
      case K.ConditionalExpression:
        if (p.condition === child) return true;
        break;
      case K.CallExpression: {
        const f = p.expression;
        if (f.kind !== K.PropertyAccessExpression || f.expression.text !== 'Math') return false;
        if (WHOLE.includes(f.name.text)) return true;
        break;
      }
      // A name inside a function may hold a broken number for a moment. The kernel looks at what reaches the state.
      case K.VariableDeclaration: return parents.some((x) => FUNCTIONS.includes(x.kind));
      default: return false;
    }
    child = p;
  }
  return false;
}
function isForWorkers(parents) {
  return parents.some((p) => p.kind === K.ThrowStatement
    || ((p.kind === K.NewExpression || p.kind === K.CallExpression) && (p.expression.kind === K.SuperKeyword || ERRORS.test(nameOf(p.expression)) || neverReturns(parents.at(-1)).has(nameOf(p.expression)))));
}
/** The functions of a file that say of themselves that they never return, as in `function missing(why: string): never`. */
const known = new WeakMap();
function neverReturns(file) {
  if (!known.has(file)) known.set(file, new Set(file.statements.flatMap((s) => (s.kind === K.FunctionDeclaration ? [s] : s.kind === K.VariableStatement ? s.declarationList.declarations.map((d) => ({ name: d.name, type: d.initializer?.type })) : []))
    .filter((f) => f.type?.kind === K.NeverKeyword).map(nameOf)));
  return known.get(file);
}
/** s.facts, state.facts, or facts taken out of it before. */
function isFacts(node) {
  while (node && [K.AsExpression, K.NonNullExpression, K.ParenthesizedExpression].includes(node.kind)) node = node.expression;
  if (node?.kind === K.BinaryExpression && node.operatorToken.kind === K.QuestionQuestionToken) return isFacts(node.left);
  return nameOf(node) === 'facts';
}
function walksAllFacts(node) {
  if (node.kind === K.ForInStatement) return isFacts(node.expression);
  return node.kind === K.CallExpression && node.expression.kind === K.PropertyAccessExpression && node.expression.expression.text === 'Object'
    && ['values', 'keys', 'entries'].includes(node.expression.name.text) && isFacts(node.arguments[0]);
}

/** Mind takes numbers and ids from the engine outside the repository, never its texts. */
export function mindTexts(files, sources) {
  const wrong = engine(files);
  const mine = sources.filter((s) => s.file.startsWith('packages/mind/'));
  for (const { file, text } of mine.filter((s) => s.file.endsWith('.json') && !s.file.endsWith('package.json')))
    for (const m of text.matchAll(/"((?:[^"\\]|\\.)*)"/g))
      if (m[1].length > 80 || m[1].split(/\s+/).length > 6) wrong.push({ file, line: lineOf(text, m.index), says: `a text of ${m[1].length} letters. Tables hold whole numbers and ids, and no sentence: at most 80 letters and 6 words` });
  walk(mine.filter((s) => CODE.test(s.file)), ({ file, node, parents, line }) => {
    if (![K.StringLiteral, K.NoSubstitutionTemplateLiteral, K.TemplateHead, K.TemplateMiddle, K.TemplateTail].includes(node.kind)) return;
    // The title of a test and the words of an error may be sentences of our own.
    const ours = isForWorkers(parents) || (parents[0]?.kind === K.CallExpression && parents[0].arguments[0] === node && /^(?:it|test|describe|each)$/.test(nameOf(parents[0].expression)));
    const [letters, many] = ours ? [200, 35] : [80, 12];
    if (node.text.length > letters || words(node.text).length > many)
      wrong.push({ file, line: line(), says: `a text of ${node.text.length} letters, at most ${letters} letters and ${many} words. The texts about the theory stay outside the repository` });
  });
  return wrong;
}
