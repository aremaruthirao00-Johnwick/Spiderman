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
    id: 'azure-glass',
    base: '#9bb9c9',
    glassA: '#5f8ea8',
    glassB: '#7cb0c4',
    reflect: 'rgba(255, 246, 224, 0.34)',
    mullion: '#2c4152',
    warmTint: 'rgba(244, 214, 152, 0.25)',
  },
  {
    id: 'silver-steel',
    base: '#cfd8df',
    glassA: '#7a95a8',
    glassB: '#9fb8c9',
    reflect: 'rgba(255, 250, 238, 0.4)',
    mullion: '#3a4b59',
    warmTint: 'rgba(255, 232, 188, 0.22)',
  },
  {
    id: 'champagne-tower',
    base: '#d7c8a8',
    glassA: '#998b70',
    glassB: '#baa988',
    reflect: 'rgba(255, 244, 206, 0.45)',
    mullion: '#473e30',
    warmTint: 'rgba(248, 200, 100, 0.28)',
  },
  {
    id: 'slate-curtain',
    base: '#687f92',
    glassA: '#3f576c',
    glassB: '#58748b',
    reflect: 'rgba(202, 232, 244, 0.3)',
    mullion: '#1c2a38',
    warmTint: 'rgba(245, 202, 130, 0.24)',
  },
  {
    id: 'pearl-limestone',
    base: '#e5dfd1',
    glassA: '#5b7f96',
    glassB: '#779db5',
    reflect: 'rgba(255, 246, 224, 0.32)',
    mullion: '#4c4940',
    warmTint: 'rgba(252, 224, 170, 0.2)',
  },
  {
    id: 'harbor-teal',
    base: '#8db2b8',
    glassA: '#427584',
    glassB: '#629aa6',
    reflect: 'rgba(235, 250, 245, 0.34)',
    mullion: '#223f49',
    warmTint: 'rgba(250, 222, 152, 0.22)',
  },
];

export interface TextureBundle {
  facades: THREE.CanvasTexture[];
  goldFacade: THREE.CanvasTexture;
  roof: THREE.CanvasTexture;
  helipad: THREE.CanvasTexture;
  water: THREE.CanvasTexture;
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

  // Base vertical sky-reflection gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, p.glassB);
  grad.addColorStop(0.45, p.glassA);
  grad.addColorStop(1, p.mullion);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Diagonal comic sunlight glare ribbon
  ctx.fillStyle = p.reflect;
  ctx.beginPath();
  ctx.moveTo(w * (0.1 + (variant % 2) * 0.15), 0);
  ctx.lineTo(w * 0.65, 0);
  ctx.lineTo(w * 0.28, h);
  ctx.lineTo(-w * 0.1, h);
  ctx.closePath();
  ctx.fill();

  const cols = variant % 3 === 0 ? 8 : variant % 3 === 1 ? 6 : 10;
  const rows = variant % 2 === 0 ? 22 : 16;
  const cw = w / cols;
  const rh = h / rows;

  // Individual window panes with subtle variation
  for (let r = 0; r < rows; r++) {
    // Occasional mechanical band floor
    if (r === Math.floor(rows * 0.45) || r === rows - 1) {
      ctx.fillStyle = p.base;
      ctx.fillRect(0, r * rh, w, rh);
      ctx.fillStyle = p.mullion;
      ctx.fillRect(0, r * rh, w, 3);
      ctx.fillRect(0, (r + 1) * rh - 3, w, 3);
      continue;
    }

    for (let c = 0; c < cols; c++) {
      const hash = ((r * 73 + c * 37 + variant * 19) % 100) / 100;
      if (hash > 0.72) {
        ctx.fillStyle = p.warmTint;
        ctx.fillRect(c * cw + 2, r * rh + 2, cw - 4, rh - 4);
      } else if (hash < 0.22) {
        ctx.fillStyle = 'rgba(20, 34, 48, 0.28)';
        ctx.fillRect(c * cw + 2, r * rh + 2, cw - 4, rh - 4);
      }
      // Subtle top gleam inside pane
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(c * cw + 3, r * rh + 3, cw - 6, Math.max(2, rh * 0.22));
    }
  }

  // Crisp comic ink mullions
  ctx.fillStyle = p.mullion;
  for (let c = 0; c <= cols; c++) {
    ctx.fillRect(Math.round(c * cw) - 1, 0, variant % 2 === 0 ? 2 : 3, h);
  }
  ctx.fillStyle = p.base;
  for (let r = 0; r <= rows; r++) {
    const band = variant % 3 === 2 ? 5 : 3;
    ctx.fillRect(0, Math.round(r * rh), w, band);
  }
  ctx.fillStyle = p.mullion;
  for (let r = 0; r <= rows; r++) {
    ctx.fillRect(0, Math.round(r * rh), w, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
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
  grad.addColorStop(0, '#f8d05c');
  grad.addColorStop(0.28, '#dfa019');
  grad.addColorStop(0.55, '#a8670c');
  grad.addColorStop(0.82, '#f1bb38');
  grad.addColorStop(1, '#7a4607');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Gleaming vertical solar ribbon highlight
  const ribbon = ctx.createLinearGradient(w * 0.22, 0, w * 0.56, 0);
  ribbon.addColorStop(0, 'rgba(255,248,210,0)');
  ribbon.addColorStop(0.5, 'rgba(255,250,224,0.58)');
  ribbon.addColorStop(1, 'rgba(255,248,210,0)');
  ctx.fillStyle = ribbon;
  ctx.fillRect(0, 0, w, h);

  // Fine horizontal gold spandrels
  const rows = 44;
  const rh = h / rows;
  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = r % 4 === 0 ? '#5c3608' : 'rgba(72,40,6,0.5)';
    ctx.fillRect(0, Math.round(r * rh), w, r % 4 === 0 ? 2.5 : 1.2);
  }
  // Subtle vertical ribs
  const cols = 12;
  const cw = w / cols;
  ctx.fillStyle = 'rgba(70,40,5,0.45)';
  for (let c = 0; c <= cols; c++) {
    ctx.fillRect(Math.round(c * cw), 0, 1.5, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function makeRoofTexture(): THREE.CanvasTexture {
  const s = 128;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#d3d7db';
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = 'rgba(30, 42, 58, 0.2)';
  ctx.lineWidth = 2;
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
  ctx.strokeStyle = '#606d78';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, s - 6, s - 6);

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

  ctx.fillStyle = '#bcc5cc';
  ctx.fillRect(0, 0, s, s);

  ctx.fillStyle = '#334250';
  ctx.beginPath();
  ctx.arc(s / 2, s / 2, s * 0.42, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#f2b82e';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(s / 2, s / 2, s * 0.34, 0, Math.PI * 2);
  ctx.stroke();

  // Stylized K-pad mark (original KESTREL roof pad)
  ctx.fillStyle = '#f6f2e8';
  ctx.fillRect(s * 0.36, s * 0.3, 18, s * 0.4);
  ctx.beginPath();
  ctx.moveTo(s * 0.43, s * 0.5);
  ctx.lineTo(s * 0.62, s * 0.3);
  ctx.lineTo(s * 0.69, s * 0.3);
  ctx.lineTo(s * 0.5, s * 0.5);
  ctx.lineTo(s * 0.69, s * 0.7);
  ctx.lineTo(s * 0.62, s * 0.7);
  ctx.closePath();
  ctx.fill();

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

  ctx.fillStyle = '#6db8c2';
  ctx.fillRect(0, 0, s, s);

  // Soft comic wave bands & sparkles
  for (let i = 0; i < 42; i++) {
    const x = (i * 59) % s;
    const y = (i * 37) % s;
    const len = 24 + (i % 5) * 14;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(235, 252, 250, 0.36)' : 'rgba(54, 126, 140, 0.25)';
    ctx.lineWidth = i % 3 === 0 ? 3 : 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len * 0.5, y - 5, x + len, y);
    ctx.stroke();
    if (x + len > s) {
      ctx.beginPath();
      ctx.moveTo(x - s, y);
      ctx.quadraticCurveTo(x - s + len * 0.5, y - 5, x - s + len, y);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 20);
  return tex;
}

function makeRoadTexture(): THREE.CanvasTexture {
  const s = 256;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3b444f';
  ctx.fillRect(0, 0, s, s);

  // Sidewalks on edges
  ctx.fillStyle = '#d8d5cc';
  ctx.fillRect(0, 0, s, 18);
  ctx.fillRect(0, s - 18, s, 18);
  ctx.fillRect(0, 0, 18, s);
  ctx.fillRect(s - 18, 0, 18, s);

  // Subtle dashed lane marks
  ctx.fillStyle = 'rgba(248, 240, 214, 0.55)';
  for (let i = 34; i < s - 34; i += 38) {
    ctx.fillRect(i, s / 2 - 2, 18, 4);
    ctx.fillRect(s / 2 - 2, i, 4, 18);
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
  const goldFacade = makeGoldFacadeTexture();
  const roof = makeRoofTexture();
  const helipad = makeHelipadTexture();
  const water = makeWaterTexture();
  const road = makeRoadTexture();

  return {
    facades,
    goldFacade,
    roof,
    helipad,
    water,
    road,
    dispose: () => {
      for (const f of facades) f.dispose();
      goldFacade.dispose();
      roof.dispose();
      helipad.dispose();
      water.dispose();
      road.dispose();
    },
  };
}
