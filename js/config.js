const STORAGE_KEY = 'short-corner-star-settings';

export const DEFAULT_SETTINGS = {
  matchFormat: 5,
  stadium: 'day',
  shotSpeedMultiplier: 1,
  gkDifficulty: 'normal',
  crowdVolume: 0.55,
};

const sanitizeSettings = (value = {}) => ({
  matchFormat: [3, 5, 7].includes(Number(value.matchFormat)) ? Number(value.matchFormat) : DEFAULT_SETTINGS.matchFormat,
  stadium: ['day', 'night', 'indoor'].includes(value.stadium) ? value.stadium : DEFAULT_SETTINGS.stadium,
  shotSpeedMultiplier: Number.isFinite(Number(value.shotSpeedMultiplier))
    ? Math.min(1.5, Math.max(0.5, Number(value.shotSpeedMultiplier)))
    : DEFAULT_SETTINGS.shotSpeedMultiplier,
  gkDifficulty: ['easy', 'normal', 'hard'].includes(value.gkDifficulty) ? value.gkDifficulty : DEFAULT_SETTINGS.gkDifficulty,
  crowdVolume: Number.isFinite(Number(value.crowdVolume))
    ? Math.min(1, Math.max(0, Number(value.crowdVolume)))
    : DEFAULT_SETTINGS.crowdVolume,
});

export function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? sanitizeSettings(JSON.parse(raw)) : { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  const merged = sanitizeSettings({ ...loadSettings(), ...settings });
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // Ignore localStorage failures.
  }
  return merged;
}

export const CONFIG = {
  storageKey: STORAGE_KEY,
  states: {
    MENU: 'MENU',
    SETTINGS: 'SETTINGS',
    ROLE_INTRO: 'ROLE_INTRO',
    ROUND_START: 'ROUND_START',
    INJECTION: 'INJECTION',
    STOP_TRAP: 'STOP_TRAP',
    ROUTINE_SELECT: 'ROUTINE_SELECT',
    AIMING: 'AIMING',
    IN_PLAY: 'IN_PLAY',
    RESULT: 'RESULT',
    REPLAY: 'REPLAY',
    MATCH_END: 'MATCH_END',
  },
  field: {
    width: 30,
    depth: 25,
    positionZ: -6,
    grassColor: 0x2d8a2d,
    goalLineZ: -12,
    penaltySpotZ: -5.6,
    dCircleRadius: 14,
  },
  goal: {
    width: 3.66,
    height: 2.14,
    depth: 1.2,
    halfWidth: 1.83,
    frontZ: -12,
    backZ: -13.2,
    postThickness: 0.08,
  },
  ball: {
    radius: 0.12,
    start: { x: 0, y: 0.12, z: 1 },
    trailLength: 8,
  },
  goalkeeper: {
    position: { x: 0, y: 0, z: -11.7 },
    diveDistance: 1.5,
    diveDuration: 0.4,
    color: 0xffdd00,
    helmetColor: 0xb58f00,
  },
  cameras: {
    shooter: { position: [0, 2.2, 6], lookAt: [0, 1.0, -12] },
    goalkeeper: { position: [0, 1.8, -10.5], lookAt: [0, 1.0, 2] },
    replay: { position: [8, 3, -7], lookAt: [0, 1.0, -12] },
  },
  stadiumPresets: {
    day: {
      label: 'Day',
      background: 0x87c8ff,
      ambient: 0.7,
      directional: 1.2,
    },
    night: {
      label: 'Night',
      background: 0x09101e,
      ambient: 0.15,
      floodlights: 1.5,
    },
    indoor: {
      label: 'Indoor',
      background: 0xbfd4df,
      ambient: 0.9,
      overhead: 0.65,
    },
  },
  routines: [
    {
      id: 'drag-flick',
      name: 'Drag Flick',
      description: 'Explosive lifted release with whip and curl toward the corners.',
      icon: '🏑',
      accent: '#ff8f5a',
      speed: 33,
      heightFactor: 0.9,
      curlStrength: 0.25,
      variance: 0.08,
      flightTime: 0.65,
    },
    {
      id: 'hit',
      name: 'Direct Hit',
      description: 'Fast, flat strike. Low trajectory, minimal curve, ruthless pace.',
      icon: '💥',
      accent: '#63a7ff',
      speed: 45,
      heightFactor: 0.2,
      curlStrength: 0,
      variance: 0.05,
      flightTime: 0.42,
    },
    {
      id: 'slip-left',
      name: 'Slip Left',
      description: 'Disguise and slide the ball left to force a quick diving read.',
      icon: '↙️',
      accent: '#7ddc7a',
      speed: 28,
      heightFactor: 0.3,
      curlStrength: 0,
      variance: 0.12,
      forcedSide: 'left',
      flightTime: 0.55,
    },
    {
      id: 'slip-right',
      name: 'Slip Right',
      description: 'Late slip to the right with a flatter, deceptive end point.',
      icon: '↘️',
      accent: '#48d7ff',
      speed: 28,
      heightFactor: 0.3,
      curlStrength: 0,
      variance: 0.12,
      forcedSide: 'right',
      flightTime: 0.55,
    },
    {
      id: 'dummy',
      name: 'Dummy',
      description: 'A twitch forward, a heartbeat of pause, then the real launch.',
      icon: '🎭',
      accent: '#c78dff',
      speed: 25,
      heightFactor: 0.6,
      curlStrength: 0.4,
      variance: 0.15,
      flightTime: 0.78,
      hasAnticipation: true,
    },
    {
      id: 'fake-stop',
      name: 'Fake Stop',
      description: 'Tempo breaker with drag, delay and uneven release point.',
      icon: '🌀',
      accent: '#ffd166',
      speed: 22,
      heightFactor: 0.4,
      curlStrength: 0.15,
      variance: 0.2,
      flightTime: 0.9,
    },
  ],
  aiming: {
    timeLimit: 5,
    chargeDuration: 2,
  },
  results: {
    resultDuration: 2,
    replayDuration: 3,
  },
  gkDifficultyWindows: {
    easy: { min: 0.72, max: 0.9 },
    normal: { min: 0.55, max: 0.78 },
    hard: { min: 0.4, max: 0.62 },
  },
  particles: {
    count: 20,
    life: 0.8,
  },
  crowd: {
    fanColors: [0xff4d4d, 0x4d79ff, 0xffffff, 0x5ad66f],
  },
  corner: {
    injectionDuration: 1.1,
    stopTrapDuration: 0.65,
    // Injector stands on the backline, right side (≥10 m from the nearest post)
    injectorPos: { x: 5.2, y: 0, z: -12 },
    // Stopper receives at the top of the D (ball.start position)
    stopperPos: { x: 0, y: 0, z: 1 },
    // Four field defenders start just behind the goal and rush out
    defenderStart: [
      { x: -1.5, z: -13.5 },
      { x: -0.5, z: -13.5 },
      { x:  0.5, z: -13.5 },
      { x:  1.5, z: -13.5 },
    ],
    defenderEnd: [
      { x: -2.6, z: -10.3 },
      { x: -0.8, z:  -9.8 },
      { x:  0.8, z:  -9.8 },
      { x:  2.6, z: -10.3 },
    ],
  },
};

export const ROUTINE_LOOKUP = Object.fromEntries(CONFIG.routines.map((routine) => [routine.id, routine]));
