/**
 * G1440: Cuckoo Aperture — Application Bootstrap
 */
(function (global) {
  'use strict';

  document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('game-canvas');
    if (!canvas) return;

    const audio = new global.G1440Audio();
    const state = new global.G1440State();
    const levels = global.G1440Levels;

    let ui = null;
    const engine = new global.G1440Engine(canvas, audio, {
      onHudUpdate: (hud) => {
        if (ui) ui.updateHud(hud);
      },
      onToast: (msg, tone, durationMs) => {
        if (ui) ui.showToast(msg, tone, durationMs);
      },
      onWin: (result) => {
        if (ui) ui.handleWin(result);
      },
      onLose: (info) => {
        if (ui) ui.handleLose(info);
      }
    });

    ui = new global.G1440UI({
      state,
      audio,
      levels,
      engine
    });

    // Expose safe read-only debug handle on window for verification
    global.__G1440__ = {
      state,
      levels,
      engine,
      ui
    };
  });
})(window);
