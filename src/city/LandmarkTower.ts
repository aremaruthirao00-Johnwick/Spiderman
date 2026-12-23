import * as THREE from 'three';
import { addEdgeInk, getToonRamp4, INK_COLOR } from '../core/toon';
import type { BuildingInfo } from '../types';

export interface LandmarkResult {
  group: THREE.Group;
  buildings: BuildingInfo[];
  raycastMeshes: THREE.Object3D[];
}

/**
 * Builds the curved tapered sail/solar blade geometry of the Helios Twin Spire,
 * an original golden waterfront landmark inspired by sunlit architectural curves.
 */
function createTaperedBladeGeometry(
  height: number,
  baseRadiusX: number,
  baseRadiusZ: number,
  curveSign: number,
  radialSegments = 18,
  heightSegments = 22,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= heightSegments; iy++) {
    const v = iy / heightSegments;
    const y = v * height;
    // Graceful parabolic taper peaking near top with sleek needle crest
    const taper = Math.pow(1 - v * 0.96, 0.62);
    const rx = Math.max(0.55, baseRadiusX * taper);
    const rz = Math.max(0.85, baseRadiusZ * (1 - v * 0.88));
    // Gentle inward bow toward twin partner
    const shiftX = curveSign * Math.sin(v * Math.PI * 0.88) * 5.2;

    for (let ix = 0; ix <= radialSegments; ix++) {
      const u = ix / radialSegments;
      const angle = u * Math.PI * 2;
      // Flatten inner spine side slightly for crisp architectural blade silhouette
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
): LandmarkResult {
  const group = new THREE.Group();
  group.position.set(centerX, 0, centerZ);
  const ramp4 = getToonRamp4();

  const marbleMat = new THREE.MeshToonMaterial({
    color: 0xf1eee6,
    gradientMap: ramp4,
  });
  const trimMat = new THREE.MeshToonMaterial({
    color: 0xd0d7de,
    gradientMap: ramp4,
  });
  const goldMat = new THREE.MeshToonMaterial({
    color: 0xf6c344,
    map: goldTexture,
    emissive: new THREE.Color(0x704300),
    emissiveIntensity: 0.22,
    gradientMap: ramp4,
  });
  const spineGlassMat = new THREE.MeshToonMaterial({
    color: 0x20354a,
    emissive: new THREE.Color(0x0c1b29),
    emissiveIntensity: 0.2,
    gradientMap: ramp4,
  });
  const parkGreenMat = new THREE.MeshToonMaterial({
    color: 0x458b4e,
    gradientMap: ramp4,
  });
  const crownGlowMat = new THREE.MeshBasicMaterial({
    color: 0xfff0b8,
  });

  // 1. Stepped Circular Waterfront Plaza Deck
  const outerRing = new THREE.Mesh(new THREE.CylinderGeometry(31, 33, 2.2, 40), marbleMat);
  outerRing.position.y = 1.1;
  outerRing.receiveShadow = true;
  addEdgeInk(outerRing, 28, 0.45);
  group.add(outerRing);

  const gardenRing = new THREE.Mesh(new THREE.CylinderGeometry(28.2, 28.2, 2.35, 36), parkGreenMat);
  gardenRing.position.y = 1.15;
  gardenRing.receiveShadow = true;
  group.add(gardenRing);

  const innerDeck = new THREE.Mesh(new THREE.CylinderGeometry(21.5, 22.8, 3.6, 36), marbleMat);
  innerDeck.position.y = 1.8;
  innerDeck.receiveShadow = true;
  addEdgeInk(innerDeck, 26, 0.4);
  group.add(innerDeck);

  // Subtle gold collar accent on plaza rim
  const rimTorus = new THREE.Mesh(new THREE.TorusGeometry(21.6, 0.48, 8, 42), goldMat);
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
    addEdgeInk(fin, 24, 0.48);
    group.add(fin);
  }

  // 3. Tall Primary Golden Spire (East blade, slightly taller)
  const tallHeight = 116;
  const tallGeo = createTaperedBladeGeometry(tallHeight, 11.4, 13.8, -1);
  const tallSpire = new THREE.Mesh(tallGeo, goldMat);
  tallSpire.position.set(12.2, 3.2, 0);
  tallSpire.castShadow = true;
  tallSpire.receiveShadow = true;
  addEdgeInk(tallSpire, 28, 0.36, INK_COLOR);
  group.add(tallSpire);

  // Dark glass core inset flush inside East blade
  const tallCore = new THREE.Mesh(new THREE.BoxGeometry(2.1, tallHeight * 0.72, 7.6), spineGlassMat);
  tallCore.position.set(7.8, 3.2 + tallHeight * 0.36, 0);
  tallCore.rotation.z = 0.03;
  group.add(tallCore);

  // Glowing golden crown needle
  const tallNeedle = new THREE.Mesh(new THREE.ConeGeometry(0.85, 13, 8), crownGlowMat);
  tallNeedle.position.set(9.8, 3.2 + tallHeight + 4.2, 0);
  group.add(tallNeedle);

  // 4. Secondary Golden Spire (West blade)
  const shortHeight = 94;
  const shortGeo = createTaperedBladeGeometry(shortHeight, 10.2, 12.6, 1);
  const shortSpire = new THREE.Mesh(shortGeo, goldMat);
  shortSpire.position.set(-12.0, 3.2, 0);
  shortSpire.castShadow = true;
  shortSpire.receiveShadow = true;
  addEdgeInk(shortSpire, 28, 0.36, INK_COLOR);
  group.add(shortSpire);

  const shortCore = new THREE.Mesh(new THREE.BoxGeometry(2.0, shortHeight * 0.7, 6.8), spineGlassMat);
  shortCore.position.set(-7.6, 3.2 + shortHeight * 0.35, 0);
  shortCore.rotation.z = -0.03;
  group.add(shortCore);

  const shortNeedle = new THREE.Mesh(new THREE.ConeGeometry(0.75, 10, 8), crownGlowMat);
  shortNeedle.position.set(-9.4, 3.2 + shortHeight + 3.0, 0);
  group.add(shortNeedle);

  // 5. Elevated Skybridges linking the twin blades (super fun swing pads!)
  const bridgeHeights = [30, 56];
  const bridgeMeshes: THREE.Mesh[] = [];
  for (const by of bridgeHeights) {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(15.6, 3.6, 6.6), trimMat);
    deck.position.set(0, by, 0);
    deck.castShadow = true;
    deck.receiveShadow = true;
    addEdgeInk(deck, 20, 0.52);
    group.add(deck);

    const glassBand = new THREE.Mesh(new THREE.BoxGeometry(15.2, 2.0, 6.85), spineGlassMat);
    glassBand.position.set(0, by + 0.1, 0);
    group.add(glassBand);

    bridgeMeshes.push(deck);
  }

  // Register interactive landmark pads so players can swing to the spire crowns & skybridge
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
