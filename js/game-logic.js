/*
 * Core rules for Word Cross. This file intentionally has no DOM dependencies.
 * Board cells are stored sparsely so empty cells do not consume per-cell memory.
 */
(function (global) {
  'use strict';

  const ALPHABET = /^[А-ЯЁ]+$/u;
  const TREE_WIDTH = 27;
  const TREE_HEIGHT = 25;

  function normalizeWord(value) {
    return String(value ?? '').trim().toLocaleUpperCase('ru-RU');
  }

  function cellKey(x, y, width) {
    return `${x},${y}`;
  }

  function createTreeMask() {
    const cells = new Set();
    const add = (x, y) => {
      if (x >= 0 && y >= 0 && x < TREE_WIDTH && y < TREE_HEIGHT) cells.add(cellKey(x, y));
    };

    // Broad lower base, gradually narrowing into the trunk.
    const center = 13;
    for (let y = 17; y <= 24; y += 1) {
      const halfWidth = y >= 23 ? 5 : y >= 21 ? 4 : y >= 19 ? 3 : 2;
      for (let x = center - halfWidth; x <= center + halfWidth; x += 1) add(x, y);
    }
    for (let y = 10; y <= 16; y += 1) {
      for (let x = center - 1; x <= center + 1; x += 1) add(x, y);
    }

    // Orthogonal raster branches. A diagonal step is joined by an extra cell,
    // so the playable tree remains connected on the square grid.
    function drawBranch(x1, y1, x2, y2, startRadius = 1, endRadius = 0) {
      const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1));
      let previous = null;
      for (let i = 0; i <= steps; i += 1) {
        const t = steps === 0 ? 0 : i / steps;
        const x = Math.round(x1 + (x2 - x1) * t);
        const y = Math.round(y1 + (y2 - y1) * t);
        if (previous && x !== previous.x && y !== previous.y) add(x, previous.y);
        const radius = Math.round(startRadius + (endRadius - startRadius) * t);
        for (let ox = -radius; ox <= radius; ox += 1) {
          for (let oy = -radius; oy <= radius; oy += 1) add(x + ox, y + oy);
        }
        previous = { x, y };
      }
    }

    // Main crown branches and a central upright shoot.
    drawBranch(13, 10, 5, 2, 1, 0);
    drawBranch(13, 10, 21, 2, 1, 0);
    drawBranch(13, 10, 13, 0, 1, 0);

    // Each major branch divides into thinner, one-cell tips.
    drawBranch(5, 2, 1, 0, 0, 0);
    drawBranch(5, 2, 9, 0, 0, 0);
    drawBranch(21, 2, 17, 0, 0, 0);
    drawBranch(21, 2, 25, 0, 0, 0);

    return cells;
  }

  const TREE_MASK = createTreeMask();

  function isCellAllowed(x, y, width, height, shape) {
    // Backward compatibility with the earlier isCellAllowed(x, y, size, shape) API.
    if (typeof height === 'string' && shape === undefined) {
      shape = height;
      height = width;
    }
    width = Number(width);
    height = Number(height);
    shape = shape || 'rectangle';

    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= width || y >= height) return false;
    if (shape === 'rectangle') return true;
    if (shape === 'tree') return width === TREE_WIDTH && height === TREE_HEIGHT && TREE_MASK.has(cellKey(x, y));

    const u = (x + 0.5) / width;
    const v = (y + 0.5) / height;

    if (shape === 'circle') {
      // Keep circular cells circular even when the bounding box is rectangular.
      const radius = Math.min(width, height) / 2;
      const dx = (x + 0.5 - width / 2) / radius;
      const dy = (y + 0.5 - height / 2) / radius;
      return (dx * dx + dy * dy) <= 1.02;
    }
    if (shape === 'heart') {
      const radius = 0.27;
      const leftLobe = Math.pow(u - 0.29, 2) + Math.pow(v - 0.30, 2) <= radius * radius;
      const rightLobe = Math.pow(u - 0.71, 2) + Math.pow(v - 0.30, 2) <= radius * radius;
      const lowerPoint = v >= 0.37 && v <= 1.05
        && Math.abs(u - 0.5) <= 0.50 * (1.05 - v) / (1.05 - 0.37);
      return leftLobe || rightLobe || lowerPoint;
    }
    return true;
  }

  function getCell(state, x, y) {
    const width = state.width || state.size;
    const height = state.height || state.size;
    if (x < 0 || y < 0 || x >= width || y >= height) return null;
    return state.board[cellKey(x, y, width)] || null;
  }

  function createGame(options) {
    const shape = options.shape || 'rectangle';
    const width = shape === 'tree' ? TREE_WIDTH : Number(options.width ?? options.size ?? 10);
    const height = shape === 'tree' ? TREE_HEIGHT : Number(options.height ?? options.size ?? 10);
    if (shape !== 'tree' && (!Number.isSafeInteger(width) || !Number.isSafeInteger(height)
      || width < 2 || height < 2 || width > 50 || height > 50)) {
      throw new RangeError('Размер поля должен быть от 2 × 2 до 50 × 50 клеток.');
    }
    if (!Array.isArray(options.players) || options.players.length < 1 || options.players.length > 4) {
      throw new RangeError('В игре должно быть от одного до четырёх игроков.');
    }
    const players = (options.players || []).map((player, index) => ({
      id: index + 1,
      name: String(player.name || `Игрок ${index + 1}`).trim() || `Игрок ${index + 1}`,
      avatarId: Number(player.avatarId ?? index) || 0,
      avatar: String(player.avatar || ''),
      avatarColor: String(player.avatarColor || ['#f5d6a5', '#c8dce8', '#d8c8ed', '#c8e0c8'][index % 4]),
      score: 0
    }));

    return {
      width,
      height,
      // Keep `size` as a compatibility alias for older integrations.
      size: width,
      shape,
      scoring: {
        letterCoefficient: Number(options.scoring?.letterCoefficient ?? 1),
        crossingCoefficient: Number(options.scoring?.crossingCoefficient ?? 1),
        crossingPower: Number(options.scoring?.crossingPower ?? 2)
      },
      taskBonus: Number(options.taskBonus ?? 5),
      tasks: (options.tasks || []).map((task, index) => ({
        id: task.id ?? index + 1,
        category: String(task.category || ''),
        text: String(task.text || ''),
        completedBy: null,
        completedMoveId: null
      })),
      players,
      board: Object.create(null),
      words: [],
      currentPlayerIndex: 0,
      turn: 1,
      intersections: 0,
      finished: false,
      createdAt: new Date().toISOString(),
      endedAt: null
    };
  }

  function calculateScore(length, crossings, scoring) {
    const raw = scoring.letterCoefficient * length
      + scoring.crossingCoefficient * Math.pow(crossings, scoring.crossingPower);
    return Math.round((raw + Number.EPSILON) * 100) / 100;
  }

  function formatNumber(value) {
    return Number.isInteger(value) ? String(value) : String(value).replace('.', ',');
  }

  function validateMove(state, rawWord, startX, startY, orientation) {
    const word = normalizeWord(rawWord);
    const width = state.width || state.size;
    const height = state.height || state.size;
    const errors = [];

    if (state.finished) errors.push('Игра уже завершена.');
    if (!word) errors.push('Введите слово.');
    else if (word.length < 2) errors.push('Слово должно содержать не менее двух букв.');
    else if (!ALPHABET.test(word)) errors.push('Используйте только русские буквы (включая Ё), без пробелов и знаков.');
    if (word && state.words.some(item => item.text === word)) errors.push('Это слово уже было сыграно в этой партии.');
    if (orientation !== 'horizontal' && orientation !== 'vertical') errors.push('Выберите горизонтальное или вертикальное направление.');
    if (!Number.isInteger(startX) || !Number.isInteger(startY)) errors.push('Сначала выберите начальную клетку на поле.');
    if (errors.length) return { valid: false, reason: errors[0], errors, word, preview: null };

    const dx = orientation === 'horizontal' ? 1 : 0;
    const dy = orientation === 'vertical' ? 1 : 0;
    const previewCells = [];
    const intersected = new Map();

    for (let i = 0; i < word.length; i += 1) {
      const x = startX + dx * i;
      const y = startY + dy * i;
      const letter = word[i];

      if (x < 0 || y < 0 || x >= width || y >= height) {
        errors.push(`Слово выходит за границы поля (клетка ${x + 1}, ${y + 1}).`);
        previewCells.push({ x, y, letter, status: 'out-of-bounds', existing: null, wordIds: [] });
        continue;
      }
      if (!isCellAllowed(x, y, width, height, state.shape)) {
        errors.push(`Клетка ${x + 1}, ${y + 1} находится за пределами выбранной формы поля.`);
        previewCells.push({ x, y, letter, status: 'outside-shape', existing: null, wordIds: [] });
        continue;
      }

      const existing = getCell(state, x, y);
      if (!existing) {
        previewCells.push({ x, y, letter, status: 'empty', existing: null, wordIds: [] });
        continue;
      }

      if (existing.letter !== letter) {
        errors.push(`В клетке ${x + 1}, ${y + 1} уже стоит буква «${existing.letter}», а нужна «${letter}».`);
        previewCells.push({ x, y, letter, status: 'letter-conflict', existing: existing.letter, wordIds: [...existing.wordIds] });
        continue;
      }

      let sameDirectionOverlap = false;
      const crossedIds = [];
      for (const wordId of existing.wordIds) {
        const previousWord = state.words.find(item => item.id === wordId);
        if (!previousWord) continue;
        if (previousWord.orientation === orientation) sameDirectionOverlap = true;
        else {
          intersected.set(wordId, previousWord);
          crossedIds.push(wordId);
        }
      }

      if (sameDirectionOverlap) {
        errors.push(`Нельзя накладывать слово на уже размещённое слово в том же направлении (клетка ${x + 1}, ${y + 1}).`);
      }
      previewCells.push({
        x, y, letter,
        status: sameDirectionOverlap ? 'same-direction-overlap' : 'intersection',
        existing: existing.letter,
        wordIds: [...existing.wordIds],
        crossedIds
      });
    }


    const intersectedWordIds = [...intersected.keys()];
    if (state.words.length > 0 && intersectedWordIds.length === 0) {
      errors.push('Новое слово должно пересекать хотя бы одно ранее размещённое слово.');
    }

    const crossings = intersectedWordIds.length;
    const score = calculateScore(word.length, crossings, state.scoring);
    const preview = {
      word,
      startX,
      startY,
      orientation,
      cells: previewCells,
      intersectedWordIds,
      intersections: crossings,
      score
    };

    return {
      valid: errors.length === 0,
      reason: errors[0] || 'Ход допустим.',
      errors,
      word,
      preview
    };
  }

  function commitMove(state, rawWord, startX, startY, orientation, taskId = null) {
    const validation = validateMove(state, rawWord, startX, startY, orientation);
    if (!validation.valid) return { ok: false, validation, state };
    if (taskId !== null && !(state.tasks || []).some(task => task.id === taskId && !task.completedBy)) {
      const taskError = { ...validation, valid: false, reason: 'Это задание уже выполнено или недоступно.', errors: ['Это задание уже выполнено или недоступно.'] };
      return { ok: false, validation: taskError, state };
    }

    const next = {
      ...state,
      players: state.players.map(player => ({ ...player })),
      board: Object.assign(Object.create(null), state.board),
      words: [...state.words],
      tasks: (state.tasks || []).map(task => ({ ...task }))
    };

    const player = next.players[next.currentPlayerIndex];
    const selectedTask = taskId === null ? null : next.tasks.find(task => task.id === taskId && !task.completedBy);
    const taskPoints = selectedTask ? next.taskBonus : 0;
    const move = {
      id: next.words.length + 1,
      text: validation.word,
      x: startX,
      y: startY,
      orientation,
      length: validation.word.length,
      intersections: validation.preview.intersections,
      intersectedWordIds: [...validation.preview.intersectedWordIds],
      baseScore: validation.preview.score,
      task: selectedTask ? selectedTask.text : null,
      taskPoints,
      score: Math.round((validation.preview.score + taskPoints + Number.EPSILON) * 100) / 100,
      playerId: player.id,
      playerName: player.name,
      turn: next.turn,
      placedAt: new Date().toISOString()
    };

    for (const cell of validation.preview.cells) {
      const key = cellKey(cell.x, cell.y, next.width);
      const previousCell = next.board[key];
      next.board[key] = previousCell
        ? { letter: previousCell.letter, wordIds: [...previousCell.wordIds, move.id] }
        : { letter: cell.letter, wordIds: [move.id] };
    }

    next.words.push(move);
    if (selectedTask) {
      selectedTask.completedBy = player.id;
      selectedTask.completedMoveId = move.id;
    }
    player.score = Math.round((player.score + move.score + Number.EPSILON) * 100) / 100;
    next.intersections += move.intersections;
    next.currentPlayerIndex = (next.currentPlayerIndex + 1) % next.players.length;
    next.turn += 1;

    return { ok: true, validation, move, state: next };
  }

  function finishGame(state) {
    if (state.finished) return state;
    return { ...state, finished: true, endedAt: new Date().toISOString() };
  }

  function getWinners(state) {
    if (!state.players.length) return [];
    const best = Math.max(...state.players.map(player => player.score));
    return state.players.filter(player => player.score === best);
  }

  global.WordGridGame = {
    TREE_WIDTH,
    TREE_HEIGHT,
    normalizeWord,
    isCellAllowed,
    getCell,
    createGame,
    calculateScore,
    formatNumber,
    validateMove,
    commitMove,
    finishGame,
    getWinners
  };
})(window);
