(function () {
  'use strict';

  const Game = window.WordGridGame;
  const Bot = window.WordGridBot;
  const $ = (selector) => document.querySelector(selector);

  const AVATARS = [
    { face: '(ᵔᴥᵔ)', label: 'Медведь', color: '#dfc6ad' },
    { face: '(=^･ω･^=)', label: 'Кот', color: '#d8c8ed' },
    { face: 'U・ᴥ・U', label: 'Собака', color: '#c8e0c8' },
    { face: '(•ө•)', label: 'Птенец', color: '#f1e2a8' },
    { face: 'ฅ^•ﻌ•ฅ', label: 'Котёнок', color: '#e8c9ce' },
    { face: '(=｀ω´=)', label: 'Суровый кот', color: '#c9d9d2' },
    { face: '(づ｡◕‿‿◕｡)づ', label: 'Объятие', color: '#e9cbdc' },
    { face: '(ಥ﹏ಥ)', label: 'Плакса', color: '#c9d5ee' },
    { face: '(✿◠‿◠)', label: 'Цветочек', color: '#d8e6bd' },
    { face: '(╬ಠ益ಠ)', label: 'Сердитый', color: '#f0b3a5' }
  ];
  const BOT_LEVEL_CYCLE = ['medium', 'easy', 'hard'];
  const SESSION_KEY = 'pereplet.game-session.v1';
  const LENGTH_SHADING = {
    cap: 15,
    lightShort: 88,
    lightLong: 73,
    satShort: 28,
    satLong: 48
  };

  function hueFromHex(hex) {
    const match = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
    if (!match) return 152;
    const value = match[1];
    const r = parseInt(value.slice(0, 2), 16) / 255;
    const g = parseInt(value.slice(2, 4), 16) / 255;
    const b = parseInt(value.slice(4, 6), 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;
    if (delta === 0) return 0;
    let hue;
    if (max === r) hue = ((g - b) / delta) % 6;
    else if (max === g) hue = (b - r) / delta + 2;
    else hue = (r - g) / delta + 4;
    return (hue * 60 + 360) % 360;
  }

  function lengthShadedColor(player, length, lightnessMultiplier = 1) {
    const t = (Math.min(LENGTH_SHADING.cap, Math.max(2, length)) - 2) / 13;
    const lightness = (LENGTH_SHADING.lightShort
      - (LENGTH_SHADING.lightShort - LENGTH_SHADING.lightLong) * t) * lightnessMultiplier;
    const saturation = LENGTH_SHADING.satShort
      + (LENGTH_SHADING.satLong - LENGTH_SHADING.satShort) * t;
    const hue = hueFromHex(player?.avatarColor);
    return `hsl(${hue.toFixed(1)}, ${saturation.toFixed(1)}%, ${lightness.toFixed(1)}%)`;
  }

  function updateActivePlayerBackground() {
    const player = state && !state.finished ? state.players[state.currentPlayerIndex] : null;
    const match = String(player?.avatarColor || '#dde7d8').match(/^#?([0-9a-f]{6})$/i);
    const value = match ? match[1] : 'dde7d8';
    const rgb = [0, 2, 4].map(offset => parseInt(value.slice(offset, offset + 2), 16)).join(', ');
    document.body.style.setProperty('--active-player-rgb', rgb);
  }

  const elements = {
    openRulesButton: $('#open-rules-button'),
    rulesModal: $('#rules-modal'),
    closeRulesButton: $('#close-rules-button'),
    setupScreen: $('#setup-screen'),
    gameScreen: $('#game-screen'),
    setupForm: $('#setup-form'),
    newGameButton: $('#new-game-button'),
    finishAction: $('#finish-action'),
    boardWidth: $('#board-width'),
    boardHeight: $('#board-height'),
    dimensionsField: $('#dimensions-field'),
    boardShape: $('#board-shape'),
    tileStyleMode: $('#tile-style-mode'),
    wordColorMode: $('#word-color-mode'),
    playerCount: $('#player-count'),
    decreasePlayerCount: $('#player-count-decrease'),
    increasePlayerCount: $('#player-count-increase'),
    playerNameFields: $('#player-name-fields'),
    letterCoefficient: $('#letter-coefficient'),
    crossingCoefficient: $('#crossing-coefficient'),
    crossingPower: $('#crossing-power'),
    taskBonus: $('#task-bonus'),
    taskCount: $('#task-count'),
    formulaPreview: $('#formula-preview'),
    turnTimerMode: $('#turn-timer-mode'),
    customTimerField: $('#custom-timer-field'),
    customTimerSeconds: $('#custom-timer-seconds'),
    boardGrid: $('#board-grid'),
    boardCaption: $('#board-caption'),
    turnTimer: $('#turn-timer'),
    boardTurnStatus: $('#board-turn-status'),
    moveForm: $('#move-form'),
    wordInput: $('#word-input'),
    googleSearchButton: $('#google-search-button'),
    findHintsButton: $('#find-hints-button'),
    hintsStatus: $('#hints-status'),
    hintsList: $('#hints-list'),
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
    playersScoreList: $('#players-score-list'),
    statWords: $('#stat-words'),
    statCrossings: $('#stat-crossings'),
    statTime: $('#stat-time'),
    historyCount: $('#history-count'),
    historyList: $('#history-list'),
    historySortButtons: [...document.querySelectorAll('[data-history-sort]')],
    finishGameButton: $('#finish-game-button'),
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
  let configuredPlayerCount = 2;
  let tileStyleMode = 'rectangular';
  let wordColorMode = 'solid';
  let historySort = 'turn';
  let timerRemainingMs = 0;
  let timerDeadline = null;
  let turnTimerInterval = null;
  let timeoutMessageHandle = null;
  let rulesReturnFocus = null;
  let clockHandle = null;
  let returnFocusAfterResults = null;
  let displayedPreviewKeys = new Set();
  let hintDictionaryPromise = null;
  let hintResults = [];
  let selectedHintKey = null;
  let hintSearchInProgress = false;
  let boardResizeObserver = null;
  let boardResizeListenerInstalled = false;
  let botTurnActive = false;
  let botTurnHandle = null;
  let botTurnToken = 0;
  const savedHumanPlayerSetup = new WeakMap();

  function format(value) {
    return Game.formatNumber(value);
  }

  function openRules() {
    rulesReturnFocus = document.activeElement;
    elements.rulesModal.classList.remove('hidden');
    elements.closeRulesButton.focus({ preventScroll: true });
  }

  function closeRules() {
    elements.rulesModal.classList.add('hidden');
    if (rulesReturnFocus?.isConnected) rulesReturnFocus.focus({ preventScroll: true });
  }

  function updateFormulaPreview() {
    const letter = Number(elements.letterCoefficient.value) || 0;
    const crossing = Number(elements.crossingCoefficient.value) || 0;
    const power = Number(elements.crossingPower.value) || 1;
    const task = Number(elements.taskBonus.value) || 0;
    const parts = [];
    if (letter > 0) parts.push(`${letter === 1 ? '' : `${format(letter)} × `}длина слова`);
    if (crossing > 0) parts.push(`${crossing === 1 ? '' : `${format(crossing)} × `}пересечения${power === 1 ? '' : `<sup>${format(power)}</sup>`}`);
    if (task > 0) parts.push(`${format(task)} за задание`);
    elements.formulaPreview.innerHTML = `очки = ${parts.length ? parts.join(' + ') : '0 очков'}`;
  }

  function updateGoogleSearchButton() {
    elements.googleSearchButton.disabled = !elements.wordInput.value.trim() || Boolean(state?.finished || botTurnActive);
  }

  function setHintsStatus(message, isError = false) {
    elements.hintsStatus.textContent = message;
    elements.hintsStatus.classList.toggle('is-error', isError);
  }

  function clearHintResults(message = 'Нажмите «Найти подсказки», чтобы проверить текущее поле.') {
    hintResults = [];
    selectedHintKey = null;
    elements.hintsList.replaceChildren();
    setHintsStatus(message);
  }

  function renderHintResults() {
    elements.hintsList.replaceChildren();
    const fragment = document.createDocumentFragment();
    hintResults.forEach(hint => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'hint-item';
      button.dataset.hintKey = hint.key;
      button.classList.toggle('is-selected', selectedHintKey === hint.key);
      button.setAttribute('aria-pressed', String(selectedHintKey === hint.key));

      const word = document.createElement('strong');
      word.className = 'hint-word';
      word.textContent = hint.word;

      const details = document.createElement('span');
      details.className = 'hint-meta';
      const orientation = hint.direction === 'horizontal' ? '↔' : '↕';
      const position = `строка ${hint.startY + 1}, столбец ${hint.startX + 1}`;
      details.textContent = `${orientation} · ${position} · ${hint.length} ${plural(hint.length, 'буква', 'буквы', 'букв')} · ${hint.intersections} ${plural(hint.intersections, 'пересечение', 'пересечения', 'пересечений')}`;

      const score = document.createElement('strong');
      score.className = 'hint-score';
      score.textContent = `+${hint.score === null || hint.score === undefined ? '—' : format(hint.score)}`;

      const copy = document.createElement('span');
      copy.className = 'hint-copy';
      copy.append(word, details);
      button.append(copy, score);
      fragment.appendChild(button);
    });
    elements.hintsList.appendChild(fragment);
  }

  async function loadHintDictionary() {
    if (!hintDictionaryPromise) {
      if (Array.isArray(window.WordGridDictionary)) {
        hintDictionaryPromise = Promise.resolve().then(() => {
          const index = window.WordGridMoveGenerator.createIndex(window.WordGridDictionary);
          if (!index.wordCount) throw new Error('В файле словаря не найдено подходящих слов.');
          return index;
        });
      } else {
        hintDictionaryPromise = fetch(new URL('./data/russian-words.txt', document.baseURI))
          .then(response => {
            if (!response.ok) throw new Error(`Не удалось загрузить словарь (HTTP ${response.status}).`);
            return response.text();
          })
          .then(text => {
            const index = window.WordGridMoveGenerator.createIndex(text.split(/\r?\n/));
            if (!index.wordCount) throw new Error('В файле словаря не найдено подходящих слов.');
            return index;
          });
      }
      hintDictionaryPromise = hintDictionaryPromise
        .catch(error => {
          hintDictionaryPromise = null;
          throw error;
        });
    }
    return hintDictionaryPromise;
  }

  async function findBoardHints() {
    if (!state || state.finished || botTurnActive || hintSearchInProgress) return;
    hintSearchInProgress = true;
    elements.findHintsButton.disabled = true;
    elements.findHintsButton.textContent = 'Поиск…';
    setHintsStatus('Загружаю словарь и ищу подсказки…');
    elements.hintsList.replaceChildren();

    try {
      const dictionary = await loadHintDictionary();
      const moves = window.WordGridMoveGenerator.findMoves(state, dictionary, Game);
      hintResults = window.WordGridHints.getHints(moves);
      selectedHintKey = null;
      renderHintResults();

      if (!hintResults.length) {
        setHintsStatus('Подходящих подсказок не найдено.');
      } else {
        setHintsStatus(`Показано подсказок: ${hintResults.length} из ${moves.length} возможных ходов. Нажмите на слово, чтобы посмотреть его на поле.`);
      }
    } catch (error) {
      setHintsStatus(error.message || 'Не удалось выполнить поиск подсказок.', true);
    } finally {
      hintSearchInProgress = false;
      elements.findHintsButton.disabled = Boolean(state?.finished || botTurnActive);
      elements.findHintsButton.textContent = 'Найти подсказки';
    }
  }

  function selectHint(hint) {
    if (!hint || !state || state.finished || botTurnActive) return;
    startCell = { x: hint.startX, y: hint.startY };
    setDirection(hint.direction || hint.orientation);
    elements.wordInput.value = hint.word;
    selectedHintKey = hint.key;
    renderHintResults();
    renderGame();
  }

  function timerDurationFromSetup() {
    const mode = elements.turnTimerMode.value;
    if (mode === 'custom') {
      const seconds = Number(elements.customTimerSeconds.value);
      if (!Number.isSafeInteger(seconds) || seconds < 5 || seconds > 3600) return null;
      return seconds * 1000;
    }
    return Number(mode) * 1000;
  }

  function currentTimerRemaining() {
    if (timerDeadline === null) return timerRemainingMs;
    return Math.max(0, timerDeadline - Date.now());
  }

  function updateTurnTimerDisplay() {
    if (!state || !state.turnTimerMs || state.players[state.currentPlayerIndex]?.isBot) {
      elements.turnTimer.classList.add('hidden');
      return;
    }
    const remaining = currentTimerRemaining();
    const seconds = Math.ceil(remaining / 1000);
    const minutes = Math.floor(seconds / 60);
    elements.turnTimer.textContent = `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
    elements.turnTimer.classList.remove('hidden', 'is-warning', 'is-critical', 'is-paused');
    if (remaining <= 5000) elements.turnTimer.classList.add('is-critical');
    else if (remaining <= 10000) elements.turnTimer.classList.add('is-warning');
    if (timerDeadline === null) elements.turnTimer.classList.add('is-paused');
  }

  function pauseTurnTimer() {
    if (timerDeadline !== null) timerRemainingMs = currentTimerRemaining();
    timerDeadline = null;
    if (turnTimerInterval !== null) window.clearInterval(turnTimerInterval);
    turnTimerInterval = null;
    updateTurnTimerDisplay();
  }

  function beginTurnTimer(remaining = state?.turnTimerMs || 0) {
    pauseTurnTimer();
    if (!state || state.finished || !state.turnTimerMs) {
      timerRemainingMs = 0;
      updateTurnTimerDisplay();
      return;
    }
    timerRemainingMs = Math.max(0, Math.min(state.turnTimerMs, remaining));
    timerDeadline = Date.now() + timerRemainingMs;
    updateTurnTimerDisplay();
    turnTimerInterval = window.setInterval(() => {
      updateTurnTimerDisplay();
      if (currentTimerRemaining() <= 0) expireTurn();
    }, 200);
  }

  function expireTurn() {
    if (!state || state.finished || !state.turnTimerMs) return;
    pauseTurnTimer();
    const result = Game.skipTurn(state);
    if (!result.pass) return;
    state = result.state;
    startCell = null;
    selectedTaskId = null;
    elements.wordInput.value = '';
    updateGoogleSearchButton();
    renderGame();
    showBoardTurnStatus(`Время вышло. Ходит ${state.players[state.currentPlayerIndex].name}.`);
    startCurrentTurn();
  }

  function showBoardTurnStatus(message, isBot = false, duration = 4000) {
    if (timeoutMessageHandle !== null) window.clearTimeout(timeoutMessageHandle);
    elements.boardTurnStatus.textContent = message;
    elements.boardTurnStatus.classList.toggle('board-turn-status--bot', isBot);
    elements.boardTurnStatus.classList.remove('hidden');
    timeoutMessageHandle = duration > 0 ? window.setTimeout(() => {
      elements.boardTurnStatus.classList.add('hidden');
      elements.boardTurnStatus.classList.remove('board-turn-status--bot');
      timeoutMessageHandle = null;
    }, duration) : null;
  }

  function cancelBotTurn() {
    if (botTurnHandle !== null) window.clearTimeout(botTurnHandle);
    botTurnHandle = null;
    botTurnActive = false;
    botTurnToken += 1;
  }

  function isCurrentBotTurn(token, turn, playerId) {
    const player = state?.players[state.currentPlayerIndex];
    return token === botTurnToken && botTurnActive && state && !state.finished
      && state.turn === turn && player?.id === playerId && player.isBot;
  }

  function allBotsPassedWithoutMoves() {
    if (!state.players.length || !state.players.every(player => player.isBot)) return false;
    const lastWordTurn = state.words.length ? state.words[state.words.length - 1].turn : 0;
    return state.passes.filter(pass => pass.turn > lastWordTurn).length >= state.players.length;
  }

  function passBotTurn(token, message) {
    if (token !== botTurnToken || !botTurnActive || !state || state.finished) return;
    const player = state.players[state.currentPlayerIndex];
    cancelBotTurn();
    const result = Game.skipTurn(state);
    if (!result.pass) return;
    state = result.state;
    startCell = null;
    selectedTaskId = null;
    elements.wordInput.value = '';
    updateGoogleSearchButton();
    timerRemainingMs = state.turnTimerMs;
    renderGame();
    showBoardTurnStatus(`${player.avatar} ${message}`, true, 5000);

    if (allBotsPassedWithoutMoves()) {
      state = Game.finishGame(state);
      stopClock();
      pauseTurnTimer();
      renderGame();
      showResults();
      return;
    }
    startCurrentTurn();
  }

  function startBotTurn() {
    if (!state || state.finished || botTurnActive) return;
    const player = state.players[state.currentPlayerIndex];
    if (!player?.isBot) return;

    cancelBotTurn();
    botTurnActive = true;
    const token = botTurnToken;
    const turn = state.turn;
    const playerId = player.id;
    const profile = Bot.profileFor(player.botIntellect);
    pauseTurnTimer();
    timerRemainingMs = state.turnTimerMs;
    startCell = null;
    selectedTaskId = null;
    selectedHintKey = null;
    elements.wordInput.value = '';
    setDirection('horizontal');
    showBoardTurnStatus(`${profile.face} ${profile.name}: думаю над ходом…`, true, 0);
    renderGame();

    botTurnHandle = window.setTimeout(async () => {
      if (!isCurrentBotTurn(token, turn, playerId)) return;
      let move = null;
      try {
        const dictionary = await loadHintDictionary();
        if (!isCurrentBotTurn(token, turn, playerId)) return;
        const moves = window.WordGridMoveGenerator.findMoves(state, dictionary, Game);
        move = Bot.selectMove(moves, player.botIntellect);
      } catch (error) {
        passBotTurn(token, 'Не удалось загрузить словарь. Пропускаю ход.');
        return;
      }

      if (!move) {
        passBotTurn(token, 'Не нашёл подходящее слово. Пропускаю ход.');
        return;
      }

      startCell = { x: move.startX, y: move.startY };
      setDirection(move.direction);
      elements.wordInput.value = '';
      showBoardTurnStatus(`${profile.face} ${profile.name}: вписываю слово…`, true, 0);
      let typedLetters = 0;
      const typeNextLetter = () => {
        if (!isCurrentBotTurn(token, turn, playerId)) return;
        elements.wordInput.value += move.word[typedLetters];
        typedLetters += 1;
        elements.wordInput.dispatchEvent(new Event('input', { bubbles: true }));
        if (typedLetters < move.word.length) {
          botTurnHandle = window.setTimeout(typeNextLetter, Bot.TYPE_INTERVAL_MS);
          return;
        }

        botTurnHandle = null;
        const placed = placeWord({ preventDefault() {} });
        if (!placed) passBotTurn(token, 'Не удалось завершить ход. Пропускаю его.');
      };
      botTurnHandle = window.setTimeout(typeNextLetter, Bot.TYPE_INTERVAL_MS);
    }, Bot.THINK_DELAY_MS);
  }

  function startCurrentTurn() {
    if (!state || state.finished) return;
    if (state.players[state.currentPlayerIndex]?.isBot) startBotTurn();
    else beginTurnTimer(state.turnTimerMs);
  }

  function saveSession() {
    try {
      if (!state) {
        window.localStorage.removeItem(SESSION_KEY);
        return;
      }
      window.localStorage.setItem(SESSION_KEY, JSON.stringify({
        version: 1,
        state,
        direction,
        startCell,
        selectedTaskId,
        draftWord: elements.wordInput.value,
        finishArmed,
        historySort,
        timerRemainingMs: currentTimerRemaining(),
        tileStyleMode,
        wordColorMode
      }));
    } catch (error) {
      // Storage can be disabled or unavailable for local files/private sessions.
    }
  }

  function restoreSession() {
    try {
      const raw = window.localStorage.getItem(SESSION_KEY);
      if (!raw) return false;
      const saved = JSON.parse(raw);
      const restored = saved?.state;
      const valid = saved?.version === 1 && restored && Number.isInteger(restored.width)
        && restored.width >= 2 && restored.width <= 50 && Number.isInteger(restored.height)
        && restored.height >= 2 && restored.height <= 50
        && ['rectangle', 'circle', 'heart', 'star'].includes(restored.shape)
        && Array.isArray(restored.players) && restored.players.length >= 1 && restored.players.length <= 4
        && Array.isArray(restored.words) && Array.isArray(restored.tasks)
        && restored.board && typeof restored.board === 'object'
        && Number.isInteger(restored.currentPlayerIndex) && restored.currentPlayerIndex >= 0
        && restored.currentPlayerIndex < restored.players.length;
      if (!valid) {
        window.localStorage.removeItem(SESSION_KEY);
        return false;
      }

      state = restored;
      state.passes = Array.isArray(state.passes) ? state.passes : [];
      state.board = Object.assign(Object.create(null), restored.board);
      direction = saved.direction === 'vertical' ? 'vertical' : 'horizontal';
      tileStyleMode = saved.tileStyleMode === 'square' ? 'square' : 'rectangular';
      elements.tileStyleMode.value = tileStyleMode;
      wordColorMode = saved.wordColorMode === 'length' ? 'length' : 'solid';
      elements.wordColorMode.value = wordColorMode;
      startCell = saved.startCell && Number.isInteger(saved.startCell.x) && Number.isInteger(saved.startCell.y)
        && saved.startCell.x >= 0 && saved.startCell.x < state.width
        && saved.startCell.y >= 0 && saved.startCell.y < state.height
        ? { x: saved.startCell.x, y: saved.startCell.y } : null;
      selectedTaskId = state.tasks.some(task => task.id === saved.selectedTaskId && !task.completedBy)
        ? saved.selectedTaskId : null;
      elements.wordInput.value = typeof saved.draftWord === 'string' ? saved.draftWord.slice(0, 50) : '';
      finishArmed = Boolean(saved.finishArmed && !state.finished);
      historySort = saved.historySort === 'score' ? 'score' : 'turn';
      timerRemainingMs = state.turnTimerMs ? Math.max(0, Math.min(state.turnTimerMs,
        Number.isFinite(saved.timerRemainingMs) ? saved.timerRemainingMs : state.turnTimerMs)) : 0;
      elements.setupScreen.classList.add('hidden');
      elements.gameScreen.classList.remove('hidden');
      elements.newGameButton.classList.remove('hidden');
      elements.finishAction.classList.remove('hidden');
      elements.finishGameButton.textContent = finishArmed ? 'Подтвердить завершение' : 'Завершить игру';
      elements.finishGameButton.classList.toggle('is-armed', finishArmed);
      elements.cancelFinishButton.classList.toggle('hidden', !finishArmed);
      renderGame();
      if (state.finished) {
        stopClock();
        showResults();
      } else {
        startClock();
        beginTurnTimer(timerRemainingMs);
      }
      return true;
    } catch (error) {
      try { window.localStorage.removeItem(SESSION_KEY); } catch (storageError) { /* Storage is unavailable. */ }
      state = null;
      return false;
    }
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
    cancelBotTurn();
    stopClock();
    pauseTurnTimer();
    elements.setupScreen.classList.remove('hidden');
    elements.gameScreen.classList.add('hidden');
    elements.newGameButton.classList.add('hidden');
    elements.finishAction.classList.add('hidden');
    elements.finishModal.classList.add('hidden');
    state = null;
    updateActivePlayerBackground();
    startCell = null;
    finishArmed = false;
    selectedTaskId = null;
    elements.wordInput.value = '';
    saveSession();
    elements.boardShape.focus({ preventScroll: true });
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

  function configuredBotName(playerNumber, intellect) {
    const field = elements.playerNameFields.querySelector(`[data-player-field="${playerNumber}"]`);
    const profile = Bot.profileFor(intellect);
    const matchingBots = [...elements.playerNameFields.querySelectorAll('[data-player-field]')]
      .filter(candidate => Number(candidate.dataset.playerField) <= configuredPlayerCount
        && candidate.querySelector('[data-bot-toggle]').checked
        && candidate.querySelector('[data-bot-intellect]').value === intellect);
    if (matchingBots.length < 2) return profile.name;
    return `${profile.name}-${matchingBots.indexOf(field) + 1}`;
  }

  function updateBotPlayerSetup(playerNumber) {
    const field = elements.playerNameFields.querySelector(`[data-player-field="${playerNumber}"]`);
    if (!field) return;
    const botToggle = field.querySelector(`[data-bot-toggle="${playerNumber}"]`);
    const intellectSelect = field.querySelector(`[data-bot-intellect="${playerNumber}"]`);
    const intellectField = field.querySelector(`[data-bot-intellect-field="${playerNumber}"]`);
    const nameInput = field.querySelector(`[name="player${playerNumber}"]`);
    const avatarSelect = field.querySelector(`[name="player${playerNumber}Avatar"]`);
    const preview = field.querySelector(`[data-avatar-preview="${playerNumber}"]`);
    const isBot = Boolean(botToggle?.checked);
    const visible = Number(playerNumber) <= configuredPlayerCount;

    field.classList.toggle('player-name-field--bot', isBot);
    intellectField?.classList.toggle('is-hidden', !isBot);
    if (intellectSelect) intellectSelect.disabled = !visible || !isBot;

    if (isBot) {
      if (!savedHumanPlayerSetup.has(field)) {
        savedHumanPlayerSetup.set(field, { name: nameInput.value, avatarId: avatarSelect.value });
      }
      const profile = Bot.profileFor(intellectSelect?.value);
      nameInput.value = configuredBotName(playerNumber, intellectSelect?.value);
      nameInput.disabled = true;
      avatarSelect.disabled = true;
      if (preview) {
        preview.textContent = profile.face;
        preview.style.backgroundColor = profile.color;
        preview.title = profile.label;
      }
    } else {
      const saved = savedHumanPlayerSetup.get(field);
      if (saved) {
        nameInput.value = saved.name;
        avatarSelect.value = saved.avatarId;
        savedHumanPlayerSetup.delete(field);
      }
      nameInput.disabled = !visible;
      avatarSelect.disabled = !visible;
      updateAvatarPreview(playerNumber);
    }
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
    const count = configuredPlayerCount;
    elements.playerNameFields.querySelectorAll('[data-player-field]').forEach((field) => {
      const index = Number(field.dataset.playerField);
      const visible = index <= count;
      field.classList.toggle('is-hidden', !visible);
      field.querySelectorAll('input, select').forEach(input => {
        if (input.matches('[data-bot-toggle]')) input.disabled = !visible;
        else if (input.matches('[data-bot-intellect]')) input.disabled = !visible || !field.querySelector('[data-bot-toggle]').checked;
        else if (input.matches('[data-avatar-select]') || input.name.startsWith('player')) {
          input.disabled = !visible || field.querySelector('[data-bot-toggle]').checked;
        } else input.disabled = !visible;
      });
      updateBotPlayerSetup(index);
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
  function focusWordInput() {
    if (document.activeElement === elements.wordInput) return;
    try {
      elements.wordInput.focus({ preventScroll: true });
    } catch (error) {
      elements.wordInput.focus();
    }
  }

    let scrollRestoreToken = 0;

  // Старые iOS игнорируют preventScroll и доскролливают к полю ввода,
  // когда появляется клавиатура. Возвращаем прокрутку на место,
  // но отменяем восстановление, если пользователь сам начал скроллить.
  function restoreScrollAfterFocus(x, y) {
    const token = ++scrollRestoreToken;
    const restore = () => {
      if (token !== scrollRestoreToken) return;
      if (window.scrollX !== x || window.scrollY !== y) window.scrollTo(x, y);
    };
    restore();
    window.requestAnimationFrame(restore);
    window.setTimeout(restore, 350);
  }
  window.addEventListener('touchmove', () => { scrollRestoreToken += 1; }, { passive: true });
  window.addEventListener('wheel', () => { scrollRestoreToken += 1; }, { passive: true });

  // Фокус после тапа по клетке: клавиатура открывается на телефоне,
  // страница НЕ прокручивается к полю ввода.
  function focusWordInputFromTap() {
    const input = elements.wordInput;
    if (!input || input.disabled) return;
    const x = window.scrollX;
    const y = window.scrollY;
    if (document.activeElement === input) {
      // На десктопе переоткрывать нечего. На телефоне клавиатура могла быть
      // скрыта, хотя фокус остался: blur+focus внутри того же жеста открывает её.
      if (window.matchMedia?.('(pointer: fine)').matches) return;
      input.blur();
    }
    try {
      input.focus({ preventScroll: true });
    } catch (error) {
      input.focus();
    }
    restoreScrollAfterFocus(x, y);
  }

  function startGame(event) {
    event.preventDefault();
    const shape = elements.boardShape.value;
    const width = Number(elements.boardWidth.value);
    const height = Number(elements.boardHeight.value);
    const turnTimerMs = timerDurationFromSetup();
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
    if (turnTimerMs === null) {
      elements.customTimerSeconds.focus();
      elements.customTimerSeconds.setCustomValidity('Укажите от 5 до 3600 секунд.');
      elements.customTimerSeconds.reportValidity();
      elements.customTimerSeconds.setCustomValidity('');
      return;
    }

    const count = configuredPlayerCount;
    const players = [];
    for (let i = 1; i <= count; i += 1) {
      const field = elements.playerNameFields.querySelector(`[data-player-field="${i}"]`);
      const nameInput = field.querySelector(`[name="player${i}"]`);
      const avatarSelect = field.querySelector(`[name="player${i}Avatar"]`);
      const isBot = field.querySelector(`[data-bot-toggle="${i}"]`).checked;
      const botIntellect = field.querySelector(`[data-bot-intellect="${i}"]`).value;
      if (isBot) {
        const profile = Bot.profileFor(botIntellect);
        players.push({
          name: configuredBotName(i, botIntellect),
          avatarId: 100 + i,
          avatar: profile.face,
          avatarColor: profile.color,
          isBot: true,
          botIntellect
        });
      } else {
        const avatarId = Number(avatarSelect.value);
        const avatar = AVATARS[avatarId] || AVATARS[0];
        players.push({
          name: nameInput.value.trim() || nameInput.placeholder || `Игрок ${i}`,
          avatarId,
          avatar: avatar.face,
          avatarColor: avatar.color,
          isBot: false,
          botIntellect: 'easy'
        });
      }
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
    tileStyleMode = elements.tileStyleMode.value === 'square' ? 'square' : 'rectangular';
    wordColorMode = elements.wordColorMode.value === 'length' ? 'length' : 'solid';
    state = Game.createGame({ width, height, shape, players, scoring, tasks, taskBonus, turnTimerMs });
    cancelBotTurn();
    clearHintResults();
    timerRemainingMs = turnTimerMs;
    startCell = null;
    selectedTaskId = null;
    elements.wordInput.value = '';
    setDirection('horizontal');
    finishArmed = false;
    elements.cancelFinishButton.classList.add('hidden');
    elements.finishGameButton.textContent = 'Завершить игру';
    elements.finishGameButton.classList.remove('is-armed');
    elements.setupScreen.classList.add('hidden');
    elements.gameScreen.classList.remove('hidden');
    elements.newGameButton.classList.remove('hidden');
    elements.finishAction.classList.remove('hidden');
    renderGame();
    startClock();
    startCurrentTurn();
    saveSession();
    focusWordInput();
  }

  function currentValidation() {
    if (!state || !startCell || !elements.wordInput.value.trim()) return null;
    return Game.validateMove(state, elements.wordInput.value, startCell.x, startCell.y, direction);
  }

  function wordColor(word, lightnessMultiplier = 1) {
    const player = state.players.find(item => item.id === word.playerId);
    if (!player) return 'hsl(152, 28%, 88%)';
    if (wordColorMode === 'length') {
      return lengthShadedColor(player, word.length, lightnessMultiplier);
    }
    return player.avatarColor || '#d8e6d8';
  }

  function renderWordFills(button, existing, preview, validation) {
    const layers = (existing?.wordIds || [])
      .map(wordId => state.words.find(word => word.id === wordId))
      .filter(Boolean)
      .map(word => ({
        orientation: word.orientation,
        order: Number(word.id) || 0,
        color: wordColor(word)
      }));

    if (preview && (preview.status === 'empty' || preview.status === 'intersection')) {
      const activePlayer = state.players[state.currentPlayerIndex];
      if (activePlayer && validation?.preview) {
        layers.push({
          orientation: validation.preview.orientation,
          order: Number.MAX_SAFE_INTEGER,
          color: wordColor({
            playerId: activePlayer.id,
            length: validation.preview.word.length
          })
        });
      }
    }

    if (preview?.status === 'letter-conflict' && validation?.preview?.orientation) {
      layers.push({
        orientation: validation.preview.orientation,
        order: Number.MAX_SAFE_INTEGER,
        color: '#fbe0d8',
        conflict: true
      });
    }

    // Later words are painted later and remain visible at crossings.
    // The current preview is always the top layer, regardless of word length.
    layers.sort((a, b) => a.order - b.order
      || (a.orientation === 'horizontal' ? -1 : 1));

    layers.forEach((layer, index) => {
      const fill = document.createElement('span');
      fill.className = `cell-word-fill cell-word-fill--${layer.orientation}`;
      fill.style.backgroundColor = layer.color;
      if (layer.conflict) fill.classList.add('cell-word-fill--conflict');
      fill.style.zIndex = String(index + 1);
      fill.setAttribute('aria-hidden', 'true');
      button.appendChild(fill);
    });
  }

  function applySquareCellColor(button, colors) {
    if (!colors.length) return;
    button.classList.add('cell--player-colored');
    if (colors.length === 1) {
      button.style.backgroundColor = colors[0];
      return;
    }
    const stripeWidth = 100 / colors.length;
    const stops = colors.map((color, index) =>
      `${color} ${index * stripeWidth}% ${(index + 1) * stripeWidth}%`
    ).join(', ');
    button.style.backgroundImage = `linear-gradient(135deg, ${stops})`;
  }

  function renderSquareCellStyle(button, existing, preview, validation) {
    const linkedWords = (existing?.wordIds || [])
      .map(wordId => state.words.find(word => word.id === wordId))
      .filter(Boolean);

    if (preview?.status === 'intersection' && validation?.preview?.word) {
      const activePlayer = state.players[state.currentPlayerIndex];
      if (activePlayer) {
        linkedWords.push({
          orientation: validation.preview.orientation,
          length: validation.preview.word.length,
          playerId: activePlayer.id
        });
      }
    }

    const horizontal = linkedWords.find(word => word.orientation === 'horizontal');
    const vertical = linkedWords.find(word => word.orientation === 'vertical');

    if (horizontal && vertical) {
      const horizontalColor = wordColor(horizontal);
      const verticalColor = wordColor(vertical);
      button.classList.add('cell--player-colored');
      button.style.backgroundColor = 'transparent';
      button.style.backgroundImage = `
        conic-gradient(
          from -45deg,
          ${verticalColor} 0deg 90deg,
          ${horizontalColor} 90deg 180deg,
          ${verticalColor} 180deg 270deg,
          ${horizontalColor} 270deg 360deg
        )
      `;
      return;
    }

    if (linkedWords.length) {
      applySquareCellColor(button, linkedWords.map(word => wordColor(word)));
      return;
    }

    if (preview?.status === 'empty' && validation?.preview?.word) {
      const activePlayer = state.players[state.currentPlayerIndex];
      if (activePlayer) {
        button.style.backgroundColor = wordColor({
          playerId: activePlayer.id,
          length: validation.preview.word.length
        });
      }
    }
  }

  function applyStartCellIndicator(button, x, y, validation) {
    if (!startCell || startCell.x !== x || startCell.y !== y) return;

    // The selected-cell frame remains visible; only the direction marker is conditional.
    button.classList.add('cell--selected');

    const previewLetters = (validation?.preview?.cells || []).filter(cell =>
      Boolean(cell.letter) && (cell.status === 'empty' || cell.status === 'intersection')
    );
    if (previewLetters.length >= 2) return;

    button.classList.add(direction === 'vertical' ? 'cell--start-down' : 'cell--start-right');
  }

  function applyLetterConflictStyle(button, preview) {
    if (preview?.status !== 'letter-conflict') return;
    button.classList.add('cell--conflict');
    if (tileStyleMode === 'square') {
      button.style.backgroundImage = 'none';
      button.style.backgroundColor = '#fbe0d8';
    } else {
      // The conflict rectangle is supplied by renderWordFills.
      button.style.backgroundColor = 'transparent';
    }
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
    elements.boardGrid.classList.toggle('board-grid--square', tileStyleMode === 'square');
    elements.boardGrid.classList.toggle('board-grid--rectangular', tileStyleMode !== 'square');
    const existingButtons = [...elements.boardGrid.querySelectorAll('.cell')];
    const rebuild = existingButtons.length !== state.width * state.height;
    const buttonsByIndex = new Map(existingButtons.map(button => [`${button.dataset.x},${button.dataset.y}`, button]));
    if (rebuild) {
      elements.boardGrid.replaceChildren();
      buttonsByIndex.clear();
    }
    const fragment = rebuild ? document.createDocumentFragment() : null;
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
        button.disabled = !allowed || state.finished || botTurnActive;

        if (!allowed) button.classList.add('cell--void');
        if (existing) button.classList.add('cell--occupied');
        if (tileStyleMode === 'square') {
          renderSquareCellStyle(button, existing, preview, validation);
        } else {
          renderWordFills(button, existing, preview, validation);
        }
        applyLetterConflictStyle(button, preview);
        applyStartCellIndicator(button, x, y, validation);

        let displayedLetter = existing?.letter || '';
        if (preview) {
          if (preview.status === 'letter-conflict' || preview.status === 'same-direction-overlap'
            || preview.status === 'outside-shape' || preview.status === 'out-of-bounds') {
            button.classList.add('cell--conflict');
          } else if (preview.status === 'intersection') {
            button.classList.add('cell--intersection');
          } else if (preview.status === 'empty') {
            button.classList.add('cell--preview');

          }
          if (!existing || preview.status === 'letter-conflict') displayedLetter = preview.letter;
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
        if (x === focusCell.x && y === focusCell.y && allowed && !state.finished && !botTurnActive) button.tabIndex = 0;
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
      if (existing) button.classList.add('cell--occupied');
      if (tileStyleMode === 'square') {
        renderSquareCellStyle(button, existing, preview, validation);
      } else {
        renderWordFills(button, existing, preview, validation);
      }
      applyLetterConflictStyle(button, preview);
      applyStartCellIndicator(button, x, y, validation);

      let displayedLetter = existing?.letter || '';
      if (preview) {
        if (['letter-conflict', 'same-direction-overlap', 'outside-shape', 'out-of-bounds'].includes(preview.status)) {
          button.classList.add('cell--conflict');
        } else if (preview.status === 'intersection') {
          button.classList.add('cell--intersection');
        } else if (preview.status === 'empty') {
          button.classList.add('cell--preview');

        }
        if (!existing || preview.status === 'letter-conflict') displayedLetter = preview.letter;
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
    const wordLineColor = wordColor(word, 0.85);

    addLine(
      first.cx,
      first.cy,
      last.cx,
      last.cy,
      wordLineColor,
      cellSize * 0.08
    );

    // 2. Границы по краям слова.
    const boundaryColor = '#858d87';
    const boundaryWidth = 2;

    if (horizontal) {
      // Слева и справа от горизонтального слова.
      addLine(
        first.left - 1.5,
        first.top + 2,
        first.left - 1.5,
        first.bottom - 2,
        boundaryColor,
        boundaryWidth
      );

      addLine(
        last.right + 1.5,
        last.top + 2,
        last.right + 1.5,
        last.bottom - 2,
        boundaryColor,
        boundaryWidth
      );
    } else {
      // Сверху и снизу от вертикального слова.
      addLine(
        first.left + 2,
        first.top - 1.5,
        first.right - 2,
        first.top - 1.5,
        boundaryColor,
        boundaryWidth
      );

      addLine(
        last.left + 2,
        last.bottom + 1.5,
        last.right - 2,
        last.bottom + 1.5,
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
      elements.moveMessage.textContent = 'Выберите начальную клетку и введите слово. Повторно нажмите на клетку чтобы изменить направление.';
      return;
    }
    if (!startCell) {
      elements.moveMessage.textContent = 'Выберите начальную клетку и введите слово. Повторно нажмите на клетку чтобы изменить направление.';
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
      elements.commitMoveButton.disabled = state.finished || botTurnActive;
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
      row.innerHTML = `<input type="checkbox" data-task-id="${task.id}" ${done || selected ? 'checked' : ''} ${done || state.finished || botTurnActive ? 'disabled' : ''}><span class="task-copy"><span class="task-text">${escapeHtml(task.text)}</span></span><strong class="task-points">+${format(state.taskBonus)}</strong>`;
      elements.tasksList.appendChild(row);
    });
  }

  function focusTaskCheckbox(taskId) {
    elements.tasksList.querySelector(`[data-task-id="${taskId}"]`)?.focus({ preventScroll: true });
  }

  function renderPlayers() {
    elements.playersScoreList.innerHTML = '';
    state.players.forEach((player, index) => {
      const row = document.createElement('div');
      row.className = `player-score-row${index === state.currentPlayerIndex && !state.finished ? ' is-current' : ''}`;
      const isCurrent = index === state.currentPlayerIndex && !state.finished;
      row.innerHTML = `
        <span class="player-marker" title="Аватар ${escapeHtml(player.name)}">${escapeHtml(player.avatar || '☺')}</span>
        <span class="player-name"><span class="player-name-text">${escapeHtml(player.name)}</span></span>
        <strong class="player-score-value">${format(player.score)}</strong>
        <span class="player-turn-tag${isCurrent ? ' is-on' : ''}">Сейчас ходит</span>`;
      const marker = row.querySelector('.player-marker');
      marker.style.backgroundColor = player.avatarColor;
      elements.playersScoreList.appendChild(row);
    });
  }

  function renderHistory() {
    const historyItems = sortedHistoryItems();
    elements.historyCount.textContent = String(historyItems.length);
    elements.historySortButtons.forEach(button => {
      const active = button.dataset.historySort === historySort;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    if (!historyItems.length) {
      elements.historyList.innerHTML = '<p class="empty-history">Пока никто не ходил.</p>';
      return;
    }

    elements.historyList.innerHTML = '';
    historyItems.forEach(move => {
      const item = document.createElement('div');
      item.className = `history-item${move.type === 'pass' ? ' history-item--pass' : ''}`;
      const player = state.players.find(entry => entry.id === move.playerId);
      if (move.type === 'pass') {
        item.innerHTML = `<span class="history-number">${String(move.turn).padStart(2, '0')}</span><span><span class="history-word">Пропуск хода</span><span class="history-player">${escapeHtml(player?.avatar || '')} ${escapeHtml(move.playerName)}</span></span><strong class="history-points">—</strong>`;
      } else item.innerHTML = `
        <span class="history-number">${String(move.turn).padStart(2, '0')}</span>
        <span>
          <span class="history-word">${escapeHtml(move.text)}</span>
          <span class="history-player">${escapeHtml(player?.avatar || '')} ${escapeHtml(move.playerName)} · ${move.intersections} ${plural(move.intersections, 'пересечение', 'пересечения', 'пересечений')}${move.task ? ` · ${escapeHtml(move.task)}` : ''}</span>
        </span>
        <strong class="history-points">+${format(move.score)}</strong>`;
      elements.historyList.appendChild(item);
    });
  }

  function sortedHistoryItems() {
    return [...state.words, ...(state.passes || [])].sort((a, b) => historySort === 'score'
      ? (b.score ?? -1) - (a.score ?? -1) || b.turn - a.turn
      : b.turn - a.turn);
  }

  function renderGame(options = {}) {
    if (!state) return;
    updateActivePlayerBackground();
    updateGoogleSearchButton();
    observeBoardSize();
    const validation = currentValidation();
    if (options.previewOnly) {
      renderBoardPreview(validation);
      renderMovePreview(validation);
      saveSession();
      return;
    }
    elements.boardCaption.textContent = `${state.width} × ${state.height} · ${shapeName(state.shape)}`;
    elements.statWords.textContent = String(state.words.length);
    elements.statCrossings.textContent = String(state.intersections);
    renderBoard(validation, options.redrawConnections !== false);
    renderMovePreview(validation);
    renderTasks();
    renderPlayers();
    renderHistory();
    updateClock();

    const controlsDisabled = state.finished || botTurnActive;
    elements.wordInput.disabled = controlsDisabled;
    elements.directionButtons.forEach(button => { button.disabled = controlsDisabled; });
    elements.cancelMoveButton.disabled = controlsDisabled;
    elements.findHintsButton.disabled = controlsDisabled || hintSearchInProgress;
    elements.commitMoveButton.disabled = elements.commitMoveButton.disabled || controlsDisabled;
    elements.finishGameButton.disabled = state.finished;
    updateTurnTimerDisplay();
    saveSession();
  }

  function clearDraft() {
    if (state?.finished || botTurnActive) return;
    elements.wordInput.value = '';
    startCell = null;
    selectedHintKey = null;
    renderHintResults();
    renderGame();
    focusWordInput();
  }

  function placeWord(event) {
    event?.preventDefault();
    if (!state || state.finished) return false;
    const actingPlayer = state.players[state.currentPlayerIndex];
    const actingBot = Boolean(actingPlayer?.isBot);
    if (actingBot && !botTurnActive) return false;
    if (!startCell) {
      elements.moveMessage.textContent = 'Сначала выберите начальную клетку на поле.';
      elements.moveMessage.classList.add('is-invalid');
      return false;
    }

    const result = Game.commitMove(state, elements.wordInput.value, startCell.x, startCell.y, direction, selectedTaskId);
    if (!result.ok) {
      renderGame();
      elements.moveMessage.textContent = result.validation.reason;
      elements.moveMessage.classList.remove('is-valid');
      elements.moveMessage.classList.add('is-invalid');
      return false;
    }

    if (actingBot) cancelBotTurn();
    state = result.state;
    clearHintResults('Поле изменилось. Нажмите «Найти подсказки», чтобы обновить список.');
    elements.wordInput.value = '';
    startCell = null;
    selectedTaskId = null;
    finishArmed = false;
    elements.cancelFinishButton.classList.add('hidden');
    elements.finishGameButton.textContent = 'Завершить игру';
    elements.finishGameButton.classList.remove('is-armed');
    renderGame();
    if (actingBot) showBoardTurnStatus(`${actingPlayer.avatar} ${actingPlayer.name} завершил ход.`, true, 3000);
    startCurrentTurn();
    if (!state.players[state.currentPlayerIndex]?.isBot) focusWordInput();
    return true;
  }

  function armOrFinishGame() {
    if (!state || state.finished) return;
    if (!finishArmed) {
      finishArmed = true;
      elements.finishGameButton.textContent = 'Подтвердить завершение';
      elements.finishGameButton.classList.add('is-armed');
      elements.cancelFinishButton.classList.remove('hidden');
      saveSession();
      return;
    }

    cancelBotTurn();
    state = Game.finishGame(state);
    stopClock();
    pauseTurnTimer();
    finishArmed = false;
    elements.cancelFinishButton.classList.add('hidden');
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
    const historyItems = sortedHistoryItems();
    if (!historyItems.length) {
      elements.finalHistoryList.innerHTML = '<p class="empty-history">В этой партии ещё не было ходов.</p>';
    } else {
      elements.finalHistoryList.innerHTML = '';
      historyItems.forEach(move => {
        const row = document.createElement('div');
        row.className = 'final-history-row';
        const player = state.players.find(entry => entry.id === move.playerId);
        row.innerHTML = move.type === 'pass'
          ? `<span class="final-history-turn">${String(move.turn).padStart(2, '0')}</span><span class="final-history-word">Пропуск хода<small>${escapeHtml(player?.avatar || '')} ${escapeHtml(move.playerName)}</small></span><strong>—</strong>`
          : `<span class="final-history-turn">${String(move.turn).padStart(2, '0')}</span><span class="final-history-word">${escapeHtml(move.text)}<small>${escapeHtml(player?.avatar || '')} ${escapeHtml(move.playerName)} · ${move.intersections} ${plural(move.intersections, 'пересечение', 'пересечения', 'пересечений')}${move.task ? ` · ${escapeHtml(move.task)}` : ''}</small></span><strong>+${format(move.score)}</strong>`;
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
  [elements.letterCoefficient, elements.crossingCoefficient, elements.crossingPower, elements.taskBonus]
    .forEach(input => input.addEventListener('input', updateFormulaPreview));
  elements.turnTimerMode.addEventListener('change', () => {
    elements.customTimerField.classList.toggle('hidden', elements.turnTimerMode.value !== 'custom');
  });
  function changePlayerCount(delta) {
    configuredPlayerCount = Math.max(1, Math.min(4, configuredPlayerCount + delta));
    elements.playerCount.value = String(configuredPlayerCount);
    elements.decreasePlayerCount.disabled = configuredPlayerCount === 1;
    elements.increasePlayerCount.disabled = configuredPlayerCount === 4;
    updatePlayerNameFields();
  }
  elements.decreasePlayerCount.addEventListener('click', () => changePlayerCount(-1));
  elements.increasePlayerCount.addEventListener('click', () => changePlayerCount(1));
  elements.playerNameFields.addEventListener('change', event => {
    const select = event.target.closest('[data-avatar-select]');
    if (select) updateAvatarPreview(Number(select.dataset.avatarSelect));
    const botToggle = event.target.closest('[data-bot-toggle]');
    if (botToggle) {
      const playerNumber = Number(botToggle.dataset.botToggle);
      if (botToggle.checked) {
        const otherBotCount = [...elements.playerNameFields.querySelectorAll('[data-bot-toggle]:checked')]
          .filter(toggle => toggle !== botToggle
            && Number(toggle.dataset.botToggle) <= configuredPlayerCount).length;
        const field = elements.playerNameFields.querySelector(`[data-player-field="${playerNumber}"]`);
        field.querySelector(`[data-bot-intellect="${playerNumber}"]`).value = BOT_LEVEL_CYCLE[otherBotCount % BOT_LEVEL_CYCLE.length];
      }
      updatePlayerNameFields();
    }
    const intellectSelect = event.target.closest('[data-bot-intellect]');
    if (intellectSelect) updatePlayerNameFields();
  });
  elements.setupForm.addEventListener('submit', startGame);
  elements.openRulesButton.addEventListener('click', openRules);
  elements.closeRulesButton.addEventListener('click', closeRules);
  elements.rulesModal.addEventListener('click', event => {
    if (event.target.classList.contains('modal-backdrop')) closeRules();
  });
  elements.rulesModal.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeRules();
  });
  elements.newGameButton.addEventListener('click', beginNewGame);
  elements.wordInput.addEventListener('input', () => {
    selectedHintKey = null;
    renderHintResults();
    updateGoogleSearchButton();
    renderGame({ previewOnly: true });
  });
  elements.findHintsButton.addEventListener('click', findBoardHints);
  elements.hintsList.addEventListener('click', event => {
    const button = event.target.closest('[data-hint-key]');
    if (!button) return;
    const hint = hintResults.find(item => item.key === button.dataset.hintKey);
    selectHint(hint);
  });
  elements.googleSearchButton.addEventListener('click', () => {
    const word = elements.wordInput.value.trim();
    if (!word) return;
    window.open(`https://www.google.com/search?q=${encodeURIComponent(word)}`, '_blank', 'noopener,noreferrer');
  });
  elements.historySortButtons.forEach(button => button.addEventListener('click', () => {
    historySort = button.dataset.historySort === 'score' ? 'score' : 'turn';
    renderHistory();
    saveSession();
  }));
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
      selectedHintKey = null;
      renderHintResults();
      setDirection(button.dataset.direction);
      renderGame();
    });
  });

  elements.boardGrid.addEventListener('click', event => {
    const cell = event.target.closest('.cell');
    if (!cell || !state || state.finished || cell.disabled) return;
    selectedHintKey = null;
    renderHintResults();
    const nextCell = { x: Number(cell.dataset.x), y: Number(cell.dataset.y) };
    if (startCell && startCell.x === nextCell.x && startCell.y === nextCell.y) {
      setDirection(direction === 'horizontal' ? 'vertical' : 'horizontal');
    } else {
      startCell = nextCell;
    }
    focusWordInputFromTap();
    renderGame();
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
    elements.cancelFinishButton.classList.add('hidden');
    elements.finishGameButton.textContent = 'Завершить игру';
    elements.finishGameButton.classList.remove('is-armed');
    saveSession();
  });
  elements.closeResultsButton.addEventListener('click', closeResults);
  elements.playAgainButton.addEventListener('click', showSetup);
  elements.finishModal.addEventListener('keydown', handleResultsKeydown);

  buildAvatarOptions();
  changePlayerCount(0);
  updatePlayerNameFields();
  updateDimensionControls();
  updateFormulaPreview();
  updateGoogleSearchButton();
  observeBoardSize();
  window.addEventListener('pagehide', () => {
    pauseTurnTimer();
    saveSession();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      pauseTurnTimer();
      saveSession();
    }
    else if (state && !state.finished && !state.players[state.currentPlayerIndex]?.isBot
      && state.turnTimerMs && timerDeadline === null) beginTurnTimer(timerRemainingMs);
  });
  window.addEventListener('pageshow', () => {
    if (state && !state.finished && !state.players[state.currentPlayerIndex]?.isBot
      && state.turnTimerMs && timerDeadline === null && !document.hidden) beginTurnTimer(timerRemainingMs);
  });
  restoreSession();
})();
