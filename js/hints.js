(function (global) {
  'use strict';

  const MAX_WORD_LENGTH = 50;
  const WORD_PATTERN = /^[А-ЯЁ]{2,50}$/u;
  const MAX_HINTS = 10; // Change this value to experiment with the hint list size.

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
          byPositionLetter: new Map()
        };
        byLength.set(word.length, group);
      }
      group.words.push(word);

      for (let position = 0; position < word.length; position += 1) {
        const key = `${position}:${word[position]}`;
        let bucket = group.byPositionLetter.get(key);
        if (!bucket) {
          bucket = [];
          group.byPositionLetter.set(key, bucket);
        }
        bucket.push(word);
      }
    }

    return { byLength, wordCount: uniqueWords.size };
  }

  function getCandidateWords(group, known) {
    if (!known.length) return group.words;

    let candidateBucket = null;
    for (const anchor of known) {
      const bucket = group.byPositionLetter.get(`${anchor.position}:${anchor.letter}`);
      if (!bucket) return [];
      if (!candidateBucket || bucket.length < candidateBucket.length) candidateBucket = bucket;
    }
    return candidateBucket || [];
  }

  function addMove(results, state, game, word, startX, startY, direction, hasWords) {
    let intersections = 0;
    let score = null;

    if (hasWords) {
      const validation = game.validateMove(state, word, startX, startY, direction);
      if (!validation.valid || !validation.preview) return;
      intersections = validation.preview.intersections;
      score = validation.preview.score;
    } else if (typeof game.calculateScore === 'function' && state.scoring) {
      score = game.calculateScore(word.length, 0, state.scoring);
    }

    results.push({
      key: `${direction}:${startX}:${startY}:${word}`,
      word,
      startX,
      startY,
      direction,
      // Keep the old property for callers that still use the hints API.
      orientation: direction,
      length: word.length,
      intersections,
      score
    });
  }

  function findFirstMoves(state, index, game, width, height) {
    const results = [];
    const orientations = [
      { name: 'horizontal', lineCount: height, lineLength: width },
      { name: 'vertical', lineCount: width, lineLength: height }
    ];
    const groups = [...index.byLength.entries()].sort((a, b) => b[0] - a[0]);
    const dictionaryMaxLength = Math.min(MAX_WORD_LENGTH, Math.max(...index.byLength.keys(), 0));

    for (const [length, group] of groups) {
      for (const orientation of orientations) {
        const maxLength = Math.min(dictionaryMaxLength, Math.max(2, orientation.lineLength - 2));
        if (length > maxLength) continue;

        const startX = orientation.name === 'horizontal'
          ? Math.floor((width - length) / 2)
          : Math.floor((width - 1) / 2);
        const startY = orientation.name === 'horizontal'
          ? Math.floor((height - 1) / 2)
          : Math.floor((height - length) / 2);
        if (startX < 0 || startY < 0
          || startX + (orientation.name === 'horizontal' ? length : 1) > width
          || startY + (orientation.name === 'vertical' ? length : 1) > height) continue;

        let allowed = true;
        for (let position = 0; position < length; position += 1) {
          const x = orientation.name === 'horizontal' ? startX + position : startX;
          const y = orientation.name === 'horizontal' ? startY : startY + position;
          if (!game.isCellAllowed(x, y, width, height, state.shape)) {
            allowed = false;
            break;
          }
        }
        if (!allowed) continue;

        for (const word of group.words) addMove(results, state, game, word, startX, startY, orientation.name, false);
      }
    }
    return results;
  }

  /**
   * Return every dictionary-backed move accepted by the game rules.
   * The result is intentionally independent from the UI so future bots can
   * choose from the same list as the hints panel.
   */
  function findMoves(state, index, game) {
    if (!state || !index?.byLength || !game?.validateMove || !game?.isCellAllowed || !game?.getCell) return [];

    const width = Number(state.width || state.size);
    const height = Number(state.height || state.size);
    const hasWords = (state.words || []).length > 0 || Object.keys(state.board || {}).length > 0;
    if (!hasWords) return findFirstMoves(state, index, game, width, height);

    const results = [];
    const orientations = [
      { name: 'horizontal', lineCount: height, lineLength: width },
      { name: 'vertical', lineCount: width, lineLength: height }
    ];

    for (const orientation of orientations) {
      for (let line = 0; line < orientation.lineCount; line += 1) {
        let runStart = 0;

        while (runStart < orientation.lineLength) {
          const isAllowed = position => orientation.name === 'horizontal'
            ? game.isCellAllowed(position, line, width, height, state.shape)
            : game.isCellAllowed(line, position, width, height, state.shape);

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
              if (length < 2 || emptyCount < 1) continue;

              // A non-first move must cross an existing word. The validator
              // remains the final authority, but this avoids scanning every
              // dictionary word in empty parts of a used board.
              if (known.length === 0) continue;

              const group = index.byLength.get(length);
              if (!group) continue;

              const candidates = getCandidateWords(group, known);
              if (!candidates.length) continue;

              const startX = orientation.name === 'horizontal' ? start : line;
              const startY = orientation.name === 'horizontal' ? line : start;

              for (const word of candidates) {
                let matches = true;
                for (const anchor of known) {
                  if (word[anchor.position] !== anchor.letter) {
                    matches = false;
                    break;
                  }
                }
                if (!matches) continue;
                addMove(results, state, game, word, startX, startY, orientation.name, true);
              }
            }
          }

          runStart = runEnd + 1;
        }
      }
    }

    return results.sort((a, b) =>
      b.intersections - a.intersections
      || b.length - a.length
      || a.word.localeCompare(b.word, 'ru')
      || a.direction.localeCompare(b.direction)
      || a.startY - b.startY
      || a.startX - b.startX
    );
  }

  function takeRandom(items, count, random) {
    const pool = [...items];
    const selected = [];
    const amount = Math.min(count, pool.length);

    for (let index = 0; index < amount; index += 1) {
      const randomIndex = index + Math.floor(random() * (pool.length - index));
      [pool[index], pool[randomIndex]] = [pool[randomIndex], pool[index]];
      selected.push(pool[index]);
    }
    return selected;
  }

  function getHints(moves, limit = MAX_HINTS, random = Math.random) {
    const maxHints = Math.max(0, Math.floor(Number(limit) || 0));
    if (!Array.isArray(moves) || !maxHints) return [];

    const bestByWord = new Map();
    for (const move of moves) {
      if (!move?.word) continue;
      const current = bestByWord.get(move.word);
      if (!current || move.intersections > current.intersections) bestByWord.set(move.word, move);
    }

    const byIntersections = new Map();
    for (const move of bestByWord.values()) {
      let group = byIntersections.get(move.intersections);
      if (!group) {
        group = [];
        byIntersections.set(move.intersections, group);
      }
      group.push(move);
    }

    const hints = [];
    const groups = [...byIntersections.entries()].sort((a, b) => b[0] - a[0]);
    for (const [, group] of groups) {
      hints.push(...takeRandom(group, maxHints - hints.length, random));
      if (hints.length >= maxHints) break;
    }
    return hints;
  }

  const generator = { createIndex, findMoves };
  global.WordGridMoveGenerator = generator;
  global.WordGridHints = { MAX_HINTS, getHints, createIndex, findHints: findMoves };
})(window);
