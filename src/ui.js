/**
 * G1440: Cuckoo Aperture — UI Manager & Screen Router
 * Connects DOM screens, Level Selection, HUD, Modals, Keyboard Shortcuts, and Touch Controls.
 */
(function (global) {
  'use strict';

  class UIManager {
    constructor({ state, audio, levels, engine }) {
      this.state = state;
      this.audio = audio;
      this.levels = levels;
      this.engine = engine;

      this.currentScreen = 'menu';
      this.currentLevelId = 1;
      this.helpReturnScreen = 'menu';
      this.helpReturnPaused = false;
      this.toastTimer = null;
      this.resetConfirmTimer = null;
      this.resetArmed = false;

      this._cacheElements();
      this._bindNavigation();
      this._bindGameControls();
      this._bindModalActions();
      this._bindTouchControls();
      this._bindGlobalShortcuts();

      this.syncSoundUI();
      this.refreshMenuSummary();
      this.renderLevelSelect();
    }

    _cacheElements() {
      this.screens = {
        menu: document.getElementById('screen-menu'),
        intro: document.getElementById('screen-intro'),
        levels: document.getElementById('screen-levels'),
        help: document.getElementById('screen-help'),
        game: document.getElementById('screen-game')
      };

      this.overlays = {
        pause: document.getElementById('overlay-pause'),
        complete: document.getElementById('overlay-complete'),
        gameover: document.getElementById('overlay-gameover'),
        victory: document.getElementById('overlay-victory')
      };

      this.announcer = document.getElementById('sr-announcer');

      // Menu summary & actions
      this.summaryCleared = document.getElementById('summary-cleared');
      this.summaryStars = document.getElementById('summary-stars');
      this.summaryScore = document.getElementById('summary-score');
      this.btnPlayContinue = document.getElementById('btn-play-continue');
      this.btnPlayContinueLabel = document.getElementById('btn-play-continue-label');
      this.btnMenuSound = document.getElementById('btn-menu-sound');
      this.menuSoundLabel = document.getElementById('menu-sound-label');
      this.btnResetProgress = document.getElementById('btn-reset-progress');

      // Levels grid
      this.levelsGrid = document.getElementById('levels-grid');
      this.levelsProgressChip = document.getElementById('levels-progress-chip');

      // Help back
      this.btnHelpBack = document.getElementById('btn-help-back');

      // HUD
      this.hudLevelBadge = document.getElementById('hud-level-badge');
      this.hudLevelName = document.getElementById('hud-level-name');
      this.hudObjectiveText = document.getElementById('hud-objective-text');
      this.hudLightVal = document.getElementById('hud-light-val');
      this.hudLightFill = document.getElementById('hud-light-fill');
      this.hudLightBarWrap = document.getElementById('hud-light-bar-wrap');
      this.gaugeLightCard = document.getElementById('gauge-light-card');
      this.hudPressureVal = document.getElementById('hud-pressure-val');
      this.hudPressureFill = document.getElementById('hud-pressure-fill');
      this.hudPressureBarWrap = document.getElementById('hud-pressure-bar-wrap');
      this.gaugePressureCard = document.getElementById('gauge-pressure-card');
      this.hudChimePill = document.getElementById('hud-chime-pill');
      this.hudChimeState = document.getElementById('hud-chime-state');
      this.hudScoreVal = document.getElementById('hud-score-val');
      this.hudToast = document.getElementById('hud-toast');
      this.btnHudSound = document.getElementById('btn-hud-sound');
    }

    announce(text) {
      if (this.announcer) {
        this.announcer.textContent = text;
      }
    }

    showScreen(name) {
      this.hideAllOverlays();
      Object.entries(this.screens).forEach(([key, el]) => {
        if (!el) return;
        const active = key === name;
        el.hidden = !active;
        el.classList.toggle('screen--active', active);
      });
      this.currentScreen = name;

      if (name === 'menu') {
        this.refreshMenuSummary();
      } else if (name === 'levels') {
        this.renderLevelSelect();
      }
    }

    hideAllOverlays() {
      Object.values(this.overlays).forEach((el) => {
        if (el) el.hidden = true;
      });
    }

    showOverlay(name) {
      this.hideAllOverlays();
      const target = this.overlays[name];
      if (!target) return;
      target.hidden = false;
      const primaryBtn = target.querySelector('.btn--primary') || target.querySelector('button');
      if (primaryBtn) {
        global.requestAnimationFrame(() => primaryBtn.focus());
      }
    }

    _bindNavigation() {
      document.querySelectorAll('[data-nav]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.audio.playUiClick();
          const dest = btn.getAttribute('data-nav');
          if (dest === 'help') {
            this.openHelpFrom(this.currentScreen, false);
          } else {
            this.showScreen(dest);
          }
        });
      });

      this.btnPlayContinue.addEventListener('click', () => {
        this.audio.ensureContext();
        this.audio.playUiClick();
        const targetId = this.state.getContinueLevelId();
        this.launchLevel(targetId);
      });

      document.getElementById('btn-nav-levels').addEventListener('click', () => {
        this.audio.playUiClick();
        this.showScreen('levels');
      });

      document.getElementById('btn-nav-intro').addEventListener('click', () => {
        this.audio.playUiClick();
        this.showScreen('intro');
      });

      document.getElementById('btn-nav-help').addEventListener('click', () => {
        this.audio.playUiClick();
        this.openHelpFrom('menu', false);
      });

      this.btnHelpBack.addEventListener('click', () => {
        this.audio.playUiClick();
        if (this.helpReturnScreen === 'game') {
          this.showScreen('game');
          if (this.helpReturnPaused) {
            this.showOverlay('pause');
          }
        } else {
          this.showScreen(this.helpReturnScreen);
        }
      });

      const toggleAudio = () => {
        const next = !this.state.data.soundEnabled;
        this.state.setSoundEnabled(next);
        this.audio.setEnabled(next);
        if (next) this.audio.playUiClick();
        this.syncSoundUI();
      };

      this.btnMenuSound.addEventListener('click', toggleAudio);
      this.btnHudSound.addEventListener('click', toggleAudio);

      this.btnResetProgress.addEventListener('click', () => {
        this.audio.playUiClick();
        if (!this.resetArmed) {
          this.resetArmed = true;
          this.btnResetProgress.querySelector('span:last-child').textContent = 'Confirm Reset?';
          clearTimeout(this.resetConfirmTimer);
          this.resetConfirmTimer = setTimeout(() => {
            this.resetArmed = false;
            this.btnResetProgress.querySelector('span:last-child').textContent = 'Reset Progress';
          }, 3500);
          return;
        }
        clearTimeout(this.resetConfirmTimer);
        this.resetArmed = false;
        this.btnResetProgress.querySelector('span:last-child').textContent = 'Reset Progress';
        this.state.resetAll();
        this.refreshMenuSummary();
        this.renderLevelSelect();
        this.announce('All progress has been reset.');
      });
    }

    openHelpFrom(fromScreen, fromPaused) {
      this.helpReturnScreen = fromScreen || 'menu';
      this.helpReturnPaused = Boolean(fromPaused);
      this.showScreen('help');
    }

    _bindGameControls() {
      document.getElementById('btn-hud-pause').addEventListener('click', () => {
        this.audio.playUiClick();
        this.pauseGame();
      });

      document.getElementById('btn-hud-restart').addEventListener('click', () => {
        this.audio.playUiClick();
        this.restartCurrentLevel();
      });

      document.getElementById('btn-hud-help').addEventListener('click', () => {
        this.audio.playUiClick();
        if (!this.engine.paused && !this.engine.ended) {
          this.engine.pause();
        }
        this.openHelpFrom('game', true);
      });
    }

    _bindModalActions() {
      // Pause overlay
      document.getElementById('btn-pause-resume').addEventListener('click', () => {
        this.audio.playUiClick();
        this.resumeGame();
      });
      document.getElementById('btn-pause-restart').addEventListener('click', () => {
        this.audio.playUiClick();
        this.restartCurrentLevel();
      });
      document.getElementById('btn-pause-help').addEventListener('click', () => {
        this.audio.playUiClick();
        this.openHelpFrom('game', true);
      });
      document.getElementById('btn-pause-levels').addEventListener('click', () => {
        this.audio.playUiClick();
        this.engine.stop();
        this.showScreen('levels');
      });
      document.getElementById('btn-pause-menu').addEventListener('click', () => {
        this.audio.playUiClick();
        this.engine.stop();
        this.showScreen('menu');
      });

      // Level complete overlay
      document.getElementById('btn-complete-next').addEventListener('click', () => {
        this.audio.playUiClick();
        const nextId = this.currentLevelId + 1;
        if (this.state.isLevelUnlocked(nextId)) {
          this.launchLevel(nextId);
        }
      });
      document.getElementById('btn-complete-replay').addEventListener('click', () => {
        this.audio.playUiClick();
        this.restartCurrentLevel();
      });
      document.getElementById('btn-complete-levels').addEventListener('click', () => {
        this.audio.playUiClick();
        this.engine.stop();
        this.showScreen('levels');
      });
      document.getElementById('btn-complete-menu').addEventListener('click', () => {
        this.audio.playUiClick();
        this.engine.stop();
        this.showScreen('menu');
      });

      // Game Over overlay
      document.getElementById('btn-gameover-retry').addEventListener('click', () => {
        this.audio.playUiClick();
        this.restartCurrentLevel();
      });
      document.getElementById('btn-gameover-levels').addEventListener('click', () => {
        this.audio.playUiClick();
        this.engine.stop();
        this.showScreen('levels');
      });
      document.getElementById('btn-gameover-menu').addEventListener('click', () => {
        this.audio.playUiClick();
        this.engine.stop();
        this.showScreen('menu');
      });

      // Final Victory overlay
      document.getElementById('btn-victory-replay-l3').addEventListener('click', () => {
        this.audio.playUiClick();
        this.launchLevel(3);
      });
      document.getElementById('btn-victory-levels').addEventListener('click', () => {
        this.audio.playUiClick();
        this.engine.stop();
        this.showScreen('levels');
      });
      document.getElementById('btn-victory-menu').addEventListener('click', () => {
        this.audio.playUiClick();
        this.engine.stop();
        this.showScreen('menu');
      });
    }

    _bindTouchControls() {
      const bindHold = (id, action, oneShot = false) => {
        const el = document.getElementById(id);
        if (!el) return;

        const press = (e) => {
          e.preventDefault();
          this.audio.ensureContext();
          el.classList.add('is-pressed');
          this.engine.setVirtualInput(action, true);
        };

        const release = (e) => {
          e.preventDefault();
          el.classList.remove('is-pressed');
          if (!oneShot) {
            this.engine.setVirtualInput(action, false);
          }
        };

        el.addEventListener('pointerdown', press);
        el.addEventListener('pointerup', release);
        el.addEventListener('pointercancel', release);
        el.addEventListener('pointerleave', release);
      };

      bindHold('touch-left', 'left');
      bindHold('touch-right', 'right');
      bindHold('touch-down', 'down');
      bindHold('touch-jump', 'jump');
      bindHold('touch-focus', 'focus');
      bindHold('touch-vent', 'vent', true);
    }

    _bindGlobalShortcuts() {
      global.addEventListener('keydown', (e) => {
        if (this.currentScreen !== 'game') return;

        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          if (!this.overlays.pause.hidden) {
            this.resumeGame();
          } else if (
            this.overlays.complete.hidden &&
            this.overlays.gameover.hidden &&
            this.overlays.victory.hidden
          ) {
            this.pauseGame();
          }
        } else if (e.code === 'KeyR') {
          if (this.overlays.complete.hidden && this.overlays.victory.hidden) {
            e.preventDefault();
            this.restartCurrentLevel();
          }
        }
      });

      global.addEventListener('blur', () => {
        if (
          this.currentScreen === 'game' &&
          this.engine.running &&
          !this.engine.paused &&
          !this.engine.ended
        ) {
          this.pauseGame();
        }
      });
    }

    syncSoundUI() {
      const on = this.state.data.soundEnabled;
      this.audio.setEnabled(on);
      this.btnMenuSound.setAttribute('aria-pressed', String(!on));
      this.menuSoundLabel.textContent = on ? 'Audio: On' : 'Audio: Muted';
      this.btnMenuSound.querySelector('span[aria-hidden="true"]').textContent = on ? '🔊' : '🔇';
      this.btnHudSound.textContent = on ? '🔊' : '🔇';
      this.btnHudSound.setAttribute('aria-label', on ? 'Mute Audio' : 'Unmute Audio');
    }

    refreshMenuSummary() {
      const summary = this.state.getSummary();
      this.summaryCleared.textContent = `${summary.clearedCount} / ${summary.totalLevels}`;
      this.summaryStars.textContent = `${summary.totalStars} / ${summary.maxStars}`;
      this.summaryScore.textContent = String(summary.totalScore);

      const continueId = this.state.getContinueLevelId();
      if (summary.clearedCount === 0) {
        this.btnPlayContinueLabel.textContent = 'Begin Apprenticeship (Level 1)';
      } else if (summary.clearedCount < summary.totalLevels) {
        const lvl = this.levels.getById(continueId);
        this.btnPlayContinueLabel.textContent = `Continue: Level ${continueId} — ${lvl.name}`;
      } else {
        this.btnPlayContinueLabel.textContent = 'Replay Grand Belfry (Level 3)';
      }
    }

    renderLevelSelect() {
      const allLevels = this.levels.getAll();
      const summary = this.state.getSummary();
      this.levelsProgressChip.textContent = `Unlocked: ${summary.unlockedLevel} / ${summary.totalLevels}`;
      this.levelsGrid.innerHTML = '';

      allLevels.forEach((lvl) => {
        const unlocked = this.state.isLevelUnlocked(lvl.id);
        const completed = this.state.isLevelCompleted(lvl.id);
        const stars = this.state.data.bestStars[lvl.id] || 0;
        const bestScore = this.state.data.bestScores[lvl.id] || 0;

        const card = document.createElement('article');
        card.setAttribute('role', 'listitem');
        card.className = [
          'level-card',
          unlocked ? 'level-card--unlocked' : 'level-card--locked',
          completed ? 'level-card--completed' : ''
        ]
          .filter(Boolean)
          .join(' ');

        const statusClass = completed
          ? 'status-pill--done'
          : unlocked
            ? 'status-pill--ready'
            : 'status-pill--locked';
        const statusText = completed ? '✓ Completed' : unlocked ? 'Unlocked' : '🔒 Locked';

        const starsMarkup = [1, 2, 3]
          .map((n) => `<span class="${n <= stars ? '' : 'dim'}">★</span>`)
          .join('');

        card.innerHTML = `
          <div>
            <div class="level-card__top">
              <span class="level-card__num">Level ${lvl.id} • ${lvl.difficulty}</span>
              <span class="status-pill ${statusClass}">${statusText}</span>
            </div>
            <h3 class="level-card__title">${lvl.name}</h3>
            <p class="level-card__desc">${lvl.description}</p>
          </div>
          <div>
            <div class="level-card__meta">
              <span class="level-tag">${lvl.tag}</span>
              <span class="level-tag">☀ ${lvl.lightDuration}s Light</span>
            </div>
            <div class="level-card__stats">
              <span class="level-stars" aria-label="${stars} out of 3 stars">${starsMarkup}</span>
              <span>Best: <strong>${bestScore}</strong></span>
            </div>
          </div>
        `;

        const actionBtn = document.createElement('button');
        actionBtn.type = 'button';
        actionBtn.className = unlocked ? 'btn btn--primary' : 'btn btn--secondary';
        actionBtn.disabled = !unlocked;
        actionBtn.textContent = unlocked
          ? completed
            ? `↺ Replay Level ${lvl.id}`
            : `▶ Play Level ${lvl.id}`
          : `🔒 Clear Level ${lvl.id - 1} to Unlock`;

        if (unlocked) {
          actionBtn.addEventListener('click', () => {
            this.audio.ensureContext();
            this.audio.playUiClick();
            this.launchLevel(lvl.id);
          });
        }

        card.appendChild(actionBtn);
        this.levelsGrid.appendChild(card);
      });
    }

    launchLevel(levelId) {
      if (!this.state.isLevelUnlocked(levelId)) {
        this.announce(`Level ${levelId} is currently locked.`);
        return;
      }
      const config = this.levels.getById(levelId);
      if (!config) return;

      this.currentLevelId = levelId;
      this.showScreen('game');
      this.hideAllOverlays();
      this.hudToast.hidden = true;
      this.engine.startLevel(config);
      this.announce(`Started Level ${config.id}: ${config.name}`);
    }

    restartCurrentLevel() {
      this.launchLevel(this.currentLevelId);
    }

    pauseGame() {
      if (!this.engine.running || this.engine.paused || this.engine.ended) return;
      this.engine.pause();
      const lvl = this.levels.getById(this.currentLevelId);
      document.getElementById('pause-level-info').textContent = `Level ${lvl.id} — ${lvl.name}`;
      this.showOverlay('pause');
    }

    resumeGame() {
      this.hideAllOverlays();
      this.engine.resume();
    }

    updateHud(hud) {
      this.hudLevelBadge.textContent = `LVL ${hud.levelId}`;
      this.hudLevelName.textContent = hud.levelName;
      this.hudObjectiveText.textContent = `Silhouettes: ${hud.capturedCount} / ${hud.totalNodes}`;

      this.hudLightVal.textContent = `${hud.lightPct}%`;
      this.hudLightFill.style.width = `${hud.lightPct}%`;
      this.hudLightBarWrap.setAttribute('aria-valuenow', String(hud.lightPct));
      this.gaugeLightCard.classList.toggle('gauge-card--danger', hud.lightPct <= 25);

      this.hudPressureVal.textContent = `${hud.pressure}%`;
      this.hudPressureFill.style.width = `${hud.pressure}%`;
      this.hudPressureBarWrap.setAttribute('aria-valuenow', String(hud.pressure));
      this.gaugePressureCard.classList.toggle('gauge-card--danger', hud.pressure >= 75);

      this.hudChimePill.classList.toggle('chime-pill--active', hud.chimeBeatActive);
      this.hudChimeState.textContent = hud.chimeBeatActive ? 'CHIME!' : 'Swing';

      this.hudScoreVal.textContent = String(hud.score);
    }

    showToast(message, tone = 'info', durationMs = 2200) {
      clearTimeout(this.toastTimer);
      this.hudToast.textContent = message;
      this.hudToast.className = 'hud-toast';
      if (tone === 'success') this.hudToast.classList.add('hud-toast--success');
      if (tone === 'danger') this.hudToast.classList.add('hud-toast--danger');
      this.hudToast.hidden = false;

      this.toastTimer = setTimeout(() => {
        this.hudToast.hidden = true;
      }, durationMs);
    }

    handleWin(result) {
      const outcome = this.state.recordCompletion(result.levelId, result);
      this.refreshMenuSummary();
      this.renderLevelSelect();

      if (result.levelId === 3) {
        const summary = this.state.getSummary();
        this._paintStars('victory-stars', outcome.stars);
        document.getElementById('victory-stage-score').textContent = String(result.score);
        document.getElementById('victory-total-score').textContent = String(summary.totalScore);
        document.getElementById('victory-total-stars').textContent = `${summary.totalStars} / ${summary.maxStars}`;
        document.getElementById('victory-chimes').textContent = String(result.resonantChimes);
        this.showOverlay('victory');
        this.announce('Congratulations! You mastered all three levels of Cuckoo Aperture!');
        return;
      }

      this._paintStars('complete-stars', outcome.stars);
      document.getElementById('complete-subtitle').textContent =
        `Level ${result.levelId} completed with ${result.lightPct}% skylight remaining.`;
      document.getElementById('complete-score').textContent = String(result.score);
      document.getElementById('complete-light').textContent = `${result.lightPct}%`;
      document.getElementById('complete-pressure').textContent = `${result.peakPressure}%`;
      document.getElementById('complete-chimes').textContent = String(result.resonantChimes);

      const unlockBanner = document.getElementById('complete-unlock-banner');
      if (outcome.newlyUnlockedLevel) {
        const nextLvl = this.levels.getById(outcome.newlyUnlockedLevel);
        document.getElementById('complete-unlock-text').textContent =
          `Level ${nextLvl.id} Unlocked: ${nextLvl.name}!`;
        unlockBanner.hidden = false;
      } else {
        unlockBanner.hidden = true;
      }

      const nextBtn = document.getElementById('btn-complete-next');
      nextBtn.textContent = `Continue to Level ${result.levelId + 1} →`;
      this.showOverlay('complete');
      this.announce(`Level ${result.levelId} complete! Score ${result.score}.`);
    }

    handleLose(info) {
      const isPressure = info.reason === 'pressure';
      document.getElementById('gameover-reason-tag').textContent = isPressure
        ? 'Central Boiler Trip'
        : 'Attic Skylight Extinguished';
      document.getElementById('gameover-title').textContent = isPressure
        ? 'Pressure Redline Exceeded!'
        : 'The Skylight Faded!';
      document.getElementById('gameover-desc').textContent = isPressure
        ? 'The central pressure gauge reached 100%. Strike Chime Bells (Q) and release irises in the emerald-gold zone to vent pressure.'
        : 'Darkness overtook the attic before all silhouettes were locked. Chain Resonant Chimes to restore skylight!';

      document.getElementById('gameover-captured').textContent = `${info.capturedCount} / ${info.totalNodes}`;
      document.getElementById('gameover-light').textContent = `${info.lightPct}%`;
      document.getElementById('gameover-pressure').textContent = `${info.pressure}%`;

      this.showOverlay('gameover');
      this.announce(`Game over: ${isPressure ? 'Pressure redline exceeded' : 'Light faded'}.`);
    }

    _paintStars(containerId, earned) {
      const stars = document.querySelectorAll(`#${containerId} .star`);
      stars.forEach((el, idx) => {
        el.classList.toggle('is-earned', idx < earned);
      });
    }
  }

  global.G1440UI = UIManager;
})(window);
