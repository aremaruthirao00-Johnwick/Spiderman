import './styles.css';
import { GameEngine } from './core/GameEngine';
import type { GameInstance, GameOptions } from './types';

/**
 * Initialize the KESTREL: Skyline Swing 3D game inside any DOM container.
 *
 * @param container HTMLElement or CSS selector where the game mounts.
 * @param options Optional mode, settings, range, and event callbacks.
 * @returns Controller handle to start, pause, resume, reconfigure, or destroy the plugin.
 */
export function init(container: HTMLElement | string, options: GameOptions = {}): GameInstance {
  const el =
    typeof container === 'string'
      ? document.querySelector<HTMLElement>(container)
      : container;

  if (!el) {
    throw new Error(`kestrel-swing: container "${String(container)}" not found.`);
  }

  return new GameEngine(el, options);
}

export type {
  BuildingInfo,
  CheckpointEvent,
  GameInstance,
  GameMode,
  GameOptions,
  GamePhase,
  GameResults,
  GameSettings,
  GameSnapshot,
  GraphicsQuality,
} from './types';

export default { init };
