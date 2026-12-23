import * as THREE from 'three';
import { SoundEngine } from '../audio/SoundEngine';
import { ChaseCamera } from '../camera/ChaseCamera';
import { buildCity, type CityResult } from '../city/CityBuilder';
import { HeroRig } from '../hero/HeroRig';
import { InputManager } from '../input/InputManager';
import { MissionManager } from '../missions/MissionManager';
import { GrappleLine } from '../movement/GrappleLine';
import { SwingController } from '../movement/SwingController';
import { UIManager } from '../ui/UIManager';
import type {
  BuildingInfo,
  GameInstance,
  GameMode,
  GameOptions,
  GamePhase,
  GameSettings,
  GameSnapshot,
  GraphicsQuality,
} from '../types';
import { createSunlitEnvironment } from './Environment';
import { disposeToonCaches } from './toon';

const DEFAULT_SETTINGS: GameSettings = {
  soundEnabled: true,
  soundVolume: 0.7,
  cameraSensitivity: 1.0,
  quality: 'high',
};

export class GameEngine implements GameInstance {
  private readonly hostContainer: HTMLElement;
  private readonly rootEl: HTMLDivElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly city: CityResult;
  private readonly hero: HeroRig;
  private readonly grapple: GrappleLine;
  private readonly swing: SwingController;
  private readonly chaseCam: ChaseCamera;
  private readonly input: InputManager;
  private readonly missions: MissionManager;
  private readonly sound: SoundEngine;
  private readonly ui: UIManager;
  private readonly resizeObserver: ResizeObserver;
  private readonly options: GameOptions;

  private phase: GamePhase = 'menu';
  private mode: GameMode;
  private settings: GameSettings;
  private startBuilding: BuildingInfo;
  private inRangeIds = new Set<string>();
  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private destroyed = false;
  private projVec = new THREE.Vector3();

  constructor(container: HTMLElement, options: GameOptions = {}) {
    this.hostContainer = container;
    this.options = options;
    this.mode = options.mode ?? 'time-trial';
    this.settings = { ...DEFAULT_SETTINGS, ...(options.settings ?? {}) };

    // Scoped root element inside host container (safe for plugin embedding)
    this.rootEl = document.createElement('div');
    this.rootEl.className = 'ks-root';
    this.hostContainer.appendChild(this.rootEl);

    const width = this.rootEl.clientWidth || window.innerWidth || 1280;
    const height = this.rootEl.clientHeight || window.innerHeight || 720;

    // WebGL Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.domElement.className = 'ks-canvas';
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.rootEl.appendChild(this.renderer.domElement);

    // Scene & Sunlit Haze Atmosphere + Procedural Reflection Map
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xd8e8ea, 240, 720);
    this.scene.environment = createSunlitEnvironment(this.renderer);

    // Warm golden sunlit lighting rig
    const hemi = new THREE.HemisphereLight(0xd9f2ff, 0x8fa899, 0.96);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xfff0c4, 2.05);
    this.sunLight.position.set(190, 220, -130);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.camera.near = 40;
    this.sunLight.shadow.camera.far = 520;
    const d = 195;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    const rim = new THREE.DirectionalLight(0x88d0ea, 0.56);
    rim.position.set(-140, 90, 150);
    this.scene.add(rim);

    // City
    this.city = buildCity();
    this.scene.add(this.city.group);

    // Pick a scenic waterfront rooftop overlooking Helios Twin Spire as start perch
    this.startBuilding =
      this.city.buildings.find(
        (b) => !b.isLandmark && b.district === 'waterfront' && b.centerZ > 15 && b.centerZ < 90,
      ) ??
      this.city.buildings.find((b) => !b.isLandmark) ??
      this.city.buildings[0];

    // Hero & Grapple Line
    this.hero = new HeroRig();
    this.scene.add(this.hero.root);
    this.hero.attachWorldEffects(this.scene);

    this.grapple = new GrappleLine();
    this.scene.add(this.grapple.group);

    // Audio
    this.sound = new SoundEngine();
    this.sound.setSettings(this.settings.soundEnabled, this.settings.soundVolume);

    // Missions
    this.missions = new MissionManager(this.city.buildings);
    this.scene.add(this.missions.beaconGroup);

    // Camera
    this.chaseCam = new ChaseCamera(width / Math.max(1, height));
    this.chaseCam.sensitivity = this.settings.cameraSensitivity;

    // Swing Physics Controller
    const maxRange = options.maxGrappleRange ?? 145;
    this.swing = new SwingController(maxRange, {
      onLaunch: (target) => {
        this.sound.unlock();
        this.sound.playGrapple();
        this.grapple.setVisible(true);
        this.chaseCam.addShake(0.35);
        this.spawnWorldCallout('SNAP!', '#f2a900', this.hero.root.position, 'snap');
        if (this.missions.combo > 0 && target.id === this.missions.activeTarget?.id) {
          this.missions.registerSwingChainBonus();
        }
      },
      onSwingPeak: () => {
        this.spawnWorldCallout('WHOOSH!', '#f6f2e8', this.hero.root.position, 'whoosh');
      },
      onRelease: (boosted) => {
        this.grapple.setVisible(false);
        if (boosted) {
          this.sound.playBoost();
          this.chaseCam.addShake(0.45);
          this.spawnWorldCallout('BOOST!', '#e85d2a', this.hero.root.position, 'boost');
        } else {
          this.spawnWorldCallout('SOAR!', '#66e6d4', this.hero.root.position, 'soar');
        }
      },
      onLand: (building, impact) => {
        this.grapple.setVisible(false);
        this.hero.triggerLandingFX(this.swing.position);
        this.sound.playLand(impact);
        this.chaseCam.addShake(0.55 * impact);

        const checkpoint = this.missions.onLandBuilding(building);
        if (checkpoint) {
          this.sound.playCheckpoint(checkpoint.combo);
          this.spawnWorldCallout(
            checkpoint.combo > 1 ? `x${checkpoint.combo} COMBO!` : 'TARGET!',
            '#f2a900',
            this.swing.position,
            checkpoint.combo > 1 ? 'combo' : 'target',
          );
          this.options.onCheckpoint?.(checkpoint);
        } else {
          this.spawnWorldCallout('LAND!', '#f6f2e8', this.swing.position, 'land');
        }
      },
    });

    this.swing.placeOnBuilding(this.startBuilding);
    this.hero.root.position.copy(this.swing.position);
    this.hero.snapRibbonsToHero();

    // Input Manager (unified mouse + touch)
    this.input = new InputManager(
      this.renderer.domElement,
      this.chaseCam.camera,
      this.city.raycastMeshes,
      {
        onBuildingClick: (id) => this.handleBuildingClick(id),
        onOrbit: (dx, dy) => this.chaseCam.orbit(dx, dy),
        onZoom: (delta) => this.chaseCam.zoom(delta),
        onTogglePause: () => {
          if (this.phase === 'playing') this.pause();
          else if (this.phase === 'paused') this.resume();
        },
        onResetHero: () => this.resetHeroToStart(),
        onBoost: () => this.swing.releaseBoost(),
      },
    );

    // UI Manager
    this.ui = new UIManager(this.rootEl, {
      onStart: (m) => this.start(m),
      onPause: () => this.pause(),
      onResume: () => this.resume(),
      onReturnToMenu: () => this.returnToMenu(),
      onRestart: () => this.start(this.mode),
      onResetHero: () => this.resetHeroToStart(),
      onSettingsChange: (partial) => this.updateSettings(partial),
      onFinishFreeRoam: () => this.finishSession(),
      onUiClick: () => {
        this.sound.unlock();
        this.sound.playClick();
      },
    });
    this.ui.syncSettings(this.settings);
    this.applyQuality(this.settings.quality);

    // Observe container resize so plugin adapts cleanly inside any layout
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.rootEl);

    if (options.autoStart) {
      this.start(this.mode);
    } else {
      this.setPhase('menu');
    }

    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private handleBuildingClick(id: string): void {
    if (this.phase !== 'playing') return;
    const b = this.city.buildingMap.get(id);
    if (!b) return;
    if (this.swing.isBuildingInRange(b)) {
      this.swing.swingTo(b);
    } else {
      this.spawnWorldCallout('OUT OF RANGE', '#ff9b70', this.swing.position, 'land');
    }
  }

  private resetHeroToStart(): void {
    this.grapple.setVisible(false);
    this.swing.placeOnBuilding(this.startBuilding);
    this.hero.root.position.copy(this.swing.position);
    this.hero.snapRibbonsToHero();
    this.chaseCam.snapBehind(this.swing.position, this.swing.facingYaw);
  }

  private setPhase(phase: GamePhase): void {
    this.phase = phase;
    this.ui.setPhase(phase);
    this.input.setEnabled(phase === 'playing');
    if (phase !== 'playing') {
      this.sound.updateWind(0, false);
    }
    this.options.onPhaseChange?.(phase);
  }

  start(mode?: GameMode): void {
    if (mode) this.mode = mode;
    this.sound.unlock();
    this.swing.totalSwings = 0;
    this.resetHeroToStart();
    this.missions.reset(this.mode, this.options.timeTrialDuration ?? 90, this.startBuilding.id);
    this.setPhase('playing');
  }

  pause(): void {
    if (this.phase !== 'playing') return;
    this.setPhase('paused');
  }

  resume(): void {
    if (this.phase !== 'paused') return;
    this.setPhase('playing');
  }

  returnToMenu(): void {
    this.grapple.setVisible(false);
    this.missions.beaconGroup.visible = false;
    this.city.updateHighlights(new Set(), null, null);
    this.setPhase('menu');
  }

  setMode(mode: GameMode): void {
    this.mode = mode;
    if (this.phase === 'playing') {
      this.start(mode);
    }
  }

  updateSettings(partial: Partial<GameSettings>): void {
    this.settings = { ...this.settings, ...partial };
    this.sound.setSettings(this.settings.soundEnabled, this.settings.soundVolume);
    this.chaseCam.sensitivity = this.settings.cameraSensitivity;
    if (partial.quality) {
      this.applyQuality(partial.quality);
    }
    this.ui.syncSettings(this.settings);
  }

  private applyQuality(quality: GraphicsQuality): void {
    const dpr = window.devicePixelRatio || 1;
    if (quality === 'low') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.0));
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
    } else if (quality === 'medium') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.5));
      this.renderer.shadowMap.enabled = true;
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    } else {
      this.renderer.setPixelRatio(Math.min(dpr, 2.0));
      this.renderer.shadowMap.enabled = true;
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(2048, 2048);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
    this.handleResize();
  }

  private finishSession(): void {
    const results = this.missions.buildResults(this.swing.totalSwings);
    this.sound.playResults();
    this.ui.showResults(results);
    this.setPhase('results');
    this.options.onResults?.(results);
  }

  private handleResize(): void {
    const w = this.rootEl.clientWidth || window.innerWidth || 1280;
    const h = this.rootEl.clientHeight || window.innerHeight || 720;
    this.chaseCam.resize(w, h);
    this.renderer.setSize(w, h);
  }

  private spawnWorldCallout(
    text: string,
    color: string,
    worldPos: THREE.Vector3,
    kind: 'snap' | 'whoosh' | 'soar' | 'land' | 'target' | 'combo' | 'boost',
  ): void {
    const w = this.rootEl.clientWidth || 1280;
    const h = this.rootEl.clientHeight || 720;
    this.projVec.set(worldPos.x, worldPos.y + 4.2, worldPos.z).project(this.chaseCam.camera);
    if (this.projVec.z > 1) return;
    const sx = THREE.MathUtils.clamp((this.projVec.x * 0.5 + 0.5) * w, 80, w - 80);
    const sy = THREE.MathUtils.clamp((-this.projVec.y * 0.5 + 0.5) * h, 90, h - 90);
    this.ui.spawnCallout({ text, color, screenX: sx, screenY: sy, kind });
  }

  private updateOffscreenTargetPointer(): void {
    const target = this.missions.activeTarget;
    if (!target || this.phase !== 'playing') {
      this.ui.updateTargetPointer(false, 0, 0, 0);
      return;
    }

    const w = this.rootEl.clientWidth || 1280;
    const h = this.rootEl.clientHeight || 720;
    this.projVec.set(target.centerX, target.landingY + 14, target.centerZ);
    this.projVec.project(this.chaseCam.camera);

    const behind = this.projVec.z > 1;
    let sx = (this.projVec.x * 0.5 + 0.5) * w;
    let sy = (-this.projVec.y * 0.5 + 0.5) * h;
    if (behind) {
      sx = w - sx;
      sy = h - sy;
    }

    const margin = 46;
    const inside = !behind && sx > margin && sx < w - margin && sy > margin && sy < h - margin;
    if (inside) {
      this.ui.updateTargetPointer(false, 0, 0, 0);
      return;
    }

    const cx = w / 2;
    const cy = h / 2;
    const dx = sx - cx;
    const dy = sy - cy;
    const angle = Math.atan2(dy, dx);
    const clampedX = THREE.MathUtils.clamp(cx + Math.cos(angle) * (w * 0.42), margin, w - margin);
    const clampedY = THREE.MathUtils.clamp(cy + Math.sin(angle) * (h * 0.36), margin + 40, h - margin - 20);
    this.ui.updateTargetPointer(true, clampedX, clampedY, angle + Math.PI / 2);
  }

  getState(): GameSnapshot {
    const target = this.missions.activeTarget;
    const dist = target ? this.swing.getDistanceToBuilding(target) : 0;
    const hovered =
      this.input.hoveredBuildingId && this.inRangeIds.has(this.input.hoveredBuildingId)
        ? this.city.buildingMap.get(this.input.hoveredBuildingId)?.name ?? null
        : null;

    return {
      phase: this.phase,
      mode: this.mode,
      score: this.missions.score,
      combo: this.missions.combo,
      comboTimeLeft: this.missions.getComboRatio(),
      maxCombo: this.missions.maxCombo,
      checkpoints: this.missions.checkpoints,
      elapsed: this.missions.elapsed,
      timeRemaining: this.missions.getTimeRemaining(),
      speedKmh: this.swing.velocity.length() * 2.2,
      swingState: this.swing.state,
      targetBuildingName: target?.name ?? '',
      targetDistance: dist,
      inRangeCount: this.inRangeIds.size,
      hoveredBuildingName: hovered,
      totalSwings: this.swing.totalSwings,
      settings: { ...this.settings },
    };
  }

  private loop = (now: number): void => {
    if (this.destroyed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    // Ambient city always breathes smoothly
    this.city.update(dt, this.elapsed);

    if (this.phase === 'playing') {
      this.swing.update(dt);

      // Update range highlight set
      this.inRangeIds.clear();
      for (const b of this.city.buildings) {
        if (this.swing.isBuildingInRange(b)) {
          this.inRangeIds.add(b.id);
        }
      }

      const activeId = this.missions.activeTarget?.id ?? null;
      this.city.updateHighlights(this.inRangeIds, this.input.hoveredBuildingId, activeId);

      // Update hero mesh & procedural animation
      this.hero.root.position.copy(this.swing.position);
      this.hero.update(
        dt,
        this.elapsed,
        this.swing.state,
        this.swing.velocity,
        this.swing.facingYaw,
        this.swing.anchorPoint,
      );

      // Update comic grapple tether
      if (this.swing.anchorPoint && (this.swing.state === 'swing' || this.swing.state === 'launch')) {
        this.grapple.update(dt, this.hero.rightWristWorld, this.swing.anchorPoint, this.elapsed);
      }

      // Camera follow
      const moving = this.swing.state === 'swing' || this.swing.state === 'flight' || this.swing.state === 'launch';
      this.chaseCam.updateFollow(dt, this.swing.position, this.swing.velocity, this.swing.facingYaw, moving);

      // Speed-scaled wind loop
      this.sound.updateWind(this.swing.velocity.length(), moving);

      // Mission timers & Time Trial completion check
      const finished = this.missions.update(dt, this.elapsed);
      if (finished) {
        this.finishSession();
      } else {
        const snap = this.getState();
        this.ui.updateHUD(
          snap,
          this.city.buildings,
          this.city.parkZones,
          this.swing.position.x,
          this.swing.position.z,
          this.swing.facingYaw,
          this.inRangeIds,
          this.missions.activeTarget,
          this.swing.targetBuilding,
          this.elapsed,
        );
        this.updateOffscreenTargetPointer();
      }
    } else {
      // Keep idle hero breathing subtly on rooftop while camera orbits city
      this.hero.update(dt, this.elapsed, 'idle', this.swing.velocity, this.swing.facingYaw, null);
      if (this.phase === 'menu' || this.phase === 'results') {
        this.chaseCam.updateMenuOrbit(dt, this.phase === 'results');
      }
    }

    this.renderer.render(this.scene, this.chaseCam.camera);
    this.rafId = requestAnimationFrame(this.loop);
  };

  destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    this.input.dispose();
    this.ui.dispose();
    this.sound.dispose();
    this.grapple.dispose();
    this.missions.dispose();
    this.hero.dispose();
    this.city.dispose();
    disposeToonCaches();
    this.renderer.dispose();
    this.rootEl.remove();
  }
}
