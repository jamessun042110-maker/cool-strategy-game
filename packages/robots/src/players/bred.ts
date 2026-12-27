import { bred, byRules, type Rule } from '../rules.ts';

let list: Rule[] | null = null;
export const player = byRules('bred', () => {
  list ??= bred();
  if (!list) throw new Error('Nothing has been bred yet: HOLDS_BRED names no file.');
  return list;
});
