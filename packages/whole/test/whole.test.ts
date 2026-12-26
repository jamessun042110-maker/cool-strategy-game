import { expect, it } from 'vitest';
import { stubs } from '@holds/stubs';
import { part, stubsIn } from '@holds/whole';

it('reads which stubs a command asks for', () => {
  expect(stubsIn(['--years=20', '--stub=mind,land'])).toEqual(['mind', 'land']);
  expect(stubsIn([])).toEqual([]);
});

it('refuses a part that does not exist', () => {
  expect(() => stubsIn(['--stub=weather'])).toThrow('"weather" is no part');
});

it('takes the stub when somebody asks for it', () => {
  expect(part('mind', ['mind'])).toBe(stubs.mind);
});
