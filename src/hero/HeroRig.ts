import * as THREE from 'three';
import { addHullOutline, getToonRamp3, INK_COLOR } from '../core/toon';

export type HeroAnimState = 'idle' | 'launch' | 'swing' | 'flight' | 'land';

function makeEmblemTexture(): THREE.CanvasTexture {
  const s = 256;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;

  // Cloud-ivory chest panel background
  ctx.fillStyle = '#f6f2e8';
  ctx.fillRect(0, 0, s, s);

  // Subtle teal side armor chevrons
  ctx.fillStyle = '#0f3d5e';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(54, 0);
  ctx.lineTo(24, s);
  ctx.lineTo(0, s);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(s, 0);
  ctx.lineTo(s - 54, 0);
  ctx.lineTo(s - 24, s);
  ctx.lineTo(s, s);
  ctx.closePath();
  ctx.fill();

  // Original KESTREL emblem: twin swept solar wings + central compass diamond
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#131b2b';
  ctx.lineJoin = 'round';

  // Left gold wing
  ctx.fillStyle = '#f2a900';
  ctx.beginPath();
  ctx.moveTo(122, 118);
  ctx.lineTo(26, 72);
  ctx.lineTo(58, 128);
  ctx.lineTo(36, 152);
  ctx.lineTo(122, 146);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Right coral-ember wing
  ctx.fillStyle = '#e85d2a';
  ctx.beginPath();
  ctx.moveTo(134, 118);
  ctx.lineTo(230, 72);
  ctx.lineTo(198, 128);
  ctx.lineTo(220, 152);
  ctx.lineTo(134, 146);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Central compass diamond core
  ctx.fillStyle = '#0f3d5e';
  ctx.beginPath();
  ctx.moveTo(128, 52);
  ctx.lineTo(156, 124);
  ctx.lineTo(128, 198);
  ctx.lineTo(100, 124);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner bright solar spark
  ctx.fillStyle = '#fff1b8';
  ctx.beginPath();
  ctx.moveTo(128, 86);
  ctx.lineTo(140, 124);
  ctx.lineTo(128, 160);
  ctx.lineTo(116, 124);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface ScarfRibbon {
  segments: THREE.Mesh[];
  points: THREE.Vector3[];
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
  private readonly wristEmitter: THREE.Mesh;

  private readonly ribbons: ScarfRibbon[] = [];
  private readonly landingRing: THREE.Mesh;
  private readonly landingRingMat: THREE.MeshBasicMaterial;
  private landingRingAge = 10;

  private readonly emblemTex: THREE.CanvasTexture;
  private stateTime = 0;
  private currentState: HeroAnimState = 'idle';
  private flipAngle = 0;

  constructor() {
    const ramp = getToonRamp3();
    this.emblemTex = makeEmblemTexture();

    const tealMat = new THREE.MeshToonMaterial({ color: 0x0f3d5e, gradientMap: ramp });
    const ivoryMat = new THREE.MeshToonMaterial({ color: 0xf6f2e8, gradientMap: ramp });
    const goldMat = new THREE.MeshToonMaterial({ color: 0xf2a900, gradientMap: ramp });
    const coralMat = new THREE.MeshToonMaterial({ color: 0xe85d2a, gradientMap: ramp });
    const visorMat = new THREE.MeshBasicMaterial({ color: 0xffd268 });
    const chestMat = new THREE.MeshToonMaterial({
      color: 0xffffff,
      map: this.emblemTex,
      gradientMap: ramp,
    });

    this.root.add(this.bodyPivot);
    this.root.scale.setScalar(1.32);

    // Torso
    this.torsoGroup.position.set(0, 1.38, 0);
    this.bodyPivot.add(this.torsoGroup);

    const chest = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.96, 0.56),
      [tealMat, tealMat, ivoryMat, tealMat, chestMat, ivoryMat],
    );
    chest.position.set(0, 0.12, 0);
    chest.castShadow = true;
    addHullOutline(chest, 1.075, INK_COLOR);
    this.torsoGroup.add(chest);

    // Waist & utility belt
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.38, 0.48), tealMat);
    pelvis.position.set(0, -0.44, 0);
    pelvis.castShadow = true;
    addHullOutline(pelvis, 1.08, INK_COLOR);
    this.torsoGroup.add(pelvis);

    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 0.54), goldMat);
    belt.position.set(0, -0.3, 0);
    addHullOutline(belt, 1.08, INK_COLOR);
    this.torsoGroup.add(belt);

    const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), coralMat);
    buckle.position.set(0, -0.3, 0.3);
    this.torsoGroup.add(buckle);

    // Dorsal wing-pack housing twin grapple spools
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.54, 0.24), goldMat);
    pack.position.set(0, 0.18, -0.36);
    addHullOutline(pack, 1.09, INK_COLOR);
    this.torsoGroup.add(pack);

    // Collar scarf torus
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.11, 7, 16), coralMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.62, 0);
    addHullOutline(collar, 1.12, INK_COLOR);
    this.torsoGroup.add(collar);

    // Head / Aerodynamic Cowl Mask
    this.headGroup.position.set(0, 0.92, 0.02);
    this.torsoGroup.add(this.headGroup);

    const cowl = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), tealMat);
    cowl.scale.set(0.95, 1.08, 1.06);
    cowl.castShadow = true;
    addHullOutline(cowl, 1.1, INK_COLOR);
    this.headGroup.add(cowl);

    // Sculpted ivory faceplate band & glowing amber visor lenses
    const faceBand = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.26), ivoryMat);
    faceBand.position.set(0, 0.02, 0.21);
    this.headGroup.add(faceBand);

    const visorL = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.08, 0.06), visorMat);
    visorL.position.set(-0.12, 0.04, 0.34);
    visorL.rotation.z = 0.22;
    this.headGroup.add(visorL);

    const visorR = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.08, 0.06), visorMat);
    visorR.position.set(0.12, 0.04, 0.34);
    visorR.rotation.z = -0.22;
    this.headGroup.add(visorR);

    // Swept aerodynamic cowl crest fins
    const finGeo = new THREE.ConeGeometry(0.08, 0.36, 4);
    const finL = new THREE.Mesh(finGeo, goldMat);
    finL.position.set(-0.22, 0.26, -0.06);
    finL.rotation.set(-0.75, 0, 0.35);
    this.headGroup.add(finL);
    const finR = new THREE.Mesh(finGeo, goldMat);
    finR.position.set(0.22, 0.26, -0.06);
    finR.rotation.set(-0.75, 0, -0.35);
    this.headGroup.add(finR);

    // Shoulders & Arms
    const buildArm = (
      pivot: THREE.Group,
      forePivot: THREE.Group,
      side: number,
    ): THREE.Mesh => {
      pivot.position.set(side * 0.62, 0.45, 0);
      this.torsoGroup.add(pivot);

      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), goldMat);
      addHullOutline(pauldron, 1.12, INK_COLOR);
      pivot.add(pauldron);

      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.56, 8), tealMat);
      upper.position.set(0, -0.3, 0);
      upper.castShadow = true;
      addHullOutline(upper, 1.11, INK_COLOR);
      pivot.add(upper);

      forePivot.position.set(0, -0.58, 0);
      pivot.add(forePivot);

      const gauntlet = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.54, 8), ivoryMat);
      gauntlet.position.set(0, -0.26, 0);
      gauntlet.castShadow = true;
      addHullOutline(gauntlet, 1.11, INK_COLOR);
      forePivot.add(gauntlet);

      const emitter = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.24), coralMat);
      emitter.position.set(0, -0.5, 0.04);
      addHullOutline(emitter, 1.12, INK_COLOR);
      forePivot.add(emitter);
      return emitter;
    };

    buildArm(this.leftArmPivot, this.leftForearmPivot, -1);
    this.wristEmitter = buildArm(this.rightArmPivot, this.rightForearmPivot, 1);

    // Legs
    const buildLeg = (pivot: THREE.Group, shinPivot: THREE.Group, side: number) => {
      pivot.position.set(side * 0.24, -0.58, 0);
      this.torsoGroup.add(pivot);

      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.62, 8), tealMat);
      thigh.position.set(0, -0.31, 0);
      thigh.castShadow = true;
      addHullOutline(thigh, 1.1, INK_COLOR);
      pivot.add(thigh);

      shinPivot.position.set(0, -0.62, 0);
      pivot.add(shinPivot);

      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), coralMat);
      shinPivot.add(knee);

      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.13, 0.6, 8), ivoryMat);
      shin.position.set(0, -0.3, 0);
      shin.castShadow = true;
      addHullOutline(shin, 1.1, INK_COLOR);
      shinPivot.add(shin);

      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.44), goldMat);
      boot.position.set(0, -0.62, 0.08);
      boot.castShadow = true;
      addHullOutline(boot, 1.1, INK_COLOR);
      shinPivot.add(boot);
    };

    buildLeg(this.leftLegPivot, this.leftShinPivot, -1);
    buildLeg(this.rightLegPivot, this.rightShinPivot, 1);

    // Twin Flowing Comic Scarf Ribbons (world-space physics trailing behind hero)
    const segGeo = new THREE.BoxGeometry(0.22, 0.07, 0.56);
    for (let r = 0; r < 2; r++) {
      const mat = r === 0 ? coralMat : goldMat;
      const segments: THREE.Mesh[] = [];
      const points: THREE.Vector3[] = [];
      for (let i = 0; i < 6; i++) {
        const seg = new THREE.Mesh(segGeo, mat);
        seg.scale.set(1 - i * 0.11, 1, 1);
        addHullOutline(seg, 1.16, INK_COLOR);
        seg.raycast = () => {};
        segments.push(seg);
        points.push(new THREE.Vector3(0, 2, -i * 0.45));
      }
      this.ribbons.push({ segments, points });
    }

    // Comic Landing Dust/Shockwave Ring
    this.landingRingMat = new THREE.MeshBasicMaterial({
      color: 0xf6f2e8,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.landingRing = new THREE.Mesh(new THREE.RingGeometry(0.7, 1.0, 20), this.landingRingMat);
    this.landingRing.rotation.x = -Math.PI / 2;
    this.landingRing.visible = false;
  }

  /** Attach trailing world-space ribbons & landing ring to the main scene. */
  attachWorldEffects(scene: THREE.Scene): void {
    for (const r of this.ribbons) {
      for (const seg of r.segments) {
        scene.add(seg);
      }
    }
    scene.add(this.landingRing);
  }

  removeWorldEffects(): void {
    for (const r of this.ribbons) {
      for (const seg of r.segments) {
        seg.removeFromParent();
      }
    }
    this.landingRing.removeFromParent();
  }

  triggerLandingFX(pos: THREE.Vector3): void {
    this.landingRingAge = 0;
    this.landingRing.visible = true;
    this.landingRing.position.set(pos.x, pos.y + 0.3, pos.z);
    this.landingRing.scale.setScalar(1.2);
  }

  snapRibbonsToHero(): void {
    const anchor = new THREE.Vector3();
    this.torsoGroup.getWorldPosition(anchor);
    for (let r = 0; r < this.ribbons.length; r++) {
      const side = r === 0 ? -0.18 : 0.18;
      for (let i = 0; i < this.ribbons[r].points.length; i++) {
        this.ribbons[r].points[i].set(anchor.x + side, anchor.y + 0.5, anchor.z - i * 0.45);
      }
    }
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

    // Reset default target pose values
    let bodyPitch = 0;
    let bodyRoll = 0;
    let torsoY = 1.38;
    let headPitch = 0;

    let lArmX = 0.15;
    let lArmZ = -0.22;
    let rArmX = 0.15;
    let rArmZ = 0.22;
    let lForeX = -0.25;
    let rForeX = -0.25;

    let lLegX = -0.08;
    let rLegX = 0.08;
    let lShinX = 0.15;
    let rShinX = 0.15;

    const damp = 1 - Math.exp(-dt * 12);

    if (state === 'idle') {
      const breath = Math.sin(elapsed * 2.8);
      torsoY = 1.32 + breath * 0.03;
      bodyPitch = 0.12;
      lArmX = 0.22 + breath * 0.05;
      rArmX = -0.1;
      lArmZ = -0.34;
      rArmZ = 0.34;
      lForeX = -0.58;
      rForeX = -0.65;
      lLegX = -0.32;
      rLegX = 0.2;
      lShinX = 0.42;
      rShinX = 0.28;
      headPitch = -0.08;
    } else if (state === 'launch') {
      bodyPitch = 0.55;
      torsoY = 1.5;
      // Explosive reach upward with right grapple arm
      rArmX = -2.45;
      rArmZ = 0.2;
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
      const speedNorm = Math.min(1, speed / 48);
      bodyPitch = 0.35 + speedNorm * 0.35;
      // Slight banking lean toward lateral velocity
      const rightDirX = Math.cos(facingYaw);
      const rightDirZ = -Math.sin(facingYaw);
      const lat = velocity.x * rightDirX + velocity.z * rightDirZ;
      bodyRoll = THREE.MathUtils.clamp(-lat * 0.015, -0.38, 0.38);

      // Right arm reaches straight along tether toward anchor
      rArmX = -2.55;
      rArmZ = 0.18;
      rForeX = -0.08;
      // Left arm swept dramatically back
      lArmX = 0.95;
      lArmZ = -0.58;
      lForeX = -0.45;

      // Dynamic comic knee tuck rising with speed
      lLegX = -1.1 - speedNorm * 0.32;
      lShinX = 1.38;
      rLegX = -0.35;
      rShinX = 0.72 + Math.sin(elapsed * 8) * 0.08;
      headPitch = -0.32;

      if (anchorPoint) {
        this.rightWristWorld.set(anchorPoint.x, anchorPoint.y, anchorPoint.z);
      }
    } else if (state === 'flight') {
      // Stylish acrobatic front flip on release, then heroic dive glide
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
      // Dramatic 3-point superhero crouch absorbing impact
      const t = Math.min(1, this.stateTime / 0.38);
      const squash = Math.sin(t * Math.PI);
      torsoY = 1.38 - squash * 0.46;
      bodyPitch = 0.68 * squash + 0.12;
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

    // Smoothly blend joints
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
    this.wristEmitter.getWorldPosition(this.rightWristWorld);

    // Update trailing world-space comic scarf ribbons
    const neckAnchor = new THREE.Vector3(0, 0.62, -0.22);
    this.torsoGroup.localToWorld(neckAnchor);

    for (let r = 0; r < this.ribbons.length; r++) {
      const ribbon = this.ribbons[r];
      const side = r === 0 ? -0.18 : 0.18;
      const rightX = Math.cos(facingYaw) * side;
      const rightZ = -Math.sin(facingYaw) * side;
      ribbon.points[0].set(neckAnchor.x + rightX, neckAnchor.y, neckAnchor.z + rightZ);

      for (let i = 1; i < ribbon.points.length; i++) {
        const prev = ribbon.points[i - 1];
        const curr = ribbon.points[i];
        // Wind push behind hero & subtle comic flutter
        const flutter = Math.sin(elapsed * (7 + speed * 0.12) + i * 1.1 + r * 2.2) * (0.14 + speed * 0.008);
        const breezeX = -velocity.x * 0.015 + Math.cos(facingYaw) * (flutter + side * 0.25);
        const breezeZ = -velocity.z * 0.015 - Math.sin(facingYaw) * flutter;
        curr.x += (breezeX - Math.sin(facingYaw) * 0.45) * dt * 2.4;
        curr.z += (breezeZ - Math.cos(facingYaw) * 0.45) * dt * 2.4;
        curr.y += (0.25 - velocity.y * 0.012 + Math.cos(elapsed * 9 + i) * 0.2) * dt;

        // Constrain segment length
        const diff = curr.clone().sub(prev);
        const dist = diff.length();
        const segLen = 0.42;
        if (dist > 0.001) {
          curr.copy(prev).add(diff.multiplyScalar(segLen / dist));
        }
      }

      for (let i = 0; i < ribbon.segments.length; i++) {
        const p = ribbon.points[i];
        const next = ribbon.points[Math.min(ribbon.points.length - 1, i + 1)];
        const seg = ribbon.segments[i];
        seg.position.copy(p);
        seg.lookAt(next);
      }
    }

    // Update landing comic shockwave ring
    if (this.landingRingAge < 0.55) {
      this.landingRingAge += dt;
      const k = this.landingRingAge / 0.55;
      this.landingRing.scale.setScalar(1.2 + k * 5.2);
      this.landingRingMat.opacity = (1 - k) * 0.85;
      if (this.landingRingAge >= 0.55) {
        this.landingRing.visible = false;
      }
    }
  }

  dispose(): void {
    this.removeWorldEffects();
    this.emblemTex.dispose();
    this.landingRing.geometry.dispose();
    this.landingRingMat.dispose();
  }
}
