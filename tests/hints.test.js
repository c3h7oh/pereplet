/* Dictionary hint search tests. Run with: node tests/hints.test.js */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = { window: {} };
vm.createContext(context);
for (const file of ['game-logic.js', 'hints.js']) {
  vm.runInContext(
    fs.readFileSync(path.join(__dirname, '../js', file), 'utf8'),
    context,
    { filename: file }
  );
}

const Generator = context.window.WordGridMoveGenerator;
const Hints = context.window.WordGridHints;

function makeState(row) {
  const board = Object.create(null);
  row.forEach((letter, x) => {
    if (letter) board[`${x},0`] = { letter, wordIds: [1] };
  });
  return { width: row.length, height: 1, shape: 'rectangle', board };
}

const mockGame = {
  isCellAllowed: () => true,
  getCell: (state, x, y) => state.board[`${x},${y}`] || null,
  calculateScore: (length, intersections) => length + intersections,
  validateMove(state, word, startX, startY, orientation) {
    let known = 0;
    let empty = 0;
    for (let i = 0; i < word.length; i += 1) {
      const x = startX + (orientation === 'horizontal' ? i : 0);
      const y = startY + (orientation === 'vertical' ? i : 0);
      if (x < 0 || y < 0 || x >= state.width || y >= state.height) {
        return { valid: false };
      }
      const cell = state.board[`${x},${y}`];
      if (!cell) empty += 1;
      else if (cell.letter !== word[i]) return { valid: false };
      else known += 1;
    }
    const hasOccupiedCells = Object.keys(state.board).length > 0;
    return {
      valid: hasOccupiedCells ? known >= 1 && empty >= 1 : true,
      preview: { intersections: hasOccupiedCells ? known : 0, score: word.length + known }
    };
  }
};

// Adjacent anchors still form a useful pattern: КО- -> КОТ.
let hints = Generator.findMoves(makeState(['К', 'О', null]), Generator.createIndex(['КОТ']), mockGame);
assert.ok(hints.some(item => item.word === 'КОТ' && item.startX === 0 && item.startY === 0));
assert.equal(hints[0].direction, 'horizontal');

// One occupied letter is enough to produce a valid move.
hints = Generator.findMoves(makeState(['К', null, null]), Generator.createIndex(['КОТ']), mockGame);
assert.ok(hints.some(item => item.word === 'КОТ' && item.startX === 0 && item.startY === 0));

// A fully occupied segment is not a hint because it has no empty cell to fill.
hints = Generator.findMoves(makeState(['К', 'О']), Generator.createIndex(['КО']), mockGame);
assert.equal(hints.length, 0);

// The same matching rules apply to vertical columns.
const columnState = {
  width: 1,
  height: 3,
  shape: 'rectangle',
  board: {
    '0,0': { letter: 'К', wordIds: [1] },
    '0,1': { letter: 'О', wordIds: [1] }
  }
};
hints = Generator.findMoves(columnState, Generator.createIndex(['КОТ']), mockGame);
assert.ok(hints.some(item => item.word === 'КОТ' && item.orientation === 'vertical' && item.startY === 0));

// The search may extend from the anchors, but cannot cross an occupied mismatch or the board edge.
hints = Generator.findMoves(
  makeState(['Х', null, 'К', 'О', null, null, 'Х']),
  Generator.createIndex(['КОТ', 'КОТИК']),
  mockGame
);
assert.ok(hints.some(item => item.word === 'КОТ' && item.startX === 2));
assert.equal(hints.some(item => item.word === 'КОТИК' && item.startX === 2), false);

// There is no artificial limit on empty cells between two known letters.
hints = Generator.findMoves(
  makeState(['К', null, null, null, 'О', null]),
  Generator.createIndex(['КАААОТ']),
  mockGame
);
assert.ok(hints.some(item => item.word === 'КАААОТ' && item.startX === 0));

// A long unrelated line does not prevent finding a shorter mask inside it.
hints = Generator.findMoves(
  makeState(['Ф', 'Ы', null, null, 'В', 'А', 'Е', 'К', null, 'Т']),
  Generator.createIndex(['КОТ']),
  mockGame
);
assert.ok(hints.some(item => item.word === 'КОТ' && item.startX === 7));

// The search supports words longer than the former 20-character input limit.
const longWord = 'А'.repeat(21);
const longRow = Array(21).fill(null);
longRow[0] = 'А';
longRow[20] = 'А';
hints = Generator.findMoves(makeState(longRow), Generator.createIndex([longWord]), mockGame);
assert.ok(hints.some(item => item.word === longWord && item.length === 21));

// The first move is centered in both dimensions and supports both directions.
const emptyState = { width: 10, height: 10, shape: 'rectangle', board: Object.create(null), words: [], scoring: {} };
const firstMoves = Generator.findMoves(emptyState, Generator.createIndex(['КОТ', 'А'.repeat(9)]), mockGame);
assert.equal(firstMoves.length, 2, 'the first word has one centered start in each direction');
assert.ok(firstMoves.some(item => item.direction === 'horizontal' && item.startX === 3 && item.startY === 4));
assert.ok(firstMoves.some(item => item.direction === 'vertical' && item.startX === 4 && item.startY === 3));
assert.equal(new Set(firstMoves.map(item => item.key)).size, 2, 'each direction is a separate move');
assert.ok(firstMoves.every(item => item.intersections === 0 && item.score === 3));
assert.equal(firstMoves.some(item => item.word === 'А'.repeat(9)), false, 'the first word length is limited to grid width minus two');

const wideEmptyState = { width: 26, height: 26, shape: 'rectangle', board: Object.create(null), words: [], scoring: {} };
const maxDictionaryWord = 'А'.repeat(24);
const wideFirstMoves = Generator.findMoves(wideEmptyState, Generator.createIndex([maxDictionaryWord]), mockGame);
assert.equal(wideFirstMoves.length, 2, 'a 24-letter dictionary word is searched on a 26-cell field');
assert.ok(wideFirstMoves.every(item => item.length === 24));
assert.ok(wideFirstMoves.some(item => item.direction === 'horizontal' && item.startX === 1 && item.startY === 12));
assert.ok(wideFirstMoves.some(item => item.direction === 'vertical' && item.startX === 12 && item.startY === 1));

// Sorting prioritizes intersections, then word length.
const intersectionSorted = Generator.findMoves(
  makeState(['К', 'О', null, 'Д', null, null]),
  Generator.createIndex(['КОТ', 'ДОМ']),
  mockGame
);
assert.equal(intersectionSorted[0].word, 'КОТ');
assert.equal(intersectionSorted[0].intersections, 2);
assert.equal(intersectionSorted[1].word, 'ДОМ');
assert.equal(intersectionSorted[1].intersections, 1);

const lengthSorted = Generator.findMoves(
  makeState(['К', 'О', null, 'К', 'О', null, null]),
  Generator.createIndex(['КОТ', 'КОТЫ']),
  mockGame
);
assert.equal(lengthSorted[0].word, 'КОТЫ');
assert.equal(lengthSorted[0].intersections, 2);

// The hint list keeps one best placement per word and randomizes equal groups.
const hintCandidates = [
  { key: 'кот-2', word: 'КОТ', intersections: 2 },
  { key: 'кот-1', word: 'КОТ', intersections: 1 },
  { key: 'дом-2', word: 'ДОМ', intersections: 2 },
  { key: 'лес-1', word: 'ЛЕС', intersections: 1 }
];
const hintList = Hints.getHints(hintCandidates, 10, () => 0.999);
assert.equal(hintList.length, 3);
assert.equal(new Set(hintList.map(item => item.word)).size, 3);
assert.equal(hintList[0].word, 'ДОМ', 'equal-intersection words are randomized');
assert.equal(hintList.find(item => item.word === 'КОТ').intersections, 2, 'the best placement is kept');
assert.equal(Hints.getHints(Array.from({ length: 12 }, (_, index) => ({ word: `СЛОВО${index}`, intersections: 0 }))).length, Hints.MAX_HINTS);

// The legacy hints name delegates to the same generator.
assert.equal(Hints.findHints(emptyState, Generator.createIndex(['КОТ']), mockGame).length, firstMoves.length);

console.log('All dictionary hint tests passed.');
