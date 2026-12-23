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
    if (!items.length) return null;
    const total = items.reduce((sum, item) => sum + item.weight, 0);
    if (!(total > 0) || !Number.isFinite(total)) {
      const index = Math.floor(Math.max(0, Math.min(1 - Number.EPSILON, Number(random()) || 0)) * items.length);
      return items[index] || null;
    }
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

    const recentWords = new Set(getRecentWords());
    const freshCandidates = candidates.filter(move => !recentWords.has(move.word));
    if (freshCandidates.length) candidates = freshCandidates;

    const grouped = new Map();
    for (const move of candidates) {
      const score = Math.max(0, Number(move.score) || 0);
      const group = grouped.get(move.word);
      if (!group) {
        grouped.set(move.word, { word: move.word, score, moves: [move] });
      } else if (score > group.score) {
        group.score = score;
        group.moves = [move];
      } else if (score === group.score) {
        group.moves.push(move);
      }
    }

    let weightedChoices;
    if (level === 'hard') {
      const sorted = [...grouped.values()].sort((a, b) => b.score - a.score);
      const cutoffScore = sorted[Math.min(29, sorted.length - 1)]?.score;
      weightedChoices = sorted.filter(item => item.score >= cutoffScore)
        .map(item => ({
          ...item,
          weight: 1
        }));
    } else if (level === 'medium') {
      weightedChoices = [...grouped.values()].map(item => ({
        ...item,
        weight: Math.pow(item.score, 1.20) * (0.7 + Number(random()) * 0.6)
      }));
    } else {
      const lowerScoringWords = [...grouped.values()]
        .sort((a, b) => a.score - b.score)
        .slice(0, Math.ceil(grouped.size * 0.5));
      const highestScore = lowerScoringWords.reduce((highest, item) => Math.max(highest, item.score), 0);
      weightedChoices = lowerScoringWords.map(item => ({
        ...item,
        weight: (highestScore + 1) / (item.score + 1) * (0.7 + Number(random()) * 0.6)
      }));
    }

    const choice = weightedPick(weightedChoices, random);
    if (!choice) return null;
    const selectedMove = choice.moves[Math.floor(Math.max(0, Math.min(1 - Number.EPSILON, Number(random()) || 0)) * choice.moves.length)];
    rememberWord(choice.word);
    return selectedMove;
  }

  global.WordGridBot = {
    PROFILES,
    profileFor,
    selectMove,
    THINK_DELAY_MS: 500,
    TYPE_INTERVAL_MS: 100
  };
})(window);
