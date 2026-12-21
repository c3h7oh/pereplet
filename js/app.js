(function () {
  'use strict';

  const Game = window.WordGridGame;
  const $ = (selector) => document.querySelector(selector);

  const AVATARS = [
    { face: '(＾▽＾)', label: 'Радость', color: '#f5d6a5' },
    { face: '(¬‿¬)', label: 'Хитрец', color: '#c8dce8' },
    { face: '(ᵔᴥᵔ)', label: 'Медведь', color: '#dfc6ad' },
    { face: '(=^･ω･^=)', label: 'Кот', color: '#d8c8ed' },
    { face: 'U・ᴥ・U', label: 'Собака', color: '#c8e0c8' },
    { face: '(•ө•)', label: 'Птенец', color: '#f1e2a8' },
    { face: 'ฅ^•ﻌ•^ฅ', label: 'Котёнок', color: '#e8c9ce' },
    { face: '(•ㅅ•)', label: 'Кролик', color: '#c9d9f0' },
    { face: '(・⊝・)', label: 'Хомяк', color: '#e7d4b8' },
    { face: '(=｀ω´=)', label: 'Суровый кот', color: '#c9d9d2' },
    { face: '(•‿•)', label: 'Улыбка', color: '#f0d0a6' },
    { face: '(≧◡≦)', label: 'Восторг', color: '#f0c9b9' },
    { face: '(｡•̀ᴗ-)✧', label: 'Подмигивание', color: '#d6c9eb' },
    { face: '(づ｡◕‿‿◕｡)づ', label: 'Объятие', color: '#e9cbdc' },
    { face: '(っ˘ω˘ς)', label: 'Соня', color: '#c8dbe5' },
    { face: '(ಠ_ಠ)', label: 'Скептик', color: '#cdd5c4' },
    { face: '(ಥ﹏ಥ)', label: 'Плакса', color: '#c9d5ee' },
    { face: '(✿◠‿◠)', label: 'Цветочек', color: '#d8e6bd' },
    { face: '(☞ﾟヮﾟ)☞', label: 'Победитель', color: '#f2d2a0' },
    { face: '(ᵕ—ᴗ—)', label: 'Спокойствие', color: '#d7d4e9' }
  ];

  const elements = {
    setupScreen: $('#setup-screen'),
    gameScreen: $('#game-screen'),
    setupForm: $('#setup-form'),
    newGameButton: $('#new-game-button'),
    boardWidth: $('#board-width'),
    boardHeight: $('#board-height'),
    dimensionsField: $('#dimensions-field'),
    boardShape: $('#board-shape'),
    playerCount: $('#player-count'),
    playerNameFields: $('#player-name-fields'),
    letterCoefficient: $('#letter-coefficient'),
    crossingCoefficient: $('#crossing-coefficient'),
    crossingPower: $('#crossing-power'),
    taskBonus: $('#task-bonus'),
    taskCount: $('#task-count'),
    boardGrid: $('#board-grid'),
    boardCaption: $('#board-caption'),
    moveForm: $('#move-form'),
    wordInput: $('#word-input'),
    directionButtons: [...document.querySelectorAll('.direction-button')],
    moveMessage: $('#move-message'),
    previewLength: $('#preview-length'),
    previewCrossings: $('#preview-crossings'),
    previewTaskStatus: $('#preview-task-status'),
    tasksList: $('#tasks-list'),
    tasksProgress: $('#tasks-progress'),
    previewScore: $('#preview-score'),
    commitMoveButton: $('#commit-move-button'),
    cancelMoveButton: $('#cancel-move-button'),
    turnNumber: $('#turn-number'),
    currentPlayerLabel: $('#current-player-label'),
    playersScoreList: $('#players-score-list'),
    totalScore: $('#total-score'),
    statWords: $('#stat-words'),
    statCrossings: $('#stat-crossings'),
    statTime: $('#stat-time'),
    formulaCurrent: $('#formula-current'),
    historyCount: $('#history-count'),
    historyList: $('#history-list'),
    finishGameButton: $('#finish-game-button'),
    finishHint: $('#finish-hint'),
    cancelFinishButton: $('#cancel-finish-button'),
    finishModal: $('#finish-modal'),
    winnerText: $('#winner-text'),
    finalScoreList: $('#final-score-list'),
    finalWords: $('#final-words'),
    finalCrossings: $('#final-crossings'),
    finalTime: $('#final-time'),
    finalHistoryList: $('#final-history-list'),
    closeResultsButton: $('#close-results-button'),
    playAgainButton: $('#play-again-button')
  };

  let state = null;
  let direction = 'horizontal';
  let startCell = null;
  let finishArmed = false;
  let selectedTaskId = null;
  let clockHandle = null;
  let returnFocusAfterResults = null;
  let displayedPreviewKeys = new Set();
  let boardResizeObserver = null;
  let boardResizeListenerInstalled = false;
  const supportsFinePointer = window.matchMedia?.('(pointer: fine)').matches ?? true;

  function format(value) {
    return Game.formatNumber(value);
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }

  function plural(value, one, few, many) {
    const n = Math.abs(value) % 100;
    const last = n % 10;
    if (n > 10 && n < 20) return many;
    if (last > 1 && last < 5) return few;
    if (last === 1) return one;
    return many;
  }

  function shapeName(shape) {
    return ({ rectangle: 'Прямоугольник', circle: 'Круг', heart: 'Сердце', star: 'Звезда' })[shape] || 'Прямоугольник';
  }

  function scoringFormula(scoring, taskBonus = 5) {
    const a = format(scoring.letterCoefficient);
    const b = format(scoring.crossingCoefficient);
    const p = format(scoring.crossingPower);
    return `S = ${a} × L + ${b} × X^${p} + ${format(taskBonus)} × Q`;
  }

  function chooseTasks(count) {
    const categories = (window.WordGridTasks || []).map(category => ({
      name: category.name,
      questions: [...category.questions]
    }));
    const shuffle = array => {
      for (let i = array.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
      }
      return array;
    };
    shuffle(categories);
    const selected = [];
    categories.forEach(category => {
      if (selected.length >= count || !category.questions.length) return;
      const uniqueQuestions = category.questions.filter(text => !selected.some(item => item.text === text));
      if (!uniqueQuestions.length) return;
      const chosen = uniqueQuestions[Math.floor(Math.random() * uniqueQuestions.length)];
      category.questions.splice(category.questions.indexOf(chosen), 1);
      selected.push({ category: category.name, text: chosen });
    });
    const remaining = [];
    const remainingTexts = new Set();
    const selectedTexts = new Set(selected.map(task => task.text));
    categories.forEach(category => category.questions.forEach(text => {
      if (!selectedTexts.has(text) && !remainingTexts.has(text)) {
        remainingTexts.add(text);
        remaining.push({ category: category.name, text });
      }
    }));
    shuffle(remaining);
    while (selected.length < count && remaining.length) selected.push(remaining.pop());
    return selected.map((task, index) => ({ id: index + 1, ...task }));
  }

  function formatDuration(milliseconds) {
    const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
    const seconds = String(totalSeconds % 60).padStart(2, '0');
    const minutes = Math.floor(totalSeconds / 60);
    if (minutes >= 60) {
      return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}:${seconds}`;
    }
    return `${String(minutes).padStart(2, '0')}:${seconds}`;
  }

  function elapsedMilliseconds() {
    if (!state) return 0;
    const finish = state.endedAt ? new Date(state.endedAt).getTime() : Date.now();
    return Math.max(0, finish - new Date(state.createdAt).getTime());
  }

  function updateClock() {
    if (!state) return;
    const elapsed = formatDuration(elapsedMilliseconds());
    elements.statTime.textContent = elapsed;
    elements.finalTime.textContent = elapsed;
  }

  function stopClock() {
    if (clockHandle !== null) window.clearInterval(clockHandle);
    clockHandle = null;
  }

  function startClock() {
    stopClock();
    updateClock();
    clockHandle = window.setInterval(updateClock, 1000);
  }

  function showSetup() {
    stopClock();
    elements.setupScreen.classList.remove('hidden');
    elements.gameScreen.classList.add('hidden');
    elements.newGameButton.classList.add('hidden');
    elements.finishModal.classList.add('hidden');
    state = null;
    startCell = null;
    finishArmed = false;
    if (supportsFinePointer) elements.boardShape.focus({ preventScroll: true });
  }

  function updateAvatarPreview(playerNumber) {
    const select = elements.playerNameFields.querySelector(`[data-avatar-select="${playerNumber}"]`);
    const preview = elements.playerNameFields.querySelector(`[data-avatar-preview="${playerNumber}"]`);
    if (!select || !preview) return;
    const avatar = AVATARS[Number(select.value)] || AVATARS[0];
    preview.textContent = avatar.face;
    preview.style.backgroundColor = avatar.color;
    preview.title = avatar.label;
  }

  function buildAvatarOptions() {
    elements.playerNameFields.querySelectorAll('[data-avatar-select]').forEach((select) => {
      const playerNumber = Number(select.dataset.avatarSelect);
      select.innerHTML = AVATARS.map((avatar, index) =>
        `<option value="${index}">${escapeHtml(avatar.face)} — ${escapeHtml(avatar.label)}</option>`
      ).join('');
      select.value = String((playerNumber - 1) % AVATARS.length);
      updateAvatarPreview(playerNumber);
    });
  }

  function updatePlayerNameFields() {
    const count = Number(elements.playerCount.value);
    elements.playerNameFields.querySelectorAll('[data-player-field]').forEach((field) => {
      const index = Number(field.dataset.playerField);
      const visible = index <= count;
      field.classList.toggle('is-hidden', !visible);
      field.querySelectorAll('input, select').forEach(input => { input.disabled = !visible; });
    });
  }

  function updateDimensionControls() {
    elements.boardWidth.disabled = false;
    elements.boardHeight.disabled = false;
    elements.dimensionsField.classList.remove('dimensions-field--fixed');
  }

  function setDirection(nextDirection) {
    direction = nextDirection;
    elements.directionButtons.forEach(button => {
      const active = button.dataset.direction === direction;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }

  // Возвращаем фокус обычному полю ввода слова.
  // Прокрутка страницы на некоторых мобильных браузерах при этом возможна.
  function focusWordInput() {
    if (!supportsFinePointer) return;
    try {
      elements.wordInput.focus({ preventScroll: true });
    } catch (error) {
      elements.wordInput.focus();
    }
  }

  function startGame(event) {
    event.preventDefault();
    const shape = elements.boardShape.value;
    const width = Number(elements.boardWidth.value);
    const height = Number(elements.boardHeight.value);
    if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height)
      || width < 2 || height < 2 || width > 50 || height > 50) {
      const badWidth = !Number.isSafeInteger(width) || width < 2 || width > 50;
      const invalidField = badWidth ? elements.boardWidth : elements.boardHeight;
      invalidField.focus();
      invalidField.setCustomValidity('Укажите целое число от 2 до 50.');
      invalidField.reportValidity();
      invalidField.setCustomValidity('');
      return;
    }

    const count = Number(elements.playerCount.value);
    const players = [];
    for (let i = 1; i <= count; i += 1) {
      const nameInput = elements.playerNameFields.querySelector(`[name="player${i}"]`);
      const avatarSelect = elements.playerNameFields.querySelector(`[name="player${i}Avatar"]`);
      const avatarId = Number(avatarSelect.value);
      const avatar = AVATARS[avatarId] || AVATARS[0];
      players.push({
        name: nameInput.value.trim() || nameInput.placeholder || `Игрок ${i}`,
        avatarId,
        avatar: avatar.face,
        avatarColor: avatar.color
      });
    }

    const scoring = {
      letterCoefficient: Number(elements.letterCoefficient.value),
      crossingCoefficient: Number(elements.crossingCoefficient.value),
      crossingPower: Number(elements.crossingPower.value)
    };
    const taskBonus = Number(elements.taskBonus.value);
    const taskCount = Number(elements.taskCount.value);
    if (!Number.isSafeInteger(taskCount) || taskCount < 0 || taskCount > 393
      || !Number.isFinite(taskBonus) || taskBonus < 0) {
      window.alert('Количество заданий должно быть от 0 до 393, а баллы за задание — неотрицательным числом.');
      return;
    }
    if (Object.values(scoring).some(value => !Number.isFinite(value) || value < 0)
      || scoring.crossingPower < 1 || scoring.crossingPower > 5) {
      window.alert('Проверьте параметры начисления очков. Коэффициенты не могут быть отрицательными, степень — от 1 до 5.');
      return;
    }

    const tasks = chooseTasks(taskCount);
    state = Game.createGame({ width, height, shape, players, scoring, tasks, taskBonus });
    startCell = null;
    selectedTaskId = null;
    elements.wordInput.value = '';
    setDirection('horizontal');
    finishArmed = false;
    elements.finishHint.classList.add('hidden');
    elements.finishGameButton.textContent = 'Завершить игру';
    elements.finishGameButton.classList.remove('is-armed');
    elements.setupScreen.classList.add('hidden');
    elements.gameScreen.classList.remove('hidden');
    elements.newGameButton.classList.remove('hidden');
    renderGame();
    startClock();
    focusWordInput();
  }

  function currentValidation() {
    if (!state || !startCell || !elements.wordInput.value.trim()) return null;
    return Game.validateMove(state, elements.wordInput.value, startCell.x, startCell.y, direction);
  }

  function playerColorsForCell(cell) {
    if (!cell) return [];
    const playerIds = new Set();
    cell.wordIds.forEach(wordId => {
      const word = state.words.find(item => item.id === wordId);
      if (word) playerIds.add(word.playerId);
    });
    return [...playerIds].map(playerId => state.players.find(player => player.id === playerId))
      .filter(Boolean).map(player => player.avatarColor);
  }

  function applyPlayerCellColor(button, colors) {
    if (!colors.length) return;
    button.classList.add('cell--player-colored');
    if (colors.length === 1) {
      button.style.backgroundColor = colors[0];
      return;
    }
    const stripeWidth = 100 / colors.length;
    const stops = colors.map((color, index) => `${color} ${index * stripeWidth}% ${(index + 1) * stripeWidth}%`).join(', ');
    button.style.backgroundImage = `linear-gradient(135deg, ${stops})`;
  }

function applyIntersectionColors(button, existing) {
  const linkedWords = (existing.wordIds || [])
    .map(id => state.words.find(word => word.id === id))
    .filter(Boolean);

  const horizontal = linkedWords.find(
    word => word.orientation === 'horizontal'
  );

  const vertical = linkedWords.find(
    word => word.orientation === 'vertical'
  );

  if (!horizontal || !vertical) return false;

  const horizontalPlayer = state.players.find(
    player => player.id === horizontal.playerId
  );

  const verticalPlayer = state.players.find(
    player => player.id === vertical.playerId
  );

  if (!horizontalPlayer || !verticalPlayer) return false;

  button.classList.add('cell--player-colored');

  button.style.backgroundColor = 'transparent';
  button.style.backgroundImage = `
    conic-gradient(
      from -45deg,
      ${verticalPlayer.avatarColor} 0deg 90deg,
      ${horizontalPlayer.avatarColor} 90deg 180deg,
      ${verticalPlayer.avatarColor} 180deg 270deg,
      ${horizontalPlayer.avatarColor} 270deg 360deg
    )
  `;

  return true;
}

  function renderBoard(validation, redrawConnections = true) {
    const previewCells = validation?.preview?.cells || [];
    const previewByIndex = new Map(previewCells
      .filter(cell => cell.x >= 0 && cell.y >= 0 && cell.x < state.width && cell.y < state.height)
      .map(cell => [`${cell.x},${cell.y}`, cell]));
    let focusCell = startCell;
    if (!focusCell) {
      focusCell = { x: 0, y: 0 };
      outer: for (let y = 0; y < state.height; y += 1) {
        for (let x = 0; x < state.width; x += 1) {
          if (Game.isCellAllowed(x, y, state.width, state.height, state.shape)) {
            focusCell = { x, y };
            break outer;
          }
        }
      }
    }

    elements.boardGrid.style.setProperty('--board-width', state.width);
    elements.boardGrid.style.setProperty('--board-height', state.height);
    const existingButtons = [...elements.boardGrid.querySelectorAll('.cell')];
    const rebuild = existingButtons.length !== state.width * state.height;
    const buttonsByIndex = new Map(existingButtons.map(button => [`${button.dataset.x},${button.dataset.y}`, button]));
    if (rebuild) {
      elements.boardGrid.replaceChildren();
      buttonsByIndex.clear();
    }
    const fragment = rebuild ? document.createDocumentFragment() : null;
    const activePlayer = state.players[state.currentPlayerIndex];

    for (let y = 0; y < state.height; y += 1) {
      for (let x = 0; x < state.width; x += 1) {
        const existing = state.board[`${x},${y}`] || null;
        const preview = previewByIndex.get(`${x},${y}`);
        const allowed = Game.isCellAllowed(x, y, state.width, state.height, state.shape);
        const button = buttonsByIndex.get(`${x},${y}`) || document.createElement('button');
        button.type = 'button';
        button.className = 'cell';
        button.replaceChildren();
        button.style.backgroundColor = '';
        button.style.backgroundImage = '';
        button.dataset.x = String(x);
        button.dataset.y = String(y);
        button.setAttribute('aria-label', `Строка ${y + 1}, столбец ${x + 1}${existing ? `, буква ${existing.letter}` : ', пустая клетка'}`);
        button.title = `Строка ${y + 1}, столбец ${x + 1}`;
        button.disabled = !allowed || state.finished;

        if (!allowed) button.classList.add('cell--void');
        if (existing) {
  button.classList.add('cell--occupied');
  
  const isIntersection = (existing.wordIds || []).length > 1;
  
  if (isIntersection && applyIntersectionColors(button, existing)) {
    // Используем отдельную окраску пересечения.
  } else if (!preview || preview.status === 'intersection') {
    applyPlayerCellColor(button, playerColorsForCell(existing));
  }
}
        if (startCell && startCell.x === x && startCell.y === y) button.classList.add('cell--selected');

        let displayedLetter = existing?.letter || '';
        if (preview) {
          if (preview.status === 'letter-conflict' || preview.status === 'same-direction-overlap'
            || preview.status === 'outside-shape' || preview.status === 'out-of-bounds') {
            button.classList.add('cell--conflict');
          } else if (preview.status === 'intersection') {
            button.classList.add('cell--intersection');
          } else if (preview.status === 'empty') {
            button.classList.add('cell--preview');
            if (activePlayer) button.style.backgroundColor = activePlayer.avatarColor;
          }
          if (!existing) displayedLetter = preview.letter;
          if (preview.status === 'intersection') {
            const marker = document.createElement('span');
            marker.className = 'cell-cross-mark';
            marker.setAttribute('aria-hidden', 'true');
            button.appendChild(marker);
          }
        }

        if (displayedLetter) {
          const letter = document.createElement('span');
          letter.className = 'cell-letter';
          letter.textContent = displayedLetter;
          button.appendChild(letter);
        }
        if (x === focusCell.x && y === focusCell.y && allowed && !state.finished) button.tabIndex = 0;
        else button.tabIndex = -1;
        if (rebuild) fragment.appendChild(button);
      }
    }
    if (rebuild) elements.boardGrid.appendChild(fragment);
    displayedPreviewKeys = new Set(previewCells
      .filter(cell => cell.x >= 0 && cell.y >= 0 && cell.x < state.width && cell.y < state.height)
      .map(cell => `${cell.x},${cell.y}`));
    if (redrawConnections) renderWordConnections();
  }

  function renderBoardPreview(validation) {
    const previewByIndex = new Map((validation?.preview?.cells || [])
      .filter(cell => cell.x >= 0 && cell.y >= 0 && cell.x < state.width && cell.y < state.height)
      .map(cell => [`${cell.x},${cell.y}`, cell]));
    const nextKeys = new Set(previewByIndex.keys());
    const changedKeys = new Set([...displayedPreviewKeys, ...nextKeys]);
    const activePlayer = state.players[state.currentPlayerIndex];

    changedKeys.forEach(key => {
      const [x, y] = key.split(',').map(Number);
      const button = elements.boardGrid.querySelector(`[data-x="${x}"][data-y="${y}"]`);
      if (!button) return;
      const existing = state.board[key] || null;
      const preview = previewByIndex.get(key);
      const allowed = Game.isCellAllowed(x, y, state.width, state.height, state.shape);
      button.className = 'cell';
      button.replaceChildren();
      button.style.backgroundColor = '';
      button.style.backgroundImage = '';
      if (!allowed) button.classList.add('cell--void');
      if (existing) {
        button.classList.add('cell--occupied');
        if (existing.wordIds.length > 1 && applyIntersectionColors(button, existing)) {
          // Keep the established owner colors for crossed cells.
        } else if (!preview || preview.status === 'intersection') {
          applyPlayerCellColor(button, playerColorsForCell(existing));
        }
      }
      if (startCell?.x === x && startCell?.y === y) button.classList.add('cell--selected');

      let displayedLetter = existing?.letter || '';
      if (preview) {
        if (['letter-conflict', 'same-direction-overlap', 'outside-shape', 'out-of-bounds'].includes(preview.status)) {
          button.classList.add('cell--conflict');
        } else if (preview.status === 'intersection') {
          button.classList.add('cell--intersection');
        } else if (preview.status === 'empty') {
          button.classList.add('cell--preview');
          if (activePlayer) button.style.backgroundColor = activePlayer.avatarColor;
        }
        if (!existing) displayedLetter = preview.letter;
        if (preview.status === 'intersection') {
          const marker = document.createElement('span');
          marker.className = 'cell-cross-mark';
          marker.setAttribute('aria-hidden', 'true');
          button.appendChild(marker);
        }
      }
      if (displayedLetter) {
        const letter = document.createElement('span');
        letter.className = 'cell-letter';
        letter.textContent = displayedLetter;
        button.appendChild(letter);
      }
    });
    displayedPreviewKeys = nextKeys;
  }

  function darkenColor(hex, amount = 0.20) {
    const match = String(hex || '').match(/^#([0-9a-f]{6})$/i);
    if (!match) return hex || '#aeb9ad';
    const value = match[1];
    const channels = [0, 2, 4].map(index => parseInt(value.slice(index, index + 2), 16));
    return '#' + channels.map(channel => Math.round(channel * (1 - amount))
      .toString(16).padStart(2, '0')).join('');
  }

function renderWordConnections() {
  elements.boardGrid.querySelector('.word-connections')?.remove();
  if (!state?.words?.length) return;

  const gridRect = elements.boardGrid.getBoundingClientRect();
  if (!gridRect.width || !gridRect.height) return;

  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');

  svg.setAttribute('class', 'word-connections');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('viewBox', `0 0 ${gridRect.width} ${gridRect.height}`);
  svg.setAttribute('preserveAspectRatio', 'none');

  const cellSize =
    Number.parseFloat(
      getComputedStyle(elements.boardGrid)
        .getPropertyValue('--board-cell-size')
    ) || 40;

  function addLine(x1, y1, x2, y2, color, width) {
    const line = document.createElementNS(svgNS, 'line');

    line.setAttribute('x1', String(x1));
    line.setAttribute('y1', String(y1));
    line.setAttribute('x2', String(x2));
    line.setAttribute('y2', String(y2));
    line.setAttribute('stroke', color);
    line.setAttribute('stroke-width', String(width));
    line.setAttribute('stroke-linecap', 'round');

    svg.appendChild(line);
  }

  state.words.forEach(word => {
    const player = state.players.find(
      item => item.id === word.playerId
    );

    if (!player) return;

    const horizontal = word.orientation === 'horizontal';
    const cells = [];

    // Получаем координаты всех клеток слова.
    for (let i = 0; i < word.length; i++) {
      const x = word.x + (horizontal ? i : 0);
      const y = word.y + (horizontal ? 0 : i);

      const cell = elements.boardGrid.querySelector(
        `[data-x="${x}"][data-y="${y}"]`
      );

      if (!cell) return;

      const rect = cell.getBoundingClientRect();

      cells.push({
        left: rect.left - gridRect.left,
        right: rect.right - gridRect.left,
        top: rect.top - gridRect.top,
        bottom: rect.bottom - gridRect.top,
        cx: rect.left + rect.width / 2 - gridRect.left,
        cy: rect.top + rect.height / 2 - gridRect.top
      });
    }

    if (!cells.length) return;

    const first = cells[0];
    const last = cells[cells.length - 1];

    // 1. Линия, соединяющая буквы слова.
    const wordColor = darkenColor(player.avatarColor, 0.20);

    addLine(
      first.cx,
      first.cy,
      last.cx,
      last.cy,
      wordColor,
      cellSize * 0.1
    );

    // 2. Границы по краям слова.
    const boundaryColor = '#858d87';
    const boundaryWidth = 2.2;

    if (horizontal) {
      // Слева и справа от горизонтального слова.
      addLine(
        first.left - 2,
        first.top + 2,
        first.left - 2,
        first.bottom - 2,
        boundaryColor,
        boundaryWidth
      );

      addLine(
        last.right + 2,
        last.top + 2,
        last.right + 2,
        last.bottom - 2,
        boundaryColor,
        boundaryWidth
      );
    } else {
      // Сверху и снизу от вертикального слова.
      addLine(
        first.left + 2,
        first.top - 2,
        first.right - 2,
        first.top - 2,
        boundaryColor,
        boundaryWidth
      );

      addLine(
        last.left + 2,
        last.bottom + 2,
        last.right - 2,
        last.bottom + 2,
        boundaryColor,
        boundaryWidth
      );
    }
  });

  elements.boardGrid.appendChild(svg);
}

  function observeBoardSize() {
    const resize = () => {
      if (!state) return;
      const viewportWidth = elements.boardGrid.parentElement.clientWidth - 4;
      const maxCellSize = window.matchMedia?.('(max-width: 760px)').matches ? 38 : 44;
      const size = Math.max(10, Math.min(maxCellSize,
        (viewportWidth - 10 - 3 * (state.width - 1)) / state.width));
      elements.boardGrid.style.setProperty('--board-cell-size', `${size}px`);
      if (state.words.length) renderWordConnections();
    };
    if (boardResizeObserver || boardResizeListenerInstalled) return;
    if ('ResizeObserver' in window) {
      boardResizeObserver = new window.ResizeObserver(resize);
      boardResizeObserver.observe(elements.boardGrid.parentElement);
    } else {
      window.addEventListener('resize', resize);
      boardResizeListenerInstalled = true;
    }
  }

  function renderMovePreview(validation) {
    const rawWord = elements.wordInput.value.trim();
    elements.moveMessage.classList.remove('is-valid', 'is-invalid');
    elements.previewLength.textContent = rawWord ? String(rawWord.length) : '—';
    elements.previewCrossings.textContent = '—';
    elements.previewTaskStatus.textContent = selectedTaskId === null ? 'Нет' : 'Выбрано';
    elements.previewScore.textContent = '—';
    elements.commitMoveButton.disabled = true;

    if (!rawWord) {
      elements.moveMessage.textContent = 'Введите слово и выберите начальную клетку.';
      return;
    }
    if (!startCell) {
      elements.moveMessage.textContent = 'Теперь выберите на поле клетку, в которой начнётся слово.';
      return;
    }
    if (!validation) {
      elements.moveMessage.textContent = 'Не удалось рассчитать ход.';
      return;
    }

    if (validation.preview) {
      elements.previewLength.textContent = String(validation.word.length);
      elements.previewCrossings.textContent = String(validation.preview.intersections);
      const taskBonus = selectedTaskId !== null ? state.taskBonus : 0;
      elements.previewTaskStatus.textContent = selectedTaskId !== null
        ? (validation.valid ? `Да (+${format(taskBonus)})` : 'Выбрано') : 'Нет';
      elements.previewScore.textContent = format(validation.preview.score + (validation.valid ? taskBonus : 0));
    }

    if (validation.valid) {
      elements.moveMessage.textContent = `Ход допустим: «${validation.word}» пересекает ${validation.preview.intersections} ${plural(validation.preview.intersections, 'слово', 'слова', 'слов')}.`;
      elements.moveMessage.classList.add('is-valid');
      elements.commitMoveButton.disabled = state.finished;
    } else {
      elements.moveMessage.textContent = validation.reason;
      elements.moveMessage.classList.add('is-invalid');
    }
  }

  function renderTasks() {
    if (!state?.tasks) return;
    const completed = state.tasks.filter(task => task.completedBy).length;
    elements.tasksProgress.textContent = `${completed}/${state.tasks.length}`;
    elements.tasksList.innerHTML = '';
    if (!state.tasks.length) {
      elements.tasksList.innerHTML = '<p class="empty-history">В этой партии нет заданий.</p>';
      return;
    }
    state.tasks.forEach(task => {
      const done = Boolean(task.completedBy);
      const selected = selectedTaskId === task.id && !done;
      const row = document.createElement('label');
      row.className = `task-item${done ? ' is-completed' : ''}${selected ? ' is-selected' : ''}`;
      row.innerHTML = `<input type="checkbox" data-task-id="${task.id}" ${done || selected ? 'checked' : ''} ${done || state.finished ? 'disabled' : ''}><span class="task-copy"><span class="task-text">${escapeHtml(task.text)}</span><small>${escapeHtml(task.category)}</small></span><strong class="task-points">+${format(state.taskBonus)}</strong>`;
      elements.tasksList.appendChild(row);
    });
  }

  function focusTaskCheckbox(taskId) {
    elements.tasksList.querySelector(`[data-task-id="${taskId}"]`)?.focus({ preventScroll: true });
  }

  function renderPlayers() {
    const total = state.players.reduce((sum, player) => sum + player.score, 0);
    elements.playersScoreList.innerHTML = '';
    state.players.forEach((player, index) => {
      const row = document.createElement('div');
      row.className = `player-score-row${index === state.currentPlayerIndex && !state.finished ? ' is-current' : ''}`;
      const isCurrent = index === state.currentPlayerIndex && !state.finished;
      row.innerHTML = `
        <div class="player-ident">
          <span class="player-marker" title="Аватар ${escapeHtml(player.name)}">${escapeHtml(player.avatar || '☺')}</span>
          <span class="player-name">${escapeHtml(player.name)}${isCurrent ? '<span class="player-turn-tag">Сейчас ходит</span>' : ''}</span>
        </div>
        <strong class="player-score-value">${format(player.score)}</strong>`;
      const marker = row.querySelector('.player-marker');
      marker.style.backgroundColor = player.avatarColor;
      elements.playersScoreList.appendChild(row);
    });
    elements.totalScore.textContent = format(total);
  }

  function renderHistory() {
    elements.historyCount.textContent = String(state.words.length);
    if (!state.words.length) {
      elements.historyList.innerHTML = '<p class="empty-history">Пока никто не ходил.</p>';
      return;
    }

    elements.historyList.innerHTML = '';
    [...state.words].reverse().forEach(move => {
      const item = document.createElement('div');
      item.className = 'history-item';
      const player = state.players.find(entry => entry.id === move.playerId);
      item.innerHTML = `
        <span class="history-number">${String(move.turn).padStart(2, '0')}</span>
        <span>
          <span class="history-word">${escapeHtml(move.text)}</span>
          <span class="history-player">${escapeHtml(player?.avatar || '')} ${escapeHtml(move.playerName)} · ${move.intersections} ${plural(move.intersections, 'пересечение', 'пересечения', 'пересечений')}${move.task ? ` · ${escapeHtml(move.task)}` : ''}</span>
        </span>
        <strong class="history-points">+${format(move.score)}</strong>`;
      elements.historyList.appendChild(item);
    });
  }

  function renderGame(options = {}) {
    if (!state) return;
    observeBoardSize();
    const validation = currentValidation();
    if (options.previewOnly) {
      renderBoardPreview(validation);
      renderMovePreview(validation);
      return;
    }
    elements.boardCaption.textContent = `${state.width} × ${state.height} · ${shapeName(state.shape)}`;
    elements.turnNumber.textContent = state.finished ? 'Партия завершена' : `Ход ${state.turn}`;
    elements.currentPlayerLabel.textContent = state.finished ? 'Игра окончена' : state.players[state.currentPlayerIndex].name;
    elements.statWords.textContent = String(state.words.length);
    elements.statCrossings.textContent = String(state.intersections);
    elements.formulaCurrent.textContent = scoringFormula(state.scoring, state.taskBonus);
    renderBoard(validation, options.redrawConnections !== false);
    renderMovePreview(validation);
    renderTasks();
    renderPlayers();
    renderHistory();
    updateClock();

    elements.wordInput.disabled = state.finished;
    elements.directionButtons.forEach(button => { button.disabled = state.finished; });
    elements.cancelMoveButton.disabled = state.finished;
    elements.finishGameButton.disabled = state.finished;
  }

  function clearDraft() {
    if (state?.finished) return;
    elements.wordInput.value = '';
    startCell = null;
    renderGame();
    focusWordInput();
  }

  function placeWord(event) {
    event.preventDefault();
    if (!state || state.finished) return;
    if (!startCell) {
      elements.moveMessage.textContent = 'Сначала выберите начальную клетку на поле.';
      elements.moveMessage.classList.add('is-invalid');
      return;
    }

    const result = Game.commitMove(state, elements.wordInput.value, startCell.x, startCell.y, direction, selectedTaskId);
    if (!result.ok) {
      renderGame();
      elements.moveMessage.textContent = result.validation.reason;
      elements.moveMessage.classList.remove('is-valid');
      elements.moveMessage.classList.add('is-invalid');
      return;
    }

    state = result.state;
    elements.wordInput.value = '';
    startCell = null;
    selectedTaskId = null;
    finishArmed = false;
    elements.finishHint.classList.add('hidden');
    elements.finishGameButton.textContent = 'Завершить игру';
    elements.finishGameButton.classList.remove('is-armed');
    renderGame();
    focusWordInput();
  }

  function armOrFinishGame() {
    if (!state || state.finished) return;
    if (!finishArmed) {
      finishArmed = true;
      elements.finishGameButton.textContent = 'Подтвердить завершение';
      elements.finishGameButton.classList.add('is-armed');
      elements.finishHint.classList.remove('hidden');
      return;
    }

    state = Game.finishGame(state);
    stopClock();
    finishArmed = false;
    elements.finishHint.classList.add('hidden');
    elements.finishGameButton.textContent = 'Партия завершена';
    elements.finishGameButton.classList.remove('is-armed');
    renderGame();
    showResults();
  }

  function showResults() {
    const winners = Game.getWinners(state);
    if (winners.length === 1) elements.winnerText.textContent = `Победитель — ${winners[0].name}. Отличная партия!`;
    else elements.winnerText.textContent = winners.length > 1 ? 'Ничья! Несколько игроков набрали одинаковое количество очков.' : 'Партия завершена.';

    elements.finalScoreList.innerHTML = '';
    [...state.players]
      .sort((a, b) => b.score - a.score)
      .forEach(player => {
        const isWinner = winners.some(winner => winner.id === player.id);
        const row = document.createElement('div');
        row.className = `final-score-row${isWinner ? ' is-winner' : ''}`;
        row.innerHTML = `<span>${escapeHtml(player.avatar || '')} ${escapeHtml(player.name)}${isWinner ? ' · победитель' : ''}</span><strong>${format(player.score)}</strong>`;
        const avatarFace = row.querySelector('span');
        avatarFace.style.borderLeft = `5px solid ${player.avatarColor}`;
        elements.finalScoreList.appendChild(row);
      });
    elements.finalWords.textContent = String(state.words.length);
    elements.finalCrossings.textContent = String(state.intersections);
    elements.finalTime.textContent = formatDuration(elapsedMilliseconds());
    if (!state.words.length) {
      elements.finalHistoryList.innerHTML = '<p class="empty-history">В этой партии ещё не было ходов.</p>';
    } else {
      elements.finalHistoryList.innerHTML = '';
      [...state.words].reverse().forEach(move => {
        const row = document.createElement('div');
        row.className = 'final-history-row';
        const player = state.players.find(entry => entry.id === move.playerId);
        row.innerHTML = `<span class="final-history-turn">${String(move.turn).padStart(2, '0')}</span><span class="final-history-word">${escapeHtml(move.text)}<small>${escapeHtml(player?.avatar || '')} ${escapeHtml(move.playerName)} · ${move.intersections} ${plural(move.intersections, 'пересечение', 'пересечения', 'пересечений')}${move.task ? ` · ${escapeHtml(move.task)}` : ''}</small></span><strong>+${format(move.score)}</strong>`;
        elements.finalHistoryList.appendChild(row);
      });
    }
    returnFocusAfterResults = elements.newGameButton;
    elements.finishModal.classList.remove('hidden');
    elements.closeResultsButton.focus({ preventScroll: true });
  }

  function closeResults() {
    elements.finishModal.classList.add('hidden');
    if (returnFocusAfterResults?.isConnected) returnFocusAfterResults.focus({ preventScroll: true });
  }

  function handleResultsKeydown(event) {
    if (elements.finishModal.classList.contains('hidden')) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeResults();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = [...elements.finishModal.querySelectorAll('button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')];
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function beginNewGame() {
    if (state && !state.finished && state.words.length > 0) {
      const confirmed = window.confirm('Начать новую партию? Текущая партия будет сброшена.');
      if (!confirmed) return;
    }
    showSetup();
  }

  function moveKeyboardFocus(event) {
    const cell = event.target.closest('.cell');
    if (!cell || !state || state.finished) return;
    const moves = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
    if (!moves[event.key]) return;
    event.preventDefault();
    const [dx, dy] = moves[event.key];
    let x = Number(cell.dataset.x) + dx;
    let y = Number(cell.dataset.y) + dy;
    while (x >= 0 && y >= 0 && x < state.width && y < state.height && !Game.isCellAllowed(x, y, state.width, state.height, state.shape)) {
      x += dx;
      y += dy;
    }
    if (x < 0 || y < 0 || x >= state.width || y >= state.height) return;
    startCell = { x, y };
    renderGame();
    elements.boardGrid.querySelector(`[data-x="${x}"][data-y="${y}"]`)?.focus();
  }

  elements.boardShape.addEventListener('change', updateDimensionControls);
  elements.playerCount.addEventListener('change', updatePlayerNameFields);
  elements.playerNameFields.addEventListener('change', event => {
    const select = event.target.closest('[data-avatar-select]');
    if (select) updateAvatarPreview(Number(select.dataset.avatarSelect));
  });
  elements.setupForm.addEventListener('submit', startGame);
  elements.newGameButton.addEventListener('click', beginNewGame);
  elements.wordInput.addEventListener('input', () => renderGame({ previewOnly: true }));
  elements.tasksList.addEventListener('change', event => {
    const checkbox = event.target.closest('[data-task-id]');
    if (!checkbox || !state || state.finished) return;
    const taskId = Number(checkbox.dataset.taskId);
    const task = state.tasks.find(item => item.id === taskId);
    if (!task || task.completedBy) return;
    selectedTaskId = checkbox.checked ? taskId : null;
    renderGame();
    focusTaskCheckbox(taskId);
  });

  elements.directionButtons.forEach(button => {
    button.addEventListener('click', () => {
      if (state?.finished) return;
      setDirection(button.dataset.direction);
      renderGame();
    });
  });

  elements.boardGrid.addEventListener('click', event => {
    const cell = event.target.closest('.cell');
    if (!cell || !state || state.finished || cell.disabled) return;
    const nextCell = { x: Number(cell.dataset.x), y: Number(cell.dataset.y) };
    if (startCell && startCell.x === nextCell.x && startCell.y === nextCell.y) {
      setDirection(direction === 'horizontal' ? 'vertical' : 'horizontal');
    } else {
      startCell = nextCell;
    }
    renderGame();
    // После выбора клетки можно сразу печатать слово.
    if (supportsFinePointer) focusWordInput();
  });

  elements.boardGrid.addEventListener('keydown', moveKeyboardFocus);
  elements.wordInput.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing) return;
    // Не полагаемся на неявную отправку формы: кнопка подтверждения
    // отключена до тех пор, пока ход не станет допустимым.
    event.preventDefault();
    placeWord(event);
  });
  elements.moveForm.addEventListener('submit', placeWord);
  elements.cancelMoveButton.addEventListener('click', clearDraft);
  elements.finishGameButton.addEventListener('click', armOrFinishGame);
  elements.cancelFinishButton.addEventListener('click', () => {
    finishArmed = false;
    elements.finishHint.classList.add('hidden');
    elements.finishGameButton.textContent = 'Завершить игру';
    elements.finishGameButton.classList.remove('is-armed');
  });
  elements.closeResultsButton.addEventListener('click', closeResults);
  elements.playAgainButton.addEventListener('click', showSetup);
  elements.finishModal.addEventListener('keydown', handleResultsKeydown);

  buildAvatarOptions();
  updatePlayerNameFields();
  updateDimensionControls();
  observeBoardSize();
})();
