import * as THREE from 'three';
import type { HeroAnimState } from '../hero/HeroRig';
import type { BuildingInfo } from '../types';

export interface SwingCallbacks {
  onLaunch: (target: BuildingInfo) => void;
  onSwingPeak: () => void;
  onRelease: (boosted: boolean) => void;
  onLand: (building: BuildingInfo, impactStrength: number) => void;
}

/**
 * Handles KESTREL's click-to-swing locomotion with smooth pendulum arc physics,
 * momentum chaining, mid-air grapple boosts, acrobatic release flights,
 * and reliable rooftop landings.
 */
export class SwingController {
  public readonly position = new THREE.Vector3();
  public readonly velocity = new THREE.Vector3();
  public facingYaw = Math.PI; // -Z facing city initially
  public state: HeroAnimState = 'idle';
  public currentBuilding: BuildingInfo | null = null;
  public targetBuilding: BuildingInfo | null = null;
  public anchorPoint: THREE.Vector3 | null = null;
  public totalSwings = 0;

  private maxRange: number;
  private startPos = new THREE.Vector3();
  private targetLanding = new THREE.Vector3();
  private launchTimer = 0;
  private swingProgress = 0;
  private swingDuration = 1.0;
  private swingSag = 12;
  private swingPeakFired = false;
  private lateralCurve = 0;
  private lateralDir = new THREE.Vector3();
  private landTimer = 0;
  private flightTargetPos = new THREE.Vector3();
  private flightActive = false;

  private readonly callbacks: SwingCallbacks;

  constructor(maxRange: number, callbacks: SwingCallbacks) {
    this.maxRange = maxRange;
    this.callbacks = callbacks;
  }

  setMaxRange(range: number): void {
    this.maxRange = range;
  }

  placeOnBuilding(b: BuildingInfo): void {
    this.currentBuilding = b;
    this.targetBuilding = null;
    this.anchorPoint = null;
    this.flightActive = false;
    this.position.set(b.centerX, b.landingY, b.centerZ);
    this.velocity.set(0, 0, 0);
    this.state = 'idle';
    // Face toward Helios golden landmark tower when starting
    this.facingYaw = Math.atan2(24 - b.centerX, -10 - b.centerZ);
  }

  getDistanceToBuilding(b: BuildingInfo): number {
    return Math.hypot(
      b.centerX - this.position.x,
      b.landingY - this.position.y,
      b.centerZ - this.position.z,
    );
  }

  isBuildingInRange(b: BuildingInfo): boolean {
    if (this.currentBuilding && b.id === this.currentBuilding.id && this.state === 'idle') {
      return false;
    }
    return this.getDistanceToBuilding(b) <= this.maxRange;
  }

  /** Initiate a grapple swing to a target building rooftop. */
  swingTo(target: BuildingInfo): boolean {
    if (!this.isBuildingInRange(target)) return false;

    const toTargetX = target.centerX - this.position.x;
    const toTargetZ = target.centerZ - this.position.z;
    const horizDist = Math.hypot(toTargetX, toTargetZ);
    const totalDist = this.getDistanceToBuilding(target);

    this.startPos.copy(this.position);
    this.targetBuilding = target;
    this.currentBuilding = null;
    this.targetLanding.set(target.centerX, target.landingY, target.centerZ);

    // Anchor slightly above the target rooftop edge facing the hero for dramatic taut arc
    const nx = horizDist > 0.1 ? toTargetX / horizDist : 0;
    const nz = horizDist > 0.1 ? toTargetZ / horizDist : 1;
    const anchorOffset = Math.min(target.radius * 0.55, 7);
    this.anchorPoint = new THREE.Vector3(
      target.centerX - nx * anchorOffset,
      Math.max(target.anchorY, target.landingY + 5.5),
      target.centerZ - nz * anchorOffset,
    );

    // Slight graceful lateral sway perpendicular to travel line for organic pendulum feel
    this.lateralDir.set(-nz, 0, nx);
    this.lateralCurve = (Math.random() > 0.5 ? 1 : -1) * Math.min(8.5, horizDist * 0.085);

    // Smooth sag below chord creates authentic pendulum swoop
    const minSafeY = 14;
    const midY = (this.startPos.y + this.targetLanding.y) * 0.5;
    const desiredSag = THREE.MathUtils.clamp(totalDist * 0.24, 6, 22);
    this.swingSag = Math.max(0, Math.min(desiredSag, midY - minSafeY));

    // Preserve speed feeling when mid-air chaining swings
    const chainBonus = this.state === 'swing' || this.state === 'flight' ? 0.84 : 1.0;
    this.swingDuration = THREE.MathUtils.clamp(totalDist / 52, 0.72, 1.9) * chainBonus;

    this.swingProgress = 0;
    this.launchTimer = 0.11;
    this.swingPeakFired = false;
    this.flightActive = false;
    this.state = 'launch';
    this.totalSwings++;

    this.facingYaw = Math.atan2(toTargetX, toTargetZ);
    this.callbacks.onLaunch(target);
    return true;
  }

  /** Optional mid-swing manual boost/release via Space bar. */
  releaseBoost(): boolean {
    if (this.state !== 'swing' || !this.targetBuilding) return false;
    this.state = 'flight';
    this.flightActive = true;
    this.anchorPoint = null;
    this.flightTargetPos.copy(this.targetLanding);
    // Boost upward & forward cleanly toward target rooftop
    const toX = this.targetLanding.x - this.position.x;
    const toZ = this.targetLanding.z - this.position.z;
    const d = Math.max(1, Math.hypot(toX, toZ));
    this.velocity.set((toX / d) * 44, Math.max(18, (this.targetLanding.y - this.position.y) * 1.15 + 14), (toZ / d) * 44);
    this.callbacks.onRelease(true);
    return true;
  }

  update(dt: number): void {
    const prevPos = this.position.clone();

    if (this.state === 'launch') {
      this.launchTimer -= dt;
      // Explosive leap kick upward & forward so KESTREL clears parapets immediately
      this.position.y += 28 * dt;
      if (this.targetBuilding) {
        const dx = this.targetBuilding.centerX - this.position.x;
        const dz = this.targetBuilding.centerZ - this.position.z;
        const d = Math.max(1, Math.hypot(dx, dz));
        this.position.x += (dx / d) * 20 * dt;
        this.position.z += (dz / d) * 20 * dt;
      }
      if (this.launchTimer <= 0) {
        this.startPos.copy(this.position);
        this.state = 'swing';
      }
    } else if (this.state === 'swing' && this.targetBuilding) {
      // Smooth pendulum time curve: accelerates fastest through bottom of arc!
      this.swingProgress += dt / this.swingDuration;
      const u = Math.min(1, this.swingProgress);

      // Ease in-out biased so apex feels weighty & bottom swoosh feels thrilling
      const eased = u < 0.5 ? 2.0 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      const releaseU = 0.76; // Release into acrobatic flip dive before touchdown!

      if (u >= 0.48 && !this.swingPeakFired) {
        this.swingPeakFired = true;
        this.callbacks.onSwingPeak();
      }

      const x = THREE.MathUtils.lerp(this.startPos.x, this.targetLanding.x, eased);
      const z = THREE.MathUtils.lerp(this.startPos.z, this.targetLanding.z, eased);
      const chordY = THREE.MathUtils.lerp(this.startPos.y, this.targetLanding.y + 8, eased);
      // Inverted sine curve creates the sweeping pendulum dip then upward sling arc
      const arcDip = Math.sin(u * Math.PI) * this.swingSag;
      const sideSway = Math.sin(u * Math.PI) * this.lateralCurve;

      this.position.set(
        x + this.lateralDir.x * sideSway,
        Math.max(4, chordY - arcDip),
        z + this.lateralDir.z * sideSway,
      );

      if (u >= releaseU) {
        this.state = 'flight';
        this.flightActive = true;
        this.flightTargetPos.copy(this.targetLanding);
        this.anchorPoint = null;
        this.callbacks.onRelease(false);
        // Compute velocity carrying hero up & onto the target rooftop
        const estTime = 0.5;
        this.velocity.set(
          (this.targetLanding.x - this.position.x) / estTime,
          (this.targetLanding.y - this.position.y + 0.5 * 36 * estTime * estTime) / estTime,
          (this.targetLanding.z - this.position.z) / estTime,
        );
      }
    } else if (this.state === 'flight' && this.flightActive && this.targetBuilding) {
      // Homing-assisted parabolic arc ensures crisp, joyful landing right on target rooftop
      const gravity = 38;
      this.velocity.y -= gravity * dt;

      // Gentle mid-air steer toward rooftop center for reliable landing
      const toX = this.flightTargetPos.x - this.position.x;
      const toZ = this.flightTargetPos.z - this.position.z;
      const horiz = Math.hypot(toX, toZ);
      if (horiz > 0.2) {
        const steer = 1 - Math.exp(-dt * 5.2);
        const desiredSpeed = THREE.MathUtils.clamp(horiz * 3.1, 12, 48);
        this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, (toX / horiz) * desiredSpeed, steer);
        this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, (toZ / horiz) * desiredSpeed, steer);
      }

      this.position.addScaledVector(this.velocity, dt);

      const closeHoriz = Math.hypot(
        this.flightTargetPos.x - this.position.x,
        this.flightTargetPos.z - this.position.z,
      );
      if ((this.velocity.y <= 0 && this.position.y <= this.targetLanding.y) || (closeHoriz < 2.2 && this.position.y <= this.targetLanding.y + 3)) {
        const landed = this.targetBuilding;
        const impact = THREE.MathUtils.clamp(Math.abs(this.velocity.y) / 36, 0.35, 1.0);
        this.position.set(
          THREE.MathUtils.lerp(this.position.x, landed.centerX, 0.4),
          landed.landingY,
          THREE.MathUtils.lerp(this.position.z, landed.centerZ, 0.4),
        );
        this.velocity.set(0, 0, 0);
        this.currentBuilding = landed;
        this.targetBuilding = null;
        this.flightActive = false;
        this.state = 'land';
        this.landTimer = 0.38;
        this.callbacks.onLand(landed, impact);
      }
    } else if (this.state === 'land') {
      this.landTimer -= dt;
      if (this.landTimer <= 0) {
        this.state = 'idle';
      }
    }

    // Update instantaneous velocity during script-driven swing/launch phases
    if ((this.state === 'swing' || this.state === 'launch') && dt > 0.0001) {
      this.velocity.subVectors(this.position, prevPos).multiplyScalar(1 / dt);
    }

    // Smoothly turn hero facing direction toward movement vector
    const hSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (hSpeed > 2.5) {
      const targetYaw = Math.atan2(this.velocity.x, this.velocity.z);
      let diff = targetYaw - this.facingYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.facingYaw += diff * (1 - Math.exp(-dt * 10));
    }
  }
}
