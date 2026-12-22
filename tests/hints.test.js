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
    return {
      valid: known >= 2 && empty >= 1,
      preview: { intersections: 1 }
    };
  }
};

// Adjacent anchors still form a useful pattern: КО- -> КОТ.
let hints = Hints.findHints(makeState(['К', 'О', null]), Hints.createIndex(['КОТ']), mockGame);
assert.ok(hints.some(item => item.word === 'КОТ' && item.startX === 0 && item.startY === 0));

// One occupied letter is not enough to produce a hint.
hints = Hints.findHints(makeState(['К', null, null]), Hints.createIndex(['КОТ']), mockGame);
assert.equal(hints.length, 0);

// A fully occupied segment is not a hint because it has no empty cell to fill.
hints = Hints.findHints(makeState(['К', 'О']), Hints.createIndex(['КО']), mockGame);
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
hints = Hints.findHints(columnState, Hints.createIndex(['КОТ']), mockGame);
assert.ok(hints.some(item => item.word === 'КОТ' && item.orientation === 'vertical' && item.startY === 0));

// The search may extend from the anchors, but cannot cross an occupied mismatch or the board edge.
hints = Hints.findHints(
  makeState(['Х', null, 'К', 'О', null, null, 'Х']),
  Hints.createIndex(['КОТ', 'КОТИК']),
  mockGame
);
assert.ok(hints.some(item => item.word === 'КОТ' && item.startX === 2));
assert.equal(hints.some(item => item.word === 'КОТИК' && item.startX === 2), false);

// There is no artificial limit on empty cells between two known letters.
hints = Hints.findHints(
  makeState(['К', null, null, null, 'О', null]),
  Hints.createIndex(['КАААОТ']),
  mockGame
);
assert.ok(hints.some(item => item.word === 'КАААОТ' && item.startX === 0));

// A long unrelated line does not prevent finding a shorter mask inside it.
hints = Hints.findHints(
  makeState(['Ф', 'Ы', null, null, 'В', 'А', 'Е', 'К', null, 'Т']),
  Hints.createIndex(['КОТ']),
  mockGame
);
assert.ok(hints.some(item => item.word === 'КОТ' && item.startX === 7));

// The search supports words longer than the former 20-character input limit.
const longWord = 'А'.repeat(21);
const longRow = Array(21).fill(null);
longRow[0] = 'А';
longRow[20] = 'А';
hints = Hints.findHints(makeState(longRow), Hints.createIndex([longWord]), mockGame);
assert.ok(hints.some(item => item.word === longWord && item.length === 21));

console.log('All dictionary hint tests passed.');
