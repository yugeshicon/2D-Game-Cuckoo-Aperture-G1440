/**
 * G1440: Cuckoo Aperture — 2D Canvas Platformer & Iris-Focus Engine
 * Logical Coordinate System: 960 x 540
 */
(function (global) {
  'use strict';

  const STAGE_W = 960;
  const STAGE_H = 540;
  const GRAVITY = 1280;
  const MOVE_ACCEL = 2250;
  const MAX_SPEED = 278;
  const JUMP_VEL = -548;
  const COYOTE_TIME = 0.11;
  const JUMP_BUFFER = 0.12;

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  class CuckooApertureEngine {
    constructor(canvas, audio, callbacks) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.audio = audio;
      this.callbacks = callbacks || {};

      this.level = null;
      this.running = false;
      this.paused = false;
      this.ended = false;
      this.rafId = null;
      this.lastFrameTime = 0;

      // Simulation timers & state
      this.elapsed = 0;
      this.lightRemaining = 90;
      this.pressure = 0;
      this.peakPressure = 0;
      this.score = 0;
      this.resonantChimes = 0;
      this.chimeBeatActive = false;
      this.lastPendulumHalf = -1;
      this.shakeTimer = 0;
      this.shakeIntensity = 0;
      this.winDelayTimer = -1;

      // Entities
      this.player = null;
      this.movingPlatforms = [];
      this.nodes = [];
      this.bells = [];
      this.weights = [];
      this.particles = [];
      this.dustMotes = [];
      this.activeNode = null;
      this.nearestNode = null;

      // Input state
      this.keys = {
        left: false,
        right: false,
        up: false,
        down: false,
        focus: false
      };
      this.pointerFocus = false;
      this.prevFocusHeld = false;
      this.jumpBufferTimer = 0;

      // Bound handlers for clean lifecycle
      this._boundLoop = this._loop.bind(this);
      this._boundKeyDown = this._onKeyDown.bind(this);
      this._boundKeyUp = this._onKeyUp.bind(this);
      this._boundPointerDown = this._onPointerDown.bind(this);
      this._boundPointerUp = this._onPointerUp.bind(this);

      this._initDustMotes();
      this._attachListeners();
    }

    _initDustMotes() {
      this.dustMotes = [];
      for (let i = 0; i < 28; i++) {
        this.dustMotes.push({
          x: Math.random() * STAGE_W,
          y: Math.random() * (STAGE_H - 60),
          r: 1 + Math.random() * 2.1,
          vx: -8 + Math.random() * 16,
          vy: -6 + Math.random() * 12,
          alpha: 0.18 + Math.random() * 0.35
        });
      }
    }

    _attachListeners() {
      global.addEventListener('keydown', this._boundKeyDown);
      global.addEventListener('keyup', this._boundKeyUp);
      this.canvas.addEventListener('pointerdown', this._boundPointerDown);
      global.addEventListener('pointerup', this._boundPointerUp);
      global.addEventListener('pointercancel', this._boundPointerUp);
    }

    destroy() {
      this.stop();
      global.removeEventListener('keydown', this._boundKeyDown);
      global.removeEventListener('keyup', this._boundKeyUp);
      this.canvas.removeEventListener('pointerdown', this._boundPointerDown);
      global.removeEventListener('pointerup', this._boundPointerUp);
      global.removeEventListener('pointercancel', this._boundPointerUp);
    }

    clearInputs() {
      this.keys.left = false;
      this.keys.right = false;
      this.keys.up = false;
      this.keys.down = false;
      this.keys.focus = false;
      this.pointerFocus = false;
      this.prevFocusHeld = false;
      this.jumpBufferTimer = 0;
    }

    setVirtualInput(action, pressed) {
      if (!this.running || this.paused || this.ended) return;
      if (action === 'left') this.keys.left = pressed;
      if (action === 'right') this.keys.right = pressed;
      if (action === 'down') {
        this.keys.down = pressed;
        if (pressed && this.player && this.player.grounded) {
          this.player.dropThroughTimer = 0.22;
        }
      }
      if (action === 'jump') {
        if (pressed && !this.keys.up) {
          this.jumpBufferTimer = JUMP_BUFFER;
        }
        this.keys.up = pressed;
      }
      if (action === 'focus') {
        this.keys.focus = pressed;
      }
      if (action === 'vent' && pressed) {
        this._tryVentNearestBell();
      }
    }

    _onKeyDown(e) {
      if (!this.running || this.paused || this.ended) return;
      const code = e.code;

      if (code === 'ArrowLeft' || code === 'KeyA') {
        this.keys.left = true;
      } else if (code === 'ArrowRight' || code === 'KeyD') {
        this.keys.right = true;
      } else if (code === 'ArrowUp' || code === 'KeyW' || code === 'Space') {
        e.preventDefault();
        if (!this.keys.up) {
          this.jumpBufferTimer = JUMP_BUFFER;
        }
        this.keys.up = true;
      } else if (code === 'ArrowDown' || code === 'KeyS') {
        e.preventDefault();
        this.keys.down = true;
        if (this.player && this.player.grounded) {
          this.player.dropThroughTimer = 0.22;
        }
      } else if (code === 'KeyE' || code === 'KeyF') {
        e.preventDefault();
        this.keys.focus = true;
      } else if (code === 'KeyQ' || code === 'KeyV') {
        e.preventDefault();
        this._tryVentNearestBell();
      }
    }

    _onKeyUp(e) {
      const code = e.code;
      if (code === 'ArrowLeft' || code === 'KeyA') {
        this.keys.left = false;
      } else if (code === 'ArrowRight' || code === 'KeyD') {
        this.keys.right = false;
      } else if (code === 'ArrowUp' || code === 'KeyW' || code === 'Space') {
        this.keys.up = false;
      } else if (code === 'ArrowDown' || code === 'KeyS') {
        this.keys.down = false;
      } else if (code === 'KeyE' || code === 'KeyF') {
        this.keys.focus = false;
      }
    }

    _onPointerDown(e) {
      if (!this.running || this.paused || this.ended) return;
      if (e.button !== undefined && e.button !== 0) return;
      this.audio.ensureContext();
      this.pointerFocus = true;
    }

    _onPointerUp() {
      this.pointerFocus = false;
    }

    startLevel(levelConfig) {
      this.stop();
      this.level = levelConfig;
      this.running = true;
      this.paused = false;
      this.ended = false;
      this.clearInputs();

      this.elapsed = 0;
      this.lightRemaining = levelConfig.lightDuration;
      this.pressure = 0;
      this.peakPressure = 0;
      this.score = 0;
      this.resonantChimes = 0;
      this.chimeBeatActive = false;
      this.lastPendulumHalf = -1;
      this.shakeTimer = 0;
      this.shakeIntensity = 0;
      this.winDelayTimer = -1;
      this.particles = [];
      this.activeNode = null;
      this.nearestNode = null;

      this.player = {
        x: levelConfig.spawn.x,
        y: levelConfig.spawn.y,
        w: 26,
        h: 38,
        vx: 0,
        vy: 0,
        facing: 1,
        grounded: false,
        coyoteTimer: 0,
        dropThroughTimer: 0,
        invulnTimer: 0,
        walkPhase: 0,
        ridingPlatform: null
      };

      this.movingPlatforms = levelConfig.movingPlatforms.map((mp) => ({
        ...mp,
        x: mp.centerX - mp.w / 2,
        prevX: mp.centerX - mp.w / 2,
        dx: 0
      }));

      this.nodes = levelConfig.nodes.map((n) => ({
        ...n,
        lensX: n.x,
        lensY: n.y - 46,
        aperture: clamp(n.targetAperture + 0.32, 0.14, 0.84),
        sweepDir: -1,
        captured: false,
        captureAnim: 0,
        resonant: false
      }));

      this.bells = levelConfig.bells.map((b) => ({
        ...b,
        cooldown: 0,
        swingAngle: 0,
        swingVel: 0
      }));

      this.weights = levelConfig.cuckooWeights.map((w) => ({
        ...w,
        curX: w.kind === 'drop' ? w.x - w.w / 2 : w.anchorX,
        curY: w.kind === 'drop' ? w.topY : w.anchorY + w.length,
        warning: false,
        warnedThisCycle: false,
        lastCycleIndex: -1
      }));

      this._emitHudUpdate();
      if (levelConfig.tutorialHints && levelConfig.tutorialHints.length > 0) {
        this._toast(levelConfig.tutorialHints[0], 'info', 4200);
      }

      this.lastFrameTime = performance.now();
      this.rafId = global.requestAnimationFrame(this._boundLoop);
    }

    pause() {
      if (!this.running || this.paused || this.ended) return;
      this.paused = true;
      this.clearInputs();
      if (this.rafId) {
        global.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    resume() {
      if (!this.running || !this.paused || this.ended) return;
      this.paused = false;
      this.clearInputs();
      this.lastFrameTime = performance.now();
      this.rafId = global.requestAnimationFrame(this._boundLoop);
    }

    stop() {
      this.running = false;
      this.paused = false;
      if (this.rafId) {
        global.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.clearInputs();
    }

    _loop(now) {
      if (!this.running || this.paused) return;
      const rawDt = (now - this.lastFrameTime) / 1000;
      this.lastFrameTime = now;
      const dt = Math.min(0.033, Math.max(0.001, rawDt));

      this._update(dt);
      this._render();

      if (this.running && !this.paused) {
        this.rafId = global.requestAnimationFrame(this._boundLoop);
      }
    }

    _update(dt) {
      if (this.ended) {
        this._updateParticles(dt);
        if (this.winDelayTimer > 0) {
          this.winDelayTimer -= dt;
          if (this.winDelayTimer <= 0) {
            this.winDelayTimer = -1;
            this._finalizeWin();
          }
        }
        return;
      }

      this.elapsed += dt;

      // 1. Update Master Pendulum & Chime Beat
      const period = this.level.pendulumPeriod;
      const halfPeriod = period / 2;
      const phase = ((this.elapsed % period) / period) * Math.PI * 2;
      const swingSin = Math.sin(phase);
      const currentHalf = Math.floor(this.elapsed / halfPeriod);
      const timeInHalf = this.elapsed - currentHalf * halfPeriod;
      const distToBeat = Math.min(timeInHalf, halfPeriod - timeInHalf);
      this.chimeBeatActive = distToBeat <= this.level.chimeWindow * 0.5;

      // Trigger tick/chime when crossing nadir (cos crosses peak / sin crosses 0)
      const beatIndex = Math.floor((this.elapsed + 0.01) / halfPeriod);
      if (beatIndex !== this.lastPendulumHalf) {
        this.lastPendulumHalf = beatIndex;
        this.audio.playTick(true);
      }
      this.pendulumAngle = swingSin * 0.44;

      // 2. Update Light Fade & Passive Pressure Cooling
      this.lightRemaining = Math.max(0, this.lightRemaining - dt);
      if (this.shakeTimer > 0) {
        this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      }

      // 3. Update Moving Pendulum Platforms
      for (const mp of this.movingPlatforms) {
        mp.prevX = mp.x;
        const offset = Math.sin((this.elapsed * Math.PI * 2) / mp.period + (mp.phase || 0)) * mp.ampX;
        mp.x = mp.centerX - mp.w / 2 + offset;
        mp.dx = mp.x - mp.prevX;
      }

      // 4. Update Bells
      for (const bell of this.bells) {
        if (bell.cooldown > 0) bell.cooldown = Math.max(0, bell.cooldown - dt);
        // Damped bell swing
        const springAcc = -28 * bell.swingAngle - 3.2 * bell.swingVel;
        bell.swingVel += springAcc * dt;
        bell.swingAngle += bell.swingVel * dt;
      }

      // 5. Update Unsynchronized Cuckoo Weights
      this._updateWeights(dt);

      // 6. Update Player Movement & Platform Collisions
      this._updatePlayer(dt);

      // 7. Update Iris-Focus Interaction & Pressure
      this._updateApertureInteraction(dt);

      // 8. Check Weight & Bell Collisions
      this._checkBellBump();
      this._checkWeightCollisions();

      // 9. Update Particles & Dust
      this._updateParticles(dt);
      this._updateDustMotes(dt);

      // 10. Check End Conditions
      if (this.pressure >= 100) {
        this.pressure = 100;
        this.peakPressure = 100;
        this._triggerLose('pressure');
        return;
      }
      if (this.lightRemaining <= 0) {
        this.lightRemaining = 0;
        this._triggerLose('light');
        return;
      }

      this._emitHudUpdate();
    }

    _updateWeights(dt) {
      for (const w of this.weights) {
        if (w.kind === 'drop') {
          const cycleTime = (this.elapsed + w.phase) % w.period;
          const u = cycleTime / w.period;
          const cycleIndex = Math.floor((this.elapsed + w.phase) / w.period);
          if (cycleIndex !== w.lastCycleIndex) {
            w.lastCycleIndex = cycleIndex;
            w.warnedThisCycle = false;
          }

          w.warning = u >= 0.40 && u < 0.54;
          if (w.warning && !w.warnedThisCycle) {
            w.warnedThisCycle = true;
            this.audio.playCuckooWarn();
          }

          let normY = 0;
          if (u < 0.54) {
            normY = 0;
          } else if (u < 0.68) {
            const p = (u - 0.54) / 0.14;
            normY = p * p; // accelerating drop
          } else if (u < 0.86) {
            normY = 1;
          } else {
            const p = (u - 0.86) / 0.14;
            normY = 1 - p;
          }

          w.curX = w.x - w.w / 2;
          w.curY = w.topY + (w.bottomY - w.topY) * normY;
        } else if (w.kind === 'swing') {
          const ang = Math.sin((this.elapsed * Math.PI * 2) / w.period + (w.phase || 0)) * w.maxAngle;
          w.curAngle = ang;
          w.curX = w.anchorX + Math.sin(ang) * w.length;
          w.curY = w.anchorY + Math.cos(ang) * w.length;
        }
      }
    }

    _updatePlayer(dt) {
      const p = this.player;
      if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      if (p.dropThroughTimer > 0) p.dropThroughTimer = Math.max(0, p.dropThroughTimer - dt);
      if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

      // Carry player on moving pendulum platform
      if (p.grounded && p.ridingPlatform) {
        p.x += p.ridingPlatform.dx;
      }

      // Horizontal input (slow slightly while focusing to feel grounded)
      const moveDir = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
      const speedCap = this.activeNode ? MAX_SPEED * 0.45 : MAX_SPEED;
      if (moveDir !== 0) {
        p.facing = moveDir;
        p.vx += moveDir * MOVE_ACCEL * dt;
        p.vx = clamp(p.vx, -speedCap, speedCap);
        if (p.grounded) p.walkPhase += dt * 12;
      } else {
        const friction = p.grounded ? 2100 : 850;
        if (Math.abs(p.vx) <= friction * dt) {
          p.vx = 0;
        } else {
          p.vx -= Math.sign(p.vx) * friction * dt;
        }
      }

      // Coyote & buffered jump
      if (p.grounded) {
        p.coyoteTimer = COYOTE_TIME;
      } else {
        p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
      }

      if (this.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
        p.vy = JUMP_VEL;
        p.grounded = false;
        p.coyoteTimer = 0;
        p.ridingPlatform = null;
        this.jumpBufferTimer = 0;
        this.audio.playJump();
        this._spawnBurst(p.x + p.w / 2, p.y + p.h, '#d99b43', 6, 80);
      }

      // Variable jump height when button released early
      if (!this.keys.up && p.vy < -220) {
        p.vy += GRAVITY * 1.45 * dt;
      }

      p.vy = Math.min(820, p.vy + GRAVITY * dt);

      // Integrate X
      p.x += p.vx * dt;
      p.x = clamp(p.x, 10, STAGE_W - p.w - 10);

      // Integrate Y & Resolve Vertical Collisions
      const prevBottom = p.y + p.h;
      p.y += p.vy * dt;
      p.grounded = false;
      p.ridingPlatform = null;

      const allPlatforms = [...this.level.platforms, ...this.movingPlatforms];
      for (const plat of allPlatforms) {
        const overlapX = p.x + p.w > plat.x + 3 && p.x < plat.x + plat.w - 3;
        if (!overlapX) continue;

        if (plat.solid) {
          if (p.vy >= 0 && prevBottom <= plat.y + 12 && p.y + p.h >= plat.y) {
            p.y = plat.y - p.h;
            p.vy = 0;
            p.grounded = true;
          }
        } else if (plat.oneWay || plat.ampX !== undefined) {
          if (p.dropThroughTimer > 0) continue;
          if (p.vy >= 0 && prevBottom <= plat.y + 10 && p.y + p.h >= plat.y) {
            p.y = plat.y - p.h;
            p.vy = 0;
            p.grounded = true;
            if (plat.ampX !== undefined) {
              p.ridingPlatform = plat;
            }
          }
        }
      }
    }

    _updateApertureInteraction(dt) {
      const pCenterX = this.player.x + this.player.w / 2;
      const pFeetY = this.player.y + this.player.h;

      // Locate nearest uncaptured node
      let closest = null;
      let bestDist = Infinity;
      for (const node of this.nodes) {
        if (node.captureAnim > 0 && node.captured) {
          node.captureAnim = Math.max(0, node.captureAnim - dt * 1.8);
        }
        if (node.captured) continue;
        const dx = Math.abs(pCenterX - node.x);
        const dy = Math.abs(pFeetY - node.y);
        if (dx <= 62 && dy <= 52) {
          const d = dx + dy;
          if (d < bestDist) {
            bestDist = d;
            closest = node;
          }
        }
      }
      this.nearestNode = closest;

      const focusHeld = this.keys.focus || this.pointerFocus;

      if (focusHeld && closest) {
        if (this.activeNode !== closest) {
          this.activeNode = closest;
        }
        // Sweep shutter blades smoothly
        const node = this.activeNode;
        node.aperture += node.sweepDir * node.sweepSpeed * dt;
        if (node.aperture <= 0.08) {
          node.aperture = 0.08;
          node.sweepDir = 1;
        } else if (node.aperture >= 0.86) {
          node.aperture = 0.86;
          node.sweepDir = -1;
        }

        // Build pressure while focusing
        this.pressure = Math.min(100, this.pressure + this.level.pressureBuildRate * dt);
        this.peakPressure = Math.max(this.peakPressure, this.pressure);

        const sharpness = this._getNodeSharpness(node);
        this.audio.playFocusPulse(sharpness);
      } else {
        // Release occurred while activeNode was being focused
        if (this.prevFocusHeld && this.activeNode && !this.activeNode.captured) {
          this._attemptCapture(this.activeNode);
        }
        this.activeNode = null;
        // Passive pressure cooling when not focusing
        this.pressure = Math.max(0, this.pressure - this.level.pressureCoolRate * dt);
      }

      this.prevFocusHeld = focusHeld;
    }

    _getNodeSharpness(node) {
      const diff = Math.abs(node.aperture - node.targetAperture);
      return clamp(1 - diff / (node.tolerance * 2.4), 0, 1);
    }

    _isNodeInSweetSpot(node) {
      return Math.abs(node.aperture - node.targetAperture) <= node.tolerance;
    }

    _attemptCapture(node) {
      if (this._isNodeInSweetSpot(node)) {
        node.captured = true;
        node.aperture = node.targetAperture;
        node.captureAnim = 1;
        node.resonant = this.chimeBeatActive;

        if (this.chimeBeatActive) {
          this.resonantChimes += 1;
          this.pressure = Math.max(0, this.pressure - 18);
          this.lightRemaining = Math.min(this.level.lightDuration, this.lightRemaining + 3.5);
          this.score += 450;
          this._toast(`✨ Resonant Chime! ${node.label} (−18% Pressure, +3.5s Light)`, 'success', 2600);
        } else {
          this.pressure = Math.max(0, this.pressure - 6);
          this.score += 250;
          this._toast(`✓ Sharp Silhouette Captured: ${node.label}`, 'success', 2200);
        }

        this.audio.playCapture(node.resonant);
        this._spawnBurst(node.lensX, node.lensY, node.resonant ? '#f3c26b' : '#4fc08d', 22, 165);

        // Check level win
        if (this.nodes.every((n) => n.captured)) {
          this.ended = true;
          this.winDelayTimer = 0.55;
          this._emitHudUpdate();
        }
      } else {
        const penalty = this.level.missPressurePenalty;
        this.pressure = Math.min(100, this.pressure + penalty);
        this.peakPressure = Math.max(this.peakPressure, this.pressure);
        this.audio.playMissFocus();
        this._spawnBurst(node.lensX, node.lensY, '#e05246', 10, 95);
        this._toast(`Blurred Iris! Release inside Gold Ring (+${penalty}% Pressure)`, 'danger', 2000);
      }
    }

    _tryVentNearestBell() {
      const pCx = this.player.x + this.player.w / 2;
      const pCy = this.player.y + this.player.h / 2;
      for (const bell of this.bells) {
        const dist = Math.hypot(pCx - bell.x, pCy - bell.y);
        if (dist <= 74 && bell.cooldown <= 0) {
          this._activateBell(bell);
          return;
        }
      }
    }

    _checkBellBump() {
      const pCx = this.player.x + this.player.w / 2;
      const pCy = this.player.y + this.player.h / 2;
      for (const bell of this.bells) {
        if (bell.cooldown > 0) continue;
        if (Math.hypot(pCx - bell.x, pCy - bell.y) <= 34 && this.player.vy < -40) {
          this._activateBell(bell);
        }
      }
    }

    _activateBell(bell) {
      bell.cooldown = 5.5;
      bell.swingVel = (this.player.facing || 1) * 5.2;
      const before = this.pressure;
      this.pressure = Math.max(0, this.pressure - bell.ventAmount);
      const vented = Math.round(before - this.pressure);
      this.score += 60;
      this.audio.playVentBell();
      this._spawnBurst(bell.x, bell.y, '#e7f5ff', 14, 120);
      this._toast(`🔔 Chime Bell Vented −${vented}% Pressure`, 'info', 1800);
    }

    _checkWeightCollisions() {
      const p = this.player;
      if (p.invulnTimer > 0) return;

      for (const w of this.weights) {
        let hit = false;
        let weightCenterX = w.curX;

        if (w.kind === 'drop') {
          weightCenterX = w.curX + w.w / 2;
          const overlapX = p.x < w.curX + w.w - 3 && p.x + p.w > w.curX + 3;
          const overlapY = p.y < w.curY + w.h - 3 && p.y + p.h > w.curY + 3;
          hit = overlapX && overlapY;
        } else if (w.kind === 'swing') {
          weightCenterX = w.curX;
          const closestX = clamp(w.curX, p.x, p.x + p.w);
          const closestY = clamp(w.curY, p.y, p.y + p.h);
          hit = Math.hypot(w.curX - closestX, w.curY - closestY) < w.radius - 2;
        }

        if (hit) {
          p.invulnTimer = 1.05;
          const pushDir = p.x + p.w / 2 < weightCenterX ? -1 : 1;
          p.vx = pushDir * 290;
          p.vy = -270;
          p.grounded = false;
          this.activeNode = null;

          this.pressure = Math.min(100, this.pressure + 14);
          this.peakPressure = Math.max(this.peakPressure, this.pressure);
          this.shakeTimer = 0.25;
          this.shakeIntensity = 6;

          this.audio.playHazardHit();
          this._spawnBurst(p.x + p.w / 2, p.y + p.h / 2, '#e05246', 16, 140);
          this._toast('⚠ Cuckoo Weight Strike! +14% Pressure', 'danger', 2100);
          break;
        }
      }
    }

    _spawnBurst(x, y, color, count, speed) {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const spd = speed * (0.45 + Math.random() * 0.75);
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 20,
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8,
          r: 2.2 + Math.random() * 2.8,
          color
        });
      }
    }

    _updateParticles(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 260 * dt;
        pt.life -= dt;
        if (pt.life <= 0) {
          this.particles.splice(i, 1);
        }
      }
    }

    _updateDustMotes(dt) {
      for (const m of this.dustMotes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.x < 0) m.x = STAGE_W;
        if (m.x > STAGE_W) m.x = 0;
        if (m.y < 0) m.y = STAGE_H - 60;
        if (m.y > STAGE_H - 60) m.y = 0;
      }
    }

    _finalizeWin() {
      this.running = false;
      const lightPct = Math.round((this.lightRemaining / this.level.lightDuration) * 100);
      const timeBonus = Math.round(lightPct * 12);
      const pressureBonus = Math.round(Math.max(0, 100 - this.peakPressure) * 5);
      const finalScore = this.score + timeBonus + pressureBonus;

      this.audio.playWin(this.level.id === 3);
      if (this.callbacks.onWin) {
        this.callbacks.onWin({
          levelId: this.level.id,
          score: finalScore,
          lightPct,
          peakPressure: Math.round(this.peakPressure),
          resonantChimes: this.resonantChimes
        });
      }
    }

    _triggerLose(reason) {
      this.ended = true;
      this.running = false;
      this.audio.playLose();
      this._render();

      if (this.callbacks.onLose) {
        const capturedCount = this.nodes.filter((n) => n.captured).length;
        this.callbacks.onLose({
          levelId: this.level.id,
          reason,
          capturedCount,
          totalNodes: this.nodes.length,
          lightPct: Math.round((this.lightRemaining / this.level.lightDuration) * 100),
          pressure: Math.round(this.pressure)
        });
      }
    }

    _emitHudUpdate() {
      if (!this.callbacks.onHudUpdate) return;
      const capturedCount = this.nodes.filter((n) => n.captured).length;
      const lightPct = Math.round((this.lightRemaining / this.level.lightDuration) * 100);
      this.callbacks.onHudUpdate({
        levelId: this.level.id,
        levelName: this.level.name,
        capturedCount,
        totalNodes: this.nodes.length,
        lightPct,
        pressure: Math.round(this.pressure),
        chimeBeatActive: this.chimeBeatActive,
        score: this.score
      });
    }

    _toast(msg, tone, durationMs) {
      if (this.callbacks.onToast) {
        this.callbacks.onToast(msg, tone, durationMs);
      }
    }

    /* ==================== RENDERING ==================== */
    _render() {
      const ctx = this.ctx;
      const lightRatio = this.lightRemaining / this.level.lightDuration;

      ctx.save();
      if (this.shakeTimer > 0) {
        const dx = (Math.random() - 0.5) * this.shakeIntensity;
        const dy = (Math.random() - 0.5) * this.shakeIntensity;
        ctx.translate(dx, dy);
      }

      // 1. Attic Sky & Carved Wood Interior
      this._drawAtticBackdrop(ctx, lightRatio);

      // 2. Master Pendulum & Chime Beat Arc
      this._drawMasterPendulum(ctx);

      // 3. Central Pressure Manifold Gauge (in-world visual reinforcement)
      this._drawWorldBoilerGauge(ctx);

      // 4. Platforms & Moving Pendulum Bridges
      this._drawPlatforms(ctx);

      // 5. Chime Bells
      this._drawBells(ctx);

      // 6. Aperture Rigs & Iris Shutter Blades + Silhouettes
      this._drawApertureNodes(ctx);

      // 7. Unsynchronized Cuckoo Weights
      this._drawWeights(ctx);

      // 8. Apprentice Horologist Player
      this._drawPlayer(ctx, lightRatio);

      // 9. Focus Tether Beam & Particles
      this._drawFocusTether(ctx);
      this._drawParticles(ctx);

      // 10. Dynamic Light-Fade Vignette
      this._drawLightVignette(ctx, lightRatio);

      ctx.restore();
    }

    _drawAtticBackdrop(ctx, lightRatio) {
      const pal = this.level.palette;
      const grad = ctx.createLinearGradient(0, 0, 0, STAGE_H);
      grad.addColorStop(0, pal.skyTop);
      grad.addColorStop(1, pal.skyBottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);

      // Carved attic roof slant lines & timber ribs
      ctx.strokeStyle = 'rgba(217, 155, 67, 0.1)';
      ctx.lineWidth = 4;
      for (let x = 80; x < STAGE_W; x += 160) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, STAGE_H - 48);
        ctx.stroke();
      }

      // Arch skylight window + sunbeam cone fading with lightRatio
      ctx.save();
      ctx.beginPath();
      ctx.arc(STAGE_W / 2, 108, 72, Math.PI, 0);
      ctx.lineTo(STAGE_W / 2 + 72, 170);
      ctx.lineTo(STAGE_W / 2 - 72, 170);
      ctx.closePath();
      ctx.fillStyle = `rgba(255, 214, 134, ${0.06 + 0.28 * lightRatio})`;
      ctx.fill();
      ctx.strokeStyle = 'rgba(217, 155, 67, 0.32)';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Volumetric light beam
      const beamGrad = ctx.createLinearGradient(STAGE_W / 2, 90, STAGE_W / 2, STAGE_H - 40);
      beamGrad.addColorStop(0, `rgba(255, 218, 140, ${0.18 * lightRatio})`);
      beamGrad.addColorStop(1, 'rgba(255, 218, 140, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(STAGE_W / 2 - 66, 170);
      ctx.lineTo(STAGE_W / 2 + 66, 170);
      ctx.lineTo(STAGE_W / 2 + 270, STAGE_H - 48);
      ctx.lineTo(STAGE_W / 2 - 270, STAGE_H - 48);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Background slowly turning clockwork gears
      this._drawGear(ctx, 165, 135, 58, 12, this.elapsed * 0.25, 'rgba(217, 155, 67, 0.12)');
      this._drawGear(ctx, 795, 135, 66, 14, -this.elapsed * 0.2, 'rgba(217, 155, 67, 0.12)');
      this._drawGear(ctx, 480, 290, 92, 16, this.elapsed * 0.12, 'rgba(217, 155, 67, 0.07)');

      // Ambient dust motes
      for (const m of this.dustMotes) {
        ctx.fillStyle = `rgba(255, 230, 178, ${m.alpha * (0.4 + 0.6 * lightRatio)})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _drawGear(ctx, cx, cy, radius, teeth, angle, color) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.78, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < teeth; i++) {
        const a = (Math.PI * 2 * i) / teeth;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * radius * 0.78, Math.sin(a) * radius * 0.78);
        ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawMasterPendulum(ctx) {
      const pivotX = STAGE_W / 2;
      const pivotY = 24;
      const length = 235;
      const bobX = pivotX + Math.sin(this.pendulumAngle) * length;
      const bobY = pivotY + Math.cos(this.pendulumAngle) * length;

      ctx.save();
      // Chime beat target arc at nadir
      ctx.strokeStyle = this.chimeBeatActive ? 'rgba(243, 194, 107, 0.75)' : 'rgba(217, 155, 67, 0.18)';
      ctx.lineWidth = this.chimeBeatActive ? 5 : 2;
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, length, Math.PI / 2 - 0.16, Math.PI / 2 + 0.16);
      ctx.stroke();

      // Rod
      ctx.strokeStyle = 'rgba(217, 155, 67, 0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(bobX, bobY);
      ctx.stroke();

      // Pendulum bob
      ctx.beginPath();
      ctx.arc(bobX, bobY, this.chimeBeatActive ? 17 : 14, 0, Math.PI * 2);
      ctx.fillStyle = this.chimeBeatActive ? 'rgba(243, 194, 107, 0.88)' : 'rgba(184, 123, 40, 0.45)';
      ctx.fill();
      ctx.strokeStyle = '#f3c26b';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (this.chimeBeatActive) {
        ctx.fillStyle = '#fff5d6';
        ctx.font = 'bold 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('CHIME!', bobX, bobY + 30);
      }
      ctx.restore();
    }

    _drawWorldBoilerGauge(ctx) {
      const gx = STAGE_W / 2;
      const gy = 58;
      const r = 24;
      const pct = this.pressure / 100;

      ctx.save();
      ctx.fillStyle = 'rgba(20, 14, 11, 0.85)';
      ctx.beginPath();
      ctx.arc(gx, gy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = this.pressure >= 75 ? '#e05246' : '#d99b43';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Redline arc
      ctx.beginPath();
      ctx.arc(gx, gy, r - 4, -0.35, 0.45);
      ctx.strokeStyle = '#e05246';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Needle
      const needleAng = Math.PI * 0.75 + pct * Math.PI * 1.5;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + Math.cos(needleAng) * (r - 6), gy + Math.sin(needleAng) * (r - 6));
      ctx.strokeStyle = this.pressure >= 75 ? '#ff7c70' : '#f7eedc';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }

    _drawPlatforms(ctx) {
      const pal = this.level.palette;
      for (const plat of this.level.platforms) {
        ctx.fillStyle = pal.beamFill;
        ctx.fillRect(plat.x, plat.y, plat.w, plat.h);

        ctx.fillStyle = pal.beamEdge;
        ctx.fillRect(plat.x, plat.y, plat.w, 4);

        // Carved timber notch detailing
        ctx.strokeStyle = 'rgba(20, 12, 8, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(plat.x + 0.5, plat.y + 0.5, plat.w - 1, plat.h - 1);
      }

      // Moving pendulum gondolas
      for (const mp of this.movingPlatforms) {
        // Suspension cables to top beam
        ctx.strokeStyle = 'rgba(243, 194, 107, 0.35)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(mp.centerX, 0);
        ctx.lineTo(mp.x + 14, mp.y);
        ctx.moveTo(mp.centerX, 0);
        ctx.lineTo(mp.x + mp.w - 14, mp.y);
        ctx.stroke();

        ctx.fillStyle = '#6c4930';
        ctx.fillRect(mp.x, mp.y, mp.w, mp.h);
        ctx.fillStyle = '#f3c26b';
        ctx.fillRect(mp.x, mp.y, mp.w, 4);
      }
    }

    _drawBells(ctx) {
      const pCx = this.player.x + this.player.w / 2;
      const pCy = this.player.y + this.player.h / 2;

      for (const bell of this.bells) {
        const ready = bell.cooldown <= 0;
        const near = Math.hypot(pCx - bell.x, pCy - bell.y) <= 74;

        ctx.save();
        // Hanging chain
        ctx.strokeStyle = 'rgba(217, 155, 67, 0.5)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bell.x, 0);
        ctx.lineTo(bell.x, bell.y - 14);
        ctx.stroke();

        ctx.translate(bell.x, bell.y - 12);
        ctx.rotate(bell.swingAngle);

        // Bell body
        ctx.beginPath();
        ctx.moveTo(-12, 16);
        ctx.quadraticCurveTo(-11, -2, 0, -4);
        ctx.quadraticCurveTo(11, -2, 12, 16);
        ctx.closePath();
        ctx.fillStyle = ready ? '#f3c26b' : '#6c5a46';
        ctx.fill();
        ctx.strokeStyle = ready ? '#fff0c2' : '#9c8669';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        // Clapper
        ctx.beginPath();
        ctx.arc(0, 18, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = '#d99b43';
        ctx.fill();
        ctx.restore();

        if (!ready) {
          const prog = 1 - bell.cooldown / 5.5;
          ctx.beginPath();
          ctx.arc(bell.x, bell.y, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
          ctx.strokeStyle = 'rgba(243, 194, 107, 0.45)';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        } else if (near) {
          ctx.fillStyle = '#ffe5a3';
          ctx.font = 'bold 11px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('[Q] Vent Bell', bell.x, bell.y + 34);
        }
      }
    }

    _drawApertureNodes(ctx) {
      for (const node of this.nodes) {
        const isNearest = this.nearestNode === node;
        const isActive = this.activeNode === node;
        const inSweetSpot = this._isNodeInSweetSpot(node);
        const sharpness = this._getNodeSharpness(node);

        // Brass Pedestal stand
        ctx.fillStyle = node.captured ? '#4fc08d' : '#b87b28';
        ctx.fillRect(node.x - 16, node.y - 10, 32, 10);
        ctx.fillRect(node.x - 4, node.y - 18, 8, 10);

        const cx = node.lensX;
        const cy = node.lensY;
        const outerR = 34;

        ctx.save();
        // Warm golden backlight behind silhouette
        const backAlpha = node.captured ? 0.92 : 0.22 + sharpness * 0.55;
        const backGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, outerR);
        backGrad.addColorStop(0, `rgba(255, 232, 163, ${backAlpha})`);
        backGrad.addColorStop(1, 'rgba(60, 38, 18, 0.85)');
        ctx.fillStyle = backGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
        ctx.fill();

        // Clip inside aperture circle to render silhouette & shutter blades
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, outerR - 3, 0, Math.PI * 2);
        ctx.clip();

        // Silhouette clarity depends on sharpness (or crisp when captured)
        const blurFactor = node.captured ? 1 : sharpness;
        this._drawSilhouette(ctx, node.silhouette, cx, cy, 19, blurFactor);

        // 6-Blade Mechanical Brass Iris Shutter
        const openingRadius = (outerR - 4) * node.aperture;
        this._drawIrisBlades(ctx, cx, cy, outerR, openingRadius, node.captured);
        ctx.restore();

        // Target Focal Ring (Golden target circle showing exact sweet-spot size)
        const targetR = (outerR - 4) * node.targetAperture;
        ctx.beginPath();
        ctx.arc(cx, cy, targetR, 0, Math.PI * 2);
        ctx.strokeStyle = node.captured
          ? '#4fc08d'
          : inSweetSpot
            ? '#7be0b1'
            : 'rgba(243, 194, 107, 0.82)';
        ctx.lineWidth = inSweetSpot ? 3 : 1.8;
        ctx.setLineDash(node.captured ? [] : [5, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Outer Brass Bezel
        ctx.beginPath();
        ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
        ctx.strokeStyle = node.captured
          ? '#4fc08d'
          : inSweetSpot && isActive
            ? '#7be0b1'
            : isNearest
              ? '#f3c26b'
              : '#9a6b33';
        ctx.lineWidth = isNearest || node.captured ? 4 : 3;
        ctx.stroke();

        // Status label above rig
        ctx.textAlign = 'center';
        ctx.font = 'bold 11px system-ui, sans-serif';
        if (node.captured) {
          ctx.fillStyle = '#7be0b1';
          ctx.fillText('✓ LOCKED', cx, cy - outerR - 10);
        } else if (isActive && inSweetSpot) {
          ctx.fillStyle = '#7be0b1';
          ctx.fillText('SHARP! RELEASE!', cx, cy - outerR - 10);
        } else if (isActive) {
          ctx.fillStyle = '#f3c26b';
          ctx.fillText('FOCUSING…', cx, cy - outerR - 10);
        } else if (isNearest) {
          ctx.fillStyle = '#fff0c2';
          ctx.fillText('HOLD [E] / CLICK', cx, cy - outerR - 10);
        }
        ctx.restore();
      }
    }

    _drawIrisBlades(ctx, cx, cy, outerR, openingR, captured) {
      if (captured) return;
      const bladeCount = 6;
      ctx.save();
      ctx.fillStyle = 'rgba(26, 19, 15, 0.86)';
      ctx.strokeStyle = 'rgba(217, 155, 67, 0.6)';
      ctx.lineWidth = 1.2;

      // Draw outer dark ring outside openingR with 6 overlapping chord blades
      for (let i = 0; i < bladeCount; i++) {
        const a0 = (Math.PI * 2 * i) / bladeCount + (1 - openingR / outerR) * 0.45;
        const a1 = a0 + Math.PI / 2.2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a0) * openingR, cy + Math.sin(a0) * openingR);
        ctx.lineTo(cx + Math.cos(a0 - 0.35) * (outerR + 8), cy + Math.sin(a0 - 0.35) * (outerR + 8));
        ctx.lineTo(cx + Math.cos(a1) * (outerR + 8), cy + Math.sin(a1) * (outerR + 8));
        ctx.lineTo(cx + Math.cos(a1 - 0.25) * openingR, cy + Math.sin(a1 - 0.25) * openingR);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawSilhouette(ctx, kind, cx, cy, size, sharpness) {
      ctx.save();
      ctx.translate(cx, cy);
      // When unfocused, silhouette is pale/soft; when sharp, crisp dark woodcut
      const alpha = 0.22 + sharpness * 0.78;
      ctx.fillStyle = `rgba(22, 14, 10, ${alpha})`;

      switch (kind) {
        case 'owl':
          ctx.beginPath();
          ctx.ellipse(0, 3, size * 0.55, size * 0.72, 0, 0, Math.PI * 2);
          ctx.moveTo(-size * 0.45, -size * 0.45);
          ctx.lineTo(-size * 0.58, -size * 0.82);
          ctx.lineTo(-size * 0.18, -size * 0.58);
          ctx.moveTo(size * 0.45, -size * 0.45);
          ctx.lineTo(size * 0.58, -size * 0.82);
          ctx.lineTo(size * 0.18, -size * 0.58);
          ctx.fill();
          break;
        case 'moth':
          ctx.beginPath();
          ctx.ellipse(0, 0, size * 0.16, size * 0.65, 0, 0, Math.PI * 2);
          ctx.ellipse(-size * 0.48, -size * 0.12, size * 0.45, size * 0.32, -0.35, 0, Math.PI * 2);
          ctx.ellipse(size * 0.48, -size * 0.12, size * 0.45, size * 0.32, 0.35, 0, Math.PI * 2);
          ctx.ellipse(-size * 0.36, size * 0.32, size * 0.3, size * 0.22, 0.3, 0, Math.PI * 2);
          ctx.ellipse(size * 0.36, size * 0.32, size * 0.3, size * 0.22, -0.3, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'stag':
          ctx.beginPath();
          ctx.ellipse(0, size * 0.25, size * 0.35, size * 0.45, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = ctx.fillStyle;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(-4, -2);
          ctx.lineTo(-14, -14);
          ctx.lineTo(-8, -18);
          ctx.moveTo(-11, -10);
          ctx.lineTo(-17, -7);
          ctx.moveTo(4, -2);
          ctx.lineTo(14, -14);
          ctx.lineTo(8, -18);
          ctx.moveTo(11, -10);
          ctx.lineTo(17, -7);
          ctx.stroke();
          break;
        case 'cuckoo':
          ctx.beginPath();
          ctx.ellipse(-2, 3, size * 0.52, size * 0.36, -0.25, 0, Math.PI * 2);
          ctx.arc(size * 0.38, -size * 0.22, size * 0.26, 0, Math.PI * 2);
          ctx.moveTo(size * 0.58, -size * 0.26);
          ctx.lineTo(size * 0.9, -size * 0.15);
          ctx.lineTo(size * 0.56, -size * 0.08);
          ctx.moveTo(-size * 0.45, size * 0.15);
          ctx.lineTo(-size * 0.92, size * 0.48);
          ctx.lineTo(-size * 0.35, size * 0.35);
          ctx.fill();
          break;
        case 'key':
          ctx.beginPath();
          ctx.arc(0, -size * 0.36, size * 0.34, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(-3, -size * 0.08, 6, size * 0.85);
          ctx.fillRect(3, size * 0.45, 9, 4);
          ctx.fillRect(3, size * 0.65, 7, 4);
          break;
        case 'gear':
          ctx.beginPath();
          ctx.arc(0, 0, size * 0.56, 0, Math.PI * 2);
          ctx.fill();
          for (let i = 0; i < 8; i++) {
            const a = (Math.PI * 2 * i) / 8;
            ctx.save();
            ctx.rotate(a);
            ctx.fillRect(-3, -size * 0.82, 6, size * 0.3);
            ctx.restore();
          }
          break;
        case 'crown':
          ctx.beginPath();
          ctx.moveTo(-size * 0.72, size * 0.45);
          ctx.lineTo(-size * 0.82, -size * 0.35);
          ctx.lineTo(-size * 0.35, size * 0.05);
          ctx.lineTo(0, -size * 0.65);
          ctx.lineTo(size * 0.35, size * 0.05);
          ctx.lineTo(size * 0.82, -size * 0.35);
          ctx.lineTo(size * 0.72, size * 0.45);
          ctx.closePath();
          ctx.fill();
          break;
        case 'harp':
          ctx.strokeStyle = ctx.fillStyle;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-size * 0.5, size * 0.65);
          ctx.lineTo(-size * 0.5, -size * 0.65);
          ctx.quadraticCurveTo(size * 0.6, -size * 0.75, size * 0.45, size * 0.65);
          ctx.closePath();
          ctx.stroke();
          ctx.lineWidth = 1.4;
          for (let sx = -4; sx <= 5; sx += 4.5) {
            ctx.beginPath();
            ctx.moveTo(sx, -size * 0.42);
            ctx.lineTo(sx, size * 0.62);
            ctx.stroke();
          }
          break;
        case 'phoenix':
        default:
          ctx.beginPath();
          ctx.moveTo(0, -size * 0.82);
          ctx.quadraticCurveTo(size * 0.85, -size * 0.35, size * 0.55, size * 0.55);
          ctx.lineTo(0, size * 0.25);
          ctx.lineTo(-size * 0.55, size * 0.55);
          ctx.quadraticCurveTo(-size * 0.85, -size * 0.35, 0, -size * 0.82);
          ctx.fill();
          break;
      }

      ctx.restore();
    }

    _drawWeights(ctx) {
      for (const w of this.weights) {
        ctx.save();
        if (w.kind === 'drop') {
          const cx = w.curX + w.w / 2;
          // Guide chain
          ctx.strokeStyle = w.warning ? 'rgba(240, 146, 59, 0.85)' : 'rgba(217, 155, 67, 0.35)';
          ctx.lineWidth = w.warning ? 3 : 2;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(cx, 0);
          ctx.lineTo(cx, w.curY);
          ctx.stroke();
          ctx.setLineDash([]);

          // Cuckoo housing cap at ceiling
          ctx.fillStyle = '#3d2a20';
          ctx.fillRect(cx - 22, 0, 44, 18);
          ctx.strokeStyle = w.warning ? '#ff8a5c' : '#b87b28';
          ctx.lineWidth = 2;
          ctx.strokeRect(cx - 22, 0, 44, 18);

          // Carved pinecone/iron weight body
          ctx.fillStyle = w.warning ? '#e06746' : '#63372c';
          ctx.strokeStyle = w.warning ? '#ffbe9e' : '#d99b43';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(w.curX + 4, w.curY);
          ctx.lineTo(w.curX + w.w - 4, w.curY);
          ctx.lineTo(w.curX + w.w, w.curY + w.h * 0.68);
          ctx.lineTo(cx, w.curY + w.h);
          ctx.lineTo(w.curX, w.curY + w.h * 0.68);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          if (w.warning) {
            ctx.fillStyle = '#ffb599';
            ctx.font = 'bold 12px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('!', cx, w.curY + w.h + 15);
          }
        } else if (w.kind === 'swing') {
          // Swinging lateral cuckoo bob
          ctx.strokeStyle = 'rgba(224, 82, 70, 0.55)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(w.anchorX, w.anchorY);
          ctx.lineTo(w.curX, w.curY);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(w.curX, w.curY, w.radius, 0, Math.PI * 2);
          ctx.fillStyle = '#73322b';
          ctx.fill();
          ctx.strokeStyle = '#f28278';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(w.curX, w.curY, 6, 0, Math.PI * 2);
          ctx.fillStyle = '#f3c26b';
          ctx.fill();
        }
        ctx.restore();
      }
    }

    _drawPlayer(ctx, lightRatio) {
      const p = this.player;
      if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 16) % 2 === 0) {
        return;
      }

      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;

      ctx.save();
      // Player warm headlamp glow (brightens as room dims)
      const lampGrad = ctx.createRadialGradient(
        cx + p.facing * 10,
        p.y + 12,
        4,
        cx + p.facing * 10,
        p.y + 12,
        95 + (1 - lightRatio) * 45
      );
      lampGrad.addColorStop(0, 'rgba(255, 224, 146, 0.34)');
      lampGrad.addColorStop(1, 'rgba(255, 224, 146, 0)');
      ctx.fillStyle = lampGrad;
      ctx.beginPath();
      ctx.arc(cx + p.facing * 10, p.y + 12, 130, 0, Math.PI * 2);
      ctx.fill();

      // Horologist Cape
      const stride = p.grounded ? Math.sin(p.walkPhase) * 3 : 2;
      ctx.fillStyle = '#8b432b';
      ctx.beginPath();
      ctx.moveTo(cx, p.y + 12);
      ctx.lineTo(cx - p.facing * 15, p.y + p.h - 4 + stride * 0.4);
      ctx.lineTo(cx + p.facing * 8, p.y + p.h - 5);
      ctx.closePath();
      ctx.fill();

      // Torso tunic
      ctx.fillStyle = '#d99b43';
      ctx.fillRect(p.x + 5, p.y + 14, p.w - 10, 15);

      // Legs
      ctx.fillStyle = '#2c211c';
      ctx.fillRect(p.x + 6 + stride * 0.5, p.y + 29, 5, 9);
      ctx.fillRect(p.x + p.w - 11 - stride * 0.5, p.y + 29, 5, 9);

      // Head & Brass Goggles
      ctx.beginPath();
      ctx.arc(cx, p.y + 10, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#f5dec0';
      ctx.fill();
      ctx.strokeStyle = '#3b281c';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Apprentice cap & glowing goggle lens
      ctx.fillStyle = '#4a3226';
      ctx.beginPath();
      ctx.arc(cx, p.y + 7, 9.5, Math.PI, 0);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx + p.facing * 4.5, p.y + 10, 3.3, 0, Math.PI * 2);
      ctx.fillStyle = '#ffea9f';
      ctx.fill();
      ctx.strokeStyle = '#d99b43';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.restore();
    }

    _drawFocusTether(ctx) {
      if (!this.activeNode) return;
      const pCx = this.player.x + this.player.w / 2;
      const pCy = this.player.y + 14;
      const inSweet = this._isNodeInSweetSpot(this.activeNode);

      ctx.save();
      ctx.strokeStyle = inSweet ? '#7be0b1' : '#f3c26b';
      ctx.lineWidth = inSweet ? 3 : 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(pCx, pCy);
      ctx.lineTo(this.activeNode.lensX, this.activeNode.lensY);
      ctx.stroke();
      ctx.restore();
    }

    _drawParticles(ctx) {
      for (const pt of this.particles) {
        const alpha = clamp(pt.life / pt.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    _drawLightVignette(ctx, lightRatio) {
      const darkness = (1 - lightRatio) * 0.68;
      if (darkness <= 0.02) return;

      const pCx = this.player.x + this.player.w / 2;
      const pCy = this.player.y + this.player.h / 2;
      const clearRadius = 175 + lightRatio * 340;

      const grad = ctx.createRadialGradient(pCx, pCy, clearRadius * 0.35, pCx, pCy, clearRadius);
      grad.addColorStop(0, 'rgba(8, 6, 5, 0)');
      grad.addColorStop(1, `rgba(8, 6, 5, ${darkness})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    }
  }

  global.G1440Engine = CuckooApertureEngine;
})(window);
