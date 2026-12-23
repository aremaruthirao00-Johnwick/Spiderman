import * as THREE from 'three';
import { addEdgeInk, createSeededRandom, getToonRamp3 } from '../core/toon';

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
  const ramp = getToonRamp3();
  const boat = new THREE.Group();

  const hullMat = new THREE.MeshToonMaterial({ color: hullColor, gradientMap: ramp });
  const cabinMat = new THREE.MeshToonMaterial({ color: 0xf8f6f0, gradientMap: ramp });
  const accentMat = new THREE.MeshToonMaterial({ color: accentColor, gradientMap: ramp });
  const glassMat = new THREE.MeshToonMaterial({ color: 0x264860, gradientMap: ramp });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.95, 7.2), hullMat);
  hull.position.y = 0.45;
  addEdgeInk(hull, 24, 0.45);
  boat.add(hull);

  // Pointed bow
  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.98, 2.8, 4), hullMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.scale.set(1, 1, 0.34);
  bow.position.set(0, 0.45, 5.0);
  boat.add(bow);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.1, 3.4), cabinMat);
  cabin.position.set(0, 1.35, -0.4);
  addEdgeInk(cabin, 24, 0.45);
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

export function buildWaterfront(waterTex: THREE.CanvasTexture): WaterfrontResult {
  const group = new THREE.Group();
  const ramp = getToonRamp3();
  const rand = createSeededRandom(4021);

  // Seamless sunlit teal-aqua ocean extending past fog horizon (no straight corners)
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x5eb2c0,
    map: waterTex,
    roughness: 0.28,
    metalness: 0.1,
  });
  const waterGeo = new THREE.CircleGeometry(1500, 64);
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(160, -1.6, 0);
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // Soft radial sunlit shimmer on the bay (no rectangular edge seam)
  const shimCanvas = document.createElement('canvas');
  shimCanvas.width = 128;
  shimCanvas.height = 128;
  const sctx = shimCanvas.getContext('2d')!;
  const sg = sctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  sg.addColorStop(0, 'rgba(255, 244, 206, 0.38)');
  sg.addColorStop(0.45, 'rgba(255, 240, 192, 0.14)');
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

  // Crisp seawall promenade edge along x = 68
  const wallMat = new THREE.MeshToonMaterial({ color: 0xe6e1d5, gradientMap: ramp });
  const foamMat = new THREE.MeshBasicMaterial({
    color: 0xe8faf8,
    transparent: true,
    opacity: 0.68,
  });

  const seawall = new THREE.Mesh(new THREE.BoxGeometry(5.5, 2.8, 430), wallMat);
  seawall.position.set(66.2, -0.6, 0);
  seawall.receiveShadow = true;
  addEdgeInk(seawall, 26, 0.4);
  group.add(seawall);

  const foamLine = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 430), foamMat);
  foamLine.rotation.x = -Math.PI / 2;
  foamLine.position.set(70.4, -1.48, 0);
  group.add(foamLine);

  // Three Marina Piers with moored white yachts
  const pierMat = new THREE.MeshToonMaterial({ color: 0xcab693, gradientMap: ramp });
  const pierZs = [-115, 72, 132];
  const yachtAccents = [0x0f3d5e, 0xe85d2a, 0xf2a900, 0x2c8390];

  for (const pz of pierZs) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(28, 1.0, 4.2), pierMat);
    pier.position.set(82, -0.5, pz);
    pier.receiveShadow = true;
    addEdgeInk(pier, 24, 0.42);
    group.add(pier);

    // Finger docks & moored yachts
    for (let i = 0; i < 3; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const bx = 76 + i * 7.8;
      const bz = pz + side * 6.0;
      const yacht = createBoatMesh(
        0xfaf8f2,
        yachtAccents[(i + Math.abs(Math.round(pz))) % yachtAccents.length],
        0.78 + rand() * 0.25,
      );
      yacht.position.set(bx, -1.65, bz);
      yacht.rotation.y = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      group.add(yacht);
    }
  }

  // Animated Cruising Boats out in the bay with crisp V-shaped wakes
  const boats: BoatActor[] = [];
  const wakeMat = new THREE.MeshBasicMaterial({
    color: 0xf4fdfc,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });

  const lanes = [
    { x: 112, z: -40, speed: 6.5, dir: 1, scale: 1.05, accent: 0xe85d2a },
    { x: 138, z: 60, speed: 5.2, dir: -1, scale: 1.28, accent: 0x0f3d5e },
    { x: 168, z: -90, speed: 7.4, dir: 1, scale: 0.92, accent: 0xf2a900 },
    { x: 196, z: 120, speed: 4.8, dir: -1, scale: 1.45, accent: 0x1d7080 },
    { x: 126, z: -150, speed: 6.1, dir: 1, scale: 0.98, accent: 0x0f3d5e },
    { x: 224, z: 15, speed: 8.0, dir: -1, scale: 1.12, accent: 0xe85d2a },
    { x: 154, z: 18, speed: 5.7, dir: 1, scale: 0.86, accent: 0xf2a900 },
  ];

  for (let i = 0; i < lanes.length; i++) {
    const lane = lanes[i];
    const boatGroup = createBoatMesh(0xfaf8f2, lane.accent, lane.scale);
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

  // Distant coastal headland silhouette on far side of bay
  const hillMat = new THREE.MeshToonMaterial({
    color: 0x8fb2b6,
    gradientMap: ramp,
  });
  const headland = new THREE.Mesh(new THREE.CylinderGeometry(52, 95, 22, 16), hillMat);
  headland.scale.set(0.8, 1, 3.8);
  headland.position.set(420, 4, -40);
  group.add(headland);

  const update = (dt: number, elapsed: number) => {
    // Scroll water texture gently toward shore
    waterTex.offset.x += dt * 0.025;
    waterTex.offset.y += dt * 0.012;

    foamLine.position.x = 70.4 + Math.sin(elapsed * 1.8) * 0.35;

    for (const b of boats) {
      b.group.position.z += b.speed * b.dir * dt;
      if (b.dir > 0 && b.group.position.z > 220) b.group.position.z = -220;
      if (b.dir < 0 && b.group.position.z < -220) b.group.position.z = 220;

      // Gentle buoyant pitch & roll
      b.group.rotation.z = Math.sin(elapsed * 2.1 + b.phase) * 0.032;
      b.group.position.y = -1.62 + Math.sin(elapsed * 2.6 + b.phase) * 0.1;
      const wakePulse = 0.92 + Math.sin(elapsed * 3.0 + b.phase) * 0.08;
      b.wake.scale.x = wakePulse;
    }
  };

  return { group, update };
}
