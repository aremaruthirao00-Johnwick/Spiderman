import * as THREE from 'three';

/** Crisp dark ink color echoing comic-book linework (never pure black). */
export const INK_COLOR = 0x131b2b;

let cachedToonRamp3: THREE.DataTexture | null = null;
let cachedToonRamp4: THREE.DataTexture | null = null;
let cachedOutlineMat: THREE.MeshBasicMaterial | null = null;
let cachedInkLineMat: THREE.LineBasicMaterial | null = null;

/** 3-band crisp cel-shading ramp for bold comic surfaces. */
export function getToonRamp3(): THREE.DataTexture {
  if (cachedToonRamp3) return cachedToonRamp3;
  const data = new Uint8Array([
    108, 108, 108, 255,
    182, 182, 182, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedToonRamp3 = tex;
  return tex;
}

/** 4-band softer cel-shading ramp for architectural glass & landmarks. */
export function getToonRamp4(): THREE.DataTexture {
  if (cachedToonRamp4) return cachedToonRamp4;
  const data = new Uint8Array([
    120, 120, 120, 255,
    170, 170, 170, 255,
    218, 218, 218, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedToonRamp4 = tex;
  return tex;
}

export function getOutlineMaterial(color: number = INK_COLOR): THREE.MeshBasicMaterial {
  if (color === INK_COLOR && cachedOutlineMat) return cachedOutlineMat;
  const mat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.BackSide,
  });
  if (color === INK_COLOR) cachedOutlineMat = mat;
  return mat;
}

export function getInkLineMaterial(
  color: number = INK_COLOR,
  opacity: number = 0.52,
): THREE.LineBasicMaterial {
  if (color === INK_COLOR && opacity === 0.52 && cachedInkLineMat) {
    return cachedInkLineMat;
  }
  const mat = new THREE.LineBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
  });
  if (color === INK_COLOR && opacity === 0.52) cachedInkLineMat = mat;
  return mat;
}

/** Adds an inverted-hull comic ink outline child to a mesh. */
export function addHullOutline(
  mesh: THREE.Mesh,
  scale = 1.055,
  color: number = INK_COLOR,
): THREE.Mesh {
  const outline = new THREE.Mesh(mesh.geometry, getOutlineMaterial(color));
  outline.scale.setScalar(scale);
  outline.castShadow = false;
  outline.receiveShadow = false;
  outline.raycast = () => {};
  outline.userData.isOutline = true;
  mesh.add(outline);
  return outline;
}

/** Adds crisp comic edge ink linework to architectural geometry. */
export function addEdgeInk(
  mesh: THREE.Mesh,
  thresholdAngle = 22,
  opacity = 0.42,
  color: number = INK_COLOR,
): THREE.LineSegments {
  const edges = new THREE.EdgesGeometry(mesh.geometry, thresholdAngle);
  const lines = new THREE.LineSegments(edges, getInkLineMaterial(color, opacity));
  lines.raycast = () => {};
  mesh.add(lines);
  return lines;
}

/** Small deterministic seeded PRNG (Mulberry32) for reproducible city layout. */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function disposeToonCaches(): void {
  cachedToonRamp3?.dispose();
  cachedToonRamp4?.dispose();
  cachedOutlineMat?.dispose();
  cachedInkLineMat?.dispose();
  cachedToonRamp3 = null;
  cachedToonRamp4 = null;
  cachedOutlineMat = null;
  cachedInkLineMat = null;
}
