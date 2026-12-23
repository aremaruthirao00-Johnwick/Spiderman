import * as THREE from 'three';

export type HeroAnimState = 'idle' | 'launch' | 'swing' | 'flight' | 'land';

interface SuitTextures {
  torsoMap: THREE.CanvasTexture;
  torsoBump: THREE.CanvasTexture;
  maskMap: THREE.CanvasTexture;
  limbRedMap: THREE.CanvasTexture;
  limbBlueMap: THREE.CanvasTexture;
  weaveBump: THREE.CanvasTexture;
  dispose: () => void;
}

/** Draw subtle micro-weave + crisp webbing lines onto a canvas. */
function drawWeaveAndWebs(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  drawWebs: boolean,
): void {
  // Subtle micro-carbon athletic fabric grain
  ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
  for (let y = 0; y < h; y += 6) {
    for (let x = (y % 12 === 0 ? 0 : 3); x < w; x += 6) {
      ctx.fillRect(x, y, 2, 2);
    }
  }
  if (!drawWebs) return;

  ctx.strokeStyle = 'rgba(15, 18, 26, 0.72)';
  ctx.lineWidth = 2.0;
  // Vertical ribs
  const cols = 10;
  for (let i = 0; i <= cols; i++) {
    const x = (i / cols) * w;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  // Curved web rungs
  const rows = 12;
  for (let r = 1; r < rows; r++) {
    const y = (r / rows) * h;
    for (let c = 0; c < cols; c++) {
      const x0 = (c / cols) * w;
      const x1 = ((c + 1) / cols) * w;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.quadraticCurveTo((x0 + x1) * 0.5, y + 6, x1, y);
      ctx.stroke();
    }
  }
}

/** Draw the iconic sleek white spider emblem (Advanced Suit inspired). */
function drawWhiteSpiderEmblem(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Crisp subtle dark drop shadow for depth against crimson & navy
  ctx.fillStyle = 'rgba(10, 14, 22, 0.45)';
  ctx.beginPath();
  ctx.ellipse(2, 16, 12, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f8f9fc';
  ctx.strokeStyle = '#f8f9fc';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Cephalothorax & elongated abdomen
  ctx.beginPath();
  ctx.ellipse(0, -14, 7.5, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 14, 11, 21, 0, 0, Math.PI * 2);
  ctx.fill();

  // 4 upper-swept legs + 4 long lower-swept legs (like the reference suit)
  const legs: Array<[number, number, number, number, number, number]> = [
    [-6, -12, -26, -34, -44, -68],
    [-8, -6, -34, -20, -56, -40],
    [-8, 2, -32, 22, -52, 54],
    [-6, 10, -24, 34, -36, 72],
    [6, -12, 26, -34, 44, -68],
    [8, -6, 34, -20, 56, -40],
    [8, 2, 32, 22, 52, 54],
    [6, 10, 24, 34, 36, 72],
  ];

  ctx.lineWidth = 6.2;
  for (const [x0, y0, x1, y1, x2, y2] of legs) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  ctx.restore();
}

function createSuitTextures(): SuitTextures {
  // 1. Torso diffuse (front & back wrap)
  const tCanvas = document.createElement('canvas');
  tCanvas.width = 512;
  tCanvas.height = 512;
  const tCtx = tCanvas.getContext('2d')!;

  // Deep navy tactical base on sides & lower torso
  tCtx.fillStyle = '#132a4f';
  tCtx.fillRect(0, 0, 512, 512);

  // Crimson chest & upper back panels
  const redGrad = tCtx.createLinearGradient(0, 0, 0, 340);
  redGrad.addColorStop(0, '#c81c24');
  redGrad.addColorStop(1, '#9e131b');
  tCtx.fillStyle = redGrad;

  // Front chest diamond/V-panel (centered at u=0.5 -> x=256)
  tCtx.beginPath();
  tCtx.moveTo(156, 0);
  tCtx.lineTo(356, 0);
  tCtx.lineTo(324, 290);
  tCtx.lineTo(256, 360);
  tCtx.lineTo(188, 290);
  tCtx.closePath();
  tCtx.fill();

  // Back panel (around u=0 & u=1 -> edges)
  tCtx.fillRect(0, 0, 82, 310);
  tCtx.fillRect(430, 0, 82, 310);

  // Crimson belt band accent
  tCtx.fillStyle = '#b91820';
  tCtx.fillRect(0, 392, 512, 26);

  drawWeaveAndWebs(tCtx, 512, 512, true);

  // White spider emblem on chest (x=256) and back (x=0 / 512)
  drawWhiteSpiderEmblem(tCtx, 256, 175, 1.35);
  drawWhiteSpiderEmblem(tCtx, 0, 170, 1.15);
  drawWhiteSpiderEmblem(tCtx, 512, 170, 1.15);

  const torsoMap = new THREE.CanvasTexture(tCanvas);
  torsoMap.colorSpace = THREE.SRGBColorSpace;
  torsoMap.wrapS = THREE.RepeatWrapping;

  // 2. Torso bump map (raised webbing + emblem)
  const bCanvas = document.createElement('canvas');
  bCanvas.width = 512;
  bCanvas.height = 512;
  const bCtx = bCanvas.getContext('2d')!;
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, 512, 512);
  drawWeaveAndWebs(bCtx, 512, 512, true);
  drawWhiteSpiderEmblem(bCtx, 256, 175, 1.35);
  const torsoBump = new THREE.CanvasTexture(bCanvas);
  torsoBump.wrapS = THREE.RepeatWrapping;

  // 3. Mask texture (crimson with radial webbing)
  const mCanvas = document.createElement('canvas');
  mCanvas.width = 512;
  mCanvas.height = 512;
  const mCtx = mCanvas.getContext('2d')!;
  mCtx.fillStyle = '#c41a22';
  mCtx.fillRect(0, 0, 512, 512);
  drawWeaveAndWebs(mCtx, 512, 512, true);
  const maskMap = new THREE.CanvasTexture(mCanvas);
  maskMap.colorSpace = THREE.SRGBColorSpace;
  maskMap.wrapS = THREE.RepeatWrapping;

  // 4. Red webbed limb texture
  const lrCanvas = document.createElement('canvas');
  lrCanvas.width = 256;
  lrCanvas.height = 256;
  const lrCtx = lrCanvas.getContext('2d')!;
  lrCtx.fillStyle = '#bc1921';
  lrCtx.fillRect(0, 0, 256, 256);
  drawWeaveAndWebs(lrCtx, 256, 256, true);
  const limbRedMap = new THREE.CanvasTexture(lrCanvas);
  limbRedMap.colorSpace = THREE.SRGBColorSpace;

  // 5. Navy paneled limb texture
  const lbCanvas = document.createElement('canvas');
  lbCanvas.width = 256;
  lbCanvas.height = 256;
  const lbCtx = lbCanvas.getContext('2d')!;
  lbCtx.fillStyle = '#132b50';
  lbCtx.fillRect(0, 0, 256, 256);
  drawWeaveAndWebs(lbCtx, 256, 256, false);
  const limbBlueMap = new THREE.CanvasTexture(lbCanvas);
  limbBlueMap.colorSpace = THREE.SRGBColorSpace;

  // 6. Micro-weave bump map
  const wCanvas = document.createElement('canvas');
  wCanvas.width = 256;
  wCanvas.height = 256;
  const wCtx = wCanvas.getContext('2d')!;
  wCtx.fillStyle = '#808080';
  wCtx.fillRect(0, 0, 256, 256);
  drawWeaveAndWebs(wCtx, 256, 256, true);
  const weaveBump = new THREE.CanvasTexture(wCanvas);

  return {
    torsoMap,
    torsoBump,
    maskMap,
    limbRedMap,
    limbBlueMap,
    weaveBump,
    dispose: () => {
      torsoMap.dispose();
      torsoBump.dispose();
      maskMap.dispose();
      limbRedMap.dispose();
      limbBlueMap.dispose();
      weaveBump.dispose();
    },
  };
}

/** Smooth sculpted athletic lathe profile for human torso, limbs, and calves. */
function createSculptedProfile(
  height: number,
  radii: Array<[number, number]>,
  segments = 16,
): THREE.LatheGeometry {
  const pts = radii.map(([t, r]) => new THREE.Vector2(r, t * height));
  const geo = new THREE.LatheGeometry(pts, segments);
  geo.translate(0, -height / 2, 0);
  geo.computeVertexNormals();
  return geo;
}

export class HeroRig {
  public readonly root = new THREE.Group();
  public readonly bodyPivot = new THREE.Group();
  public readonly rightWristWorld = new THREE.Vector3();

  private readonly torsoGroup = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly leftArmPivot = new THREE.Group();
  private readonly rightArmPivot = new THREE.Group();
  private readonly leftForearmPivot = new THREE.Group();
  private readonly rightForearmPivot = new THREE.Group();
  private readonly leftLegPivot = new THREE.Group();
  private readonly rightLegPivot = new THREE.Group();
  private readonly leftShinPivot = new THREE.Group();
  private readonly rightShinPivot = new THREE.Group();
  private readonly rightHand: THREE.Mesh;

  private readonly landingRing: THREE.Mesh;
  private readonly landingRingMat: THREE.MeshBasicMaterial;
  private landingRingAge = 10;

  private readonly suitTextures: SuitTextures;
  private stateTime = 0;
  private currentState: HeroAnimState = 'idle';
  private flipAngle = 0;

  constructor() {
    this.suitTextures = createSuitTextures();

    const torsoMat = new THREE.MeshStandardMaterial({
      map: this.suitTextures.torsoMap,
      bumpMap: this.suitTextures.torsoBump,
      bumpScale: 0.04,
      roughness: 0.56,
      metalness: 0.08,
    });
    const maskMat = new THREE.MeshStandardMaterial({
      map: this.suitTextures.maskMap,
      bumpMap: this.suitTextures.weaveBump,
      bumpScale: 0.035,
      roughness: 0.54,
      metalness: 0.08,
    });
    const redMat = new THREE.MeshStandardMaterial({
      map: this.suitTextures.limbRedMap,
      bumpMap: this.suitTextures.weaveBump,
      bumpScale: 0.03,
      roughness: 0.55,
      metalness: 0.08,
    });
    const blueMat = new THREE.MeshStandardMaterial({
      map: this.suitTextures.limbBlueMap,
      bumpMap: this.suitTextures.weaveBump,
      bumpScale: 0.02,
      roughness: 0.62,
      metalness: 0.06,
    });
    const whiteArmorMat = new THREE.MeshPhysicalMaterial({
      color: 0xf7f8fb,
      roughness: 0.25,
      metalness: 0.15,
      clearcoat: 0.55,
      clearcoatRoughness: 0.2,
    });
    const lensFrameMat = new THREE.MeshStandardMaterial({
      color: 0x10141c,
      roughness: 0.28,
      metalness: 0.4,
    });
    const lensGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xdce8f5),
      emissiveIntensity: 0.28,
      roughness: 0.08,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });

    this.root.add(this.bodyPivot);
    this.root.scale.setScalar(1.38);

    // Sculpted Athletic Torso (broad V-taper shoulders & chest, trim waist)
    this.torsoGroup.position.set(0, 1.38, 0);
    this.bodyPivot.add(this.torsoGroup);

    const torsoGeo = createSculptedProfile(
      0.88,
      [
        [0.0, 0.19],
        [0.18, 0.2],
        [0.45, 0.23],
        [0.74, 0.295],
        [0.92, 0.27],
        [1.0, 0.16],
      ],
      20,
    );
    const chest = new THREE.Mesh(torsoGeo, torsoMat);
    chest.scale.set(1.22, 1.0, 0.78);
    chest.position.set(0, 0.08, 0);
    chest.rotation.y = Math.PI / 2; // Align front spider emblem to +Z
    chest.castShadow = true;
    this.torsoGroup.add(chest);

    // Sculpted Pelvis / Hips
    const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), blueMat);
    pelvis.scale.set(1.16, 0.85, 0.82);
    pelvis.position.set(0, -0.36, 0);
    pelvis.castShadow = true;
    this.torsoGroup.add(pelvis);

    // Athletic Neck
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.125, 0.2, 12), redMat);
    neck.position.set(0, 0.57, 0.01);
    this.torsoGroup.add(neck);

    // Aerodynamic Sculpted Head & Expressive Lenses (matching reference)
    this.headGroup.position.set(0, 0.78, 0.03);
    this.torsoGroup.add(this.headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.215, 18, 16), maskMat);
    head.scale.set(0.88, 1.12, 1.02);
    head.castShadow = true;
    this.headGroup.add(head);

    // Black-rimmed expressive white triangular eye lenses
    const buildEyeLens = (side: number) => {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(side * 0.082, 0.03, 0.185);
      eyeGroup.rotation.y = side * 0.34;
      eyeGroup.rotation.z = side * -0.26;

      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.068, 0.03), lensFrameMat);
      eyeGroup.add(rim);

      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.044, 0.035), lensGlassMat);
      glass.position.z = 0.004;
      eyeGroup.add(glass);

      this.headGroup.add(eyeGroup);
    };
    buildEyeLens(-1);
    buildEyeLens(1);

    // Sculpted Athletic Arms with Red Shoulders/Forearms, Navy Bicep Stripes & White Knuckle Armor
    const buildArm = (
      pivot: THREE.Group,
      forePivot: THREE.Group,
      side: number,
    ): THREE.Mesh => {
      pivot.position.set(side * 0.35, 0.41, 0);
      this.torsoGroup.add(pivot);

      const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), redMat);
      deltoid.scale.set(1.05, 1.12, 1.0);
      deltoid.castShadow = true;
      pivot.add(deltoid);

      const bicepGeo = createSculptedProfile(
        0.44,
        [
          [0, 0.078],
          [0.45, 0.105],
          [0.85, 0.102],
          [1, 0.088],
        ],
        14,
      );
      const upperArm = new THREE.Mesh(bicepGeo, blueMat);
      upperArm.position.set(0, -0.22, 0);
      upperArm.castShadow = true;
      pivot.add(upperArm);

      // Red outer bicep trim strip
      const redTrim = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.38, 0.09), redMat);
      redTrim.position.set(side * 0.075, -0.22, 0);
      pivot.add(redTrim);

      forePivot.position.set(0, -0.45, 0);
      pivot.add(forePivot);

      const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), redMat);
      forePivot.add(elbow);

      const forearmGeo = createSculptedProfile(
        0.42,
        [
          [0, 0.058],
          [0.55, 0.088],
          [0.9, 0.082],
          [1, 0.072],
        ],
        14,
      );
      const forearm = new THREE.Mesh(forearmGeo, redMat);
      forearm.position.set(0, -0.21, 0);
      forearm.castShadow = true;
      forePivot.add(forearm);

      // White wrist web-shooter cuff + white knuckle guard (Advanced Suit signature)
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.062, 0.07, 12), whiteArmorMat);
      cuff.position.set(0, -0.37, 0);
      forePivot.add(cuff);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), redMat);
      hand.scale.set(0.85, 1.25, 0.72);
      hand.position.set(0, -0.46, 0.02);
      forePivot.add(hand);

      const knucklePlate = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.075, 0.04), whiteArmorMat);
      knucklePlate.position.set(side * 0.03, -0.44, 0.045);
      forePivot.add(knucklePlate);

      return hand;
    };

    buildArm(this.leftArmPivot, this.leftForearmPivot, -1);
    this.rightHand = buildArm(this.rightArmPivot, this.rightForearmPivot, 1);

    // Sculpted Athletic Legs (muscular navy quads, sculpted calves, red boots)
    const buildLeg = (pivot: THREE.Group, shinPivot: THREE.Group, side: number) => {
      pivot.position.set(side * 0.16, -0.44, 0);
      this.torsoGroup.add(pivot);

      const hip = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), blueMat);
      pivot.add(hip);

      const thighGeo = createSculptedProfile(
        0.54,
        [
          [0, 0.095],
          [0.45, 0.138],
          [0.85, 0.145],
          [1, 0.122],
        ],
        14,
      );
      const thigh = new THREE.Mesh(thighGeo, blueMat);
      thigh.position.set(0, -0.27, 0);
      thigh.castShadow = true;
      pivot.add(thigh);

      shinPivot.position.set(0, -0.54, 0);
      pivot.add(shinPivot);

      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), blueMat);
      shinPivot.add(knee);

      const calfGeo = createSculptedProfile(
        0.52,
        [
          [0, 0.068],
          [0.5, 0.096],
          [0.8, 0.106],
          [1, 0.09],
        ],
        14,
      );
      const shin = new THREE.Mesh(calfGeo, redMat);
      shin.position.set(0, -0.26, 0);
      shin.castShadow = true;
      shinPivot.add(shin);

      // Sleek athletic boot + white sole accent
      const boot = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), redMat);
      boot.scale.set(0.85, 0.65, 1.85);
      boot.position.set(0, -0.53, 0.075);
      boot.castShadow = true;
      shinPivot.add(boot);

      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.28), whiteArmorMat);
      sole.position.set(0, -0.585, 0.075);
      shinPivot.add(sole);
    };

    buildLeg(this.leftLegPivot, this.leftShinPivot, -1);
    buildLeg(this.rightLegPivot, this.rightShinPivot, 1);

    // Subtle realistic landing dust pulse ring
    this.landingRingMat = new THREE.MeshBasicMaterial({
      color: 0xe8edf2,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.landingRing = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.0, 24), this.landingRingMat);
    this.landingRing.rotation.x = -Math.PI / 2;
    this.landingRing.visible = false;
  }

  attachWorldEffects(scene: THREE.Scene): void {
    scene.add(this.landingRing);
  }

  removeWorldEffects(): void {
    this.landingRing.removeFromParent();
  }

  triggerLandingFX(pos: THREE.Vector3): void {
    this.landingRingAge = 0;
    this.landingRing.visible = true;
    this.landingRing.position.set(pos.x, pos.y + 0.25, pos.z);
    this.landingRing.scale.setScalar(1.1);
  }

  snapRibbonsToHero(): void {
    // Kept as a no-op hook for compatibility with GameEngine resets
  }

  update(
    dt: number,
    elapsed: number,
    state: HeroAnimState,
    velocity: THREE.Vector3,
    facingYaw: number,
    anchorPoint: THREE.Vector3 | null,
  ): void {
    if (state !== this.currentState) {
      this.currentState = state;
      this.stateTime = 0;
      if (state === 'flight') {
        this.flipAngle = 0;
      }
    }
    this.stateTime += dt;

    const speed = velocity.length();
    this.root.rotation.y = facingYaw;

    let bodyPitch = 0;
    let bodyRoll = 0;
    let torsoY = 1.38;
    let headPitch = 0;

    let lArmX = 0.15;
    let lArmZ = -0.22;
    let rArmX = 0.15;
    let rArmZ = 0.22;
    let lForeX = -0.3;
    let rForeX = -0.3;

    let lLegX = -0.1;
    let rLegX = 0.1;
    let lShinX = 0.18;
    let rShinX = 0.18;

    const damp = 1 - Math.exp(-dt * 12);

    if (state === 'idle') {
      // Iconic perched Spider-Man athletic crouch readiness
      const breath = Math.sin(elapsed * 2.6);
      torsoY = 1.24 + breath * 0.025;
      bodyPitch = 0.22;
      lArmX = 0.28 + breath * 0.04;
      rArmX = -0.18;
      lArmZ = -0.38;
      rArmZ = 0.36;
      lForeX = -0.68;
      rForeX = -0.75;
      lLegX = -0.46;
      rLegX = 0.24;
      lShinX = 0.68;
      rShinX = 0.38;
      headPitch = -0.18;
    } else if (state === 'launch') {
      bodyPitch = 0.56;
      torsoY = 1.5;
      rArmX = -2.48;
      rArmZ = 0.18;
      rForeX = -0.1;
      lArmX = 0.85;
      lArmZ = -0.5;
      lForeX = -0.35;
      lLegX = -0.55;
      rLegX = 0.65;
      lShinX = 0.95;
      rShinX = 0.35;
      headPitch = -0.45;
    } else if (state === 'swing') {
      // Mirrors the iconic crouching mid-air swing pose in the PlayStation reference
      const speedNorm = Math.min(1, speed / 48);
      bodyPitch = 0.38 + speedNorm * 0.32;
      const rightDirX = Math.cos(facingYaw);
      const rightDirZ = -Math.sin(facingYaw);
      const lat = velocity.x * rightDirX + velocity.z * rightDirZ;
      bodyRoll = THREE.MathUtils.clamp(-lat * 0.015, -0.38, 0.38);

      rArmX = -2.55;
      rArmZ = 0.16;
      rForeX = -0.08;
      lArmX = 0.98;
      lArmZ = -0.62;
      lForeX = -0.48;

      lLegX = -1.12 - speedNorm * 0.3;
      lShinX = 1.42;
      rLegX = -0.35;
      rShinX = 0.72 + Math.sin(elapsed * 8) * 0.08;
      headPitch = -0.32;

      if (anchorPoint) {
        this.rightWristWorld.set(anchorPoint.x, anchorPoint.y, anchorPoint.z);
      }
    } else if (state === 'flight') {
      this.flipAngle = Math.min(Math.PI * 2, this.flipAngle + dt * 9.5);
      const flipping = this.flipAngle < Math.PI * 1.98;
      if (flipping) {
        bodyPitch = this.flipAngle;
        lLegX = -1.35;
        rLegX = -1.25;
        lShinX = 1.6;
        rShinX = 1.55;
        lArmX = -0.7;
        rArmX = -0.7;
        lForeX = -1.1;
        rForeX = -1.1;
      } else {
        bodyPitch = 0.92;
        lArmX = -1.2;
        rArmX = -1.2;
        lArmZ = -0.65;
        rArmZ = 0.65;
        lLegX = 0.45;
        rLegX = 0.25;
        lShinX = 0.5;
        rShinX = 0.65;
      }
      headPitch = -0.5;
    } else if (state === 'land') {
      const t = Math.min(1, this.stateTime / 0.38);
      const squash = Math.sin(t * Math.PI);
      torsoY = 1.38 - squash * 0.46;
      bodyPitch = 0.68 * squash + 0.14;
      rArmX = -1.15 * squash;
      rArmZ = 0.35;
      rForeX = -0.2;
      lArmX = 0.65 * squash;
      lArmZ = -0.55;
      lLegX = -1.1 * squash;
      rLegX = 0.2;
      lShinX = 1.35 * squash;
      rShinX = 0.95 * squash;
      headPitch = -0.35 * squash;
    }

    this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, bodyPitch, damp);
    this.bodyPivot.rotation.z = THREE.MathUtils.lerp(this.bodyPivot.rotation.z, bodyRoll, damp);
    this.torsoGroup.position.y = THREE.MathUtils.lerp(this.torsoGroup.position.y, torsoY, damp);
    this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, headPitch, damp);

    this.leftArmPivot.rotation.x = THREE.MathUtils.lerp(this.leftArmPivot.rotation.x, lArmX, damp);
    this.leftArmPivot.rotation.z = THREE.MathUtils.lerp(this.leftArmPivot.rotation.z, lArmZ, damp);
    this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(this.rightArmPivot.rotation.x, rArmX, damp);
    this.rightArmPivot.rotation.z = THREE.MathUtils.lerp(this.rightArmPivot.rotation.z, rArmZ, damp);
    this.leftForearmPivot.rotation.x = THREE.MathUtils.lerp(this.leftForearmPivot.rotation.x, lForeX, damp);
    this.rightForearmPivot.rotation.x = THREE.MathUtils.lerp(this.rightForearmPivot.rotation.x, rForeX, damp);

    this.leftLegPivot.rotation.x = THREE.MathUtils.lerp(this.leftLegPivot.rotation.x, lLegX, damp);
    this.rightLegPivot.rotation.x = THREE.MathUtils.lerp(this.rightLegPivot.rotation.x, rLegX, damp);
    this.leftShinPivot.rotation.x = THREE.MathUtils.lerp(this.leftShinPivot.rotation.x, lShinX, damp);
    this.rightShinPivot.rotation.x = THREE.MathUtils.lerp(this.rightShinPivot.rotation.x, rShinX, damp);

    this.root.updateMatrixWorld(true);
    this.rightHand.getWorldPosition(this.rightWristWorld);

    if (this.landingRingAge < 0.55) {
      this.landingRingAge += dt;
      const k = this.landingRingAge / 0.55;
      this.landingRing.scale.setScalar(1.1 + k * 4.8);
      this.landingRingMat.opacity = (1 - k) * 0.45;
      if (this.landingRingAge >= 0.55) {
        this.landingRing.visible = false;
      }
    }
  }

  dispose(): void {
    this.removeWorldEffects();
    this.suitTextures.dispose();
    this.landingRing.geometry.dispose();
    this.landingRingMat.dispose();
  }
}
