import * as THREE from "three";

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

function limb(color: number, w: number, h: number, d: number): THREE.Group {
  const g = new THREE.Group();
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0.05 }),
  );
  mesh.position.y = -h / 2;
  mesh.castShadow = false;
  g.add(mesh);
  return g;
}

export function createActor(kind: "kamran" | "guard" | "student"): ActorRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const coatColor = kind === "kamran" ? 0x4a3c30 : kind === "guard" ? 0x5a6648 : 0x6a7a88;
  const skin = kind === "student" ? 0xd2b08a : 0xc4a07a;
  const pants = kind === "guard" ? 0x3a4234 : 0x2a2622;

  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.62, 0.28),
    new THREE.MeshStandardMaterial({ color: coatColor, roughness: 0.78 }),
  );
  torso.position.y = 1.12;

  const coat = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.78, 0.32),
    new THREE.MeshStandardMaterial({ color: kind === "kamran" ? 0x3a2e26 : coatColor, roughness: 0.86 }),
  );
  coat.position.y = 0.98;

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 12, 10),
    new THREE.MeshStandardMaterial({ color: skin, roughness: 0.7 }),
  );
  head.position.y = 1.56;

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.165, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 0.9 }),
  );
  hair.position.y = 1.6;

  const leftArm = limb(coatColor, 0.12, 0.52, 0.12);
  leftArm.position.set(-0.32, 1.38, 0);
  const rightArm = limb(coatColor, 0.12, 0.52, 0.12);
  rightArm.position.set(0.32, 1.38, 0);
  const leftLeg = limb(pants, 0.14, 0.7, 0.16);
  leftLeg.position.set(-0.12, 0.72, 0);
  const rightLeg = limb(pants, 0.14, 0.7, 0.16);
  rightLeg.position.set(0.12, 0.72, 0);

  const gun = new THREE.Group();
  if (kind !== "student") {
    const slide = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.08, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x2b2f33, metalness: 0.6, roughness: 0.35 }),
    );
    const grip = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.12, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.7 }),
    );
    grip.position.set(0, -0.08, 0.04);
    gun.add(slide, grip);
    gun.position.set(0, -0.46, 0.08);
    rightArm.add(gun);
  }

  const blob = new THREE.Mesh(
    new THREE.CircleGeometry(0.38, 16),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38 }),
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.02;

  body.add(torso, coat, head, hair, leftArm, rightArm, leftLeg, rightLeg);
  root.add(blob);

  if (kind === "guard") {
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.18, 0.08, 10),
      new THREE.MeshStandardMaterial({ color: 0x3a4430 }),
    );
    cap.position.y = 1.7;
    body.add(cap);
  }
  if (kind === "kamran") {
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.03, 12),
      new THREE.MeshStandardMaterial({ color: 0x2a221c }),
    );
    brim.position.y = 1.7;
    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.15, 0.12, 12),
      new THREE.MeshStandardMaterial({ color: 0x2a221c }),
    );
    crown.position.y = 1.77;
    body.add(brim, crown);
  }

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
  rig.body.position.y = crouch ? -0.28 : 0;
  rig.body.scale.y = crouch ? 0.82 : 1;
  rig.head.rotation.x = aiming ? -0.08 : Math.sin(t * 1.4) * 0.03;
}
