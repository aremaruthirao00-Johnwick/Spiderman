import * as THREE from 'three';
import { createSeededRandom } from '../core/toon';

export interface SkyResult {
  group: THREE.Group;
  update: (dt: number) => void;
  dispose: () => void;
}

interface CloudActor {
  group: THREE.Group;
  speed: number;
}

function createSkyTexture(): THREE.CanvasTexture {
  const w = 16;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#4d90c7');
  grad.addColorStop(0.28, '#7ab8d8');
  grad.addColorStop(0.46, '#c2e1e8');
  grad.addColorStop(0.55, '#f6e7c9');
  grad.addColorStop(0.75, '#d6e6e8');
  grad.addColorStop(1.0, '#91c2cc');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildSkyAndClouds(): SkyResult {
  const group = new THREE.Group();
  const rand = createSeededRandom(31415);

  const skyTex = createSkyTexture();
  const skyGeo = new THREE.SphereGeometry(680, 28, 20);
  const skyMat = new THREE.MeshBasicMaterial({
    map: skyTex,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);

  // Warm golden sun disc high over the bay
  const sunGeo = new THREE.CircleGeometry(38, 32);
  const sunMat = new THREE.MeshBasicMaterial({
    color: 0xfff3c8,
    fog: false,
    depthWrite: false,
  });
  const sun = new THREE.Mesh(sunGeo, sunMat);
  sun.position.set(270, 215, -240);
  sun.lookAt(0, 40, 0);
  group.add(sun);

  // Translucent halo around the sun
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xffe09c,
    transparent: true,
    opacity: 0.25,
    fog: false,
    depthWrite: false,
  });
  const halo = new THREE.Mesh(new THREE.CircleGeometry(82, 32), haloMat);
  halo.position.set(268, 214, -238);
  halo.lookAt(0, 40, 0);
  group.add(halo);

  // Airy sunlit clouds framing the upper skyline (never occluding foreground towers)
  const cloudMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    fog: true,
  });
  const softPuffGeo = new THREE.IcosahedronGeometry(1, 1);

  const clouds: CloudActor[] = [];
  for (let i = 0; i < 20; i++) {
    const cGroup = new THREE.Group();
    const puffs = 3 + Math.floor(rand() * 3);
    for (let p = 0; p < puffs; p++) {
      const puff = new THREE.Mesh(softPuffGeo, cloudMat);
      const sx = 20 + rand() * 14;
      const sy = 4.6 + rand() * 3.0;
      const sz = 11 + rand() * 8;
      puff.scale.set(sx, sy, sz);
      puff.position.set(
        (p - puffs * 0.5) * 14 + (rand() - 0.5) * 8,
        (rand() - 0.5) * 2.8,
        (rand() - 0.5) * 7,
      );
      cGroup.add(puff);
    }

    const x = -320 + rand() * 640;
    const y = 165 + rand() * 72;
    const z = -340 + rand() * 680;
    cGroup.position.set(x, y, z);
    group.add(cGroup);
    clouds.push({
      group: cGroup,
      speed: 2.0 + rand() * 2.0,
    });
  }

  const update = (dt: number) => {
    for (const c of clouds) {
      c.group.position.x += c.speed * dt;
      if (c.group.position.x > 340) {
        c.group.position.x = -300;
      }
    }
  };

  const dispose = () => {
    skyTex.dispose();
    skyGeo.dispose();
    skyMat.dispose();
    sunGeo.dispose();
    sunMat.dispose();
    halo.geometry.dispose();
    haloMat.dispose();
    softPuffGeo.dispose();
    cloudMat.dispose();
  };

  return { group, update, dispose };
}
