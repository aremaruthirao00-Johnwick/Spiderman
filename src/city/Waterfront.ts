import * as THREE from 'three';
import { createSeededRandom } from '../core/toon';

interface BoatActor {
  group: THREE.Group;
  wake: THREE.Mesh;
  baseZ: number;
  x: number;
  speed: number;
  dir: number;
  phase: number;
}

export interface WaterfrontResult {
  group: THREE.Group;
  update: (dt: number, elapsed: number) => void;
}

function createBoatMesh(hullColor: number, accentColor: number, scale: number): THREE.Group {
  const boat = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({ color: hullColor, roughness: 0.35, metalness: 0.1 });
  const cabinMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.4, metalness: 0.05 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.4, metalness: 0.2 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1a3040, roughness: 0.12, metalness: 0.8 });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.95, 7.2), hullMat);
  hull.position.y = 0.45;
  hull.castShadow = true;
  boat.add(hull);

  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.98, 2.8, 4), hullMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.scale.set(1, 1, 0.34);
  bow.position.set(0, 0.45, 5.0);
  boat.add(bow);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.1, 3.4), cabinMat);
  cabin.position.set(0, 1.35, -0.4);
  cabin.castShadow = true;
  boat.add(cabin);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.48, 0.8), glassMat);
  windshield.position.set(0, 1.48, 1.0);
  boat.add(windshield);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.22, 6.2), accentMat);
  stripe.position.set(0, 0.72, 0);
  boat.add(stripe);

  boat.scale.setScalar(scale);
  return boat;
}

export function buildWaterfront(
  waterTex: THREE.CanvasTexture,
  waterBump: THREE.CanvasTexture,
): WaterfrontResult {
  const group = new THREE.Group();
  const rand = createSeededRandom(4021);

  // Realistic sunlit bay water with wave bump & sky reflection
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b8f9e,
    map: waterTex,
    bumpMap: waterBump,
    bumpScale: 0.28,
    roughness: 0.16,
    metalness: 0.18,
    clearcoat: 0.75,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.35,
  });
  const waterGeo = new THREE.CircleGeometry(1500, 64);
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(160, -1.6, 0);
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // Soft radial sunlit shimmer on the bay
  const shimCanvas = document.createElement('canvas');
  shimCanvas.width = 128;
  shimCanvas.height = 128;
  const sctx = shimCanvas.getContext('2d')!;
  const sg = sctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  sg.addColorStop(0, 'rgba(255, 244, 206, 0.34)');
  sg.addColorStop(0.45, 'rgba(255, 240, 192, 0.12)');
  sg.addColorStop(1, 'rgba(255, 240, 192, 0)');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 128, 128);
  const shimmerTex = new THREE.CanvasTexture(shimCanvas);
  const shimmerMat = new THREE.MeshBasicMaterial({
    map: shimmerTex,
    transparent: true,
    depthWrite: false,
  });
  const shimmer = new THREE.Mesh(new THREE.PlaneGeometry(340, 260), shimmerMat);
  shimmer.rotation.x = -Math.PI / 2;
  shimmer.position.set(220, -1.48, -110);
  group.add(shimmer);

  // Concrete seawall promenade edge along x = 68
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xd7d2c6, roughness: 0.82, metalness: 0.04 });
  const foamMat = new THREE.MeshBasicMaterial({
    color: 0xe6f8f7,
    transparent: true,
    opacity: 0.5,
  });

  const seawall = new THREE.Mesh(new THREE.BoxGeometry(5.5, 2.8, 430), wallMat);
  seawall.position.set(66.2, -0.6, 0);
  seawall.receiveShadow = true;
  group.add(seawall);

  const foamLine = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 430), foamMat);
  foamLine.rotation.x = -Math.PI / 2;
  foamLine.position.set(70.2, -1.48, 0);
  group.add(foamLine);

  // Marina Piers with moored yachts
  const pierMat = new THREE.MeshStandardMaterial({ color: 0x9e8868, roughness: 0.85, metalness: 0.02 });
  const pierZs = [-115, 72, 132];
  const yachtAccents = [0x0f3d5e, 0xc8232c, 0xd49419, 0x2c8390];

  for (const pz of pierZs) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(28, 1.0, 4.2), pierMat);
    pier.position.set(82, -0.5, pz);
    pier.receiveShadow = true;
    group.add(pier);

    for (let i = 0; i < 3; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const bx = 76 + i * 7.8;
      const bz = pz + side * 6.0;
      const yacht = createBoatMesh(
        0xf5f4f0,
        yachtAccents[(i + Math.abs(Math.round(pz))) % yachtAccents.length],
        0.78 + rand() * 0.25,
      );
      yacht.position.set(bx, -1.65, bz);
      yacht.rotation.y = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      group.add(yacht);
    }
  }

  // Animated Cruising Boats with wakes
  const boats: BoatActor[] = [];
  const wakeMat = new THREE.MeshBasicMaterial({
    color: 0xeefcfc,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });

  const lanes = [
    { x: 112, z: -40, speed: 6.5, dir: 1, scale: 1.05, accent: 0xc8232c },
    { x: 138, z: 60, speed: 5.2, dir: -1, scale: 1.28, accent: 0x0f3d5e },
    { x: 168, z: -90, speed: 7.4, dir: 1, scale: 0.92, accent: 0xd49419 },
    { x: 196, z: 120, speed: 4.8, dir: -1, scale: 1.45, accent: 0x1d7080 },
    { x: 126, z: -150, speed: 6.1, dir: 1, scale: 0.98, accent: 0x0f3d5e },
    { x: 224, z: 15, speed: 8.0, dir: -1, scale: 1.12, accent: 0xc8232c },
    { x: 154, z: 18, speed: 5.7, dir: 1, scale: 0.86, accent: 0xd49419 },
  ];

  for (let i = 0; i < lanes.length; i++) {
    const lane = lanes[i];
    const boatGroup = createBoatMesh(0xf5f4f0, lane.accent, lane.scale);
    boatGroup.position.set(lane.x, -1.62, lane.z);
    boatGroup.rotation.y = lane.dir > 0 ? 0 : Math.PI;

    const wake = new THREE.Mesh(new THREE.ConeGeometry(3.2 * lane.scale, 18 * lane.scale, 3), wakeMat);
    wake.rotation.x = Math.PI / 2;
    wake.scale.set(1, 1, 0.04);
    wake.position.set(0, 0.25, -10.5 * lane.scale);
    boatGroup.add(wake);

    group.add(boatGroup);
    boats.push({
      group: boatGroup,
      wake,
      baseZ: lane.z,
      x: lane.x,
      speed: lane.speed,
      dir: lane.dir,
      phase: i * 1.3,
    });
  }

  // Distant coastal headland silhouette
  const hillMat = new THREE.MeshStandardMaterial({
    color: 0x7fa2a8,
    roughness: 0.95,
    metalness: 0.0,
  });
  const headland = new THREE.Mesh(new THREE.CylinderGeometry(52, 95, 22, 20), hillMat);
  headland.scale.set(0.8, 1, 3.8);
  headland.position.set(420, 4, -40);
  group.add(headland);

  const update = (dt: number, elapsed: number) => {
    waterTex.offset.x += dt * 0.022;
    waterTex.offset.y += dt * 0.01;
    waterBump.offset.x -= dt * 0.018;
    waterBump.offset.y += dt * 0.014;

    foamLine.position.x = 70.2 + Math.sin(elapsed * 1.8) * 0.3;

    for (const b of boats) {
      b.group.position.z += b.speed * b.dir * dt;
      if (b.dir > 0 && b.group.position.z > 220) b.group.position.z = -220;
      if (b.dir < 0 && b.group.position.z < -220) b.group.position.z = 220;

      b.group.rotation.z = Math.sin(elapsed * 2.1 + b.phase) * 0.032;
      b.group.position.y = -1.62 + Math.sin(elapsed * 2.6 + b.phase) * 0.1;
      const wakePulse = 0.92 + Math.sin(elapsed * 3.0 + b.phase) * 0.08;
      b.wake.scale.x = wakePulse;
    }
  };

  return { group, update };
}
