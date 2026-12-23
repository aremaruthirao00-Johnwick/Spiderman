export type GameMode = 'free-roam' | 'time-trial';

export type GamePhase = 'menu' | 'playing' | 'paused' | 'results';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface GameSettings {
  soundEnabled: boolean;
  soundVolume: number; // 0..1
  cameraSensitivity: number; // 0.4..2.0
  quality: GraphicsQuality;
}

export interface GameOptions {
  /** Initial game mode when the user starts or auto-starts. */
  mode?: GameMode;
  /** Skip the start menu and launch directly into gameplay. */
  autoStart?: boolean;
  /** Initial settings overrides. */
  settings?: Partial<GameSettings>;
  /** Maximum grapple distance in world units. */
  maxGrappleRange?: number;
  /** Duration of Time Trial in seconds. */
  timeTrialDuration?: number;
  /** Called when a mission checkpoint is reached. */
  onCheckpoint?: (payload: CheckpointEvent) => void;
  /** Called when a session finishes (Time Trial complete or stopped). */
  onResults?: (results: GameResults) => void;
  /** Called when phase changes. */
  onPhaseChange?: (phase: GamePhase) => void;
}

export interface CheckpointEvent {
  score: number;
  combo: number;
  checkpoints: number;
  buildingId: string;
  buildingName: string;
  elapsed: number;
}

export interface GameResults {
  mode: GameMode;
  score: number;
  checkpoints: number;
  maxCombo: number;
  elapsed: number;
  timeLimit: number;
  rank: 'S' | 'A' | 'B' | 'C';
  bestScore: number;
  totalSwings: number;
}

export interface GameSnapshot {
  phase: GamePhase;
  mode: GameMode;
  score: number;
  combo: number;
  comboTimeLeft: number; // 0..1
  maxCombo: number;
  checkpoints: number;
  elapsed: number;
  timeRemaining: number;
  speedKmh: number;
  swingState: 'idle' | 'launch' | 'swing' | 'flight' | 'land';
  targetBuildingName: string;
  targetDistance: number;
  inRangeCount: number;
  hoveredBuildingName: string | null;
  totalSwings: number;
  settings: GameSettings;
}

export interface GameInstance {
  /** Start a session in the chosen (or current) mode. */
  start(mode?: GameMode): void;
  /** Pause the simulation. */
  pause(): void;
  /** Resume the simulation from pause. */
  resume(): void;
  /** Return to the live animated start menu. */
  returnToMenu(): void;
  /** Switch game mode. */
  setMode(mode: GameMode): void;
  /** Update one or more settings live. */
  updateSettings(partial: Partial<GameSettings>): void;
  /** Read a snapshot of the current game state. */
  getState(): GameSnapshot;
  /** Cleanly dispose WebGL resources, listeners, and injected DOM. */
  destroy(): void;
}

export interface BuildingInfo {
  id: string;
  name: string;
  district: 'waterfront' | 'midtown' | 'landmark' | 'parkside' | 'downtown';
  centerX: number;
  centerZ: number;
  width: number;
  depth: number;
  roofY: number;
  landingY: number;
  radius: number;
  isLandmark: boolean;
  /** Optional custom anchor point for iconic spires/bridges. */
  anchorY: number;
  color: string;
  /** Interactive bounding meshes for raycasting. */
  meshIds: number[];
}

export type ComicCalloutKind = 'snap' | 'whoosh' | 'soar' | 'land' | 'target' | 'combo' | 'boost';

export interface ComicCallout {
  text: string;
  color: string;
  screenX: number;
  screenY: number;
  kind: ComicCalloutKind;
}
