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
assert.match(html, /id="formula-preview"/u);
assert.match(html, /<details class="advanced-settings">[\s\S]*?За букву/u);
assert.match(app, /function applyStartCellIndicator\(button, x, y\)/u);
assert.match(app, /direction === 'vertical' \? 'cell--start-down' : 'cell--start-right'/u);
assert.match(css, /\.cell--start-right::after[\s\S]*?content: '>'[\s\S]*?right: -16px/u);
assert.match(css, /\.cell--start-down::after[\s\S]*?content: '>'[\s\S]*?rotate\(90deg\)/u);
assert.match(css, /\.cell--selected \{[\s\S]*?outline: 2px solid #477f64/u);
assert.match(css, /font: 700 16px\/1[\s\S]*?color: #477f64/u);
assert.doesNotMatch(css, /\.cell--start-right::after[\s\S]*?text-shadow/u);
assert.match(css, /\.board-grid > \.cell\.cell--selected \{[\s\S]*?z-index: 3/u);
assert.match(css, /\.cell--start-right::after \{[\s\S]*?right: -16px/u);
assert.match(css, /\.cell--start-down::after \{[\s\S]*?bottom: -16px;[\s\S]*?left: 50%;[\s\S]*?translateX\(-50%\) rotate\(90deg\)/u);
assert.match(app, /function updateFormulaPreview\(\)/u);
assert.match(css, /\.formula-note sup/u);
assert.doesNotMatch(html, /board-keyboard-input|keyboard-capture/u);
assert.doesNotMatch(app, /keyboardInput|focusKeyboardInput|syncKeyboardInputToWordField/u);
assert.match(app, /function focusWordInput\(\)[\s\S]*?elements\.wordInput\.focus\(\{ preventScroll: true \}\)/u);
assert.match(app, /elements\.wordInput\.addEventListener\('input', \(\) => \{[\s\S]*?renderGame\(\{ previewOnly: true \}\)/u);
assert.match(app, /https:\/\/www\.google\.com\/search\?q=\$\{encodeURIComponent\(word\)\}/u);
assert.doesNotMatch(html, /id="game-screen"[^>]*aria-live/u);
assert.match(html, /id="move-message"[^>]*role="status"/u);
assert.match(html, /id="find-hints-button"/u);
assert.match(html, /id="hints-list"/u);
assert.match(html, /<script defer src="js/hints.js"><\\/script>/u);
assert.match(app, /window\\.WordGridHints\\.findHints\\(state, dictionary, Game\\)/u);
assert.match(app, /function selectHint\\(hint\\)[\\s\\S]*?renderGame\\(\\)/u);
assert.match(app, /new window\.ResizeObserver\(resize\)/u);
assert.doesNotMatch(css, /keyboard-capture/u);

console.log('All UI regression tests passed.');
