import * as THREE from 'three';
import { createSeededRandom } from '../core/toon';

export interface ParkZone {
  x: number;
  z: number;
  w: number;
  d: number;
}

export function buildParksAndProps(parkZones: ParkZone[]): THREE.Group {
  const group = new THREE.Group();
  const rand = createSeededRandom(9081);

  const lawnMat = new THREE.MeshStandardMaterial({ color: 0x3b7b40, roughness: 0.92, metalness: 0.0 });
  const pathMat = new THREE.MeshStandardMaterial({ color: 0xd5ccb8, roughness: 0.85, metalness: 0.02 });
  const waterFountainMat = new THREE.MeshStandardMaterial({
    color: 0x3d9fb0,
    roughness: 0.15,
    metalness: 0.25,
  });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xc8c3b8, roughness: 0.8, metalness: 0.05 });

  const treePositions: Array<{ x: number; z: number; scale: number; tint: number }> = [];

  for (const zone of parkZones) {
    const lawn = new THREE.Mesh(new THREE.BoxGeometry(zone.w, 0.35, zone.d), lawnMat);
    lawn.position.set(zone.x, 0.17, zone.z);
    lawn.receiveShadow = true;
    group.add(lawn);

    const pathA = new THREE.Mesh(new THREE.BoxGeometry(zone.w * 0.94, 0.38, 3.4), pathMat);
    pathA.position.set(zone.x, 0.18, zone.z);
    pathA.receiveShadow = true;
    group.add(pathA);

    const pathB = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.38, zone.d * 0.94), pathMat);
    pathB.position.set(zone.x, 0.18, zone.z);
    pathB.receiveShadow = true;
    group.add(pathB);

    if (zone.w >= 26 && zone.d >= 26) {
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.1, 1.0, 24), stoneMat);
      basin.position.set(zone.x, 0.6, zone.z);
      basin.receiveShadow = true;
      group.add(basin);

      const pool = new THREE.Mesh(new THREE.CylinderGeometry(3.9, 3.9, 0.95, 24), waterFountainMat);
      pool.position.set(zone.x, 0.72, zone.z);
      group.add(pool);

      const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.85, 2.8, 12), stoneMat);
      spout.position.set(zone.x, 1.5, zone.z);
      group.add(spout);
    }

    const count = Math.max(10, Math.floor((zone.w * zone.d) / 58));
    for (let i = 0; i < count; i++) {
      const tx = zone.x + (rand() - 0.5) * (zone.w - 4);
      const tz = zone.z + (rand() - 0.5) * (zone.d - 4);
      if (Math.abs(tx - zone.x) < 3.6 || Math.abs(tz - zone.z) < 3.6) continue;
      if (Math.hypot(tx - zone.x, tz - zone.z) < 7.2 && zone.w >= 26) continue;
      treePositions.push({
        x: tx,
        z: tz,
        scale: 0.78 + rand() * 0.55,
        tint: rand(),
      });
    }
  }

  for (let z = -180; z <= 180; z += 18) {
    if (Math.abs(z + 10) < 32) continue;
    treePositions.push({
      x: 59.5,
      z,
      scale: 0.85 + rand() * 0.28,
      tint: rand(),
    });
  }

  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 2.8, 8);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c422c, roughness: 0.92 });
  const canopyGeo = new THREE.IcosahedronGeometry(2.1, 1);
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.0 });

  const count = treePositions.length;
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const canopiesA = new THREE.InstancedMesh(canopyGeo, canopyMat, count);
  const canopiesB = new THREE.InstancedMesh(canopyGeo, canopyMat, count);
  trunks.castShadow = true;
  canopiesA.castShadow = true;
  canopiesA.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const greens = [0x2e6d36, 0x3f8442, 0x538c3c, 0x265e36];

  for (let i = 0; i < count; i++) {
    const t = treePositions[i];
    dummy.position.set(t.x, 1.4 * t.scale, t.z);
    dummy.rotation.set(0, t.tint * Math.PI * 2, 0);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(t.x, 3.6 * t.scale, t.z);
    dummy.scale.set(t.scale * 1.12, t.scale * 0.92, t.scale * 1.12);
    dummy.updateMatrix();
    canopiesA.setMatrixAt(i, dummy.matrix);
    color.setHex(greens[Math.floor(t.tint * greens.length)]);
    canopiesA.setColorAt(i, color);

    dummy.position.set(t.x + 0.55 * t.scale, 4.9 * t.scale, t.z - 0.35 * t.scale);
    dummy.scale.set(t.scale * 0.72, t.scale * 0.68, t.scale * 0.72);
    dummy.updateMatrix();
    canopiesB.setMatrixAt(i, dummy.matrix);
    color.setHex(greens[(Math.floor(t.tint * greens.length) + 1) % greens.length]);
    canopiesB.setColorAt(i, color);
  }

  trunks.instanceMatrix.needsUpdate = true;
  canopiesA.instanceMatrix.needsUpdate = true;
  canopiesB.instanceMatrix.needsUpdate = true;
  if (canopiesA.instanceColor) canopiesA.instanceColor.needsUpdate = true;
  if (canopiesB.instanceColor) canopiesB.instanceColor.needsUpdate = true;

  group.add(trunks, canopiesA, canopiesB);
  return group;
}
