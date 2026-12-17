/* UI source regression tests. Run with: node tests/ui-regression.test.js */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'css/styles.css'), 'utf8');

assert.doesNotMatch(html, /Размер по ширине и высоте задаётся отдельно; верхней программной границы нет\./u);
assert.doesNotMatch(html, /Без словаря/u);
assert.doesNotMatch(html, /Первое слово задаст начало сети\./u);
assert.doesNotMatch(html, /board-legend/u);
assert.doesNotMatch(css, /\.board-legend\b|\.legend-swatch\b/u);
assert.match(html, /L — длина слова, X — количество пересечений/u);
assert.match(html, /id="board-keyboard-input"[^>]*class="keyboard-capture"/u);
assert.match(app, /input\.focus\(\{ preventScroll: true \}\)/u);
assert.match(app, /elements\.keyboardInput\.addEventListener\('input', syncKeyboardInputToWordField\)/u);
assert.doesNotMatch(app, /elements\.wordInput\.focus\(/u);
assert.doesNotMatch(app, /focusWordInput/u);
assert.match(css, /\.keyboard-capture\s*\{[^}]*position:\s*fixed/u);

console.log('All UI regression tests passed.');
