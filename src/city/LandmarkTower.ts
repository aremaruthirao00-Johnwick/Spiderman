import * as THREE from 'three';
import type { BuildingInfo } from '../types';

export interface LandmarkResult {
  group: THREE.Group;
  buildings: BuildingInfo[];
  raycastMeshes: THREE.Object3D[];
}

function createTaperedBladeGeometry(
  height: number,
  baseRadiusX: number,
  baseRadiusZ: number,
  curveSign: number,
  radialSegments = 24,
  heightSegments = 26,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= heightSegments; iy++) {
    const v = iy / heightSegments;
    const y = v * height;
    const taper = Math.pow(1 - v * 0.96, 0.62);
    const rx = Math.max(0.55, baseRadiusX * taper);
    const rz = Math.max(0.85, baseRadiusZ * (1 - v * 0.88));
    const shiftX = curveSign * Math.sin(v * Math.PI * 0.88) * 5.2;

    for (let ix = 0; ix <= radialSegments; ix++) {
      const u = ix / radialSegments;
      const angle = u * Math.PI * 2;
      let px = Math.cos(angle) * rx;
      const pz = Math.sin(angle) * rz;
      if (px * curveSign > 0) {
        px *= 0.42;
      }
      positions.push(px + shiftX, y, pz);
      uvs.push(u * 1.5, v * 2.2);
    }
  }

  const row = radialSegments + 1;
  for (let iy = 0; iy < heightSegments; iy++) {
    for (let ix = 0; ix < radialSegments; ix++) {
      const a = iy * row + ix;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

export function buildHeliosTwinSpire(
  centerX: number,
  centerZ: number,
  goldTexture: THREE.CanvasTexture,
  goldRoughness: THREE.CanvasTexture,
): LandmarkResult {
  const group = new THREE.Group();
  group.position.set(centerX, 0, centerZ);

  const marbleMat = new THREE.MeshStandardMaterial({
    color: 0xe6e2d8,
    roughness: 0.72,
    metalness: 0.05,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xc2cbd4,
    roughness: 0.38,
    metalness: 0.55,
  });
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4bd38,
    map: goldTexture,
    roughnessMap: goldRoughness,
    roughness: 0.2,
    metalness: 0.86,
    clearcoat: 0.65,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.5,
  });
  const spineGlassMat = new THREE.MeshStandardMaterial({
    color: 0x1a2e40,
    roughness: 0.16,
    metalness: 0.82,
    envMapIntensity: 1.25,
  });
  const parkGreenMat = new THREE.MeshStandardMaterial({
    color: 0x3b7843,
    roughness: 0.9,
    metalness: 0.0,
  });
  const crownGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c2,
    emissive: new THREE.Color(0xffcf6b),
    emissiveIntensity: 0.65,
    metalness: 0.6,
    roughness: 0.2,
  });

  // 1. Stepped Circular Waterfront Plaza Deck
  const outerRing = new THREE.Mesh(new THREE.CylinderGeometry(31, 33, 2.2, 48), marbleMat);
  outerRing.position.y = 1.1;
  outerRing.receiveShadow = true;
  group.add(outerRing);

  const gardenRing = new THREE.Mesh(new THREE.CylinderGeometry(28.2, 28.2, 2.35, 44), parkGreenMat);
  gardenRing.position.y = 1.15;
  gardenRing.receiveShadow = true;
  group.add(gardenRing);

  const innerDeck = new THREE.Mesh(new THREE.CylinderGeometry(21.5, 22.8, 3.6, 44), marbleMat);
  innerDeck.position.y = 1.8;
  innerDeck.receiveShadow = true;
  group.add(innerDeck);

  const rimTorus = new THREE.Mesh(new THREE.TorusGeometry(21.6, 0.45, 10, 48), goldMat);
  rimTorus.rotation.x = Math.PI / 2;
  rimTorus.position.y = 3.6;
  group.add(rimTorus);

  // 2. Sculpted Sweeping Wing Bases flanking the towers
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(5.5, 9, 26), trimMat);
    fin.position.set(side * 16.2, 6.2, 0);
    fin.rotation.z = side * 0.28;
    fin.castShadow = true;
    fin.receiveShadow = true;
    group.add(fin);
  }

  // 3. Tall Primary Golden Spire (East blade)
  const tallHeight = 116;
  const tallGeo = createTaperedBladeGeometry(tallHeight, 11.4, 13.8, -1);
  const tallSpire = new THREE.Mesh(tallGeo, goldMat);
  tallSpire.position.set(12.2, 3.2, 0);
  tallSpire.castShadow = true;
  tallSpire.receiveShadow = true;
  group.add(tallSpire);

  const tallCore = new THREE.Mesh(new THREE.BoxGeometry(2.1, tallHeight * 0.72, 7.6), spineGlassMat);
  tallCore.position.set(7.8, 3.2 + tallHeight * 0.36, 0);
  tallCore.rotation.z = 0.03;
  group.add(tallCore);

  const tallNeedle = new THREE.Mesh(new THREE.ConeGeometry(0.85, 13, 12), crownGlowMat);
  tallNeedle.position.set(9.8, 3.2 + tallHeight + 4.2, 0);
  group.add(tallNeedle);

  // 4. Secondary Golden Spire (West blade)
  const shortHeight = 94;
  const shortGeo = createTaperedBladeGeometry(shortHeight, 10.2, 12.6, 1);
  const shortSpire = new THREE.Mesh(shortGeo, goldMat);
  shortSpire.position.set(-12.0, 3.2, 0);
  shortSpire.castShadow = true;
  shortSpire.receiveShadow = true;
  group.add(shortSpire);

  const shortCore = new THREE.Mesh(new THREE.BoxGeometry(2.0, shortHeight * 0.7, 6.8), spineGlassMat);
  shortCore.position.set(-7.6, 3.2 + shortHeight * 0.35, 0);
  shortCore.rotation.z = -0.03;
  group.add(shortCore);

  const shortNeedle = new THREE.Mesh(new THREE.ConeGeometry(0.75, 10, 12), crownGlowMat);
  shortNeedle.position.set(-9.4, 3.2 + shortHeight + 3.0, 0);
  group.add(shortNeedle);

  // 5. Elevated Skybridges linking the twin blades
  const bridgeHeights = [30, 56];
  const bridgeMeshes: THREE.Mesh[] = [];
  for (const by of bridgeHeights) {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(15.6, 3.6, 6.6), trimMat);
    deck.position.set(0, by, 0);
    deck.castShadow = true;
    deck.receiveShadow = true;
    group.add(deck);

    const glassBand = new THREE.Mesh(new THREE.BoxGeometry(15.2, 2.0, 6.85), spineGlassMat);
    glassBand.position.set(0, by + 0.1, 0);
    group.add(glassBand);

    bridgeMeshes.push(deck);
  }

  const eastInfo: BuildingInfo = {
    id: 'landmark-helios-east',
    name: 'Helios Apex East',
    district: 'landmark',
    centerX: centerX + 10.6,
    centerZ,
    width: 14,
    depth: 16,
    roofY: 112,
    landingY: 106,
    radius: 11,
    isLandmark: true,
    anchorY: 100,
    color: '#f2a900',
    meshIds: [tallSpire.id],
  };

  const westInfo: BuildingInfo = {
    id: 'landmark-helios-west',
    name: 'Helios Apex West',
    district: 'landmark',
    centerX: centerX - 10.2,
    centerZ,
    width: 12,
    depth: 14,
    roofY: 90,
    landingY: 85,
    radius: 10,
    isLandmark: true,
    anchorY: 82,
    color: '#dfa019',
    meshIds: [shortSpire.id],
  };

  const bridgeInfo: BuildingInfo = {
    id: 'landmark-helios-bridge',
    name: 'Helios Skybridge',
    district: 'landmark',
    centerX,
    centerZ,
    width: 15,
    depth: 7,
    roofY: 58,
    landingY: 58,
    radius: 10,
    isLandmark: true,
    anchorY: 62,
    color: '#f6d16e',
    meshIds: [bridgeMeshes[1].id, bridgeMeshes[0].id],
  };

  tallSpire.userData.buildingId = eastInfo.id;
  shortSpire.userData.buildingId = westInfo.id;
  bridgeMeshes[0].userData.buildingId = bridgeInfo.id;
  bridgeMeshes[1].userData.buildingId = bridgeInfo.id;

  return {
    group,
    buildings: [eastInfo, westInfo, bridgeInfo],
    raycastMeshes: [tallSpire, shortSpire, bridgeMeshes[0], bridgeMeshes[1]],
  };
}
