import * as THREE from 'three';

/**
 * Third-person chase camera with smooth damped follow, drag-to-orbit,
 * scroll/pinch zoom, speed-based FOV kick, landing shake, and scenic menu orbit.
 */
export class ChaseCamera {
  public readonly camera: THREE.PerspectiveCamera;
  public yaw = 0.58; // Behind hero looking toward city & landmark
  public pitch = 0.28;
  public distance = 16.5;
  public sensitivity = 1.0;

  private readonly currentPos = new THREE.Vector3();
  private readonly currentLook = new THREE.Vector3();
  private readonly desiredPos = new THREE.Vector3();
  private readonly desiredLook = new THREE.Vector3();
  private shakeIntensity = 0;
  private menuAngle = 0.62;
  private initialized = false;
  private userDragCooldown = 0;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(50, aspect, 0.5, 1100);
  }

  resize(width: number, height: number): void {
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  orbit(deltaX: number, deltaY: number): void {
    const scale = 0.0055 * this.sensitivity;
    this.yaw -= deltaX * scale;
    this.pitch = THREE.MathUtils.clamp(this.pitch + deltaY * scale, 0.14, 1.18);
    this.userDragCooldown = 1.6;
  }

  zoom(delta: number): void {
    this.distance = THREE.MathUtils.clamp(this.distance + delta * 0.018, 10, 38);
  }

  addShake(amount: number): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, amount);
  }

  snapBehind(heroPos: THREE.Vector3, facingYaw: number): void {
    this.yaw = facingYaw + Math.PI;
    this.pitch = 0.28;
    this.computeDesired(heroPos, new THREE.Vector3());
    this.currentPos.copy(this.desiredPos);
    this.currentLook.copy(this.desiredLook);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
    this.initialized = true;
  }

  private computeDesired(heroPos: THREE.Vector3, heroVel: THREE.Vector3): void {
    const cosP = Math.cos(this.pitch);
    const sinP = Math.sin(this.pitch);
    this.desiredPos.set(
      heroPos.x + Math.sin(this.yaw) * cosP * this.distance,
      heroPos.y + 3.2 + sinP * this.distance,
      heroPos.z + Math.cos(this.yaw) * cosP * this.distance,
    );
    this.desiredLook.set(
      heroPos.x + heroVel.x * 0.08,
      heroPos.y + 2.6 + heroVel.y * 0.04,
      heroPos.z + heroVel.z * 0.08,
    );
  }

  updateMenuOrbit(dt: number, isResults: boolean): void {
    this.menuAngle += dt * (isResults ? 0.18 : 0.12);
    const radius = isResults ? 175 : 215;
    const height = isResults ? 105 : 112;
    this.camera.position.set(
      18 + Math.cos(this.menuAngle) * radius,
      height + Math.sin(this.menuAngle * 1.3) * 8,
      -10 + Math.sin(this.menuAngle) * radius,
    );
    this.camera.lookAt(12, 42, -10);
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 48, 1 - Math.exp(-dt * 4));
    this.camera.updateProjectionMatrix();
  }

  updateFollow(
    dt: number,
    heroPos: THREE.Vector3,
    heroVel: THREE.Vector3,
    facingYaw: number,
    isMoving: boolean,
  ): void {
    if (!this.initialized) {
      this.snapBehind(heroPos, facingYaw);
      return;
    }

    if (this.userDragCooldown > 0) {
      this.userDragCooldown -= dt;
    } else if (isMoving) {
      // Gently align chase camera behind travel direction without fighting player
      const targetYaw = facingYaw + Math.PI;
      let diff = targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * (1 - Math.exp(-dt * 1.8));
    }

    this.computeDesired(heroPos, heroVel);

    // Keep camera above ground & water plane
    if (this.desiredPos.y < 6) {
      this.desiredPos.y = 6;
    }

    const posDamp = 1 - Math.exp(-dt * 7.5);
    const lookDamp = 1 - Math.exp(-dt * 10.5);
    this.currentPos.lerp(this.desiredPos, posDamp);
    this.currentLook.lerp(this.desiredLook, lookDamp);

    // Speed-based FOV kick for thrilling sense of aerial velocity
    const speed = heroVel.length();
    const targetFov = THREE.MathUtils.clamp(50 + speed * 0.24, 50, 64);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-dt * 6));
      this.camera.updateProjectionMatrix();
    }

    // Subtle impact screen shake decay
    let sx = 0;
    let sy = 0;
    if (this.shakeIntensity > 0.005) {
      sx = (Math.random() - 0.5) * this.shakeIntensity;
      sy = (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity *= Math.exp(-dt * 12);
    } else {
      this.shakeIntensity = 0;
    }

    this.camera.position.set(this.currentPos.x + sx, this.currentPos.y + sy, this.currentPos.z);
    this.camera.lookAt(this.currentLook);
  }
}
