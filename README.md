# KESTREL — Skyline Swing 3D

An original 3D cel-shaded rooftop-swinging superhero simulation game built with **TypeScript**, **Three.js**, and **Vite**, packaged as a reusable embeddable plugin via `init(container, options)`.

## Concept & Visual Style

- **Original Hero — KESTREL**: Cobalt-teal (`#0F3D5E`), cloud ivory (`#F6F2E8`), solar gold (`#F2A900`), and ember coral (`#E85D2A`) suit with a custom geometric wing-diamond emblem, glowing amber visor lenses, twin velocity-driven collar ribbons, 3-step cel shading, and inverted-hull ink outlines.
- **City — Sunbay Harbour**: Dense sunlit skyline with procedural glass curtain-wall facades, crisp architectural ink edgework, emerald parks with fountains and instanced trees, a seamless teal bay with marina piers and animated boats leaving wakes, drifting sunlit clouds, and the original **Helios Twin Spire** golden landmark tower joined by elevated skybridges.

## Features

- **Click / Tap to Swing**: Raycast any highlighted building rooftop in range to fire a graphic coiled grapple line and swing on smooth pendulum arcs.
- **Mid-Air Chaining & Boost**: Click another in-range tower mid-swing to chain momentum, or press `Space` to release into an acrobatic boosted flip.
- **Range Highlighting & Hover Reticle**: In-range rooftops show subtle cyan rings; hovering turns the target gold with a spinning rooftop reticle and HUD readout.
- **Third-Person Chase Camera**: Smooth damped follow with velocity-based FOV kick, drag-to-orbit look, scroll/pinch zoom, subtle landing screen shake, and scenic menu orbit.
- **Modes**:
  - **Free Roam** — Endless target beacons, combos, and an `END` button to inspect run stats anytime.
  - **Time Trial (90s)** — Hit as many glowing rooftop beacons as possible with combo multipliers, local best-score tracking, and `S / A / B / C` ranks.
- **Screens**: Start menu, HUD with live 2D canvas **Mini-map**, offscreen target pointer, Pause, Settings (sound on/off, volume, camera sensitivity, graphics quality `LOW / MED / HIGH`), and Results.
- **Procedural Audio**: Web Audio synthesizer for grapple snaps, wind rush scaled by velocity, landing thuds, boost chimes, and combo fanfares (no external audio assets).
- **Floating Comic SFX Callouts**: Screen-projected `SNAP!`, `WHOOSH!`, `SOAR!`, `BOOST!`, `LAND!`, and `COMBO!` popups.

## Controls

| Action | Desktop | Touch / Mobile |
| --- | --- | --- |
| Grapple & Swing | Left-click a highlighted tower | Tap a highlighted tower |
| Orbit Camera | Click & drag | Single-finger drag |
| Zoom Camera | Mouse wheel | Two-finger pinch |
| Mid-Air Boost Release | `Space` | — |
| Reset to Starting Roof | `R` (or `↺` button) | `↺` button |
| Pause / Resume | `Esc` or `P` (or `❚❚` button) | `❚❚` button |

## Local Setup

```bash
npm install
npm run dev        # Start local Vite dev server (http://127.0.0.1:5173)
npm run typecheck  # Strict TypeScript check
npm run build      # Build standalone demo app -> dist/app
npm run build:lib  # Build reusable plugin (ES + UMD + CSS + .d.ts) -> dist/lib
```

## Embedding as a Plugin

Import `init` and the scoped stylesheet (`ks-*` class prefix prevents conflicts with host page styles):

```ts
import { init } from 'kestrel-swing';
import 'kestrel-swing/style.css';

const game = init('#game-container', {
  mode: 'time-trial',
  autoStart: false,
  maxGrappleRange: 145,
  timeTrialDuration: 90,
  settings: {
    soundEnabled: true,
    soundVolume: 0.7,
    cameraSensitivity: 1.0,
    quality: 'high',
  },
  onCheckpoint: ({ score, combo, checkpoints, buildingName }) => {
    console.log(`Hit ${buildingName}! #${checkpoints} (x${combo}) -> ${score}`);
  },
  onResults: (results) => {
    console.log(`Rank ${results.rank}, Score ${results.score}`);
  },
  onPhaseChange: (phase) => {
    console.log('Phase:', phase);
  },
});
```

### Controller API (`GameInstance`)

- `game.start(mode?)` — Start a new session (`'free-roam'` or `'time-trial'`).
- `game.pause()` / `game.resume()` — Pause or resume simulation.
- `game.returnToMenu()` — Return to the live orbiting Start Menu.
- `game.setMode(mode)` — Switch mode.
- `game.updateSettings(partial)` — Live-update sound, volume, camera sensitivity, or graphics quality.
- `game.getState()` — Returns a snapshot (`score`, `combo`, `timeRemaining`, `speedKmh`, `swingState`, etc.).
- `game.destroy()` — Disposes WebGL resources, listeners, `ResizeObserver`, AudioContext, and injected DOM.

## Project Structure

```text
src/
├── index.ts                 # Public plugin entry: init(container, options)
├── main.ts                  # Standalone demo host page bootstrap
├── types.ts                 # Shared interfaces & plugin API types
├── styles.css               # Scoped .ks-* comic-book UI styles
├── core/
│   ├── GameEngine.ts        # Main loop, lighting, quality presets & lifecycle
│   ├── toon.ts              # 3-step/4-step toon gradient maps & ink outline helpers
│   └── EventEmitter.ts      # Lightweight typed event emitter
├── city/
│   ├── CityBuilder.ts       # Skyline grid, highlights, hover reticle & coordination
│   ├── LandmarkTower.ts     # Helios Twin Spire golden waterfront landmark
│   ├── FacadeTextures.ts    # Procedural glass/mullion/gold/water/road canvas textures
│   ├── Waterfront.ts        # Seamless bay ocean, piers & animated boats with wakes
│   ├── ParksAndProps.ts     # Parks, fountains & instanced cel-shaded trees
│   └── SkyAndClouds.ts      # Sunlit sky gradient dome, sun disc & drifting clouds
├── hero/
│   └── HeroRig.ts           # Original KESTREL rig, emblem, scarf ribbons & poses
├── movement/
│   ├── SwingController.ts   # Pendulum swing physics & landing state machine
│   └── GrappleLine.ts       # Graphic comic grapple tether & anchor burst
├── camera/
│   └── ChaseCamera.ts       # Third-person chase, orbit drag, FOV kick & shake
├── input/
│   └── InputManager.ts      # Unified mouse/touch click-to-swing & hotkeys
├── missions/
│   └── MissionManager.ts    # Free Roam & Time Trial beacons, scoring & ranks
├── audio/
│   └── SoundEngine.ts       # Procedural Web Audio synthesizer
└── ui/
    ├── UIManager.ts         # Menu, HUD, Pause, Settings, Results & SFX popups
    └── MiniMap.ts           # High-DPI 2D canvas mini-map
```

## Performance Notes

- **60 FPS target on mid-range laptops**: Shared procedural canvas textures, instanced park trees (3 draw calls total), lightweight `EdgesGeometry` architectural linework, and 3 live graphics quality tiers (`low`: 1.0 DPR / no shadows, `medium`: ≤1.5 DPR / 1024px PCF shadows, `high`: ≤2.0 DPR / 2048px PCFSoft shadows).
- Responsive `ResizeObserver` adapts the WebGL canvas and UI automatically to any host container size.
