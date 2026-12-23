import * as THREE from 'three';
import { INK_COLOR } from '../core/toon';

/**
 * Renders the hero's bold comic-book grapple line:
 * taut ivory-gold core filament, outer ink edge, sweeping coiled ribbon arc,
 * and glowing anchor impact spark at the target building.
 */
export class GrappleLine {
  public readonly group = new THREE.Group();

  private readonly coreLine: THREE.Mesh;
  private readonly inkLine: THREE.Mesh;
  private readonly swirlLine: THREE.Line;
  private readonly swirlGeo: THREE.BufferGeometry;
  private readonly anchorBurst: THREE.Mesh;
  private readonly anchorBurstMat: THREE.MeshBasicMaterial;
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
    const lineGeo = new THREE.CylinderGeometry(0.11, 0.11, 1, 6);
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xfff3c8 });
    this.coreLine = new THREE.Mesh(lineGeo, coreMat);
    this.group.add(this.coreLine);

    const inkGeo = new THREE.CylinderGeometry(0.18, 0.18, 1, 6);
    const inkMat = new THREE.MeshBasicMaterial({ color: INK_COLOR, side: THREE.BackSide });
    this.inkLine = new THREE.Mesh(inkGeo, inkMat);
    this.group.add(this.inkLine);

    // Dynamic coiled graphic ribbon echoing energetic comic-book grapple arcs
    this.swirlPositions = new Float32Array(this.swirlCount * 3);
    this.swirlGeo = new THREE.BufferGeometry();
    this.swirlGeo.setAttribute('position', new THREE.BufferAttribute(this.swirlPositions, 3));
    const swirlMat = new THREE.LineBasicMaterial({
      color: 0xf2a900,
      transparent: true,
      opacity: 0.85,
    });
    this.swirlLine = new THREE.Line(this.swirlGeo, swirlMat);
    this.group.add(this.swirlLine);

    // Glowing anchor star burst
    this.anchorBurstMat = new THREE.MeshBasicMaterial({
      color: 0xffd25c,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.anchorBurst = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), this.anchorBurstMat);
    this.group.add(this.anchorBurst);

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

    // Midpoint & orientation for taut cable
    this.temp.addVectors(start, end).multiplyScalar(0.5);
    this.coreLine.position.copy(this.temp);
    this.inkLine.position.copy(this.temp);
    this.coreLine.scale.set(1, length, 1);
    this.inkLine.scale.set(1, length, 1);

    this.coreLine.quaternion.setFromUnitVectors(this.upVec, this.dir);
    this.inkLine.quaternion.copy(this.coreLine.quaternion);

    // Build orthonormal basis for comic ribbon coil
    if (Math.abs(this.dir.y) > 0.92) {
      this.perpA.set(1, 0, 0).cross(this.dir).normalize();
    } else {
      this.perpA.set(0, 1, 0).cross(this.dir).normalize();
    }
    this.perpB.crossVectors(this.dir, this.perpA).normalize();

    const snapFade = Math.max(0.18, 1 - this.pulseTime * 1.15);
    for (let i = 0; i < this.swirlCount; i++) {
      const t = i / (this.swirlCount - 1);
      const envelope = Math.sin(t * Math.PI) * (0.6 + snapFade * 1.35);
      const angle = t * Math.PI * 6 - elapsed * 14;
      const rx = Math.cos(angle) * envelope;
      const ry = Math.sin(angle) * envelope;

      this.swirlPositions[i * 3] = start.x + this.dir.x * (length * t) + this.perpA.x * rx + this.perpB.x * ry;
      this.swirlPositions[i * 3 + 1] = start.y + this.dir.y * (length * t) + this.perpA.y * rx + this.perpB.y * ry;
      this.swirlPositions[i * 3 + 2] = start.z + this.dir.z * (length * t) + this.perpA.z * rx + this.perpB.z * ry;
    }
    this.swirlGeo.attributes.position.needsUpdate = true;

    this.anchorBurst.position.copy(end);
    this.anchorBurst.rotation.set(elapsed * 5, elapsed * 3.5, 0);
    const burstScale = 0.7 + snapFade * 1.15;
    this.anchorBurst.scale.setScalar(burstScale);
    this.anchorBurstMat.opacity = 0.6 + snapFade * 0.4;
  }

  dispose(): void {
    this.coreLine.geometry.dispose();
    (this.coreLine.material as THREE.Material).dispose();
    this.inkLine.geometry.dispose();
    (this.inkLine.material as THREE.Material).dispose();
    this.swirlGeo.dispose();
    (this.swirlLine.material as THREE.Material).dispose();
    this.anchorBurst.geometry.dispose();
    this.anchorBurstMat.dispose();
  }
}
