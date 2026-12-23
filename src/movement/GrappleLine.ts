import * as THREE from 'three';

/**
 * Renders a realistic taut braided white silk web-line with subtle organic
 * secondary strand twist and a clean web-anchor splash at the building contact point.
 */
export class GrappleLine {
  public readonly group = new THREE.Group();

  private readonly coreLine: THREE.Mesh;
  private readonly swirlLine: THREE.Line;
  private readonly swirlGeo: THREE.BufferGeometry;
  private readonly anchorSplash: THREE.Mesh;
  private readonly anchorSplashMat: THREE.MeshBasicMaterial;
  private readonly swirlCount = 24;
  private readonly swirlPositions: Float32Array;
  private readonly upVec = new THREE.Vector3(0, 1, 0);
  private readonly dir = new THREE.Vector3();
  private readonly perpA = new THREE.Vector3();
  private readonly perpB = new THREE.Vector3();
  private readonly temp = new THREE.Vector3();

  private active = false;
  private pulseTime = 0;

  constructor() {
    const lineGeo = new THREE.CylinderGeometry(0.055, 0.065, 1, 6);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xf7f9fc,
      emissive: new THREE.Color(0xc8d4e0),
      emissiveIntensity: 0.25,
      roughness: 0.35,
      metalness: 0.05,
    });
    this.coreLine = new THREE.Mesh(lineGeo, coreMat);
    this.group.add(this.coreLine);

    // Subtle secondary braided silk filament
    this.swirlPositions = new Float32Array(this.swirlCount * 3);
    this.swirlGeo = new THREE.BufferGeometry();
    this.swirlGeo.setAttribute('position', new THREE.BufferAttribute(this.swirlPositions, 3));
    const swirlMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.52,
    });
    this.swirlLine = new THREE.Line(this.swirlGeo, swirlMat);
    this.group.add(this.swirlLine);

    // Crisp silk anchor splash at building contact
    this.anchorSplashMat = new THREE.MeshBasicMaterial({
      color: 0xf8fbff,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    });
    this.anchorSplash = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), this.anchorSplashMat);
    this.group.add(this.anchorSplash);

    this.group.visible = false;
  }

  setVisible(visible: boolean): void {
    this.active = visible;
    this.group.visible = visible;
    if (visible) this.pulseTime = 0;
  }

  update(dt: number, start: THREE.Vector3, end: THREE.Vector3, elapsed: number): void {
    if (!this.active) return;
    this.pulseTime += dt;

    this.dir.subVectors(end, start);
    const length = Math.max(0.01, this.dir.length());
    this.dir.multiplyScalar(1 / length);

    this.temp.addVectors(start, end).multiplyScalar(0.5);
    this.coreLine.position.copy(this.temp);
    this.coreLine.scale.set(1, length, 1);
    this.coreLine.quaternion.setFromUnitVectors(this.upVec, this.dir);

    if (Math.abs(this.dir.y) > 0.92) {
      this.perpA.set(1, 0, 0).cross(this.dir).normalize();
    } else {
      this.perpA.set(0, 1, 0).cross(this.dir).normalize();
    }
    this.perpB.crossVectors(this.dir, this.perpA).normalize();

    const snapFade = Math.max(0.08, 1 - this.pulseTime * 2.2);
    for (let i = 0; i < this.swirlCount; i++) {
      const t = i / (this.swirlCount - 1);
      const envelope = Math.sin(t * Math.PI) * (0.14 + snapFade * 0.45);
      const angle = t * Math.PI * 5 - elapsed * 12;
      const rx = Math.cos(angle) * envelope;
      const ry = Math.sin(angle) * envelope;

      this.swirlPositions[i * 3] = start.x + this.dir.x * (length * t) + this.perpA.x * rx + this.perpB.x * ry;
      this.swirlPositions[i * 3 + 1] = start.y + this.dir.y * (length * t) + this.perpA.y * rx + this.perpB.y * ry;
      this.swirlPositions[i * 3 + 2] = start.z + this.dir.z * (length * t) + this.perpA.z * rx + this.perpB.z * ry;
    }
    this.swirlGeo.attributes.position.needsUpdate = true;

    this.anchorSplash.position.copy(end);
    this.anchorSplash.scale.setScalar(0.75 + snapFade * 0.7);
    this.anchorSplashMat.opacity = 0.45 + snapFade * 0.45;
  }

  dispose(): void {
    this.coreLine.geometry.dispose();
    (this.coreLine.material as THREE.Material).dispose();
    this.swirlGeo.dispose();
    (this.swirlLine.material as THREE.Material).dispose();
    this.anchorSplash.geometry.dispose();
    this.anchorSplashMat.dispose();
  }
}
