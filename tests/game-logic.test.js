/* Optional logic tests. Run with: node tests/game-logic.test.js */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = { window: {} };
vm.createContext(context);
vm.runInContext(
  fs.readFileSync(path.join(__dirname, '../js/game-logic.js'), 'utf8'),
  context,
  { filename: 'game-logic.js' }
);
const Game = context.window.WordGridGame;

function createState() {
  return Game.createGame({
    size: 10,
    shape: 'rectangle',
    players: [{ name: 'Игрок 1' }, { name: 'Игрок 2' }],
    scoring: { letterCoefficient: 1, crossingCoefficient: 1, crossingPower: 2 }
  });
}

function play(state, word, x, y, orientation) {
  const result = Game.commitMove(state, word, x, y, orientation);
  assert.equal(result.ok, true, result.validation.reason);
  return result.state;
}

// First word can be placed without a crossing.
let state = createState();
assert.equal(Game.validateMove(state, 'Я', 2, 4, 'horizontal').valid, false, 'single-letter words are not accepted');
assert.equal(Game.validateMove(state, 'ПЫЩЬ', 2, 4, 'horizontal').valid, true, 'invented Russian words remain allowed');
state = play(state, 'КОТ', 2, 4, 'horizontal');
assert.equal(state.words.length, 1);
assert.equal(state.words[0].score, 3);

// A perpendicular word with a matching letter crosses once: 3 + 1² = 4.
const previousState = state;
const previousCrossingIds = [...previousState.board['3,4'].wordIds];
const oneCrossing = Game.commitMove(state, 'ДОМ', 3, 3, 'vertical');
assert.equal(oneCrossing.ok, true, oneCrossing.validation.reason);
assert.equal(oneCrossing.move.intersections, 1);
assert.equal(oneCrossing.move.score, 4);
assert.deepEqual(Array.from(previousState.board['3,4'].wordIds), previousCrossingIds, 'committing a move must not mutate the previous board');
assert.deepEqual(Array.from(oneCrossing.state.board['3,4'].wordIds), [...previousCrossingIds, oneCrossing.move.id]);
state = oneCrossing.state;
assert.equal(Game.validateMove(state, 'КОТ', 2, 4, 'horizontal').valid, false, 'a word cannot be replayed');

// The engine counts distinct previously placed words, not just occupied cells.
let multi = createState();
multi = play(multi, 'КОТ', 2, 2, 'horizontal');
multi = play(multi, 'ДОМ', 3, 1, 'vertical');
multi = play(multi, 'АМЯ', 2, 3, 'horizontal');
const twoCrossings = Game.validateMove(multi, 'КА', 2, 2, 'vertical');
assert.equal(twoCrossings.valid, true, twoCrossings.reason);
assert.equal(twoCrossings.preview.intersections, 2);
assert.equal(twoCrossings.preview.score, 6);

// Illegal geometry and word changes are rejected.
assert.equal(Game.validateMove(state, 'ЛЕС', 7, 7, 'horizontal').valid, false, 'word without a crossing');
assert.equal(Game.validateMove(state, 'ДАМ', 3, 3, 'vertical').valid, false, 'mismatched crossing letter');
assert.equal(Game.validateMove(state, 'ИК', 5, 4, 'horizontal').valid, false, 'word still needs a crossing');
assert.equal(Game.validateMove(state, 'КОТ', 2, 4, 'horizontal').valid, false, 'same-direction overlap');
assert.equal(Game.validateMove(state, 'ДОМ', 3, 3, 'vertical').valid, false, 'same-direction overlap');
assert.equal(Game.validateMove(state, 'КОТ', 9, 0, 'horizontal').valid, false, 'out of bounds');
assert.equal(Game.validateMove(state, 'КНИ ГА', 0, 0, 'horizontal').valid, false, 'spaces in word');
assert.equal(Game.validateMove(state, 'BOOK', 0, 0, 'horizontal').valid, false, 'non-Russian letters');

// A word may begin directly beside another word, provided it crosses a different word.
let adjacentWords = createState();
adjacentWords = play(adjacentWords, 'КОШКА', 2, 5, 'horizontal');
adjacentWords = play(adjacentWords, 'СОБАКА', 3, 4, 'vertical');
adjacentWords = play(adjacentWords, 'АНАЛИТ', 3, 7, 'horizontal');
adjacentWords = play(adjacentWords, 'ГОСТ', 8, 4, 'vertical');
const adjacentCrossing = Game.validateMove(adjacentWords, 'ПОТ', 7, 5, 'horizontal');
assert.equal(adjacentCrossing.valid, true, adjacentCrossing.reason);
assert.equal(adjacentCrossing.preview.intersections, 1);

// Rectangular boards have independent dimensions and no UI-imposed 20-cell ceiling.
const wideBoard = Game.createGame({
  width: 31, height: 7, shape: 'rectangle',
  players: [{ name: 'Широкое поле' }]
});
assert.equal(wideBoard.width, 31);
assert.equal(wideBoard.height, 7);
assert.equal(Game.isCellAllowed(30, 6, 31, 7, 'rectangle'), true);
assert.equal(Game.isCellAllowed(31, 6, 31, 7, 'rectangle'), false);
assert.equal(Game.validateMove(wideBoard, 'КОТ', 28, 2, 'horizontal').valid, true);
assert.equal(Game.validateMove(wideBoard, 'КОТ', 29, 2, 'horizontal').valid, false);
assert.equal(Game.createGame({ width: 2, height: 2, players: [{ name: 'Минимум' }] }).width, 2);
assert.equal(Game.createGame({ width: 50, height: 50, players: [{ name: 'Максимум' }] }).height, 50);
assert.throws(() => Game.createGame({ width: 1, height: 10, players: [{ name: 'Слишком мало' }] }), error => error.name === 'RangeError');
assert.throws(() => Game.createGame({ width: 51, height: 10, players: [{ name: 'Слишком много' }] }), error => error.name === 'RangeError');
assert.throws(() => Game.createGame({ width: 0, height: 10, players: [{ name: 'Нулевой размер' }] }), error => error.name === 'RangeError');
assert.throws(() => Game.createGame({ width: 10, height: 10, players: [] }), error => error.name === 'RangeError');

// The tree has a fixed, connected silhouette with a broad foot and thin branch tips.
const tree = Game.createGame({ shape: 'tree', players: [{ name: 'Древесный игрок' }] });
assert.equal(tree.width, Game.TREE_WIDTH);
assert.equal(tree.height, Game.TREE_HEIGHT);
let treeCells = 0;
for (let y = 0; y < tree.height; y += 1) {
  for (let x = 0; x < tree.width; x += 1) {
    if (Game.isCellAllowed(x, y, tree.width, tree.height, 'tree')) treeCells += 1;
  }
}
assert.ok(treeCells > 100 && treeCells < tree.width * tree.height);
for (const x of [1, 9, 13, 17, 25]) assert.equal(Game.isCellAllowed(x, 0, tree.width, tree.height, 'tree'), true, `tree tip ${x} should be playable`);
assert.equal(Game.isCellAllowed(0, 0, tree.width, tree.height, 'tree'), false);
assert.equal(Game.isCellAllowed(8, 24, tree.width, tree.height, 'tree'), true, 'tree base should be wide');
const treeAllowed = new Set();
for (let y = 0; y < tree.height; y += 1) {
  for (let x = 0; x < tree.width; x += 1) {
    if (Game.isCellAllowed(x, y, tree.width, tree.height, 'tree')) treeAllowed.add(`${x},${y}`);
  }
}
const pending = [treeAllowed.values().next().value];
const reached = new Set(pending);
while (pending.length) {
  const [x, y] = pending.shift().split(',').map(Number);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const key = `${x + dx},${y + dy}`;
    if (treeAllowed.has(key) && !reached.has(key)) { reached.add(key); pending.push(key); }
  }
}
assert.equal(reached.size, treeAllowed.size, 'tree cells must form one orthogonally connected playable area');

// Each selectable shape contains cells and masks some of the rectangular grid.
for (const shape of ['circle', 'heart']) {
  let allowed = 0;
  for (let y = 0; y < 10; y += 1) {
    for (let x = 0; x < 10; x += 1) {
      if (Game.isCellAllowed(x, y, 10, shape)) allowed += 1;
    }
  }
  assert.ok(allowed > 0 && allowed < 100, `${shape} mask should be non-empty and non-rectangular`);
}

// Optional tasks award a configurable bonus once and are stored in the move history.
let taskState = Game.createGame({
  size: 10,
  players: [{ name: 'Фуджикура' }, { name: 'Анритсу' }],
  taskBonus: 7,
  tasks: [{ id: 1, category: 'Тематические категории', text: 'Назови животное.' }]
});
const taskMove = Game.commitMove(taskState, 'КОТ', 2, 4, 'horizontal', 1);
assert.equal(taskMove.ok, true);
assert.equal(taskMove.move.score, 10, 'first word 3 points + 7 task points');
assert.equal(taskMove.move.task, 'Назови животное.');
assert.equal(taskMove.state.tasks[0].completedBy, 1);
assert.equal(taskMove.state.players[0].score, 10);
const repeatedTaskMove = Game.commitMove(taskMove.state, 'ДОЖ', 3, 3, 'vertical', 1);
assert.equal(repeatedTaskMove.ok, false, 'a completed task cannot be completed again');
assert.match(repeatedTaskMove.validation.reason, /уже выполнено/u);
assert.equal(taskMove.state.tasks[0].completedBy, 1, 'completed task remains completed');

console.log('All game-logic tests passed.');
