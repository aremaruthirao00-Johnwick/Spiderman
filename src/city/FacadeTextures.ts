import * as THREE from 'three';

export interface FacadePalette {
  id: string;
  base: string;
  glassA: string;
  glassB: string;
  reflect: string;
  mullion: string;
  warmTint: string;
}

export const FACADE_PALETTES: FacadePalette[] = [
  {
    id: 'azure-curtain',
    base: '#aebbc4',
    glassA: '#3d6d87',
    glassB: '#669cb5',
    reflect: 'rgba(242, 250, 255, 0.28)',
    mullion: '#1d2b36',
    warmTint: 'rgba(255, 224, 166, 0.22)',
  },
  {
    id: 'silver-mirror',
    base: '#ced6dc',
    glassA: '#647f91',
    glassB: '#93aec0',
    reflect: 'rgba(255, 252, 242, 0.34)',
    mullion: '#2c3842',
    warmTint: 'rgba(255, 232, 188, 0.2)',
  },
  {
    id: 'champagne-glass',
    base: '#d2c4a8',
    glassA: '#85775e',
    glassB: '#b09f80',
    reflect: 'rgba(255, 245, 210, 0.36)',
    mullion: '#3a3226',
    warmTint: 'rgba(248, 198, 96, 0.25)',
  },
  {
    id: 'obsidian-steel',
    base: '#4c5e6d',
    glassA: '#283d4f',
    glassB: '#446078',
    reflect: 'rgba(205, 232, 248, 0.24)',
    mullion: '#141e28',
    warmTint: 'rgba(246, 198, 128, 0.2)',
  },
  {
    id: 'limestone-office',
    base: '#dcd6ca',
    glassA: '#436880',
    glassB: '#628aa3',
    reflect: 'rgba(255, 248, 228, 0.26)',
    mullion: '#3a3832',
    warmTint: 'rgba(252, 224, 170, 0.18)',
  },
  {
    id: 'harbor-emerald',
    base: '#95b2b6',
    glassA: '#2f616e',
    glassB: '#518c98',
    reflect: 'rgba(232, 250, 246, 0.28)',
    mullion: '#1b3139',
    warmTint: 'rgba(250, 222, 152, 0.2)',
  },
];

export interface TextureBundle {
  facades: THREE.CanvasTexture[];
  facadeRoughness: THREE.CanvasTexture;
  goldFacade: THREE.CanvasTexture;
  goldRoughness: THREE.CanvasTexture;
  roof: THREE.CanvasTexture;
  helipad: THREE.CanvasTexture;
  water: THREE.CanvasTexture;
  waterBump: THREE.CanvasTexture;
  road: THREE.CanvasTexture;
  dispose: () => void;
}

function makeFacadeTexture(p: FacadePalette, variant: number): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, p.glassB);
  grad.addColorStop(0.5, p.glassA);
  grad.addColorStop(1, p.mullion);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Diagonal natural sky reflection streak
  ctx.fillStyle = p.reflect;
  ctx.beginPath();
  ctx.moveTo(w * (0.08 + (variant % 2) * 0.14), 0);
  ctx.lineTo(w * 0.62, 0);
  ctx.lineTo(w * 0.26, h);
  ctx.lineTo(-w * 0.08, h);
  ctx.closePath();
  ctx.fill();

  const cols = variant % 3 === 0 ? 8 : variant % 3 === 1 ? 6 : 10;
  const rows = variant % 2 === 0 ? 22 : 16;
  const cw = w / cols;
  const rh = h / rows;

  for (let r = 0; r < rows; r++) {
    if (r === Math.floor(rows * 0.45) || r === rows - 1) {
      ctx.fillStyle = p.base;
      ctx.fillRect(0, r * rh, w, rh);
      ctx.fillStyle = p.mullion;
      ctx.fillRect(0, r * rh, w, 2);
      ctx.fillRect(0, (r + 1) * rh - 2, w, 2);
      continue;
    }

    for (let c = 0; c < cols; c++) {
      const hash = ((r * 73 + c * 37 + variant * 19) % 100) / 100;
      if (hash > 0.74) {
        ctx.fillStyle = p.warmTint;
        ctx.fillRect(c * cw + 2, r * rh + 2, cw - 4, rh - 4);
      } else if (hash < 0.25) {
        ctx.fillStyle = 'rgba(14, 24, 34, 0.34)';
        ctx.fillRect(c * cw + 2, r * rh + 2, cw - 4, rh - 4);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(c * cw + 3, r * rh + 3, cw - 6, Math.max(2, rh * 0.22));
    }
  }

  // Sleek architectural mullions
  ctx.fillStyle = p.mullion;
  for (let c = 0; c <= cols; c++) {
    ctx.fillRect(Math.round(c * cw) - 1, 0, 2, h);
  }
  ctx.fillStyle = p.base;
  for (let r = 0; r <= rows; r++) {
    const band = variant % 3 === 2 ? 4 : 2;
    ctx.fillRect(0, Math.round(r * rh), w, band);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/** Roughness map: glossy glass panes (dark = smooth), matte mullions (bright = rough). */
function makeFacadeRoughnessTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1f1f1f'; // smooth reflective glass
  ctx.fillRect(0, 0, w, h);

  const cols = 8;
  const rows = 20;
  const cw = w / cols;
  const rh = h / rows;

  ctx.fillStyle = '#c8c8c8'; // rough metallic mullions
  for (let c = 0; c <= cols; c++) {
    ctx.fillRect(Math.round(c * cw) - 1, 0, 2, h);
  }
  for (let r = 0; r <= rows; r++) {
    ctx.fillRect(0, Math.round(r * rh), w, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeGoldFacadeTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#f5ce62');
  grad.addColorStop(0.28, '#d49419');
  grad.addColorStop(0.55, '#8c5308');
  grad.addColorStop(0.82, '#e8b030');
  grad.addColorStop(1, '#683a05');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const ribbon = ctx.createLinearGradient(w * 0.22, 0, w * 0.56, 0);
  ribbon.addColorStop(0, 'rgba(255,248,210,0)');
  ribbon.addColorStop(0.5, 'rgba(255,250,224,0.48)');
  ribbon.addColorStop(1, 'rgba(255,248,210,0)');
  ctx.fillStyle = ribbon;
  ctx.fillRect(0, 0, w, h);

  const rows = 44;
  const rh = h / rows;
  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = r % 4 === 0 ? 'rgba(54,30,4,0.72)' : 'rgba(68,38,6,0.35)';
    ctx.fillRect(0, Math.round(r * rh), w, r % 4 === 0 ? 2 : 1);
  }
  const cols = 12;
  const cw = w / cols;
  ctx.fillStyle = 'rgba(60,34,4,0.35)';
  for (let c = 0; c <= cols; c++) {
    ctx.fillRect(Math.round(c * cw), 0, 1, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeRoofTexture(): THREE.CanvasTexture {
  const s = 128;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#aeb5bc';
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = 'rgba(30, 42, 58, 0.16)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= s; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(s, i);
    ctx.stroke();
  }
  ctx.strokeStyle = '#5f6b76';
  ctx.lineWidth = 5;
  ctx.strokeRect(2.5, 2.5, s - 5, s - 5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeHelipadTexture(): THREE.CanvasTexture {
  const s = 256;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#9aa3ac';
  ctx.fillRect(0, 0, s, s);

  ctx.fillStyle = '#2d3741';
  ctx.beginPath();
  ctx.arc(s / 2, s / 2, s * 0.42, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#e6b422';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(s / 2, s / 2, s * 0.34, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp realistic 'H' helipad markings
  ctx.fillStyle = '#f2efe6';
  ctx.fillRect(s * 0.34, s * 0.3, 18, s * 0.4);
  ctx.fillRect(s * 0.66 - 18, s * 0.3, 18, s * 0.4);
  ctx.fillRect(s * 0.34, s * 0.47, s * 0.32, 16);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeWaterTexture(): THREE.CanvasTexture {
  const s = 256;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3b8d9c';
  ctx.fillRect(0, 0, s, s);

  for (let i = 0; i < 90; i++) {
    const x = (i * 53) % s;
    const y = (i * 31) % s;
    const len = 18 + (i % 5) * 10;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(180, 236, 240, 0.2)' : 'rgba(28, 78, 92, 0.22)';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len * 0.5, y - 3, x + len, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 26);
  return tex;
}

function makeWaterBumpTexture(): THREE.CanvasTexture {
  const s = 256;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, s, s);

  for (let i = 0; i < 160; i++) {
    const x = (i * 47) % s;
    const y = (i * 29) % s;
    const r = 8 + (i % 6) * 5;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(220,220,220,0.45)' : 'rgba(40,40,40,0.45)');
    g.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(24, 28);
  return tex;
}

function makeRoadTexture(): THREE.CanvasTexture {
  const s = 256;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2d333b';
  ctx.fillRect(0, 0, s, s);

  // Concrete sidewalks
  ctx.fillStyle = '#b9b7ae';
  ctx.fillRect(0, 0, s, 18);
  ctx.fillRect(0, s - 18, s, 18);
  ctx.fillRect(0, 0, 18, s);
  ctx.fillRect(s - 18, 0, 18, s);

  // Lane markings
  ctx.fillStyle = 'rgba(242, 236, 218, 0.5)';
  for (let i = 34; i < s - 34; i += 38) {
    ctx.fillRect(i, s / 2 - 1.5, 18, 3);
    ctx.fillRect(s / 2 - 1.5, i, 3, 18);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 12);
  return tex;
}

export function createTextureBundle(): TextureBundle {
  const facades = FACADE_PALETTES.map((p, idx) => makeFacadeTexture(p, idx));
  const facadeRoughness = makeFacadeRoughnessTexture();
  const goldFacade = makeGoldFacadeTexture();
  const goldRoughness = makeFacadeRoughnessTexture();
  const roof = makeRoofTexture();
  const helipad = makeHelipadTexture();
  const water = makeWaterTexture();
  const waterBump = makeWaterBumpTexture();
  const road = makeRoadTexture();

  return {
    facades,
    facadeRoughness,
    goldFacade,
    goldRoughness,
    roof,
    helipad,
    water,
    waterBump,
    road,
    dispose: () => {
      for (const f of facades) f.dispose();
      facadeRoughness.dispose();
      goldFacade.dispose();
      goldRoughness.dispose();
      roof.dispose();
      helipad.dispose();
      water.dispose();
      waterBump.dispose();
      road.dispose();
    },
  };
}
