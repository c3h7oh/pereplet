/* Regression tests for word-length cell shading. Run with: node tests/word-length-shading.test.js */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'css/styles.css'), 'utf8');

assert.match(app, /const LENGTH_SHADING = \{[\s\S]*?cap: 15,[\s\S]*?lightShort: 90,[\s\S]*?lightLong: 40,[\s\S]*?satShort: 15,[\s\S]*?satLong: 75/u);
assert.match(app, /const t = \(Math\.min\(LENGTH_SHADING\.cap, Math\.max\(2, length\)\) - 2\) \/ 13/u);
assert.match(app, /LENGTH_SHADING\.lightShort\s*-\s*\(LENGTH_SHADING\.lightShort\s*-\s*LENGTH_SHADING\.lightLong\)\s*\*\s*t/u);
assert.match(app, /LENGTH_SHADING\.satShort\s*\+\s*\(LENGTH_SHADING\.satLong\s*-\s*LENGTH_SHADING\.satShort\)\s*\*\s*t/u);
assert.match(app, /function hueFromHex\(hex\)/u);
assert.match(app, /if \(!match\) return 152/u);
assert.match(app, /function wordColor\(word, lightnessMultiplier = 1\)/u);
assert.match(app, /function wordColorsForCell\(cell\)/u);
assert.match(app, /conic-gradient\([\s\S]*?\$\{verticalColor\} 0deg 90deg,[\s\S]*?\$\{horizontalColor\} 90deg 180deg,[\s\S]*?\$\{verticalColor\} 180deg 270deg,[\s\S]*?\$\{horizontalColor\} 270deg 360deg/u);
assert.match(app, /lengthShadedColor\(activePlayer, elements\.wordInput\.value\.trim\(\)\.length\)/u);
assert.match(app, /lengthShadedColor\(player, word\.length, 0\.8\)/u);
assert.doesNotMatch(app, /darkenColor\(/u);
assert.match(css, /\.cell--player-colored \{ color: #263a31; \}/u);
assert.match(css, /\.cell--player-colored \.cell-letter \{ text-shadow: 0 1px 0 rgba\(255,255,255,\.35\); \}/u);

console.log('All word-length-shading source tests passed.');
