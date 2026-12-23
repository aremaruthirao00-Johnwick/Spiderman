import * as THREE from 'three';

/**
 * Generates a lightweight procedural sunlit sky + ocean + horizon reflection
 * environment map via PMREMGenerator so glass towers, golden spires, water,
 * and suit materials have realistic reflections with zero external HDRI assets.
 */
export function createSunlitEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();

  // Sky hemisphere gradient dome
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#2c6ea8');
  grad.addColorStop(0.32, '#6caed4');
  grad.addColorStop(0.49, '#dcebf0');
  grad.addColorStop(0.52, '#f9e7c3');
  grad.addColorStop(0.62, '#7da7b0');
  grad.addColorStop(1.0, '#264452');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Warm sun hotspot for crisp specular glints on glass & gold
  const sunGrad = ctx.createRadialGradient(350, 86, 4, 350, 86, 68);
  sunGrad.addColorStop(0, 'rgba(255, 252, 232, 1)');
  sunGrad.addColorStop(0.3, 'rgba(255, 235, 178, 0.75)');
  sunGrad.addColorStop(1, 'rgba(255, 235, 178, 0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(260, 10, 180, 160);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;

  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(50, 24, 16),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide }),
  );
  envScene.add(sphere);

  const rt = pmrem.fromScene(envScene, 0.035);
  tex.dispose();
  sphere.geometry.dispose();
  (sphere.material as THREE.Material).dispose();
  pmrem.dispose();

  return rt.texture;
}
