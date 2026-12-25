import { COLORS, CODE_LENGTH, MAX_ATTEMPTS, generateSecret, isValidGuess, scoreGuess } from './game.js';

const $ = selector => document.querySelector(selector);
const colorById = Object.fromEntries(COLORS.map(color => [color.id, color]));
const keys = { game: 'mastermind.game.v1', stats: 'mastermind.stats.v1', labels: 'mastermind.labels.v1' };

function readStorage(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}

function writeStorage(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* The game also works without browser storage. */ }
}

function freshGame() {
  return { secret: generateSecret(), guesses: [], draft: Array(CODE_LENGTH).fill(null), cursor: 0, status: 'playing' };
}

function restoreGame() {
  const saved = readStorage(keys.game);
  if (!saved || !isValidGuess(saved.secret) || !Array.isArray(saved.guesses) || saved.guesses.length > MAX_ATTEMPTS || !saved.guesses.every(isValidGuess)) return freshGame();
  // A completed game cannot have any guesses after its winning row.
  const winningIndex = saved.guesses.findIndex(guess => scoreGuess(saved.secret, guess).exact === CODE_LENGTH);
  if (winningIndex >= 0 && winningIndex !== saved.guesses.length - 1) return freshGame();
  const status = winningIndex >= 0 ? 'won' : saved.guesses.length === MAX_ATTEMPTS ? 'lost' : 'playing';
  const draft = Array.isArray(saved.draft) && saved.draft.length === CODE_LENGTH && saved.draft.every(id => id === null || Object.hasOwn(colorById, id)) ? saved.draft : Array(CODE_LENGTH).fill(null);
  return { secret: saved.secret, guesses: saved.guesses, draft, cursor: Number.isInteger(saved.cursor) && saved.cursor >= 0 && saved.cursor < CODE_LENGTH ? saved.cursor : 0, status };
}

function restoreStats() {
  const saved = readStorage(keys.stats);
  if (!saved || !Number.isSafeInteger(saved.played) || saved.played < 0 || !Number.isSafeInteger(saved.wins) || saved.wins < 0 || saved.wins > saved.played || (saved.best !== null && (!Number.isInteger(saved.best) || saved.best < 1 || saved.best > MAX_ATTEMPTS))) return { played: 0, wins: 0, best: null };
  return saved;
}

let game = restoreGame();
let stats = restoreStats();
let showLabels = readStorage(keys.labels) === true;
let undoStack = [];
let keyboardColorMode = false;

function pegMarkup(id, extraClass = '') {
  if (!id) return `<span class="peg peg-empty ${extraClass}" aria-hidden="true"></span>`;
  const color = colorById[id];
  return `<span class="peg peg-filled ${extraClass}" style="--peg-color:${color.hex}" title="${color.name}"><span class="peg-letter">${id.toUpperCase()}</span></span>`;
}

function feedbackMarkup(score) {
  const dots = Array(score.exact).fill('exact').concat(Array(score.misplaced).fill('misplaced'), Array(CODE_LENGTH - score.exact - score.misplaced).fill('empty'));
  return `<div class="feedback-pegs" role="img" aria-label="${score.exact} exact matches, ${score.misplaced} correct colors in other positions">${dots.map(type => `<span class="feedback-peg ${type}"></span>`).join('')}</div>`;
}

function renderBoard() {
  const focusedSlot = document.activeElement?.dataset.slot;
  $('#guess-list').innerHTML = Array.from({ length: MAX_ATTEMPTS }, (_, index) => {
    const number = String(index + 1).padStart(2, '0');
    const guess = game.guesses[index];
    if (guess) {
      const score = scoreGuess(game.secret, guess);
      return `<li class="guess-row guess-row--past" aria-label="Attempt ${index + 1}: ${guess.map(id => colorById[id].name).join(', ')}"><span class="attempt-number" aria-hidden="true">${number}</span><div class="guess-pegs" aria-hidden="true">${guess.map(id => pegMarkup(id)).join('')}</div>${feedbackMarkup(score)}</li>`;
    }
    if (index === game.guesses.length && game.status === 'playing') {
      return `<li class="guess-row guess-row--current" aria-current="step" aria-label="Current attempt, ${index + 1} of ${MAX_ATTEMPTS}"><span class="attempt-number" aria-hidden="true">${number}<span class="current-arrow">→</span></span><div class="guess-pegs">${game.draft.map((id, slot) => `<button type="button" class="peg ${id ? 'peg-filled' : 'peg-empty'} ${game.cursor === slot ? 'peg-selected' : ''}" ${id ? `style="--peg-color:${colorById[id].hex}"` : ''} data-slot="${slot}" aria-label="Peg ${slot + 1}: ${id ? colorById[id].name : 'empty'}. Select to change color." aria-pressed="${game.cursor === slot}">${id ? `<span class="peg-letter">${id.toUpperCase()}</span>` : '<span class="peg-add" aria-hidden="true">+</span>'}</button>`).join('')}</div><span class="feedback-placeholder" aria-hidden="true">YOUR TURN</span></li>`;
    }
    return `<li class="guess-row guess-row--future" aria-hidden="true"><span class="attempt-number">${number}</span><div class="guess-pegs">${Array.from({ length: CODE_LENGTH }, () => pegMarkup(null)).join('')}</div><span class="future-feedback"></span></li>`;
  }).join('');
  if (focusedSlot !== undefined) $(`[data-slot="${focusedSlot}"]`)?.focus({ preventScroll: true });
}

function renderControls() {
  const finished = game.status !== 'playing';
  const filled = game.draft.filter(Boolean).length;
  $('#attempt-badge').innerHTML = `${String(Math.min(game.guesses.length + (finished ? 0 : 1), MAX_ATTEMPTS)).padStart(2, '0')} <span>/ ${MAX_ATTEMPTS}</span>`;
  $('#attempt-label').textContent = game.status === 'won' ? 'CODE: CRACKED' : game.status === 'lost' ? 'MYSTERY: SOLVED' : game.guesses.length ? 'A LITTLE CLOSER' : 'LET’S GET STARTED';
  $('#move-title').textContent = game.status === 'won' ? 'Beautifully done.' : game.status === 'lost' ? 'Another round?' : 'Make your move.';
  $('#move-description').innerHTML = game.status === 'won' ? `You cracked it in ${game.guesses.length} ${game.guesses.length === 1 ? 'guess' : 'guesses'}.<br /> That’s some colorful thinking.` : game.status === 'lost' ? 'Some codes keep their secrets.<br /> A fresh challenge is one click away.' : game.guesses.length ? 'A new clue. A new possibility.<br /> Use what you know. Make your next move.' : 'Pick a color for each peg.<br /> Follow your hunch. You’ve got this.';
  document.querySelectorAll('.color-button').forEach(button => { button.disabled = finished; });
  $('#clear-button').disabled = finished || filled === 0;
  $('#undo-button').disabled = finished || undoStack.length === 0;
  $('#check-button').disabled = !finished && filled !== CODE_LENGTH;
  $('#check-button > span').textContent = finished ? 'Play another round' : 'Check guess';
  $('#keyboard-hint').innerHTML = finished ? 'A new code is a new possibility. Press <kbd>N</kbd>.' : 'Or use <kbd>1</kbd> – <kbd>6</kbd> and press <kbd>enter ↵</kbd>';
  $('#labels-toggle').setAttribute('aria-pressed', String(showLabels));
  document.body.classList.toggle('show-labels', showLabels);
  document.body.classList.toggle('game-won', game.status === 'won');
  document.body.classList.toggle('game-lost', game.status === 'lost');
}

function renderSecret() {
  const finished = game.status !== 'playing';
  $('#secret-label').textContent = finished ? 'THE SECRET’S OUT' : 'A LITTLE MYSTERY';
  $('#secret-note').textContent = game.status === 'won' ? 'You had it in you all along.' : finished ? 'There’s always a next time.' : 'That’s for you to figure out.';
  $('#secret-code').innerHTML = finished ? game.secret.map(id => pegMarkup(id)).join('') : '<span>?</span><span>?</span><span>?</span><span>?</span>';
  $('#secret-code').setAttribute('role', 'img');
  $('#secret-code').setAttribute('aria-label', finished ? `Secret code: ${game.secret.map(id => colorById[id].name).join(', ')}` : 'The secret code is hidden until the game ends');
}

function renderStats() {
  $('#stat-played').textContent = String(stats.played).padStart(2, '0');
  $('#stat-rate').textContent = stats.played ? `${Math.round(stats.wins / stats.played * 100)}%` : '—';
  $('#stat-best').textContent = stats.best ? String(stats.best).padStart(2, '0') : '—';
  $('#stat-best').title = stats.best ? `Best winning game: ${stats.best} guesses` : 'Complete a winning game to set your best';
}

function announce(message) { $('#game-status').textContent = message; }

function render() {
  renderBoard();
  renderControls();
  renderSecret();
  renderStats();
  writeStorage(keys.game, game);
}

function rememberDraft() {
  undoStack.push({ draft: [...game.draft], cursor: game.cursor });
  if (undoStack.length > 50) undoStack.shift();
}

function chooseColor(id) {
  if (game.status !== 'playing') return;
  rememberDraft();
  const slot = game.cursor;
  game.draft[slot] = id;
  // Move to the next empty peg, wrapping around when the row is complete.
  const nextEmpty = Array.from({ length: CODE_LENGTH }, (_, offset) => (slot + offset + 1) % CODE_LENGTH).find(index => game.draft[index] === null);
  game.cursor = nextEmpty ?? (slot + 1) % CODE_LENGTH;
  render();
  $(`[data-slot="${slot}"]`)?.classList.add('pop-in');
  const remaining = game.draft.filter(id => id === null).length;
  announce(remaining ? `${colorById[id].name} in peg ${slot + 1}. ${remaining} ${remaining === 1 ? 'peg' : 'pegs'} to go.` : 'Looking good. Four colors selected. Ready to check your guess?');
}

function undo() {
  if (game.status !== 'playing' || !undoStack.length) return;
  Object.assign(game, undoStack.pop());
  render();
  announce('Last change undone. Keep thinking.');
}

function clearDraft() {
  if (game.status !== 'playing' || !game.draft.some(Boolean)) return;
  rememberDraft();
  game.draft = Array(CODE_LENGTH).fill(null);
  game.cursor = 0;
  render();
  announce('A clean row. Try a new combination.');
}

function removePeg() {
  if (game.status !== 'playing') return;
  let slot = game.cursor;
  if (!game.draft[slot]) {
    slot = Array.from({ length: CODE_LENGTH }, (_, offset) => (game.cursor - offset - 1 + CODE_LENGTH) % CODE_LENGTH).find(index => game.draft[index] !== null);
    if (slot === undefined) return;
  }
  rememberDraft();
  game.draft[slot] = null;
  game.cursor = slot;
  render();
  announce(`Peg ${slot + 1} cleared. Choose its next color.`);
}

function submitGuess() {
  if (game.status !== 'playing') { startNewGame(); return; }
  if (!isValidGuess(game.draft)) { announce('Choose a color for all four pegs before checking your guess.'); return; }
  const guess = [...game.draft];
  const result = scoreGuess(game.secret, guess);
  game.guesses.push(guess);
  game.draft = Array(CODE_LENGTH).fill(null);
  game.cursor = 0;
  undoStack = [];
  if (result.exact === CODE_LENGTH) game.status = 'won';
  else if (game.guesses.length === MAX_ATTEMPTS) game.status = 'lost';
  if (game.status !== 'playing') {
    stats.played += 1;
    if (game.status === 'won') {
      stats.wins += 1;
      stats.best = stats.best === null ? game.guesses.length : Math.min(stats.best, game.guesses.length);
    }
    writeStorage(keys.stats, stats);
  }
  render();
  if (game.status === 'won') announce(`Code cracked in ${game.guesses.length} ${game.guesses.length === 1 ? 'guess' : 'guesses'}! Beautifully done. Play another round whenever you’re ready.`);
  else if (game.status === 'lost') announce(`All ten guesses used. The secret was ${game.secret.map(id => colorById[id].name).join(', ')}. A fresh challenge is waiting.`);
  else announce(`Attempt ${game.guesses.length}: ${result.exact} exact ${result.exact === 1 ? 'match' : 'matches'}, ${result.misplaced} correct ${result.misplaced === 1 ? 'color' : 'colors'} in other places. ${MAX_ATTEMPTS - game.guesses.length} guesses left.`);
  // Keep the active guess and color picker together as the mobile history grows.
  if (matchMedia('(max-width: 760px)').matches) {
    const target = $('.guess-row--current') ?? $('.secret-strip');
    target?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }
}

function startNewGame() {
  game = freshGame();
  undoStack = [];
  render();
  announce('New code. New possibilities. Let’s see what you’ve got.');
}

function requestNewGame() {
  if (game.status === 'playing' && (game.guesses.length || game.draft.some(Boolean))) $('#new-game-dialog').showModal();
  else startNewGame();
}

$('#palette').innerHTML = COLORS.map(color => `<button type="button" class="color-button" data-color="${color.id}" aria-label="Choose ${color.name}, keyboard ${color.key}" title="${color.name} · ${color.key}"><span class="color-swatch" style="--peg-color:${color.hex}"><span class="peg-letter">${color.id.toUpperCase()}</span></span><span class="color-caption">${color.name}<span class="color-key" aria-hidden="true">${color.key}</span></span></button>`).join('');
$('#palette').addEventListener('click', event => {
  const button = event.target.closest('[data-color]');
  if (button) chooseColor(button.dataset.color);
});
$('#guess-list').addEventListener('click', event => {
  const button = event.target.closest('[data-slot]');
  if (!button) return;
  game.cursor = Number(button.dataset.slot);
  render();
  announce(`Peg ${game.cursor + 1} selected. Pick a color to change it.`);
});
$('#check-button').addEventListener('click', submitGuess);
$('#clear-button').addEventListener('click', clearDraft);
$('#undo-button').addEventListener('click', undo);
$('#labels-toggle').addEventListener('click', () => {
  showLabels = !showLabels;
  writeStorage(keys.labels, showLabels);
  render();
});
document.querySelectorAll('[data-new-game]').forEach(button => button.addEventListener('click', requestNewGame));
document.querySelectorAll('[data-open-rules]').forEach(button => button.addEventListener('click', () => $('#rules-dialog').showModal()));
document.querySelectorAll('[data-close-dialog]').forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));
document.querySelectorAll('dialog').forEach(dialog => dialog.addEventListener('click', event => { if (event.target === dialog) { const rect = dialog.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close(); } }));
$('#confirm-new-game').addEventListener('click', () => { $('#new-game-dialog').close(); startNewGame(); });
document.addEventListener('pointerdown', () => { keyboardColorMode = false; });

document.addEventListener('keydown', event => {
  if (event.key === 'Tab') keyboardColorMode = false;
  if (event.ctrlKey || event.metaKey || event.altKey || event.target.matches('input, textarea, select, [contenteditable="true"]') || $('dialog[open]')) return;
  const color = COLORS.find(color => color.key === event.key);
  if (color) {
    event.preventDefault();
    keyboardColorMode = true;
    chooseColor(color.id);
    $(`[data-slot="${game.cursor}"]`)?.focus({ preventScroll: true });
    return;
  }
  if (event.key === '?') { event.preventDefault(); $('#rules-dialog').showModal(); return; }
  if (event.key.toLowerCase() === 'n') { event.preventDefault(); requestNewGame(); return; }
  if (event.key === 'Backspace' || event.key === 'Delete') { event.preventDefault(); removePeg(); return; }
  const isGameFocus = event.target === document.body || event.target.closest('#palette, #guess-list');
  if (event.key === 'Enter' && (event.target === document.body || (isGameFocus && keyboardColorMode))) { event.preventDefault(); submitGuess(); return; }
  if (['ArrowLeft', 'ArrowRight'].includes(event.key) && isGameFocus && game.status === 'playing') {
    event.preventDefault();
    keyboardColorMode = true;
    game.cursor = (game.cursor + (event.key === 'ArrowRight' ? 1 : CODE_LENGTH - 1)) % CODE_LENGTH;
    render();
    $(`[data-slot="${game.cursor}"]`)?.focus({ preventScroll: true });
  }
});

render();
if (game.status === 'won') announce(`Welcome back. Your last code was cracked in ${game.guesses.length} guesses. Ready for another?`);
else if (game.status === 'lost') announce('Your last code is revealed. A fresh challenge is waiting.');
else if (game.guesses.length || game.draft.some(Boolean)) announce('Welcome back. Your code and guesses are right where you left them.');
