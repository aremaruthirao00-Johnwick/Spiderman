import type { ParkZone } from '../city/ParksAndProps';
import type {
  BuildingInfo,
  ComicCallout,
  GameMode,
  GamePhase,
  GameResults,
  GameSettings,
  GameSnapshot,
  GraphicsQuality,
} from '../types';
import { MiniMap } from './MiniMap';

export interface UICallbacks {
  onStart: (mode: GameMode) => void;
  onPause: () => void;
  onResume: () => void;
  onReturnToMenu: () => void;
  onRestart: () => void;
  onResetHero: () => void;
  onSettingsChange: (partial: Partial<GameSettings>) => void;
  onFinishFreeRoam: () => void;
  onUiClick: () => void;
}

const EMBLEM_SVG = `
<svg class="ks-emblem" viewBox="0 0 64 64" aria-hidden="true">
  <rect x="2" y="2" width="60" height="60" rx="12" fill="#0F3D5E" stroke="#131B2B" stroke-width="4"/>
  <path d="M32 10L42 32L32 54L22 32Z" fill="#F6F2E8" stroke="#131B2B" stroke-width="3" stroke-linejoin="round"/>
  <path d="M6 21L26 31L11 40Z" fill="#F2A900" stroke="#131B2B" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M58 21L38 31L53 40Z" fill="#E85D2A" stroke="#131B2B" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M32 20L36 32L32 44L28 32Z" fill="#0F3D5E"/>
</svg>`;

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

export class UIManager {
  private readonly root: HTMLElement;
  private readonly callbacks: UICallbacks;
  private readonly miniMap = new MiniMap();

  private readonly menuLayer: HTMLDivElement;
  private readonly hudLayer: HTMLDivElement;
  private readonly pauseLayer: HTMLDivElement;
  private readonly settingsLayer: HTMLDivElement;
  private readonly resultsLayer: HTMLDivElement;
  private readonly calloutLayer: HTMLDivElement;
  private readonly targetPointer: HTMLDivElement;

  private readonly scoreVal: HTMLElement;
  private readonly timerLabel: HTMLElement;
  private readonly timerVal: HTMLElement;
  private readonly comboVal: HTMLElement;
  private readonly comboFill: HTMLElement;
  private readonly targetNameEl: HTMLElement;
  private readonly targetDistEl: HTMLElement;
  private readonly speedVal: HTMLElement;
  private readonly hoverChip: HTMLElement;
  private readonly soundHudBtn: HTMLButtonElement;
  private readonly finishBtn: HTMLButtonElement;

  // Settings controls
  private readonly soundToggleBtn: HTMLButtonElement;
  private readonly volSlider: HTMLInputElement;
  private readonly volText: HTMLElement;
  private readonly sensSlider: HTMLInputElement;
  private readonly sensText: HTMLElement;
  private readonly qualityBtns: Record<GraphicsQuality, HTMLButtonElement>;

  // Results refs
  private readonly resRank: HTMLElement;
  private readonly resMode: HTMLElement;
  private readonly resScore: HTMLElement;
  private readonly resBest: HTMLElement;
  private readonly resCheckpoints: HTMLElement;
  private readonly resCombo: HTMLElement;
  private readonly resSwings: HTMLElement;
  private readonly resTime: HTMLElement;
  private readonly resSwitchBtn: HTMLButtonElement;

  private settingsReturnPhase: GamePhase = 'menu';
  private lastPhase: GamePhase = 'menu';

  constructor(container: HTMLElement, callbacks: UICallbacks) {
    this.root = container;
    this.callbacks = callbacks;

    // 1. Start Menu
    this.menuLayer = document.createElement('div');
    this.menuLayer.className = 'ks-layer ks-menu-overlay';
    this.menuLayer.innerHTML = `
      <div class="ks-menu-stack">
        <div class="ks-brand-row">
          ${EMBLEM_SVG}
          <div>
            <span class="ks-kicker">Sunbay Harbour · 3D Plugin</span>
            <div class="ks-subtitle">SKYLINE SWING</div>
          </div>
        </div>
        <h1 class="ks-title">KESTREL</h1>
        <p class="ks-menu-desc">
          Click or tap any lit glass tower to fire your grapple line and carve across Sunbay Harbour toward the Helios Twin Spire.
        </p>
        <div class="ks-menu-actions">
          <button type="button" class="ks-btn ks-btn-primary" data-action="start-roam">Free Roam</button>
          <button type="button" class="ks-btn ks-btn-accent" data-action="start-trial">Time Trial · 90s</button>
          <button type="button" class="ks-btn" data-action="open-settings">Settings</button>
        </div>
        <div class="ks-menu-meta">
          <span class="ks-keycap">Click / Tap: Grapple</span>
          <span class="ks-keycap">Drag: Orbit Camera</span>
          <span class="ks-keycap">Space: Mid-Air Boost</span>
          <span class="ks-keycap">R: Reset Roof</span>
        </div>
      </div>
    `;

    // 2. Game HUD
    this.hudLayer = document.createElement('div');
    this.hudLayer.className = 'ks-layer ks-hidden';
    this.hudLayer.innerHTML = `
      <div class="ks-hud-top">
        <div class="ks-hud-group">
          <div class="ks-stats-strip">
            <div class="ks-stat-box">
              <div class="ks-stat-label">Score</div>
              <div class="ks-stat-val" data-ref="score">0</div>
            </div>
            <div class="ks-stat-box">
              <div class="ks-stat-label" data-ref="timer-label">Time</div>
              <div class="ks-stat-val ks-accent" data-ref="timer">0:00</div>
            </div>
            <div class="ks-stat-box ks-combo-box">
              <div class="ks-stat-label">Combo</div>
              <div class="ks-stat-val" data-ref="combo">x1</div>
              <div class="ks-combo-track"><div class="ks-combo-fill" data-ref="combo-fill"></div></div>
            </div>
          </div>
          <div class="ks-target-banner">
            <span class="ks-target-dot"></span>
            <span data-ref="target-name">Target</span>
            <span style="font-family:'JetBrains Mono',monospace;font-size:0.78rem;" data-ref="target-dist">0m</span>
          </div>
        </div>
        <div class="ks-hud-controls">
          <button type="button" class="ks-icon-btn" data-action="finish-roam" title="Finish & View Results" style="display:none;width:auto;padding:0 10px;font-size:0.75rem;">END</button>
          <button type="button" class="ks-icon-btn" data-action="reset-hero" title="Reset to starting roof (R)">↺</button>
          <button type="button" class="ks-icon-btn" data-action="toggle-sound" title="Toggle Sound">♪</button>
          <button type="button" class="ks-icon-btn" data-action="open-settings-hud" title="Settings">⚙</button>
          <button type="button" class="ks-icon-btn" data-action="pause" title="Pause (Esc)">❚❚</button>
        </div>
      </div>

      <div class="ks-hud-bottom">
        <div class="ks-minimap-frame" data-ref="minimap-slot">
          <div class="ks-minimap-head">
            <span>Sunbay</span>
            <span>● Beacon</span>
          </div>
        </div>
        <div class="ks-hud-right-bottom">
          <div class="ks-hover-chip ks-hidden" data-ref="hover-chip"></div>
          <div class="ks-speed-pill">
            <span class="ks-speed-num" data-ref="speed">0</span>
            <span class="ks-speed-unit">KM/H</span>
          </div>
          <div class="ks-hint-row">
            <span class="ks-keycap">Click Tower</span>
            <span class="ks-keycap">Drag Look</span>
            <span class="ks-keycap">Space Boost</span>
          </div>
        </div>
      </div>
    `;
    this.hudLayer.querySelector('[data-ref="minimap-slot"]')!.appendChild(this.miniMap.canvas);

    // Offscreen directional indicator arrow
    this.targetPointer = document.createElement('div');
    this.targetPointer.className = 'ks-target-pointer ks-hidden';
    this.targetPointer.textContent = '▲';

    // Comic SFX callout layer
    this.calloutLayer = document.createElement('div');
    this.calloutLayer.className = 'ks-callout-layer';

    // 3. Pause Modal
    this.pauseLayer = document.createElement('div');
    this.pauseLayer.className = 'ks-layer ks-modal-backdrop ks-hidden';
    this.pauseLayer.innerHTML = `
      <div class="ks-card ks-modal-card">
        <h2 class="ks-modal-title">PAUSED</h2>
        <div class="ks-modal-actions">
          <button type="button" class="ks-btn ks-btn-primary" data-action="resume">Resume Swing</button>
          <button type="button" class="ks-btn" data-action="restart">Restart Run</button>
          <button type="button" class="ks-btn" data-action="open-settings-pause">Settings</button>
          <button type="button" class="ks-btn ks-btn-teal" data-action="menu">Main Menu</button>
        </div>
      </div>
    `;

    // 4. Settings Modal
    this.settingsLayer = document.createElement('div');
    this.settingsLayer.className = 'ks-layer ks-modal-backdrop ks-hidden';
    this.settingsLayer.innerHTML = `
      <div class="ks-card ks-modal-card">
        <h2 class="ks-modal-title">SETTINGS</h2>
        <div class="ks-setting-row">
          <div class="ks-setting-head">
            <span>Sound Effects</span>
            <button type="button" class="ks-toggle-btn ks-on" data-ref="sound-toggle">ON</button>
          </div>
        </div>
        <div class="ks-setting-row">
          <div class="ks-setting-head">
            <span>Volume</span>
            <span class="ks-setting-mono" data-ref="vol-text">70%</span>
          </div>
          <input class="ks-slider" type="range" min="0" max="100" step="5" value="70" data-ref="vol-slider" />
        </div>
        <div class="ks-setting-row">
          <div class="ks-setting-head">
            <span>Camera Sensitivity</span>
            <span class="ks-setting-mono" data-ref="sens-text">1.0×</span>
          </div>
          <input class="ks-slider" type="range" min="40" max="200" step="10" value="100" data-ref="sens-slider" />
        </div>
        <div class="ks-setting-row">
          <div class="ks-setting-head">
            <span>Graphics Quality</span>
          </div>
          <div class="ks-seg-group">
            <button type="button" class="ks-seg-btn" data-quality="low">LOW</button>
            <button type="button" class="ks-seg-btn" data-quality="medium">MED</button>
            <button type="button" class="ks-seg-btn" data-quality="high">HIGH</button>
          </div>
        </div>
        <button type="button" class="ks-btn ks-btn-primary" data-action="close-settings">Done</button>
      </div>
    `;

    // 5. Results Modal
    this.resultsLayer = document.createElement('div');
    this.resultsLayer.className = 'ks-layer ks-modal-backdrop ks-hidden';
    this.resultsLayer.innerHTML = `
      <div class="ks-card ks-modal-card">
        <div class="ks-rank-row">
          <div class="ks-rank-badge" data-ref="res-rank">A</div>
          <div>
            <h2 class="ks-modal-title" style="margin-bottom:2px;">RUN COMPLETE</h2>
            <div class="ks-setting-mono" data-ref="res-mode">TIME TRIAL</div>
          </div>
        </div>
        <div class="ks-results-grid">
          <div class="ks-result-cell">
            <div class="ks-result-cell-label">Final Score</div>
            <div class="ks-result-cell-val" data-ref="res-score">0</div>
          </div>
          <div class="ks-result-cell">
            <div class="ks-result-cell-label">Best Score</div>
            <div class="ks-result-cell-val" data-ref="res-best">0</div>
          </div>
          <div class="ks-result-cell">
            <div class="ks-result-cell-label">Beacons Hit</div>
            <div class="ks-result-cell-val" data-ref="res-checkpoints">0</div>
          </div>
          <div class="ks-result-cell">
            <div class="ks-result-cell-label">Max Combo</div>
            <div class="ks-result-cell-val" data-ref="res-combo">x0</div>
          </div>
          <div class="ks-result-cell">
            <div class="ks-result-cell-label">Total Swings</div>
            <div class="ks-result-cell-val" data-ref="res-swings">0</div>
          </div>
          <div class="ks-result-cell">
            <div class="ks-result-cell-label">Elapsed Time</div>
            <div class="ks-result-cell-val" data-ref="res-time">0:00</div>
          </div>
        </div>
        <div class="ks-modal-actions-row">
          <button type="button" class="ks-btn ks-btn-primary" data-action="restart">Play Again</button>
          <button type="button" class="ks-btn ks-btn-accent" data-action="switch-mode">Free Roam</button>
        </div>
        <button type="button" class="ks-btn ks-btn-teal" data-action="menu">Main Menu</button>
      </div>
    `;

    this.root.append(
      this.calloutLayer,
      this.targetPointer,
      this.hudLayer,
      this.menuLayer,
      this.pauseLayer,
      this.settingsLayer,
      this.resultsLayer,
    );

    // Grab HUD refs
    this.scoreVal = this.hudLayer.querySelector('[data-ref="score"]')!;
    this.timerLabel = this.hudLayer.querySelector('[data-ref="timer-label"]')!;
    this.timerVal = this.hudLayer.querySelector('[data-ref="timer"]')!;
    this.comboVal = this.hudLayer.querySelector('[data-ref="combo"]')!;
    this.comboFill = this.hudLayer.querySelector('[data-ref="combo-fill"]')!;
    this.targetNameEl = this.hudLayer.querySelector('[data-ref="target-name"]')!;
    this.targetDistEl = this.hudLayer.querySelector('[data-ref="target-dist"]')!;
    this.speedVal = this.hudLayer.querySelector('[data-ref="speed"]')!;
    this.hoverChip = this.hudLayer.querySelector('[data-ref="hover-chip"]')!;
    this.soundHudBtn = this.hudLayer.querySelector('[data-action="toggle-sound"]')!;
    this.finishBtn = this.hudLayer.querySelector('[data-action="finish-roam"]')!;

    // Grab Settings refs
    this.soundToggleBtn = this.settingsLayer.querySelector('[data-ref="sound-toggle"]')!;
    this.volSlider = this.settingsLayer.querySelector('[data-ref="vol-slider"]')!;
    this.volText = this.settingsLayer.querySelector('[data-ref="vol-text"]')!;
    this.sensSlider = this.settingsLayer.querySelector('[data-ref="sens-slider"]')!;
    this.sensText = this.settingsLayer.querySelector('[data-ref="sens-text"]')!;
    this.qualityBtns = {
      low: this.settingsLayer.querySelector('[data-quality="low"]')!,
      medium: this.settingsLayer.querySelector('[data-quality="medium"]')!,
      high: this.settingsLayer.querySelector('[data-quality="high"]')!,
    };

    // Grab Results refs
    this.resRank = this.resultsLayer.querySelector('[data-ref="res-rank"]')!;
    this.resMode = this.resultsLayer.querySelector('[data-ref="res-mode"]')!;
    this.resScore = this.resultsLayer.querySelector('[data-ref="res-score"]')!;
    this.resBest = this.resultsLayer.querySelector('[data-ref="res-best"]')!;
    this.resCheckpoints = this.resultsLayer.querySelector('[data-ref="res-checkpoints"]')!;
    this.resCombo = this.resultsLayer.querySelector('[data-ref="res-combo"]')!;
    this.resSwings = this.resultsLayer.querySelector('[data-ref="res-swings"]')!;
    this.resTime = this.resultsLayer.querySelector('[data-ref="res-time"]')!;
    this.resSwitchBtn = this.resultsLayer.querySelector('[data-action="switch-mode"]')!;

    this.bindEvents();
  }

  private currentSettings: GameSettings = {
    soundEnabled: true,
    soundVolume: 0.7,
    cameraSensitivity: 1.0,
    quality: 'high',
  };
  private currentResultsMode: GameMode = 'time-trial';

  private bindEvents(): void {
    this.root.addEventListener('click', (e) => {
      const target = (e.target as HTMLElement | null)?.closest('[data-action],[data-quality]') as HTMLElement | null;
      if (!target) return;

      const quality = target.getAttribute('data-quality') as GraphicsQuality | null;
      if (quality) {
        this.callbacks.onUiClick();
        this.callbacks.onSettingsChange({ quality });
        return;
      }

      const action = target.getAttribute('data-action');
      if (!action) return;
      this.callbacks.onUiClick();

      switch (action) {
        case 'start-roam':
          this.callbacks.onStart('free-roam');
          break;
        case 'start-trial':
          this.callbacks.onStart('time-trial');
          break;
        case 'pause':
          this.callbacks.onPause();
          break;
        case 'resume':
          this.callbacks.onResume();
          break;
        case 'restart':
          this.callbacks.onRestart();
          break;
        case 'menu':
          this.callbacks.onReturnToMenu();
          break;
        case 'reset-hero':
          this.callbacks.onResetHero();
          break;
        case 'finish-roam':
          this.callbacks.onFinishFreeRoam();
          break;
        case 'toggle-sound':
          this.callbacks.onSettingsChange({ soundEnabled: !this.currentSettings.soundEnabled });
          break;
        case 'open-settings':
          this.openSettings('menu');
          break;
        case 'open-settings-hud':
          this.callbacks.onPause();
          this.openSettings('paused');
          break;
        case 'open-settings-pause':
          this.openSettings('paused');
          break;
        case 'close-settings':
          this.settingsLayer.classList.add('ks-hidden');
          this.setPhase(this.settingsReturnPhase);
          break;
        case 'switch-mode': {
          const nextMode: GameMode = this.currentResultsMode === 'time-trial' ? 'free-roam' : 'time-trial';
          this.callbacks.onStart(nextMode);
          break;
        }
      }
    });

    this.soundToggleBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.callbacks.onSettingsChange({ soundEnabled: !this.currentSettings.soundEnabled });
    });

    this.volSlider.addEventListener('input', () => {
      const v = Number(this.volSlider.value) / 100;
      this.callbacks.onSettingsChange({ soundVolume: v, soundEnabled: v > 0 });
    });

    this.sensSlider.addEventListener('input', () => {
      const s = Number(this.sensSlider.value) / 100;
      this.callbacks.onSettingsChange({ cameraSensitivity: s });
    });
  }

  private openSettings(returnPhase: GamePhase): void {
    this.settingsReturnPhase = returnPhase;
    this.menuLayer.classList.add('ks-hidden');
    this.pauseLayer.classList.add('ks-hidden');
    this.resultsLayer.classList.add('ks-hidden');
    this.settingsLayer.classList.remove('ks-hidden');
  }

  setPhase(phase: GamePhase): void {
    this.lastPhase = phase;
    this.settingsLayer.classList.add('ks-hidden');
    this.menuLayer.classList.toggle('ks-hidden', phase !== 'menu');
    this.hudLayer.classList.toggle('ks-hidden', phase !== 'playing');
    this.pauseLayer.classList.toggle('ks-hidden', phase !== 'paused');
    this.resultsLayer.classList.toggle('ks-hidden', phase !== 'results');
    if (phase !== 'playing') {
      this.targetPointer.classList.add('ks-hidden');
    }
  }

  syncSettings(settings: GameSettings): void {
    this.currentSettings = { ...settings };
    this.soundToggleBtn.textContent = settings.soundEnabled ? 'ON' : 'OFF';
    this.soundToggleBtn.classList.toggle('ks-on', settings.soundEnabled);
    this.soundHudBtn.textContent = settings.soundEnabled ? '♪' : '🔇';

    const pct = Math.round(settings.soundVolume * 100);
    this.volSlider.value = String(pct);
    this.volText.textContent = `${pct}%`;

    this.sensSlider.value = String(Math.round(settings.cameraSensitivity * 100));
    this.sensText.textContent = `${settings.cameraSensitivity.toFixed(1)}×`;

    (['low', 'medium', 'high'] as GraphicsQuality[]).forEach((q) => {
      this.qualityBtns[q].classList.toggle('ks-active', settings.quality === q);
    });
  }

  showResults(results: GameResults): void {
    this.currentResultsMode = results.mode;
    this.resRank.textContent = results.rank;
    this.resRank.style.background =
      results.rank === 'S' ? '#f2a900' : results.rank === 'A' ? '#20b486' : results.rank === 'B' ? '#5bb3c2' : '#d8dde2';
    this.resMode.textContent = results.mode === 'time-trial' ? 'TIME TRIAL · 90S' : 'FREE ROAM SESSION';
    this.resScore.textContent = results.score.toLocaleString();
    this.resBest.textContent = results.bestScore.toLocaleString();
    this.resCheckpoints.textContent = String(results.checkpoints);
    this.resCombo.textContent = `x${Math.max(1, results.maxCombo)}`;
    this.resSwings.textContent = String(results.totalSwings);
    this.resTime.textContent = formatClock(results.elapsed);
    this.resSwitchBtn.textContent = results.mode === 'time-trial' ? 'Free Roam' : 'Time Trial';
    this.setPhase('results');
  }

  updateHUD(
    snap: GameSnapshot,
    buildings: BuildingInfo[],
    parks: ParkZone[],
    heroX: number,
    heroZ: number,
    heroYaw: number,
    inRangeIds: Set<string>,
    activeTarget: BuildingInfo | null,
    grappleTarget: BuildingInfo | null,
    elapsed: number,
  ): void {
    if (this.lastPhase !== 'playing') return;

    this.scoreVal.textContent = snap.score.toLocaleString();
    if (snap.mode === 'time-trial') {
      this.timerLabel.textContent = 'Left';
      this.timerVal.textContent = formatClock(snap.timeRemaining);
    } else {
      this.timerLabel.textContent = 'Time';
      this.timerVal.textContent = formatClock(snap.elapsed);
    }
    this.finishBtn.style.display = snap.mode === 'free-roam' ? 'inline-flex' : 'none';

    this.comboVal.textContent = `x${Math.max(1, snap.combo)}`;
    this.comboFill.style.width = `${Math.round(snap.comboTimeLeft * 100)}%`;

    this.targetNameEl.textContent = snap.targetBuildingName || 'Explore';
    this.targetDistEl.textContent = `${Math.round(snap.targetDistance)}m`;
    this.speedVal.textContent = String(Math.round(snap.speedKmh));

    if (snap.hoveredBuildingName) {
      this.hoverChip.textContent = `GRAPPLE → ${snap.hoveredBuildingName}`;
      this.hoverChip.classList.remove('ks-hidden');
    } else {
      this.hoverChip.classList.add('ks-hidden');
    }

    this.miniMap.render(
      buildings,
      parks,
      heroX,
      heroZ,
      heroYaw,
      inRangeIds,
      activeTarget,
      grappleTarget,
      elapsed,
    );
  }

  updateTargetPointer(visible: boolean, x: number, y: number, angleRad: number): void {
    if (!visible || this.lastPhase !== 'playing') {
      this.targetPointer.classList.add('ks-hidden');
      return;
    }
    this.targetPointer.classList.remove('ks-hidden');
    this.targetPointer.style.left = `${x}px`;
    this.targetPointer.style.top = `${y}px`;
    this.targetPointer.style.transform = `rotate(${angleRad}rad)`;
  }

  spawnCallout(callout: ComicCallout): void {
    const el = document.createElement('div');
    el.className = 'ks-callout';
    el.textContent = callout.text;
    el.style.color = callout.color;
    el.style.left = `${callout.screenX}px`;
    el.style.top = `${callout.screenY}px`;
    this.calloutLayer.appendChild(el);
    window.setTimeout(() => el.remove(), 780);
  }

  dispose(): void {
    this.menuLayer.remove();
    this.hudLayer.remove();
    this.pauseLayer.remove();
    this.settingsLayer.remove();
    this.resultsLayer.remove();
    this.calloutLayer.remove();
    this.targetPointer.remove();
  }
}
