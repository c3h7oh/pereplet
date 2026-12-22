(function (global) {
  'use strict';

  const MAX_WORD_LENGTH = 50;
  const WORD_PATTERN = /^[А-ЯЁ]{2,50}$/u;

  function createIndex(entries) {
    const byLength = new Map();
    const uniqueWords = new Set();

    for (const entry of entries || []) {
      const word = String(entry || '').trim().toLocaleUpperCase('ru-RU');
      if (!WORD_PATTERN.test(word) || uniqueWords.has(word)) continue;
      uniqueWords.add(word);

      let group = byLength.get(word.length);
      if (!group) {
        group = {
          words: [],
          byPair: new Map()
        };
        byLength.set(word.length, group);
      }

      group.words.push(word);
      for (let first = 0; first < word.length - 1; first += 1) {
        for (let second = first + 1; second < word.length; second += 1) {
          const key = `${first}:${word[first]}:${second}:${word[second]}`;
          let bucket = group.byPair.get(key);
          if (!bucket) {
            bucket = [];
            group.byPair.set(key, bucket);
          }
          bucket.push(word);
        }
      }
    }

    return { byLength, wordCount: uniqueWords.size };
  }

  function findHints(state, index, game) {
    if (!state || !index?.byLength || !game) return [];

    const results = new Map();
    const orientations = [
      { name: 'horizontal', lineCount: state.height, lineLength: state.width },
      { name: 'vertical', lineCount: state.width, lineLength: state.height }
    ];

    for (const orientation of orientations) {
      for (let line = 0; line < orientation.lineCount; line += 1) {
        let runStart = 0;

        while (runStart < orientation.lineLength) {
          const isAllowed = position => orientation.name === 'horizontal'
            ? game.isCellAllowed(position, line, state.width, state.height, state.shape)
            : game.isCellAllowed(line, position, state.width, state.height, state.shape);

          while (runStart < orientation.lineLength && !isAllowed(runStart)) runStart += 1;
          if (runStart >= orientation.lineLength) break;

          let runEnd = runStart;
          while (runEnd < orientation.lineLength && isAllowed(runEnd)) runEnd += 1;

          for (let start = runStart; start < runEnd - 1; start += 1) {
            const known = [];
            let emptyCount = 0;

            for (let end = start; end < runEnd && end - start + 1 <= MAX_WORD_LENGTH; end += 1) {
              const x = orientation.name === 'horizontal' ? end : line;
              const y = orientation.name === 'horizontal' ? line : end;
              const cell = game.getCell(state, x, y);

              if (cell) known.push({ position: end - start, letter: cell.letter });
              else emptyCount += 1;

              const length = end - start + 1;
              if (length < 2 || known.length < 2 || emptyCount < 1) continue;

              const group = index.byLength.get(length);
              if (!group) continue;

              let candidateBucket = null;
              for (let first = 0; first < known.length - 1; first += 1) {
                for (let second = first + 1; second < known.length; second += 1) {
                  const a = known[first];
                  const b = known[second];
                  const key = `${a.position}:${a.letter}:${b.position}:${b.letter}`;
                  const bucket = group.byPair.get(key) || [];
                  if (!candidateBucket || bucket.length < candidateBucket.length) candidateBucket = bucket;
                  if (candidateBucket.length === 0) break;
                }
                if (candidateBucket?.length === 0) break;
              }
              if (!candidateBucket?.length) continue;

              for (const word of candidateBucket) {
                let matches = true;
                for (const anchor of known) {
                  if (word[anchor.position] !== anchor.letter) {
                    matches = false;
                    break;
                  }
                }
                if (!matches) continue;

                const startX = orientation.name === 'horizontal' ? start : line;
                const startY = orientation.name === 'horizontal' ? line : start;
                const validation = game.validateMove(state, word, startX, startY, orientation.name);
                if (!validation.valid) continue;

                const key = `${orientation.name}:${startX}:${startY}:${word}`;
                if (results.has(key)) continue;
                results.set(key, {
                  key,
                  word,
                  startX,
                  startY,
                  orientation: orientation.name,
                  knownLetters: known.length,
                  emptyCells: emptyCount,
                  length,
                  intersections: validation.preview.intersections
                });
              }
            }
          }

          runStart = runEnd + 1;
        }
      }
    }

    return [...results.values()].sort((a, b) =>
      b.knownLetters - a.knownLetters
      || a.emptyCells - b.emptyCells
      || a.length - b.length
      || a.word.localeCompare(b.word, 'ru')
      || a.startY - b.startY
      || a.startX - b.startX
    );
  }

  global.WordGridHints = { createIndex, findHints };
})(window);
