import * as THREE from 'three';
import { CharacterCostume, CharacterDefinition, KingdomDefinition } from './types';

// Procedural Stone/Tile CanvasTexture generator with SRGBColorSpace & anisotropy
export function createStoneTrackTexture(
  baseColorHex: number,
  trimColorHex: number,
  accentHex: number,
  maxAnisotropy: number,
  style: 'stone' | 'sand' | 'obsidian' | 'cloud' | 'water' | 'snow'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const baseColor = new THREE.Color(baseColorHex);
  const trimColor = new THREE.Color(trimColorHex);
  const accentColor = new THREE.Color(accentHex);

  ctx.fillStyle = `#${baseColor.getHexString()}`;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle surface grain
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const size = 1 + Math.random() * 3;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, size, size);
  }

  // Three-lane stone causeway dividers
  const laneX = [170, 342];
  ctx.strokeStyle = `#${trimColor.getHexString()}`;
  ctx.lineWidth = 6;
  for (const lx of laneX) {
    ctx.beginPath();
    ctx.moveTo(lx, 0);
    ctx.lineTo(lx, 512);
    ctx.stroke();
  }

  // Cross masonry block seams
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.lineWidth = 4;
  for (let row = 0; row < 8; row++) {
    const y = row * 64;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();

    for (let col = 0; col < 3; col++) {
      const offset = (row % 2) * 40;
      const x = col * 170 + 85 + (offset % 60);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 64);
      ctx.stroke();
    }
  }

  // Edge temple borders with subtle carved runes
  ctx.fillStyle = `#${trimColor.getHexString()}`;
  ctx.fillRect(0, 0, 26, 512);
  ctx.fillRect(486, 0, 26, 512);

  ctx.fillStyle = `rgba(${Math.round(accentColor.r * 255)}, ${Math.round(accentColor.g * 255)}, ${Math.round(accentColor.b * 255)}, 0.45)`;
  for (let i = 16; i < 512; i += 64) {
    ctx.fillRect(8, i, 10, 24);
    ctx.fillRect(494, i, 10, 24);
  }

  if (style === 'obsidian') {
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(80, 0);
    ctx.lineTo(120, 256);
    ctx.lineTo(95, 512);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = Math.min(8, maxAnisotropy);
  return texture;
}

export interface ExplorerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  cloak: THREE.Mesh;
  shieldMesh: THREE.Mesh;
  magnetRing: THREE.Mesh;
  boostAura: THREE.Mesh;
}

export type ExplorerAnimState =
  | 'run'
  | 'jump'
  | 'double_jump'
  | 'slide'
  | 'wall_run_left'
  | 'wall_run_right'
  | 'rope_swing'
  | 'zipline'
  | 'climb'
  | 'stumble'
  | 'idle';

// Composite 12-part procedural Explorer character with bottom-center ground pivot
export function buildExplorerMesh(
  character: CharacterDefinition,
  costume: CharacterCostume
): ExplorerRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.92;
  root.add(bodyGroup);

  const primaryMat = new THREE.MeshStandardMaterial({
    color: costume.primaryHex,
    roughness: 0.65,
    metalness: 0.15,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: costume.secondaryHex,
    roughness: 0.8,
    metalness: 0.05,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: costume.accentHex,
    roughness: 0.25,
    metalness: 0.85,
    emissive: costume.accentHex,
    emissiveIntensity: 0.18,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: costume.skinHex,
    roughness: 0.55,
    metalness: 0.02,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x1c1917,
    roughness: 0.45,
    metalness: 0.2,
  });

  // 1. Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.64, 0.3), primaryMat);
  torso.position.y = 0.12;
  torso.castShadow = true;
  bodyGroup.add(torso);

  // 2. Chest harness & Relic Buckle
  const harness = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 0.33), secondaryMat);
  harness.position.y = -0.05;
  bodyGroup.add(harness);
  const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), accentMat);
  buckle.position.set(0, -0.05, -0.17);
  bodyGroup.add(buckle);

  // 3. Adventure Backpack
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 0.2), secondaryMat);
  pack.position.set(0, 0.14, 0.22);
  pack.castShadow = true;
  bodyGroup.add(pack);
  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.4, 10), accentMat);
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 0.38, 0.22);
  bodyGroup.add(bedroll);

  // 4. Flowing Scarf / Cape
  const cloak = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.04), accentMat);
  cloak.position.set(0, 0.08, 0.32);
  cloak.rotation.x = 0.22;
  bodyGroup.add(cloak);

  // 5. Head Group + Distinct Headgear
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.58, 0);
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.32), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  // Eyes / visor accent
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.2 });
  const leftEye = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.04), eyeMat);
  leftEye.position.set(-0.07, 0.03, -0.16);
  const rightEye = leftEye.clone();
  rightEye.position.x = 0.07;
  headGroup.add(leftEye, rightEye);

  // Headgear based on character
  if (character.headgear === 'fedora') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 14), primaryMat);
    brim.position.y = 0.16;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.16, 12), primaryMat);
    crown.position.y = 0.25;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.195, 0.04, 12), accentMat);
    band.position.y = 0.19;
    headGroup.add(brim, crown, band);
  } else if (character.headgear === 'hood') {
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.36, 8), primaryMat);
    hood.position.set(0, 0.2, 0.04);
    hood.rotation.x = 0.2;
    headGroup.add(hood);
  } else if (character.headgear === 'turban') {
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.09, 8, 14), secondaryMat);
    wrap.rotation.x = Math.PI / 2;
    wrap.position.y = 0.16;
    const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), accentMat);
    jewel.position.set(0, 0.2, -0.18);
    headGroup.add(wrap, jewel);
  } else if (character.headgear === 'helm') {
    const helm = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.36), secondaryMat);
    helm.position.y = 0.12;
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 6), accentMat);
    hornL.position.set(-0.2, 0.24, 0);
    hornL.rotation.z = 0.45;
    const hornR = hornL.clone();
    hornR.position.x = 0.2;
    hornR.rotation.z = -0.45;
    headGroup.add(helm, hornL, hornR);
  } else {
    // crest / tiara / crown
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.17, 0.12, 6), accentMat);
    crown.position.y = 0.2;
    headGroup.add(crown);
  }

  // 6 & 7. Arms (pivoted at shoulder)
  const makeArm = (xOffset: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xOffset, 0.36, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 0.14), primaryMat);
    upper.position.y = -0.14;
    upper.castShadow = true;
    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.22, 0.13), skinMat);
    glove.position.y = -0.38;
    const bracer = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.15), accentMat);
    bracer.position.y = -0.32;
    armPivot.add(upper, glove, bracer);
    bodyGroup.add(armPivot);
    return armPivot;
  };
  const leftArm = makeArm(-0.35);
  const rightArm = makeArm(0.35);

  // 8 & 9. Legs (pivoted at hip)
  const makeLeg = (xOffset: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOffset, -0.2, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.36, 0.18), secondaryMat);
    thigh.position.y = -0.18;
    thigh.castShadow = true;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.34, 0.22), bootMat);
    boot.position.set(0, -0.52, -0.02);
    boot.castShadow = true;
    legPivot.add(thigh, boot);
    bodyGroup.add(legPivot);
    return legPivot;
  };
  const leftLeg = makeLeg(-0.14);
  const rightLeg = makeLeg(0.14);

  // 10. Power-up Auras (Shield bubble, Magnet ring, Boost halo)
  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 18, 14),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.28,
      wireframe: true,
    })
  );
  shieldMesh.position.y = 0.05;
  shieldMesh.visible = false;
  bodyGroup.add(shieldMesh);

  const magnetRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.82, 0.04, 8, 24),
    new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.75,
    })
  );
  magnetRing.rotation.x = Math.PI / 2;
  magnetRing.position.y = -0.1;
  magnetRing.visible = false;
  bodyGroup.add(magnetRing);

  const boostAura = new THREE.Mesh(
    new THREE.ConeGeometry(0.65, 1.8, 12, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.0,
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide,
    })
  );
  boostAura.rotation.x = Math.PI / 2;
  boostAura.position.set(0, 0.1, 0.6);
  boostAura.visible = false;
  bodyGroup.add(boostAura);

  return {
    root,
    bodyGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    cloak,
    shieldMesh,
    magnetRing,
    boostAura,
  };
}

export function updateExplorerPose(
  rig: ExplorerRig,
  state: ExplorerAnimState,
  animTime: number,
  speedFactor: number
) {
  const runFreq = 11 + speedFactor * 4;
  const swing = Math.sin(animTime * runFreq);

  // Reset base transforms smoothly
  rig.bodyGroup.rotation.set(0, 0, 0);
  rig.bodyGroup.position.y = 0.92;
  rig.headGroup.rotation.set(0, 0, 0);

  if (state === 'idle') {
    rig.bodyGroup.position.y = 0.92 + Math.sin(animTime * 2.4) * 0.03;
    rig.leftArm.rotation.set(0.1, 0, 0.08);
    rig.rightArm.rotation.set(-0.1, 0, -0.08);
    rig.leftLeg.rotation.set(0, 0, 0);
    rig.rightLeg.rotation.set(0, 0, 0);
    rig.cloak.rotation.x = 0.15 + Math.sin(animTime * 3) * 0.06;
    return;
  }

  if (state === 'slide') {
    rig.bodyGroup.position.y = 0.42;
    rig.bodyGroup.rotation.x = -1.05;
    rig.leftArm.rotation.set(0.6, 0, 0.4);
    rig.rightArm.rotation.set(0.6, 0, -0.4);
    rig.leftLeg.rotation.set(-0.2, 0, 0);
    rig.rightLeg.rotation.set(-0.4, 0, 0);
    rig.cloak.rotation.x = 0.7;
    return;
  }

  if (state === 'jump' || state === 'double_jump') {
    rig.bodyGroup.rotation.x = state === 'double_jump' ? animTime * 12 : -0.18;
    rig.leftArm.rotation.set(-2.2, 0, 0.25);
    rig.rightArm.rotation.set(-2.0, 0, -0.25);
    rig.leftLeg.rotation.set(0.55, 0, 0);
    rig.rightLeg.rotation.set(-0.45, 0, 0);
    rig.cloak.rotation.x = 0.55;
    return;
  }

  if (state === 'wall_run_left' || state === 'wall_run_right') {
    const dir = state === 'wall_run_left' ? 1 : -1;
    rig.bodyGroup.rotation.z = dir * 0.48;
    rig.leftArm.rotation.set(swing * 0.9, 0, 0.2);
    rig.rightArm.rotation.set(-swing * 0.9, 0, -0.2);
    rig.leftLeg.rotation.set(-swing * 1.1, 0, 0);
    rig.rightLeg.rotation.set(swing * 1.1, 0, 0);
    return;
  }

  if (state === 'rope_swing' || state === 'zipline') {
    rig.bodyGroup.rotation.x = 0.22;
    rig.leftArm.rotation.set(-2.85, 0, 0.12);
    rig.rightArm.rotation.set(-2.85, 0, -0.12);
    rig.leftLeg.rotation.set(0.35 + Math.sin(animTime * 4) * 0.15, 0, 0);
    rig.rightLeg.rotation.set(0.15 + Math.sin(animTime * 4) * 0.15, 0, 0);
    return;
  }

  if (state === 'climb') {
    rig.bodyGroup.rotation.x = 0.15;
    rig.leftArm.rotation.set(-1.5 + swing * 0.9, 0, 0.15);
    rig.rightArm.rotation.set(-1.5 - swing * 0.9, 0, -0.15);
    rig.leftLeg.rotation.set(-swing * 0.7, 0, 0);
    rig.rightLeg.rotation.set(swing * 0.7, 0, 0);
    return;
  }

  // Running / Stumble
  rig.bodyGroup.position.y = 0.92 + Math.abs(swing) * 0.1;
  rig.bodyGroup.rotation.x = state === 'stumble' ? 0.35 : 0.16;
  rig.bodyGroup.rotation.z = state === 'stumble' ? Math.sin(animTime * 22) * 0.25 : 0;
  rig.leftArm.rotation.set(swing * 0.95, 0, 0.12);
  rig.rightArm.rotation.set(-swing * 0.95, 0, -0.12);
  rig.leftLeg.rotation.set(-swing * 1.05, 0, 0);
  rig.rightLeg.rotation.set(swing * 1.05, 0, 0);
  rig.cloak.rotation.x = 0.35 + Math.sin(animTime * 15) * 0.16;
}

export interface GuardianRig {
  root: THREE.Group;
  torso: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  head: THREE.Group;
  coreMesh: THREE.Mesh;
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
}

// Giant Supernatural Guardian Colossus (10-part articulated THREE.Group)
export function buildGuardianMesh(palette: KingdomDefinition['palette']): GuardianRig {
  const root = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: palette.sideHex,
    roughness: 0.75,
    metalness: 0.25,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: palette.trimHex,
    roughness: 0.4,
    metalness: 0.65,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: palette.accentEmissiveHex,
    emissive: palette.accentEmissiveHex,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });

  const torso = new THREE.Group();
  torso.position.y = 2.5;
  root.add(torso);

  // Massive jagged torso
  const chest = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.9, 1.3), bodyMat);
  chest.castShadow = true;
  torso.add(chest);

  const shoulderL = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), armorMat);
  shoulderL.position.set(-1.35, 0.7, 0);
  const shoulderR = shoulderL.clone();
  shoulderR.position.x = 1.35;
  torso.add(shoulderL, shoulderR);

  // Glowing chest core
  const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), glowMat);
  coreMesh.position.set(0, 0.1, -0.68);
  torso.add(coreMesh);

  // Floating back rune halo
  const halo = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.08, 8, 24), glowMat);
  halo.position.set(0, 0.7, 0.72);
  torso.add(halo);

  // Horned Head
  const head = new THREE.Group();
  head.position.set(0, 1.35, -0.15);
  torso.add(head);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), bodyMat);
  head.add(skull);

  const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.95, 6), armorMat);
  hornL.position.set(-0.55, 0.65, 0);
  hornL.rotation.z = 0.45;
  const hornR = hornL.clone();
  hornR.position.x = 0.55;
  hornR.rotation.z = -0.45;
  head.add(hornL, hornR);

  const leftEye = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.1), glowMat);
  leftEye.position.set(-0.22, 0.08, -0.49);
  const rightEye = leftEye.clone();
  rightEye.position.x = 0.22;
  head.add(leftEye, rightEye);

  // Smashing Arms
  const makeArm = (x: number) => {
    const p = new THREE.Group();
    p.position.set(x, 0.65, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.3, 0.62), bodyMat);
    upper.position.y = -0.65;
    const fist = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5, 0), armorMat);
    fist.position.y = -1.45;
    p.add(upper, fist);
    torso.add(p);
    return p;
  };
  const leftArm = makeArm(-1.48);
  const rightArm = makeArm(1.48);

  // Stomping Legs
  const makeLeg = (x: number) => {
    const p = new THREE.Group();
    p.position.set(x, -0.95, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.55, 0.75), bodyMat);
    leg.position.y = -0.78;
    p.add(leg);
    torso.add(p);
    return p;
  };
  const leftLeg = makeLeg(-0.58);
  const rightLeg = makeLeg(0.58);

  return {
    root,
    torso,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    head,
    coreMesh,
    leftEye,
    rightEye,
  };
}

export function updateGuardianPose(
  rig: GuardianRig,
  state: 'STALKING' | 'SURGING' | 'ROARING' | 'ATTACK_SLAM',
  animTime: number
) {
  const strideFreq = state === 'SURGING' ? 9.5 : 6.8;
  const s = Math.sin(animTime * strideFreq);

  rig.torso.position.y = 2.5 + Math.abs(s) * 0.22;
  rig.torso.rotation.x = state === 'SURGING' ? 0.25 : 0.14;
  rig.coreMesh.rotation.y += 0.04;
  rig.coreMesh.rotation.z += 0.02;

  if (state === 'ROARING') {
    rig.head.rotation.x = -0.42;
    rig.leftArm.rotation.set(-1.6, 0, -0.5);
    rig.rightArm.rotation.set(-1.6, 0, 0.5);
  } else if (state === 'ATTACK_SLAM') {
    const slam = Math.sin(animTime * 12);
    rig.leftArm.rotation.set(-2.2 + slam * 1.4, 0, 0);
    rig.rightArm.rotation.set(-2.2 + slam * 1.4, 0, 0);
  } else {
    rig.head.rotation.x = 0.05;
    rig.leftArm.rotation.set(-0.6 + s * 0.85, 0, -0.18);
    rig.rightArm.rotation.set(-0.6 - s * 0.85, 0, 0.18);
  }

  rig.leftLeg.rotation.x = -s * 0.72;
  rig.rightLeg.rotation.x = s * 0.72;
}
