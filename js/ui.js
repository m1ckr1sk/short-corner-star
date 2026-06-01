export class UI {
  constructor() {
    this.screens = [...document.querySelectorAll('.screen')];
    this.huds = [...document.querySelectorAll('.hud')];
    this.refs = {
      scoreboardHud: document.getElementById('scoreboard-hud'),
      aimHud: document.getElementById('aim-hud'),
      scoreboardText: document.getElementById('scoreboard-text'),
      roundTitle: document.getElementById('round-title'),
      roundScore: document.getElementById('round-score'),
      resultText: document.getElementById('result-text'),
      resultSubtext: document.getElementById('result-subtext'),
      matchEndTitle: document.getElementById('match-end-title'),
      matchEndSummary: document.getElementById('match-end-summary'),
      matchEndRounds: document.getElementById('match-end-rounds'),
      routineGrid: document.getElementById('routine-grid'),
      aimReticle: document.getElementById('aim-reticle'),
      powerBarFill: document.getElementById('power-bar-fill'),
      aimTimer: document.getElementById('aim-timer'),
      replayBanner: document.getElementById('replay-banner'),
      fakeBanner: document.getElementById('fake-banner'),
      injectionBanner: document.getElementById('injection-banner'),
      stopBanner: document.getElementById('stop-banner'),
      audioUnlock: document.getElementById('audio-unlock'),
      menuScreen: document.getElementById('menu-screen'),
      settingsScreen: document.getElementById('settings-screen'),
      roleIntroScreen: document.getElementById('role-intro-screen'),
      roundStartScreen: document.getElementById('round-start-screen'),
      routineSelectScreen: document.getElementById('routine-select-screen'),
      resultScreen: document.getElementById('result-screen'),
      matchEndScreen: document.getElementById('match-end-screen'),
    };
  }

  showScreen(id) {
    this.screens.forEach((screen) => screen.classList.add('hidden'));
    if (id && this.refs[id]) {
      this.refs[id].classList.remove('hidden');
    }
  }

  showHUD(id) {
    if (this.refs[id]) {
      this.refs[id].classList.remove('hidden');
    }
  }

  hideAllHUDs() {
    this.huds.forEach((hud) => hud.classList.add('hidden'));
    this.refs.aimReticle.classList.add('hidden');
    this.toggleReplayBanner(false);
    this.toggleFakeBanner(false);
    this.toggleInjectionBanner(false);
    this.toggleStopBanner(false);
  }

  updateScore(shooter, goalkeeper, roundLabel = '') {
    this.refs.scoreboardText.textContent = `Shooter ${shooter} - GK ${goalkeeper}${roundLabel ? ` | ${roundLabel}` : ''}`;
    this.refs.roundScore.textContent = `Shooter ${shooter} - Goalkeeper ${goalkeeper}`;
  }

  updateRound(round, total) {
    const label = round > total ? `Sudden Death ${round - total}` : `Round ${round} of ${total}`;
    this.refs.roundTitle.textContent = label;
    return label;
  }

  showResult(text, cssClass, subtext = '') {
    this.refs.resultText.textContent = text;
    this.refs.resultText.className = `result-text ${cssClass}`;
    this.refs.resultSubtext.textContent = subtext;
  }

  setAimReticle(x, y) {
    this.refs.aimReticle.classList.remove('hidden');
    this.refs.aimReticle.style.left = `${x}px`;
    this.refs.aimReticle.style.top = `${y}px`;
  }

  setPowerBar(pct) {
    this.refs.powerBarFill.style.height = `${Math.max(0, Math.min(100, pct))}%`;
  }

  setAimTimer(seconds) {
    this.refs.aimTimer.textContent = `${Math.max(0, seconds).toFixed(1)}s`;
  }

  populateRoutines(routines, onSelect) {
    this.refs.routineGrid.innerHTML = '';
    routines.forEach((routine) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'routine-card';
      card.style.borderLeftColor = routine.accent;
      card.innerHTML = `
        <div class="routine-icon">${routine.icon}</div>
        <div class="routine-title">${routine.name}</div>
        <div class="routine-desc">${routine.description}</div>
      `;
      card.addEventListener('click', () => onSelect(routine.id));
      this.refs.routineGrid.appendChild(card);
    });
  }

  showMatchEnd(winner, scoreP1, scoreP2, rounds) {
    this.refs.matchEndTitle.textContent = `${winner} Wins!`;
    this.refs.matchEndSummary.textContent = `Final score: Shooter ${scoreP1} - Goalkeeper ${scoreP2}`;
    this.refs.matchEndRounds.innerHTML = '';

    rounds.forEach((round) => {
      const row = document.createElement('div');
      row.className = 'round-history-item';
      row.innerHTML = `
        <span>Round ${round.round}</span>
        <span>${round.routineName}</span>
        <strong>${round.result}</strong>
      `;
      this.refs.matchEndRounds.appendChild(row);
    });
  }

  showRoleIntro() {
    this.showScreen('roleIntroScreen');
  }

  toggleReplayBanner(visible) {
    this.refs.replayBanner.classList.toggle('hidden', !visible);
  }

  toggleFakeBanner(visible) {
    this.refs.fakeBanner.classList.toggle('hidden', !visible);
  }

  toggleInjectionBanner(visible) {
    this.refs.injectionBanner.classList.toggle('hidden', !visible);
  }

  toggleStopBanner(visible) {
    this.refs.stopBanner.classList.toggle('hidden', !visible);
  }

  setAudioPrompt(visible, text = 'Click to play with audio') {
    this.refs.audioUnlock.textContent = text;
    this.refs.audioUnlock.classList.toggle('hidden', !visible);
  }
}
