import * as THREE from 'three';
import { createSeededRandom } from '../core/toon';
import type { BuildingInfo } from '../types';
import { createTextureBundle, FACADE_PALETTES, type TextureBundle } from './FacadeTextures';
import { buildHeliosTwinSpire } from './LandmarkTower';
import { buildParksAndProps, type ParkZone } from './ParksAndProps';
import { buildSkyAndClouds, type SkyResult } from './SkyAndClouds';
import { buildWaterfront, type WaterfrontResult } from './Waterfront';

export interface CityResult {
  group: THREE.Group;
  buildings: BuildingInfo[];
  buildingMap: Map<string, BuildingInfo>;
  raycastMeshes: THREE.Object3D[];
  parkZones: ParkZone[];
  /** Update water, boats, clouds, and highlight/reticle animations. */
  update: (dt: number, elapsed: number) => void;
  /** Highlight buildings currently in grapple range, plus hovered target. */
  updateHighlights: (inRangeIds: Set<string>, hoveredId: string | null, activeTargetId: string | null) => void;
  dispose: () => void;
}

const DISTRICT_NAMES: Record<BuildingInfo['district'], string[]> = {
  waterfront: ['Harbour Crest', 'Coral Point', 'Marina One', 'Bayview Deck', 'Azure Terrace', 'Sailhouse'],
  midtown: ['Meridian Tower', 'Glassline Plaza', 'Northgate Exchange', 'Civic Spire', 'Cloudbank', 'Vanguard'],
  downtown: ['Sterling Apex', 'Summit One', 'Aurora Block', 'Crown Centre', 'Keystone House', 'Solstice'],
  parkside: ['Canopy Loft', 'Verdant Court', 'Sunpark Tower', 'Emerald Rise', 'Terrace Nine', 'Grove Hall'],
  landmark: ['Helios Spire'],
};

interface HighlightVisual {
  ring: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  baseY: number;
}

export function buildCity(): CityResult {
  const group = new THREE.Group();
  const textures: TextureBundle = createTextureBundle();
  const rand = createSeededRandom(20261223);

  // 1. Sky dome, golden sunlight disc & drifting clouds
  const sky: SkyResult = buildSkyAndClouds();
  group.add(sky.group);

  // 2. Ground landmass slab with realistic asphalt road/sidewalk texture
  const landMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.road,
    roughness: 0.88,
    metalness: 0.04,
  });
  const landMesh = new THREE.Mesh(new THREE.BoxGeometry(265, 3.0, 430), landMat);
  landMesh.position.set(-66, -1.5, 0);
  landMesh.receiveShadow = true;
  group.add(landMesh);

  // 3. Waterfront bay, seawall, piers & animated boats
  const waterfront: WaterfrontResult = buildWaterfront(textures.water, textures.waterBump);
  group.add(waterfront.group);

  // 4. Golden Landmark Tower: Helios Twin Spire
  const landmarkX = 24;
  const landmarkZ = -10;
  const landmark = buildHeliosTwinSpire(
    landmarkX,
    landmarkZ,
    textures.goldFacade,
    textures.goldRoughness,
  );
  group.add(landmark.group);

  // 5. Park zones
  const parkZones: ParkZone[] = [
    { x: 35, z: 92, w: 38, d: 44 },
    { x: 35, z: -102, w: 36, d: 40 },
    { x: -34, z: -64, w: 28, d: 28 },
    { x: -86, z: 54, w: 30, d: 30 },
  ];
  group.add(buildParksAndProps(parkZones));

  // Shared PBR materials for realistic reflective glass skyline
  const facadeMats = textures.facades.map(
    (tex) =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex,
        roughnessMap: textures.facadeRoughness,
        roughness: 0.25,
        metalness: 0.65,
        envMapIntensity: 1.25,
      }),
  );
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xc2c8ce,
    map: textures.roof,
    roughness: 0.82,
    metalness: 0.08,
  });
  const helipadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.helipad,
    roughness: 0.78,
    metalness: 0.1,
  });
  const mechanicalMat = new THREE.MeshStandardMaterial({
    color: 0x828d96,
    roughness: 0.62,
    metalness: 0.32,
  });
  const glassCrownMat = new THREE.MeshPhysicalMaterial({
    color: 0x7cb4c9,
    roughness: 0.14,
    metalness: 0.55,
    clearcoat: 0.7,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.4,
  });

  const buildings: BuildingInfo[] = [...landmark.buildings];
  const buildingMap = new Map<string, BuildingInfo>();
  const raycastMeshes: THREE.Object3D[] = [...landmark.raycastMeshes];
  const highlights = new Map<string, HighlightVisual>();

  for (const b of landmark.buildings) {
    buildingMap.set(b.id, b);
  }

  const colXs = [-164, -126, -88, -50, -14, 24];
  const rowZs = [-172, -134, -96, -58, -20, 18, 56, 94, 132, 170];

  const isBlockedByLandmark = (x: number, z: number) =>
    Math.hypot(x - landmarkX, z - landmarkZ) < 42;

  const isBlockedByPark = (x: number, z: number) =>
    parkZones.some((p) => Math.abs(x - p.x) < p.w * 0.56 + 6 && Math.abs(z - p.z) < p.d * 0.56 + 6);

  let buildingCounter = 0;

  for (let ci = 0; ci < colXs.length; ci++) {
    for (let ri = 0; ri < rowZs.length; ri++) {
      const gx = colXs[ci] + (rand() - 0.5) * 6;
      const gz = rowZs[ri] + (rand() - 0.5) * 6;

      if (isBlockedByLandmark(gx, gz) || isBlockedByPark(gx, gz)) continue;
      if (ci === 1 && ri === 5) continue;

      buildingCounter++;
      const distToLandmark = Math.hypot(gx - landmarkX, gz - landmarkZ);
      const isWaterfront = gx > 0;
      const isParkside = parkZones.some((p) => Math.hypot(gx - p.x, gz - p.z) < 40);
      const district: BuildingInfo['district'] = isWaterfront
        ? 'waterfront'
        : isParkside
          ? 'parkside'
          : gx < -95
            ? 'downtown'
            : 'midtown';

      const baseW = 14 + rand() * 11;
      const baseD = 14 + rand() * 11;
      let height = 28 + rand() * 44;
      if (distToLandmark < 95 && gx < 10) height += 18 + rand() * 26;
      if (isWaterfront) height = Math.min(height, 68) + rand() * 12;
      if (ci === 0 || ri === 0 || ri === rowZs.length - 1) height *= 0.88;

      const paletteIdx = Math.floor(rand() * facadeMats.length);
      const mat = facadeMats[paletteIdx];
      const palette = FACADE_PALETTES[paletteIdx];

      const towerGroup = new THREE.Group();
      towerGroup.position.set(gx, 0, gz);

      const archStyle = buildingCounter % 5;
      const meshIds: number[] = [];

      const topRoofMat = rand() > 0.72 ? helipadMat : roofMat;
      const boxMats = [mat, mat, topRoofMat, roofMat, mat, mat];
      const mainGeo =
        archStyle === 4
          ? new THREE.CylinderGeometry(baseW * 0.46, baseW * 0.54, height, 16)
          : new THREE.BoxGeometry(baseW, height, baseD);

      const mainMesh =
        archStyle === 4 ? new THREE.Mesh(mainGeo, mat) : new THREE.Mesh(mainGeo, boxMats);
      mainMesh.position.y = height / 2;
      mainMesh.castShadow = true;
      mainMesh.receiveShadow = true;
      towerGroup.add(mainMesh);
      meshIds.push(mainMesh.id);
      raycastMeshes.push(mainMesh);

      let roofY = height;

      if (archStyle === 0 && height > 44) {
        const crownH = 10 + rand() * 9;
        const crown = new THREE.Mesh(
          new THREE.BoxGeometry(baseW * 0.68, crownH, baseD * 0.68),
          [mat, mat, roofMat, roofMat, mat, mat],
        );
        crown.position.y = height + crownH / 2;
        crown.castShadow = true;
        crown.receiveShadow = true;
        towerGroup.add(crown);
        crown.userData.buildingId = `bldg-${buildingCounter}`;
        meshIds.push(crown.id);
        raycastMeshes.push(crown);
        roofY += crownH;
      } else if (archStyle === 1 && height > 38) {
        const capH = 9 + rand() * 6;
        const cap = new THREE.Mesh(
          new THREE.ConeGeometry(Math.min(baseW, baseD) * 0.58, capH, 4),
          glassCrownMat,
        );
        cap.rotation.y = Math.PI / 4;
        cap.position.y = height + capH / 2;
        cap.castShadow = true;
        towerGroup.add(cap);
        roofY += capH * 0.4;
      } else if (archStyle === 2) {
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(baseW * 0.36, 4.2, baseD * 0.34),
          mechanicalMat,
        );
        box.position.set(baseW * 0.16, height + 2.1, -baseD * 0.14);
        box.castShadow = true;
        towerGroup.add(box);
        if (rand() > 0.4) {
          const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.42, 16, 8), mechanicalMat);
          spire.position.set(baseW * 0.16, height + 12, -baseD * 0.14);
          towerGroup.add(spire);
        }
      } else if (archStyle === 4) {
        const disk = new THREE.Mesh(
          new THREE.CylinderGeometry(baseW * 0.42, baseW * 0.42, 2.2, 16),
          roofMat,
        );
        disk.position.y = height + 1.1;
        towerGroup.add(disk);
        roofY += 2.2;
      }

      if (archStyle !== 4 && archStyle !== 1) {
        const parapet = new THREE.Mesh(
          new THREE.BoxGeometry(baseW + 0.5, 0.9, baseD + 0.5),
          mechanicalMat,
        );
        parapet.position.y = height + 0.3;
        towerGroup.add(parapet);
      }

      const id = `bldg-${buildingCounter}`;
      mainMesh.userData.buildingId = id;
      const names = DISTRICT_NAMES[district];
      const name = `${names[buildingCounter % names.length]} ${buildingCounter}`;

      const info: BuildingInfo = {
        id,
        name,
        district,
        centerX: gx,
        centerZ: gz,
        width: baseW,
        depth: baseD,
        roofY,
        landingY: roofY,
        radius: Math.max(baseW, baseD) * 0.52,
        isLandmark: false,
        anchorY: roofY + 2.5,
        color: palette.glassB,
        meshIds,
      };
      buildings.push(info);
      buildingMap.set(id, info);
      group.add(towerGroup);
    }
  }

  // Create lightweight rooftop range highlight rings (shared geometry, inner-fitted)
  const ringGeo = new THREE.RingGeometry(0.84, 0.96, 24);
  for (const b of buildings) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x1ee6c8,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, mat);
    ring.rotation.x = -Math.PI / 2;
    const scale = Math.max(3.6, Math.min(b.width, b.depth) * 0.44);
    ring.scale.set(scale, scale, 1);
    ring.position.set(b.centerX, b.landingY + 0.55, b.centerZ);
    ring.visible = false;
    group.add(ring);
    highlights.set(b.id, { ring, material: mat, baseY: b.landingY + 0.55 });
  }

  // Dynamic hovered grapple target reticle (glowing comic ring)
  const reticleGroup = new THREE.Group();
  const retOuterMat = new THREE.MeshBasicMaterial({
    color: 0xf2a900,
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const retOuter = new THREE.Mesh(new THREE.RingGeometry(0.88, 1.06, 28), retOuterMat);
  retOuter.rotation.x = -Math.PI / 2;
  reticleGroup.add(retOuter);

  const retInnerMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const retInner = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.44, 4), retInnerMat);
  retInner.rotation.x = -Math.PI / 2;
  reticleGroup.add(retInner);
  reticleGroup.visible = false;
  group.add(reticleGroup);

  let currentHoveredId: string | null = null;
  let elapsedTime = 0;

  const updateHighlights = (
    inRangeIds: Set<string>,
    hoveredId: string | null,
    activeTargetId: string | null,
  ) => {
    currentHoveredId = hoveredId;
    for (const [id, h] of highlights) {
      if (id === activeTargetId) {
        // Active mission rooftop uses its own giant golden beacon
        h.ring.visible = false;
        continue;
      }
      if (id === hoveredId && inRangeIds.has(id)) {
        h.ring.visible = true;
        h.material.color.setHex(0xf2a900);
        h.material.opacity = 0.85;
      } else if (inRangeIds.has(id)) {
        h.ring.visible = true;
        h.material.color.setHex(0x28e0d0);
        h.material.opacity = 0.42 + Math.sin(elapsedTime * 3.4 + h.baseY * 0.1) * 0.12;
      } else {
        h.ring.visible = false;
      }
    }

    if (hoveredId && inRangeIds.has(hoveredId)) {
      const b = buildingMap.get(hoveredId);
      if (b) {
        reticleGroup.visible = true;
        reticleGroup.position.set(b.centerX, b.landingY + 0.9, b.centerZ);
        const s = Math.max(5.5, b.radius * 0.72);
        reticleGroup.scale.set(s, 1, s);
      }
    } else {
      reticleGroup.visible = false;
    }
  };

  const update = (dt: number, elapsed: number) => {
    elapsedTime = elapsed;
    sky.update(dt);
    waterfront.update(dt, elapsed);

    if (reticleGroup.visible && currentHoveredId) {
      reticleGroup.rotation.y = elapsed * 1.9;
      retInner.scale.setScalar(0.95 + Math.sin(elapsed * 8) * 0.12);
    }
  };

  const dispose = () => {
    sky.dispose();
    textures.dispose();
    for (const m of facadeMats) m.dispose();
    roofMat.dispose();
    helipadMat.dispose();
    mechanicalMat.dispose();
    glassCrownMat.dispose();
    ringGeo.dispose();
    retOuterMat.dispose();
    retInnerMat.dispose();
    for (const h of highlights.values()) h.material.dispose();
  };

  return {
    group,
    buildings,
    buildingMap,
    raycastMeshes,
    parkZones,
    update,
    updateHighlights,
    dispose,
  };
}
