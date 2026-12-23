(function (global) {
  'use strict';

  const RECENT_WORDS_KEY = 'pereplet.bot-recent-words.v1';
  const MAX_RECENT_WORDS = 40;
  const PROFILES = {
    easy: { name: 'ВАЛЛ-И', face: '⊂[ • ◡ • ]⊃', color: '#d8e6df', label: 'Глупый' },
    medium: { name: 'Робокоп', face: '【 ◉ _ ◉ 】', color: '#d5e0e8', label: 'Умный' },
    hard: { name: 'Терминатор', face: '┌[ ◣ _ ◢ ]┐', color: '#e1d8d0', label: 'Сверхразум' }
  };

  function profileFor(intellect) {
    return PROFILES[intellect] || PROFILES.easy;
  }

  function lengthWeight(length, intellect) {
  // Веса — это относительные коэффициенты: слово с весом 8 выбирается примерно вдвое чаще, чем слово с весом 4, 
  // если остальные условия одинаковы. Это не проценты. 
  // weightedPick складывает все веса и выбирает случайный билет внутри общей суммы.
  // 1 / (1 + Math.pow((length - 5) / 2.5, 2))
  // В формуле 5 - длина слова, на которой вес максимален; 
  // 2.5 - ширина распределения. Чем она больше, тем чаще будут встречаться более длинные и короткие отклонения
    if (intellect === 'easy') return 1 / (1 + Math.pow((length - 5) / 2.5, 2));
    if (intellect === 'medium') return 1 / (1 + Math.pow((length - 9.5) / 4, 2));
    if (length >= 25) return 250;
    return Math.pow(Math.max(2, length) / 25, 3);
  }

  function crossingWeight(intersections, intellect) {
    if (intellect === 'easy') {
      if (intersections === 1) return 4.5;
      if (intersections === 2) return 3.4;
      if (intersections === 0) return 1.2;
      if (intersections === 3) return 1.5;
      return 0.85 / Math.sqrt(intersections - 2);
    }
    if (intellect === 'medium') {
      if (intersections === 2) return 8;
      if (intersections === 3) return 3.5;
      if (intersections === 1) return 1.25;
      if (intersections === 4) return 0.8;
      if (intersections === 0) return 0.2;
      return 0.4 / Math.sqrt(intersections - 3);
    }
    return 1;
  }

  function getRecentWords() {
    try {
      const stored = JSON.parse(global.sessionStorage.getItem(RECENT_WORDS_KEY) || '[]');
      return Array.isArray(stored) ? stored.filter(word => typeof word === 'string') : [];
    } catch (error) {
      return [];
    }
  }

  function rememberWord(word) {
    try {
      const recent = getRecentWords().filter(item => item !== word);
      recent.push(word);
      global.sessionStorage.setItem(RECENT_WORDS_KEY, JSON.stringify(recent.slice(-MAX_RECENT_WORDS)));
    } catch (error) {
      // Bot choices remain random when session storage is unavailable.
    }
  }

  function weightedPick(items, random) {
    const total = items.reduce((sum, item) => sum + item.weight, 0);
    let ticket = Math.max(0, Math.min(1 - Number.EPSILON, Number(random()) || 0)) * total;
    for (const item of items) {
      ticket -= item.weight;
      if (ticket < 0) return item;
    }
    return items[items.length - 1] || null;
  }

  function selectMove(moves, intellect = 'easy', random = Math.random) {
    if (!Array.isArray(moves) || !moves.length) return null;
    const level = PROFILES[intellect] ? intellect : 'easy';
    let candidates = moves.filter(move => move && typeof move.word === 'string' && move.word.length);
    if (!candidates.length) return null;

    if (level === 'hard') {
      const maxIntersections = candidates.reduce((maximum, move) =>
        Math.max(maximum, Number(move.intersections) || 0), 0);
      candidates = candidates.filter(move => (Number(move.intersections) || 0) === maxIntersections);
    }

    const recentWords = new Set(getRecentWords());
    const freshCandidates = candidates.filter(move => !recentWords.has(move.word));
    if (freshCandidates.length) candidates = freshCandidates;

    const grouped = new Map();
    for (const move of candidates) {
      const weight = lengthWeight(Number(move.length) || move.word.length, level)
        * crossingWeight(Number(move.intersections) || 0, level);
      const group = grouped.get(move.word);
      if (!group) {
        grouped.set(move.word, { word: move.word, weight, moves: [move] });
      } else if (weight > group.weight) {
        group.weight = weight;
        group.moves = [move];
      } else if (weight === group.weight) {
        group.moves.push(move);
      }
    }

    let choice;
    if (level === 'hard') {
      const longestWords = [...grouped.values()]
        .sort((a, b) => b.word.length - a.word.length || a.word.localeCompare(b.word, 'ru'))
        .slice(0, 20);
      const randomIndex = Math.floor(Math.max(0, Math.min(1 - Number.EPSILON, Number(random()) || 0)) * longestWords.length);
      choice = longestWords[randomIndex] || null;
    } else if (level === 'medium') {
      const byIntersections = new Map();
      for (const item of grouped.values()) {
        const crossings = Number(item.moves[0].intersections) || 0;
        if (!byIntersections.has(crossings)) byIntersections.set(crossings, []);
        byIntersections.get(crossings).push(item);
      }
      const category = weightedPick([...byIntersections.entries()].map(([intersections, words]) => ({
        words,
        weight: crossingWeight(intersections, level)
      })), random);
      if (category) {
        choice = weightedPick(category.words.map(item => ({
          ...item,
          weight: lengthWeight(item.word.length, level)
        })), random);
      }
    } else {
      choice = weightedPick([...grouped.values()], random);
    }
    if (!choice) return null;
    const selectedMove = choice.moves[Math.floor(Math.max(0, Math.min(1 - Number.EPSILON, Number(random()) || 0)) * choice.moves.length)];
    rememberWord(choice.word);
    return selectedMove;
  }

  global.WordGridBot = {
    PROFILES,
    profileFor,
    selectMove,
    THINK_DELAY_MS: 3000,
    TYPE_INTERVAL_MS: 200
  };
})(window);
