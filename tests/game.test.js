import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CODE_LENGTH,
  MAX_ATTEMPTS,
  COLORS,
  generateSecret,
  isValidGuess,
  scoreGuess,
} from '../src/game.js';

test('game uses four slots, six unique colors, and ten attempts', () => {
  assert.equal(CODE_LENGTH, 4);
  assert.equal(MAX_ATTEMPTS, 10);
  assert.equal(COLORS.length, 6);
  assert.equal(new Set(COLORS.map(({ id }) => id)).size, 6);
  assert.equal(new Set(COLORS.map(({ key }) => key)).size, 6);
});

test('scoring handles exact, misplaced, absent, and repeated colors', () => {
  const cases = [
    ['bgop', 'bgop', { exact: 4, misplaced: 0 }],
    ['bgop', 'ryry', { exact: 0, misplaced: 0 }],
    ['bgop', 'gopb', { exact: 0, misplaced: 4 }],
    ['bbbb', 'bggg', { exact: 1, misplaced: 0 }],
    ['bbgg', 'bbbb', { exact: 2, misplaced: 0 }],
    ['bbgg', 'ggbb', { exact: 0, misplaced: 4 }],
    ['bgop', 'ppbb', { exact: 0, misplaced: 2 }],
    ['bgbo', 'bbbb', { exact: 2, misplaced: 0 }],
    ['bbgg', 'bgrr', { exact: 1, misplaced: 1 }],
    ['bggg', 'gbbb', { exact: 0, misplaced: 2 }],
  ];

  for (const [secret, guess, expected] of cases) {
    assert.deepEqual(scoreGuess([...secret], [...guess]), expected, `${secret} vs ${guess}`);
  }
});

test('all three-color code combinations respect total color multiplicities', () => {
  const codes = [];
  for (const a of ['b', 'g', 'o']) {
    for (const b of ['b', 'g', 'o']) {
      for (const c of ['b', 'g', 'o']) {
        for (const d of ['b', 'g', 'o']) codes.push([a, b, c, d]);
      }
    }
  }

  for (const secret of codes) {
    for (const guess of codes) {
      const result = scoreGuess(secret, guess);
      const exact = secret.filter((color, index) => color === guess[index]).length;
      const totalMatches = ['b', 'g', 'o'].reduce((sum, color) => sum + Math.min(
        secret.filter((item) => item === color).length,
        guess.filter((item) => item === color).length,
      ), 0);

      assert.equal(result.exact, exact);
      assert.equal(result.exact + result.misplaced, totalMatches);
      assert.deepEqual(result, scoreGuess(guess, secret));
      assert.ok(result.exact + result.misplaced <= CODE_LENGTH);
    }
  }
});

test('scoring accepts frozen arrays and never changes the input', () => {
  const secret = Object.freeze(['b', 'b', 'g', 'g']);
  const guess = Object.freeze(['g', 'b', 'r', 'b']);
  assert.deepEqual(scoreGuess(secret, guess), { exact: 1, misplaced: 2 });
  assert.deepEqual(secret, ['b', 'b', 'g', 'g']);
  assert.deepEqual(guess, ['g', 'b', 'r', 'b']);
});

test('only complete arrays of valid color IDs are accepted', () => {
  assert.equal(isValidGuess(['b', 'b', 'b', 'b']), true);
  const invalid = [
    null, undefined, 'bgop', {}, [], ['b', 'g', 'o'],
    ['b', 'g', 'o', 'p', 'r'], ['b', 'g', 'o', 'x'],
    ['b', 'g', 'o', null], [1, 2, 3, 4], Array(4),
  ];
  const valid = ['b', 'g', 'o', 'p'];

  for (const value of invalid) {
    assert.equal(isValidGuess(value), false);
    assert.throws(() => scoreGuess(value, valid), TypeError);
    assert.throws(() => scoreGuess(valid, value), TypeError);
  }
});

test('secret generation handles boundaries and allows repeated colors', () => {
  const values = [0, 1 / 6, 0.5, 0.999999999999];
  let calls = 0;
  assert.deepEqual(generateSecret(() => values[calls++]), ['b', 'g', 'p', 'y']);
  assert.equal(calls, CODE_LENGTH);
  assert.deepEqual(generateSecret(() => 0), ['b', 'b', 'b', 'b']);
  assert.deepEqual(generateSecret(() => 1 - Number.EPSILON), ['y', 'y', 'y', 'y']);

  for (let index = 0; index < COLORS.length; index += 1) {
    assert.deepEqual(generateSecret(() => (index + 0.5) / COLORS.length),
      Array(CODE_LENGTH).fill(COLORS[index].id));
  }
});

test('secret generation rejects invalid random sources and outputs', () => {
  for (const source of [null, 0, 'random', {}]) {
    assert.throws(() => generateSecret(source), TypeError);
  }
  for (const value of [-1, 1, 2, NaN, Infinity, -Infinity, '0.5', undefined]) {
    assert.throws(() => generateSecret(() => value), RangeError);
  }
});
