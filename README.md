# 🏑 Short Corner Star

A fast, competitive two-player **3D hockey short-corner simulator** running entirely in the browser. One player picks the routine and fires; the other dives with **A / D** to own the goalmouth.

![Short Corner Star screenshot placeholder](https://placehold.co/860x460/0a1628/7ab8ff?text=Short+Corner+Star)

---

## Features

- **6 short corner routines** — Drag Flick, Direct Hit, Slip Left, Slip Right, Dummy, Fake Stop, each with unique speed, arc, curl and variance physics
- **Full 3D scene** built with [Three.js](https://threejs.org/): grass pitch, D-circle & penalty spot markings, white goal frame with net, 4 stadium stands with 400 animated crowd fans
- **Ball trail & particles** — 8-point ghost trail on every shot, gold particle burst on goals
- **Shooter controls** — 5-second aim window, mouse reticle, hold-to-charge power bar
- **Goalkeeper controls** — A/D keys trigger an easeOutCubic dive animation; three reaction-difficulty levels
- **Three camera views** — behind-shooter aim view → goalkeeper view during flight → orbiting slow-motion replay
- **Synthesised audio** (Web Audio API) — whistle, ball hit, goal fanfare, save thud, continuous crowd ambience
- **Configurable match settings** — Best of 3 / 5 / 7, Day / Night / Indoor stadium, shot speed %, crowd volume — all persisted to `localStorage`
- **No build step** — pure HTML + CSS + JavaScript ES modules, Three.js loaded via CDN

---

## Controls

| Player | Action | Key / Input |
|---|---|---|
| **Shooter** | Aim | Move mouse over canvas |
| **Shooter** | Charge power | Hold left mouse button |
| **Shooter** | Fire shot | Release left mouse button |
| **Goalkeeper** | Dive left | `A` |
| **Goalkeeper** | Dive right | `D` |

> The shooter selects their routine first (goalkeeper looks away), then both players act simultaneously once the ball is in flight.

---

## Running locally

The game is a static site with **no build step**. You just need a local HTTP server — browsers block ES module imports from `file://` URLs.

### Option 1 — Node.js `http-server` (recommended)

```bash
# Install once (requires Node.js 16+)
npm install -g http-server

# Clone the repo
git clone https://github.com/m1ckr1sk/short-corner-star.git
cd short-corner-star

# Serve on port 8080
http-server -p 8080 --cors

# Open in browser
# http://localhost:8080
```

### Option 2 — Python (no install needed)

```bash
git clone https://github.com/m1ckr1sk/short-corner-star.git
cd short-corner-star

# Python 3
python -m http.server 8080

# Python 2
python -m SimpleHTTPServer 8080

# Open in browser
# http://localhost:8080
```

### Option 3 — VS Code Live Server extension

1. Install the [Live Server](https://marketplace.visualstudio.com/items?itemName=ritwickdey.LiveServer) extension
2. Open the project folder in VS Code
3. Right-click `index.html` → **Open with Live Server**

### Option 4 — Node.js one-liner (no global install)

```bash
npx serve .
```

---

## Browser compatibility

| Browser | Support |
|---|---|
| Chrome / Edge 89+ | ✅ Full support |
| Firefox 108+ | ✅ Full support |
| Safari 16.4+ | ✅ Full support |
| Mobile (touch) | ⚠️ Keyboard controls require a connected keyboard |

> **ImportMap** support (required for the Three.js ES module import) is available in all modern browsers listed above.

---

## Project structure

```
short-corner-star/
├── index.html          # HTML shell, screen overlays, importmap
├── css/
│   └── style.css       # All styling — screens, HUDs, buttons, reticle
├── js/
│   ├── main.js         # Entry point — instantiates Game and starts loop
│   ├── config.js       # All constants, routine definitions, settings helpers
│   ├── game.js         # State machine, input handling, game logic
│   ├── renderer.js     # Three.js scene, models, lighting, cameras, effects
│   ├── audio.js        # Web Audio API synthesised sound effects
│   └── ui.js           # DOM screen / HUD management
└── BRIEF.md            # Original design brief
```

---

## Game flow

```
MENU → ROLE INTRO → ROUND START
  → ROUTINE SELECT (shooter picks, GK looks away)
  → AIMING (mouse aim + power charge, 5 s timer)
  → IN PLAY (ball flies, GK presses A or D)
  → RESULT (GOAL / SAVE / MISS, 2 s)
  → REPLAY (slow-motion orbit camera, 3 s)
  → ROUND START  ← loops until match winner
  → MATCH END
```

---

## Settings

All settings are saved to `localStorage` and persist between sessions.

| Setting | Options | Default |
|---|---|---|
| Match format | Best of 3 / 5 / 7 | Best of 5 |
| Stadium | Day / Night / Indoor | Day |
| Shot speed | 50 % – 150 % | 100 % |
| GK difficulty | Easy / Normal / Hard | Normal |
| Crowd volume | 0 % – 100 % | 55 % |

---

## Licence

[MIT](LICENSE)
