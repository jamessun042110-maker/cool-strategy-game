/** What code that decides anything may not do: be different on another machine, use broken numbers, or speak. */
import { SyntaxKind as K, walk } from './syntax.mjs';

const RULES = /^packages\/(?:kernel|stubs|whole|mind|land|affairs|court|rivals|war|chronicle|voice)\/(?:src|usages)\/|^packages\/contracts\/(?:src|uses)\//;
export const isRules = (file) => RULES.test(file);

const MATH = ['abs', 'ceil', 'clz32', 'floor', 'imul', 'max', 'min', 'round', 'sign', 'sqrt', 'trunc'];
const GLOBALS = {
  Date: 'the only clock is slices.time.now',
  Intl: 'it depends on the language of the reader',
  performance: 'the only clock is slices.time.now',
  parseFloat: 'numbers in rules are whole',
};
const MEMBERS = { localeCompare: 'it sorts differently in another language. Sort ids with <', toFixed: 'numbers in rules are whole', toPrecision: 'numbers in rules are whole' };
const words = (text) => text.match(/\p{L}{2,}/gu) ?? [];

export function rules(sources) {
  const wrong = [];
  walk(sources.filter((s) => isRules(s.file) && /\.tsx?$/.test(s.file)), ({ file, node, parents, code, line }) => {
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
        if (node.expression.kind === K.Identifier && node.expression.text === 'Math' && !MATH.includes(name))
          say(name === 'random' ? 'Math.random: use c.dice, with a key' : `Math.${name}: machines do not agree on it, and the result is no whole number`);
        if (Object.hasOwn(MEMBERS, name)) say(`${name}: ${MEMBERS[name]}`);
        if (name.startsWith('toLocale')) say(`${name}: it depends on the language of the reader`);
        break;
      }
      case K.BinaryExpression:
        if (node.operatorToken.kind === K.AsteriskAsteriskToken || node.operatorToken.kind === K.AsteriskAsteriskEqualsToken) say('**: machines do not agree on it. Multiply, or use a table');
        break;
      case K.NumericLiteral:
        if (/^[\d_]*\.[\d_]|e-/i.test(code())) say(`${code()}: numbers in rules are whole. Use per cent or per thousand`);
        break;
      case K.StringLiteral:
      case K.NoSubstitutionTemplateLiteral:
      case K.TemplateExpression: {
        if (words(node.kind === K.TemplateExpression ? code() : node.text).length < 3 || !/\p{L}[,.;:]? +\S*\p{L}/u.test(code())) break;
        if (parents.some((p) => p.kind === K.NewExpression && /Error$/.test(p.expression.text ?? ''))) break;
        say('a line of prose. Rules hold keys, and the words stand in content/lines');
        break;
      }
    }
    if (!file.startsWith('packages/kernel/') && walksAllFacts(node)) say('this walks over all facts. Look in state.about, or keep the id in your own slice');
  });
  for (const { file, text } of sources) if (/^(?:tuning|content\/(?!motifs|heads))[^.]*\.json$/.test(file) || (isRules(file) && file.endsWith('.json'))) {
    const broken = text.match(/[[:,\s]-?\d+(?:\.\d+|e-\d+)(?=[\s,\]}])/i);
    if (broken) wrong.push({ file, line: text.slice(0, broken.index + 1).split('\n').length, says: `${broken[0].slice(1).trim()}: numbers in rules are whole` });
  }
  return wrong;
}
const isFacts = (node) => node?.kind === K.PropertyAccessExpression && node.name.text === 'facts' && ['s', 'state'].includes(lastName(node.expression));
const lastName = (node) => node.name?.text ?? node.text;
function walksAllFacts(node) {
  if (node.kind === K.ForInStatement) return isFacts(node.expression);
  return node.kind === K.CallExpression && node.expression.kind === K.PropertyAccessExpression && node.expression.expression.text === 'Object'
    && ['values', 'keys', 'entries'].includes(node.expression.name.text) && isFacts(node.arguments[0]);
}

/** Mind takes numbers and ids from the engine outside the repository, never its texts. */
export function mindTexts(files, sources) {
  const wrong = files.filter((f) => /(?:^|\/)psyche[^/]*\.m?[jt]s$/i.test(f)).map((file) => ({ file, says: 'the engine and its data are never committed' }));
  const mine = sources.filter((s) => s.file.startsWith('packages/mind/'));
  for (const { file, text } of mine.filter((s) => s.file.endsWith('.json') && !s.file.endsWith('package.json')))
    for (const m of text.matchAll(/"((?:[^"\\]|\\.)*)"/g))
      if (m[1].length > 60 || m[1].split(/\s+/).length > 3) wrong.push({ file, line: text.slice(0, m.index).split('\n').length, says: `a text of ${m[1].length} characters. Tables hold whole numbers and ids, and no sentence` });
  walk(mine.filter((s) => /\.[cm]?[jt]sx?$/.test(s.file)), ({ file, node, line }) => {
    if ((node.kind === K.StringLiteral || node.kind === K.NoSubstitutionTemplateLiteral) && (node.text.length > 80 || words(node.text).length > 12))
      wrong.push({ file, line: line(), says: `a text of ${node.text.length} characters. The texts about the theory stay outside the repository` });
  });
  return wrong;
}
