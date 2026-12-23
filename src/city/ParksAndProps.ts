import * as THREE from 'three';
import { addEdgeInk, createSeededRandom, getToonRamp3 } from '../core/toon';

export interface ParkZone {
  x: number;
  z: number;
  w: number;
  d: number;
}

export function buildParksAndProps(parkZones: ParkZone[]): THREE.Group {
  const group = new THREE.Group();
  const ramp = getToonRamp3();
  const rand = createSeededRandom(9081);

  const lawnMat = new THREE.MeshToonMaterial({ color: 0x4b944f, gradientMap: ramp });
  const pathMat = new THREE.MeshToonMaterial({ color: 0xe6dcc5, gradientMap: ramp });
  const waterFountainMat = new THREE.MeshToonMaterial({ color: 0x58bac8, gradientMap: ramp });
  const stoneMat = new THREE.MeshToonMaterial({ color: 0xd8d3c8, gradientMap: ramp });

  const treePositions: Array<{ x: number; z: number; scale: number; tint: number }> = [];

  for (const zone of parkZones) {
    const lawn = new THREE.Mesh(new THREE.BoxGeometry(zone.w, 0.35, zone.d), lawnMat);
    lawn.position.set(zone.x, 0.17, zone.z);
    lawn.receiveShadow = true;
    addEdgeInk(lawn, 35, 0.25);
    group.add(lawn);

    // Cross walkway path
    const pathA = new THREE.Mesh(new THREE.BoxGeometry(zone.w * 0.94, 0.38, 3.4), pathMat);
    pathA.position.set(zone.x, 0.18, zone.z);
    pathA.receiveShadow = true;
    group.add(pathA);

    const pathB = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.38, zone.d * 0.94), pathMat);
    pathB.position.set(zone.x, 0.18, zone.z);
    pathB.receiveShadow = true;
    group.add(pathB);

    // Central fountain on larger parks
    if (zone.w >= 26 && zone.d >= 26) {
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.1, 1.0, 18), stoneMat);
      basin.position.set(zone.x, 0.6, zone.z);
      basin.receiveShadow = true;
      addEdgeInk(basin, 26, 0.4);
      group.add(basin);

      const pool = new THREE.Mesh(new THREE.CylinderGeometry(3.9, 3.9, 0.95, 18), waterFountainMat);
      pool.position.set(zone.x, 0.72, zone.z);
      group.add(pool);

      const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.85, 2.8, 10), stoneMat);
      spout.position.set(zone.x, 1.5, zone.z);
      group.add(spout);
    }

    // Scatter trees in quadrants avoiding central fountain/path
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

  // Waterfront promenade boulevard trees
  for (let z = -180; z <= 180; z += 18) {
    if (Math.abs(z + 10) < 32) continue; // Keep landmark plaza clear
    treePositions.push({
      x: 59.5,
      z,
      scale: 0.85 + rand() * 0.28,
      tint: rand(),
    });
  }

  // Instanced cel-shaded trunks and canopies (super fast 3 draw calls total!)
  const trunkGeo = new THREE.CylinderGeometry(0.32, 0.45, 2.8, 6);
  const trunkMat = new THREE.MeshToonMaterial({ color: 0x6c4c34, gradientMap: ramp });
  const canopyGeo = new THREE.DodecahedronGeometry(2.1, 0);
  const canopyMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: ramp });

  const count = treePositions.length;
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const canopiesA = new THREE.InstancedMesh(canopyGeo, canopyMat, count);
  const canopiesB = new THREE.InstancedMesh(canopyGeo, canopyMat, count);
  trunks.castShadow = true;
  canopiesA.castShadow = true;
  canopiesA.receiveShadow = true;
  canopiesB.castShadow = false;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const greens = [0x3c8642, 0x4fa24e, 0x68ab48, 0x2f7443];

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
