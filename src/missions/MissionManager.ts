import * as THREE from 'three';
import type { BuildingInfo, CheckpointEvent, GameMode, GameResults } from '../types';

const BEST_SCORE_KEY = 'kestrel-swing-best-score-v1';

/**
 * Manages Free Roam & Time Trial objectives, glowing target rooftop beacon,
 * scoring, combo decay timer, checkpoint chaining, and S/A/B/C rank results.
 */
export class MissionManager {
  public readonly beaconGroup = new THREE.Group();
  public activeTarget: BuildingInfo | null = null;
  public score = 0;
  public combo = 0;
  public maxCombo = 0;
  public comboTimer = 0;
  public readonly comboDuration = 7.5;
  public checkpoints = 0;
  public elapsed = 0;
  public timeLimit = 90;
  public mode: GameMode = 'free-roam';

  private readonly buildings: BuildingInfo[];
  private readonly pillarMat: THREE.MeshBasicMaterial;
  private readonly ringOuter: THREE.Mesh;
  private readonly ringInner: THREE.Mesh;
  private readonly chevron: THREE.Mesh;
  private recentIds: string[] = [];

  constructor(buildings: BuildingInfo[]) {
    this.buildings = buildings;

    // Towering golden-coral target light beam
    const pillarGeo = new THREE.CylinderGeometry(3.2, 5.2, 165, 16, 1, true);
    this.pillarMat = new THREE.MeshBasicMaterial({
      color: 0xf2a900,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const pillar = new THREE.Mesh(pillarGeo, this.pillarMat);
    pillar.position.y = 82.5;
    this.beaconGroup.add(pillar);

    // Inner bright coral core beam
    const coreGeo = new THREE.CylinderGeometry(0.95, 1.8, 165, 12, 1, true);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xe85d2a,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.y = 82.5;
    this.beaconGroup.add(core);

    // Rotating rooftop rings
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xf2a900,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    });
    this.ringOuter = new THREE.Mesh(new THREE.RingGeometry(5.6, 6.8, 28), outerMat);
    this.ringOuter.rotation.x = -Math.PI / 2;
    this.ringOuter.position.y = 0.85;
    this.beaconGroup.add(this.ringOuter);

    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xe85d2a,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
    });
    this.ringInner = new THREE.Mesh(new THREE.RingGeometry(3.0, 4.0, 4), innerMat);
    this.ringInner.rotation.x = -Math.PI / 2;
    this.ringInner.position.y = 1.15;
    this.beaconGroup.add(this.ringInner);

    // Glowing metallic gold diamond hovering above target rooftop
    const chevMat = new THREE.MeshStandardMaterial({
      color: 0xffd24c,
      emissive: new THREE.Color(0xf2a900),
      emissiveIntensity: 0.6,
      metalness: 0.7,
      roughness: 0.2,
    });
    this.chevron = new THREE.Mesh(new THREE.OctahedronGeometry(2.4, 0), chevMat);
    this.chevron.scale.set(0.8, 1.4, 0.8);
    this.chevron.position.y = 14;
    this.beaconGroup.add(this.chevron);

    this.beaconGroup.visible = false;
  }

  reset(mode: GameMode, timeLimit: number, currentBuildingId: string | null): void {
    this.mode = mode;
    this.timeLimit = timeLimit;
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.checkpoints = 0;
    this.elapsed = 0;
    this.recentIds = currentBuildingId ? [currentBuildingId] : [];
    const skybridge = this.buildings.find((b) => b.id === 'landmark-helios-bridge');
    if (skybridge && skybridge.id !== currentBuildingId) {
      this.activeTarget = skybridge;
      this.recentIds.push(skybridge.id);
      this.beaconGroup.position.set(skybridge.centerX, skybridge.landingY, skybridge.centerZ);
      this.ringOuter.scale.setScalar(1.25);
      this.ringInner.scale.setScalar(1.25);
      this.beaconGroup.visible = true;
    } else {
      this.pickNextTarget(currentBuildingId);
    }
  }

  pickNextTarget(currentBuildingId: string | null): void {
    const current = this.buildings.find((b) => b.id === currentBuildingId) ?? null;

    // Pick a rewarding target 45..135 units away, preferring variety & landmarks occasionally
    const candidates = this.buildings.filter((b) => {
      if (this.recentIds.includes(b.id)) return false;
      if (!current) return true;
      const dist = Math.hypot(b.centerX - current.centerX, b.centerZ - current.centerZ);
      return dist >= 36 && dist <= 150;
    });

    const pool =
      candidates.length > 0
        ? candidates
        : this.buildings.filter((b) => b.id !== currentBuildingId);

    // Favor Helios golden landmark every ~4th checkpoint for cinematic thrill
    let chosen: BuildingInfo;
    if (this.checkpoints > 0 && this.checkpoints % 4 === 0) {
      const landmarks = pool.filter((b) => b.isLandmark);
      chosen =
        landmarks.length > 0
          ? landmarks[Math.floor(Math.random() * landmarks.length)]
          : pool[Math.floor(Math.random() * pool.length)];
    } else {
      chosen = pool[Math.floor(Math.random() * pool.length)];
    }

    this.activeTarget = chosen;
    this.recentIds.push(chosen.id);
    if (this.recentIds.length > 5) this.recentIds.shift();

    this.beaconGroup.position.set(chosen.centerX, chosen.landingY, chosen.centerZ);
    const scale = Math.max(0.85, Math.min(1.5, chosen.radius / 8.5));
    this.ringOuter.scale.setScalar(scale);
    this.ringInner.scale.setScalar(scale);
    this.beaconGroup.visible = true;
  }

  registerSwingChainBonus(): void {
    this.score += 25 * Math.max(1, this.combo);
  }

  onLandBuilding(building: BuildingInfo): CheckpointEvent | null {
    // Small style points for every rooftop landing
    if (!this.activeTarget || building.id !== this.activeTarget.id) {
      this.score += 20;
      if (this.combo > 0) {
        // Keep combo gently alive during stepping-stone swings
        this.comboTimer = Math.max(this.comboTimer, 2.2);
      }
      return null;
    }

    // Reached active glowing target rooftop!
    this.checkpoints++;
    this.combo = this.comboTimer > 0 ? this.combo + 1 : 1;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.comboTimer = this.comboDuration;

    const base = building.isLandmark ? 350 : 200;
    const points = base * this.combo;
    this.score += points;

    const event: CheckpointEvent = {
      score: this.score,
      combo: this.combo,
      checkpoints: this.checkpoints,
      buildingId: building.id,
      buildingName: building.name,
      elapsed: this.elapsed,
    };

    this.pickNextTarget(building.id);
    return event;
  }

  /** Advance timers; returns true if Time Trial just finished. */
  update(dt: number, elapsedTotal: number): boolean {
    this.elapsed += dt;

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.comboTimer = 0;
        this.combo = 0;
      }
    }

    if (this.beaconGroup.visible) {
      this.ringOuter.rotation.z = elapsedTotal * 1.4;
      this.ringInner.rotation.z = -elapsedTotal * 2.2;
      this.chevron.position.y = 14 + Math.sin(elapsedTotal * 3.8) * 2.2;
      this.chevron.rotation.y = elapsedTotal * 2.4;
      this.pillarMat.opacity = 0.2 + Math.sin(elapsedTotal * 3.2) * 0.06;
    }

    if (this.mode === 'time-trial' && this.elapsed >= this.timeLimit) {
      return true;
    }
    return false;
  }

  getTimeRemaining(): number {
    if (this.mode === 'free-roam') return 0;
    return Math.max(0, this.timeLimit - this.elapsed);
  }

  getComboRatio(): number {
    return this.comboDuration > 0 ? Math.max(0, Math.min(1, this.comboTimer / this.comboDuration)) : 0;
  }

  buildResults(totalSwings: number): GameResults {
    let bestScore = this.score;
    try {
      const saved = Number(localStorage.getItem(BEST_SCORE_KEY) || '0');
      if (Number.isFinite(saved) && saved > bestScore) {
        bestScore = saved;
      } else {
        localStorage.setItem(BEST_SCORE_KEY, String(this.score));
      }
    } catch {
      // Ignore storage restrictions inside sandboxed embeds
    }

    const rank: GameResults['rank'] =
      this.score >= 4200 || this.checkpoints >= 9
        ? 'S'
        : this.score >= 2200 || this.checkpoints >= 6
          ? 'A'
          : this.score >= 900 || this.checkpoints >= 3
            ? 'B'
            : 'C';

    return {
      mode: this.mode,
      score: this.score,
      checkpoints: this.checkpoints,
      maxCombo: this.maxCombo,
      elapsed: this.elapsed,
      timeLimit: this.timeLimit,
      rank,
      bestScore,
      totalSwings,
    };
  }

  dispose(): void {
    this.beaconGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  }
}
