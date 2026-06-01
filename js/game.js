import * as THREE from 'three';
import { AudioManager } from './audio.js';
import { CONFIG, ROUTINE_LOOKUP, loadSettings, saveSettings } from './config.js';
import { Renderer } from './renderer.js';
import { UI } from './ui.js';

const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;

export class Game {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ui = new UI();
    this.renderer = new Renderer(this.canvas);
    this.audio = new AudioManager();
    this.settings = loadSettings();
    this.state = CONFIG.states.MENU;
    this.totalRounds = this.settings.matchFormat;
    this.roundNumber = 1;
    this.scores = { shooter: 0, goalkeeper: 0 };
    this.roundHistory = [];
    this.currentRoutine = null;
    this.aimNormalized = { x: 0, y: 0.55 };
    this.isCharging = false;
    this.chargeElapsed = 0;
    this.currentPower = 0;
    this.aimTimeRemaining = CONFIG.aiming.timeLimit;
    this.lastTimestamp = 0;
    this.boundLoop = this.gameLoop.bind(this);
    this.shotParams = null;
    this.shotElapsed = 0;
    this.gkAction = null;
    this.gkActionTime = 0;
    this.gkCommitDeadline = Infinity;
    this.resultTimer = 0;
    this.replayTimer = 0;
    this.replayShotElapsed = 0;
    this.pendingResult = null;
    this.hasAudio = true;
    this.injectionElapsed = 0;
    this.stopTrapElapsed = 0;
  }

  async init() {
    this.renderer.init();
    this.renderer.resetPositions();
    this.renderer.setStadium(this.settings.stadium);
    this.ui.populateRoutines(CONFIG.routines, (routineId) => this.onRoutineSelected(routineId));
    this.bindUI();
    this.applySettingsToUI();
    this.updateScoreboard();
    this.setState(CONFIG.states.MENU);

    try {
      await this.audio.init();
      this.audio.setCrowdVolume(this.settings.crowdVolume);
      this.ui.setAudioPrompt(false);
    } catch {
      this.hasAudio = false;
      this.ui.setAudioPrompt(true, 'Click to play (audio optional)');
    }
  }

  bindUI() {
    document.getElementById('play-btn').addEventListener('click', () => this.startMatch());
    document.getElementById('settings-btn').addEventListener('click', () => this.setState(CONFIG.states.SETTINGS));
    document.getElementById('settings-back-btn').addEventListener('click', () => this.setState(CONFIG.states.MENU));
    document.getElementById('role-intro-btn').addEventListener('click', () => this.startRound());
    document.getElementById('start-round-btn').addEventListener('click', () => this.startInjection());
    document.getElementById('play-again-btn').addEventListener('click', () => this.startMatch());
    document.getElementById('main-menu-btn').addEventListener('click', () => this.setState(CONFIG.states.MENU));
    document.getElementById('audio-unlock').addEventListener('click', () => this.enableAudio(true));

    this.canvas.addEventListener('mousemove', (event) => this.onMouseMove(event));
    this.canvas.addEventListener('mousedown', (event) => this.onMouseDown(event));
    window.addEventListener('mouseup', (event) => this.onMouseUp(event));
    window.addEventListener('keydown', (event) => this.onGKKeyDown(event));
    window.addEventListener('pointerdown', () => this.enableAudio(false), { passive: true });

    document.querySelectorAll('[data-match]').forEach((button) => {
      button.addEventListener('click', () => {
        this.settings.matchFormat = Number(button.dataset.match);
        this.persistSettings();
        this.applySettingsToUI();
      });
    });

    document.querySelectorAll('[data-difficulty]').forEach((button) => {
      button.addEventListener('click', () => {
        this.settings.gkDifficulty = button.dataset.difficulty;
        this.persistSettings();
        this.applySettingsToUI();
      });
    });

    const stadiumSelect = document.getElementById('stadium-select');
    stadiumSelect.addEventListener('change', (event) => {
      this.settings.stadium = event.target.value;
      this.renderer.setStadium(this.settings.stadium);
      this.persistSettings();
    });

    const speedSlider = document.getElementById('speed-slider');
    speedSlider.addEventListener('input', (event) => {
      this.settings.shotSpeedMultiplier = Number(event.target.value) / 100;
      this.persistSettings();
      this.applySettingsToUI();
    });

    const crowdSlider = document.getElementById('crowd-slider');
    crowdSlider.addEventListener('input', (event) => {
      this.settings.crowdVolume = Number(event.target.value) / 100;
      this.persistSettings();
      this.applySettingsToUI();
      this.audio.setCrowdVolume(this.settings.crowdVolume);
    });
  }

  applySettingsToUI() {
    document.querySelectorAll('[data-match]').forEach((button) => {
      button.classList.toggle('active', Number(button.dataset.match) === this.settings.matchFormat);
    });
    document.querySelectorAll('[data-difficulty]').forEach((button) => {
      button.classList.toggle('active', button.dataset.difficulty === this.settings.gkDifficulty);
    });

    document.getElementById('stadium-select').value = this.settings.stadium;
    document.getElementById('speed-slider').value = Math.round(this.settings.shotSpeedMultiplier * 100);
    document.getElementById('speed-value').textContent = `${Math.round(this.settings.shotSpeedMultiplier * 100)}%`;
    document.getElementById('crowd-slider').value = Math.round(this.settings.crowdVolume * 100);
    document.getElementById('crowd-value').textContent = `${Math.round(this.settings.crowdVolume * 100)}%`;
  }

  async enableAudio(fromButton) {
    try {
      await this.audio.resume();
      this.audio.setCrowdVolume(this.settings.crowdVolume);
      this.ui.setAudioPrompt(false);
      this.hasAudio = true;
    } catch {
      if (fromButton) {
        this.ui.setAudioPrompt(true, 'Audio blocked — game still playable');
      }
    }
  }

  persistSettings() {
    this.settings = saveSettings(this.settings);
  }

  setState(state) {
    this.state = state;
    this.ui.hideAllHUDs();

    switch (state) {
      case CONFIG.states.MENU:
        this.ui.showScreen('menuScreen');
        this.renderer.setCamera('shooter');
        this.renderer.resetPositions();
        break;
      case CONFIG.states.SETTINGS:
        this.ui.showScreen('settingsScreen');
        break;
      case CONFIG.states.ROLE_INTRO:
        this.ui.showRoleIntro();
        break;
      case CONFIG.states.ROUND_START:
        this.ui.showScreen('roundStartScreen');
        break;
      case CONFIG.states.INJECTION:
        this.ui.showScreen(null);
        this.ui.showHUD('scoreboardHud');
        this.ui.toggleInjectionBanner(true);
        break;
      case CONFIG.states.STOP_TRAP:
        this.ui.toggleInjectionBanner(false);
        this.ui.toggleStopBanner(true);
        break;
      case CONFIG.states.ROUTINE_SELECT:
        this.ui.showScreen('routineSelectScreen');
        break;
      case CONFIG.states.AIMING:
        this.ui.showScreen(null);
        this.ui.showHUD('scoreboardHud');
        this.ui.showHUD('aimHud');
        break;
      case CONFIG.states.IN_PLAY:
        this.ui.showScreen(null);
        this.ui.showHUD('scoreboardHud');
        break;
      case CONFIG.states.RESULT:
        this.ui.showScreen('resultScreen');
        break;
      case CONFIG.states.REPLAY:
        this.ui.showScreen(null);
        this.ui.showHUD('scoreboardHud');
        this.ui.toggleReplayBanner(true);
        break;
      case CONFIG.states.MATCH_END:
        this.ui.showScreen('matchEndScreen');
        break;
      default:
        break;
    }
  }

  startMatch() {
    this.totalRounds = this.settings.matchFormat;
    this.roundNumber = 1;
    this.scores = { shooter: 0, goalkeeper: 0 };
    this.roundHistory = [];
    this.currentRoutine = null;
    this.pendingResult = null;
    this.renderer.resetPositions();
    this.updateScoreboard();
    this.setState(CONFIG.states.ROLE_INTRO);
  }

  startRound() {
    this.renderer.resetPositions();
    this.renderer.setCamera('shooter');
    this.currentRoutine = null;
    this.pendingResult = null;
    this.isCharging = false;
    this.currentPower = 0;
    this.ui.setPowerBar(0);
    const roundLabel = this.ui.updateRound(this.roundNumber, this.totalRounds);
    this.ui.updateScore(this.scores.shooter, this.scores.goalkeeper, roundLabel);
    this.setState(CONFIG.states.ROUND_START);
  }

  startRoutineSelect() {
    this.setState(CONFIG.states.ROUTINE_SELECT);
  }

  startInjection() {
    this.injectionElapsed = 0;
    this.renderer.setCamera('shooter');
    this.audio.playWhistle();
    this.setState(CONFIG.states.INJECTION);
  }

  startStopTrap() {
    this.stopTrapElapsed = 0;
    this.setState(CONFIG.states.STOP_TRAP);
  }

  onRoutineSelected(routineId) {
    this.currentRoutine = ROUTINE_LOOKUP[routineId];
    this.startAiming();
  }

  startAiming() {
    this.aimNormalized = { x: 0, y: 0.55 };
    this.aimTimeRemaining = CONFIG.aiming.timeLimit;
    this.currentPower = 0;
    this.ui.setPowerBar(0);
    this.ui.setAimTimer(this.aimTimeRemaining);
    this.renderer.resetPositions();
    this.renderer.setCamera('shooter');
    this.setState(CONFIG.states.AIMING);
    const rect = this.canvas.getBoundingClientRect();
    this.ui.setAimReticle(rect.left + rect.width / 2, rect.top + rect.height * 0.32);
    this.audio.playWhistle();
  }

  onMouseMove(event) {
    if (this.state !== CONFIG.states.AIMING) {
      return;
    }

    const rect = this.canvas.getBoundingClientRect();
    const x = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    const y = clamp((event.clientY - rect.top) / rect.height, 0, 1);
    this.aimNormalized.x = x * 2 - 1;
    this.aimNormalized.y = 1 - y;
    this.ui.setAimReticle(event.clientX, event.clientY);
  }

  onMouseDown(event) {
    if (event.button !== 0 || this.state !== CONFIG.states.AIMING) {
      return;
    }

    this.enableAudio(false);
    this.isCharging = true;
    this.chargeElapsed = 0;
    this.currentPower = 0;
    this.ui.setPowerBar(0);
  }

  onMouseUp(event) {
    if (event.button !== 0 || this.state !== CONFIG.states.AIMING || !this.isCharging) {
      return;
    }

    this.isCharging = false;
    this.fireShot(Math.max(0.08, this.currentPower));
  }

  fireShot(power = 0.58) {
    if (!this.currentRoutine || this.state !== CONFIG.states.AIMING) {
      return;
    }

    const routine = this.currentRoutine;
    let endX = lerp(-CONFIG.goal.halfWidth, CONFIG.goal.halfWidth, (this.aimNormalized.x + 1) / 2);
    let endY = lerp(0, CONFIG.goal.height, this.aimNormalized.y);

    if (routine.forcedSide === 'left') {
      endX = Math.min(endX, -0.42 - Math.random() * 0.95);
    } else if (routine.forcedSide === 'right') {
      endX = Math.max(endX, 0.42 + Math.random() * 0.95);
    }

    endX += (Math.random() * 2 - 1) * routine.variance * 2.8;
    endY += (Math.random() * 2 - 1) * routine.variance * 1.6;

    const speedMultiplier = this.settings.shotSpeedMultiplier * (0.8 + power * 0.4);
    const flightTime = routine.flightTime / speedMultiplier;
    const curlDirection = this.aimNormalized.x === 0 ? (Math.random() > 0.5 ? 1 : -1) : Math.sign(this.aimNormalized.x);
    const curl = routine.curlStrength * curlDirection;

    this.shotParams = {
      routineId: routine.id,
      routineName: routine.name,
      startX: CONFIG.ball.start.x,
      startY: CONFIG.ball.start.y,
      startZ: CONFIG.ball.start.z,
      endX,
      endY,
      endZ: CONFIG.goal.frontZ,
      curl,
      maxHeight: 0.35 + routine.heightFactor * (1.5 + power * 0.8),
      flightTime,
      hasAnticipation: Boolean(routine.hasAnticipation),
      totalDuration: flightTime + (routine.hasAnticipation ? 0.45 : 0),
      power,
    };

    this.startInPlay(this.shotParams);
  }

  startInPlay(shotParams) {
    this.shotParams = shotParams;
    this.shotElapsed = 0;
    this.gkAction = null;
    this.gkActionTime = Infinity;
    const difficulty = CONFIG.gkDifficultyWindows[this.settings.gkDifficulty];
    this.gkCommitDeadline = shotParams.totalDuration * lerp(difficulty.min, difficulty.max, Math.random());
    this.renderer.setCamera('goalkeeper');
    this.renderer.animateBall(0, shotParams);
    this.setState(CONFIG.states.IN_PLAY);
    this.audio.playBallHit();
  }

  onGKKeyDown(event) {
    if (this.state !== CONFIG.states.IN_PLAY || this.gkAction) {
      return;
    }

    const key = event.key.toLowerCase();
    if (!['a', 'd'].includes(key)) {
      return;
    }

    if (this.shotElapsed > this.gkCommitDeadline) {
      return;
    }

    this.gkAction = key === 'a' ? 'left' : 'right';
    this.gkActionTime = this.shotElapsed;
    this.renderer.animateGoalkeeper(this.gkAction, 0);
  }

  update(deltaTime) {
    if (this.state === CONFIG.states.INJECTION) {
      this.injectionElapsed += deltaTime;
      const progress = Math.min(this.injectionElapsed / CONFIG.corner.injectionDuration, 1);
      this.renderer.animateInjection(progress);
      this.renderer.animateDefenderRush(progress);
      if (progress >= 1) {
        this.startStopTrap();
      }
    }

    if (this.state === CONFIG.states.STOP_TRAP) {
      this.stopTrapElapsed += deltaTime;
      const progress = Math.min(this.stopTrapElapsed / CONFIG.corner.stopTrapDuration, 1);
      this.renderer.animateStopTrap(progress);
      if (progress >= 1) {
        this.startRoutineSelect();
      }
    }

    if (this.state === CONFIG.states.AIMING) {
      this.aimTimeRemaining -= deltaTime;
      this.ui.setAimTimer(this.aimTimeRemaining);

      if (this.isCharging) {
        this.chargeElapsed += deltaTime;
        this.currentPower = clamp(this.chargeElapsed / CONFIG.aiming.chargeDuration, 0, 1);
        this.ui.setPowerBar(this.currentPower * 100);
      }

      if (this.aimTimeRemaining <= 0) {
        this.isCharging = false;
        this.fireShot(Math.max(0.35, this.currentPower || 0.55));
      }
    }

    if (this.state === CONFIG.states.IN_PLAY) {
      this.shotElapsed += deltaTime;
      const progress = clamp(this.shotElapsed / this.shotParams.totalDuration, 0, 1);
      this.renderer.animateBall(progress, this.shotParams);

      if (this.gkAction) {
        const diveProgress = clamp((this.shotElapsed - this.gkActionTime) / CONFIG.goalkeeper.diveDuration, 0, 1);
        this.renderer.animateGoalkeeper(this.gkAction, diveProgress);
      }

      const fakeVisible = Boolean(this.shotParams.hasAnticipation && progress >= 0.12 && progress <= 0.42);
      this.ui.toggleFakeBanner(fakeVisible);

      if (progress >= 1) {
        this.ui.toggleFakeBanner(false);
        this.checkGoal();
      }
    }

    if (this.state === CONFIG.states.RESULT) {
      this.resultTimer -= deltaTime;
      if (this.resultTimer <= 0) {
        this.startReplay();
      }
    }

    if (this.state === CONFIG.states.REPLAY) {
      this.replayTimer -= deltaTime;
      this.replayShotElapsed += deltaTime * 0.48;
      const progress = clamp(this.replayShotElapsed / this.shotParams.totalDuration, 0, 1);
      this.renderer.animateBall(progress, this.shotParams);

      if (this.gkAction) {
        const diveProgress = clamp((this.replayShotElapsed - this.gkActionTime) / CONFIG.goalkeeper.diveDuration, 0, 1);
        this.renderer.animateGoalkeeper(this.gkAction, diveProgress);
      }

      if (this.replayTimer <= 0) {
        this.finishRound();
      }
    }
  }

  checkGoal() {
    const { endX, endY } = this.shotParams;
    let result = 'MISS';
    let subtext = 'No points — the effort misses the target.';
    let cssClass = 'miss';

    const isMiss = Math.abs(endX) > CONFIG.goal.halfWidth || endY > CONFIG.goal.height || endY < 0;

    if (!isMiss) {
      const isSave = (this.gkAction === 'left' && endX < 0) || (this.gkAction === 'right' && endX > 0);
      if (isSave) {
        result = 'SAVE';
        subtext = 'Goalkeeper reads the routine and shuts the door.';
        cssClass = 'save';
        this.scores.goalkeeper += 1;
        this.audio.playSave();
      } else {
        result = 'GOAL';
        subtext = 'Shooter converts the short corner.';
        cssClass = 'goal';
        this.scores.shooter += 1;
        this.renderer.spawnGoalParticles(this.renderer.getBallPosition());
        this.audio.playGoal();
      }
    } else {
      this.audio.playMiss();
    }

    this.pendingResult = {
      result,
      subtext,
      cssClass,
      routineName: this.currentRoutine?.name || this.shotParams.routineName,
      round: this.roundNumber,
    };

    this.showResult(result === 'GOAL' ? 'GOAL!' : result === 'SAVE' ? 'SAVE!' : 'MISS!', cssClass, subtext);
  }

  showResult(text, cssClass, subtext) {
    this.updateScoreboard();
    this.ui.showResult(text, cssClass, subtext);
    this.resultTimer = CONFIG.results.resultDuration;
    this.setState(CONFIG.states.RESULT);
  }

  startReplay() {
    this.replayTimer = CONFIG.results.replayDuration;
    this.replayShotElapsed = 0;
    this.renderer.resetPositions();
    this.renderer.setCamera('replay');
    this.setState(CONFIG.states.REPLAY);
  }

  finishRound() {
    this.roundHistory.push({
      round: this.pendingResult.round,
      routineName: this.pendingResult.routineName,
      result: this.pendingResult.result,
    });

    if (this.shouldEndMatch()) {
      this.handleMatchEnd();
      return;
    }

    this.roundNumber += 1;
    this.startRound();
  }

  shouldEndMatch() {
    const targetWins = Math.ceil(this.totalRounds / 2);
    if (this.scores.shooter >= targetWins || this.scores.goalkeeper >= targetWins) {
      return true;
    }

    if (this.roundNumber >= this.totalRounds && this.scores.shooter !== this.scores.goalkeeper) {
      return true;
    }

    return false;
  }

  handleMatchEnd() {
    const winner = this.scores.shooter > this.scores.goalkeeper ? 'Shooter' : 'Goalkeeper';
    this.ui.showMatchEnd(winner, this.scores.shooter, this.scores.goalkeeper, this.roundHistory);
    this.setState(CONFIG.states.MATCH_END);
  }

  updateScoreboard() {
    const roundLabel = this.ui.updateRound(this.roundNumber, this.totalRounds);
    this.ui.updateScore(this.scores.shooter, this.scores.goalkeeper, roundLabel);
  }

  gameLoop(timestamp) {
    const deltaTime = this.lastTimestamp ? (timestamp - this.lastTimestamp) / 1000 : 0;
    this.lastTimestamp = timestamp;
    const elapsed = timestamp / 1000;

    this.update(deltaTime);
    this.renderer.updateEffects(deltaTime, elapsed);
    this.renderer.render();

    window.requestAnimationFrame(this.boundLoop);
  }
}
