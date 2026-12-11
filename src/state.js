/**
 * G1440: Cuckoo Aperture — Game State & Progression Manager
 * Manages level unlocking, completion records, star ratings, scores, and audio preferences.
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'g1440_cuckoo_aperture_save_v1';
  const TOTAL_LEVELS = 3;

  function createDefaultState() {
    return {
      unlockedLevel: 1,
      completed: { 1: false, 2: false, 3: false },
      bestScores: { 1: 0, 2: 0, 3: 0 },
      bestStars: { 1: 0, 2: 0, 3: 0 },
      bestLight: { 1: 0, 2: 0, 3: 0 },
      soundEnabled: true
    };
  }

  class GameStateManager {
    constructor() {
      this.data = this.load();
    }

    load() {
      const defaults = createDefaultState();
      try {
        const raw = global.localStorage.getItem(STORAGE_KEY);
        if (!raw) return defaults;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return defaults;

        const unlocked = Number.isInteger(parsed.unlockedLevel)
          ? Math.max(1, Math.min(TOTAL_LEVELS, parsed.unlockedLevel))
          : 1;

        return {
          unlockedLevel: unlocked,
          completed: {
            1: Boolean(parsed.completed && parsed.completed[1]),
            2: Boolean(parsed.completed && parsed.completed[2]),
            3: Boolean(parsed.completed && parsed.completed[3])
          },
          bestScores: {
            1: Number(parsed.bestScores && parsed.bestScores[1]) || 0,
            2: Number(parsed.bestScores && parsed.bestScores[2]) || 0,
            3: Number(parsed.bestScores && parsed.bestScores[3]) || 0
          },
          bestStars: {
            1: Number(parsed.bestStars && parsed.bestStars[1]) || 0,
            2: Number(parsed.bestStars && parsed.bestStars[2]) || 0,
            3: Number(parsed.bestStars && parsed.bestStars[3]) || 0
          },
          bestLight: {
            1: Number(parsed.bestLight && parsed.bestLight[1]) || 0,
            2: Number(parsed.bestLight && parsed.bestLight[2]) || 0,
            3: Number(parsed.bestLight && parsed.bestLight[3]) || 0
          },
          soundEnabled: parsed.soundEnabled !== undefined ? Boolean(parsed.soundEnabled) : true
        };
      } catch (err) {
        return defaults;
      }
    }

    save() {
      try {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
      } catch (err) {
        // Ignore storage quota / private mode errors gracefully
      }
    }

    isLevelUnlocked(levelId) {
      return Number.isInteger(levelId) && levelId >= 1 && levelId <= this.data.unlockedLevel;
    }

    isLevelCompleted(levelId) {
      return Boolean(this.data.completed[levelId]);
    }

    getContinueLevelId() {
      for (let id = 1; id <= TOTAL_LEVELS; id++) {
        if (this.isLevelUnlocked(id) && !this.isLevelCompleted(id)) {
          return id;
        }
      }
      return this.data.unlockedLevel;
    }

    computeStars(lightPct, peakPressure, resonantChimes) {
      let stars = 1;
      if (lightPct >= 22 && peakPressure <= 80) {
        stars = 2;
      }
      if (lightPct >= 38 && peakPressure <= 68 && resonantChimes >= 1) {
        stars = 3;
      }
      return stars;
    }

    recordCompletion(levelId, stats) {
      const stars = this.computeStars(stats.lightPct, stats.peakPressure, stats.resonantChimes);
      const wasAlreadyCompleted = this.isLevelCompleted(levelId);
      let newlyUnlockedLevel = null;

      this.data.completed[levelId] = true;
      if (stats.score > (this.data.bestScores[levelId] || 0)) {
        this.data.bestScores[levelId] = stats.score;
      }
      if (stars > (this.data.bestStars[levelId] || 0)) {
        this.data.bestStars[levelId] = stars;
      }
      if (stats.lightPct > (this.data.bestLight[levelId] || 0)) {
        this.data.bestLight[levelId] = stats.lightPct;
      }

      if (levelId < TOTAL_LEVELS && this.data.unlockedLevel < levelId + 1) {
        this.data.unlockedLevel = levelId + 1;
        newlyUnlockedLevel = levelId + 1;
      }

      this.save();
      return {
        stars,
        newlyUnlockedLevel,
        wasAlreadyCompleted
      };
    }

    setSoundEnabled(enabled) {
      this.data.soundEnabled = Boolean(enabled);
      this.save();
    }

    getSummary() {
      const clearedCount = [1, 2, 3].filter((id) => this.data.completed[id]).length;
      const totalStars = (this.data.bestStars[1] || 0) + (this.data.bestStars[2] || 0) + (this.data.bestStars[3] || 0);
      const totalScore = (this.data.bestScores[1] || 0) + (this.data.bestScores[2] || 0) + (this.data.bestScores[3] || 0);
      return {
        unlockedLevel: this.data.unlockedLevel,
        clearedCount,
        totalLevels: TOTAL_LEVELS,
        totalStars,
        maxStars: TOTAL_LEVELS * 3,
        totalScore
      };
    }

    resetAll() {
      const keepSound = this.data.soundEnabled;
      this.data = createDefaultState();
      this.data.soundEnabled = keepSound;
      this.save();
    }
  }

  global.G1440State = GameStateManager;
})(window);
