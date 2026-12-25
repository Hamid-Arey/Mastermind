export const CODE_LENGTH = 4;
export const MAX_ATTEMPTS = 10;

export const COLORS = Object.freeze([
  { id: 'b', name: 'Blue', hex: '#4f83df', key: '1' },
  { id: 'g', name: 'Green', hex: '#479878', key: '2' },
  { id: 'o', name: 'Orange', hex: '#e6a15a', key: '3' },
  { id: 'p', name: 'Purple', hex: '#9b83c9', key: '4' },
  { id: 'r', name: 'Red', hex: '#dd7068', key: '5' },
  { id: 'y', name: 'Yellow', hex: '#ddc85b', key: '6' },
].map(Object.freeze));

const colorIds = new Set(COLORS.map((color) => color.id));

export function isValidGuess(code) {
  return Array.isArray(code)
    && code.length === CODE_LENGTH
    && Array.from(code).every((color) => colorIds.has(color));
}

/** Create a four-color secret. Colors may appear more than once. */
export function generateSecret(random = Math.random) {
  if (typeof random !== 'function') {
    throw new TypeError('The random source must be a function.');
  }

  return Array.from({ length: CODE_LENGTH }, () => {
    const value = random();
    if (!Number.isFinite(value) || value < 0 || value >= 1) {
      throw new RangeError('Random values must be numbers from 0 up to, but excluding, 1.');
    }
    return COLORS[Math.floor(value * COLORS.length)].id;
  });
}

/** Score each peg once: exact matches first, then matching colors elsewhere. */
export function scoreGuess(secret, guess) {
  if (!isValidGuess(secret) || !isValidGuess(guess)) {
    throw new TypeError(`Secret and guess must each contain ${CODE_LENGTH} valid color IDs.`);
  }

  let exact = 0;
  let misplaced = 0;
  const remaining = new Map();

  for (let index = 0; index < CODE_LENGTH; index += 1) {
    if (secret[index] === guess[index]) {
      exact += 1;
    } else {
      remaining.set(secret[index], (remaining.get(secret[index]) ?? 0) + 1);
    }
  }

  for (let index = 0; index < CODE_LENGTH; index += 1) {
    if (secret[index] === guess[index]) continue;
    const count = remaining.get(guess[index]) ?? 0;
    if (count > 0) {
      misplaced += 1;
      remaining.set(guess[index], count - 1);
    }
  }

  return { exact, misplaced };
}
