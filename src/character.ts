import * as THREE from "three";
import { applyShadow, noirMaterials } from "./graphics/materials";

export interface ActorRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Mesh;
  torso: THREE.Mesh;
  coat: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  gun: THREE.Group;
  blob: THREE.Mesh;
}

function fabric(color: number): THREE.MeshStandardMaterial {
  const maps = noirMaterials().fabric;
  return new THREE.MeshStandardMaterial({
    map: maps.map,
    normalMap: maps.normalMap,
    roughnessMap: maps.roughnessMap,
    color,
    roughness: 0.86,
    metalness: 0.02,
    envMapIntensity: 0.35,
  });
}

function limb(mat: THREE.Material, radius: number, length: number): THREE.Group {
  const g = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 4, 8), mat);
  mesh.position.y = -length / 2 - radius;
  g.add(mesh);
  return g;
}

export function createActor(kind: "kamran" | "guard" | "student"): ActorRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const coatColor = kind === "kamran" ? 0x161412 : kind === "guard" ? 0x3e4636 : 0x3a4034;
  const skin = kind === "student" ? 0xc9a27e : 0xb89270;
  const pants = kind === "guard" ? 0x2c3228 : 0x1c1a18;
  const cloth = fabric(coatColor);
  const pantMat = fabric(pants);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.42, 4, 10), cloth);
  torso.position.y = 1.16;

  const coat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.3, kind === "student" ? 0.95 : 0.82, 12, 1, true),
    cloth,
  );
  coat.position.y = kind === "student" ? 0.92 : 1.0;

  const lapelL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.04), cloth);
  lapelL.position.set(-0.1, 1.32, 0.18);
  lapelL.rotation.z = 0.25;
  const lapelR = lapelL.clone();
  lapelR.position.x = 0.1;
  lapelR.rotation.z = -0.25;

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 14, 12),
    new THREE.MeshStandardMaterial({ color: skin, roughness: 0.62 }),
  );
  head.position.y = 1.58;
  head.scale.set(0.92, 1.08, 0.95);

  const jaw = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 10, 8),
    new THREE.MeshStandardMaterial({ color: skin, roughness: 0.64 }),
  );
  jaw.position.set(0, 1.48, 0.05);
  jaw.scale.set(1.1, 0.7, 0.9);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.155, 12, 10, 0, Math.PI * 2, 0, Math.PI / 1.7),
    new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 0.78 }),
  );
  hair.position.set(0, 1.64, -0.01);
  hair.scale.set(1.05, 0.85, 1.15);

  const leftArm = limb(cloth, 0.055, 0.42);
  leftArm.position.set(-0.3, 1.4, 0);
  const rightArm = limb(cloth, 0.055, 0.42);
  rightArm.position.set(0.3, 1.4, 0);
  const leftLeg = limb(pantMat, 0.065, 0.52);
  leftLeg.position.set(-0.11, 0.78, 0);
  const rightLeg = limb(pantMat, 0.065, 0.52);
  rightLeg.position.set(0.11, 0.78, 0);

  const gun = new THREE.Group();
  if (kind !== "student") {
    const metal = noirMaterials().metal;
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.07, 0.2), metal);
    const grip = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.11, 0.055),
      noirMaterials().wood,
    );
    grip.position.set(0, -0.08, 0.03);
    gun.add(slide, grip);
    gun.position.set(0, -0.5, 0.06);
    rightArm.add(gun);
  }

  const blob = new THREE.Mesh(
    new THREE.CircleGeometry(0.38, 16),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38 }),
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.02;

  body.add(torso, coat, lapelL, lapelR, head, jaw, hair, leftArm, rightArm, leftLeg, rightLeg);
  root.add(blob);

  if (kind === "kamran") {
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xdde6ea,
      metalness: 0.2,
      roughness: 0.15,
      transparent: true,
      opacity: 0.45,
    });
    const lensL = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.006, 6, 12), glassMat);
    const lensR = lensL.clone();
    lensL.position.set(-0.05, 1.58, 0.13);
    lensR.position.set(0.05, 1.58, 0.13);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.008, 0.008), glassMat);
    bridge.position.set(0, 1.58, 0.14);
    const tie = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.28, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x6a2430, roughness: 0.55 }),
    );
    tie.position.set(0, 1.22, 0.2);
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.14, 0.08, 10),
      new THREE.MeshStandardMaterial({ color: 0xe8e0d4, roughness: 0.7 }),
    );
    collar.position.y = 1.42;
    body.add(lensL, lensR, bridge, tie, collar);
  }

  if (kind === "guard") {
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.17, 0.07, 12),
      fabric(0x2f382c),
    );
    cap.position.y = 1.72;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.015, 12), fabric(0x2a3228));
    brim.position.y = 1.68;
    body.add(cap, brim);
  }

  if (kind === "student") {
    const hood = new THREE.Mesh(
      new THREE.SphereGeometry(0.17, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      fabric(0x34382c),
    );
    hood.position.y = 1.62;
    body.add(hood);
  }

  applyShadow(root, true, false);
  return { root, body, head, torso, coat, leftArm, rightArm, leftLeg, rightLeg, gun, blob };
}

export function animateActor(
  rig: ActorRig,
  t: number,
  moving: boolean,
  aiming: boolean,
  crouch: boolean,
  speed = 1,
): void {
  const amp = moving ? 0.55 * speed : 0.04;
  const swing = Math.sin(t * (moving ? 9 : 2)) * amp;
  rig.leftLeg.rotation.x = swing;
  rig.rightLeg.rotation.x = -swing;
  rig.leftArm.rotation.x = aiming ? -1.15 : -swing * 0.7;
  rig.rightArm.rotation.x = aiming ? -1.25 : swing * 0.7;
  rig.rightArm.rotation.z = aiming ? -0.15 : 0;
  rig.body.position.y = (crouch ? -0.28 : 0) + Math.sin(t * 1.6) * 0.012;
  rig.body.scale.y = crouch ? 0.82 : 1;
  rig.coat.rotation.x = moving ? Math.sin(t * 9) * 0.04 : 0;
  rig.head.rotation.x = aiming ? -0.08 : Math.sin(t * 1.4) * 0.03;
}
