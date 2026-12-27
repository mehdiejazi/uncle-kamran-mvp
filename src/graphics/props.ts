import * as THREE from "three";
import { applyShadow, noirMaterials } from "./materials";
import { makeLightShaft } from "./pipeline";

function mesh(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

export function addRoomTrim(scene: THREE.Scene, x: number, z: number, w: number, d: number): void {
  const mats = noirMaterials();
  const baseH = 0.12;
  const crownH = 0.08;
  const pieces: [number, number, number, number][] = [
    [x, z - d / 2, w, 0.06],
    [x, z + d / 2, w, 0.06],
    [x - w / 2, z, 0.06, d],
    [x + w / 2, z, 0.06, d],
  ];
  for (const [px, pz, pw, pd] of pieces) {
    scene.add(mesh(new THREE.BoxGeometry(pw, baseH, pd), mats.wood, px, baseH / 2, pz));
    scene.add(mesh(new THREE.BoxGeometry(pw, crownH, pd), mats.wood, px, 3.28, pz));
  }
}

export function addCeilingLamp(scene: THREE.Scene, x: number, z: number): THREE.PointLight {
  const mats = noirMaterials();
  const shade = mesh(new THREE.ConeGeometry(0.22, 0.16, 12, 1, true), mats.metal, x, 3.18, z);
  const bulb = mesh(
    new THREE.SphereGeometry(0.055, 10, 8),
    new THREE.MeshStandardMaterial({
      color: 0xffd2a0,
      emissive: 0xffb35c,
      emissiveIntensity: 1.15,
      roughness: 0.3,
    }),
    x,
    3.08,
    z,
  );
  const shaft = makeLightShaft(0xffb35c, 1.8, 0.72);
  const shaftMat = shaft.material as THREE.MeshBasicMaterial;
  shaftMat.opacity = 0.02;
  shaft.visible = false;
  shaft.position.set(x, 3.05, z);
  const light = new THREE.PointLight(0xffb35c, 3.1, 8.5, 2);
  light.position.set(x, 3.02, z);
  scene.add(shade, bulb, shaft, light);
  return light;
}

export function addWindowDressing(
  scene: THREE.Scene,
  axis: "x" | "z",
  wall: number,
  along: number,
  outward: number,
): void {
  const mats = noirMaterials();
  const night = new THREE.Mesh(
    new THREE.PlaneGeometry(1.28, 1.28),
    new THREE.MeshStandardMaterial({
      color: 0x1a3048,
      emissive: 0x2c4a70,
      emissiveIntensity: 0.55,
      roughness: 0.9,
    }),
  );
  const lampGlow = new THREE.Mesh(
    new THREE.CircleGeometry(0.08, 10),
    new THREE.MeshBasicMaterial({ color: 0xff9b3d }),
  );
  if (axis === "x") {
    night.position.set(along, 1.75, wall + outward * 0.12);
    lampGlow.position.set(along + 0.28, 1.55, wall + outward * 0.13);
  } else {
    night.rotation.y = Math.PI / 2;
    lampGlow.rotation.y = Math.PI / 2;
    night.position.set(wall + outward * 0.12, 1.75, along);
    lampGlow.position.set(wall + outward * 0.13, 1.55, along + 0.28);
  }
  const cool = new THREE.SpotLight(0x4f78a8, 6, 8, 0.7, 0.45, 1.2);
  cool.position.copy(night.position);
  cool.target.position.set(along * (axis === "z" ? 0 : 1), 1.2, along * (axis === "x" ? 0 : 1));
  scene.add(night, lampGlow, cool, cool.target);

  const barMat = mats.metal;
  for (let i = -1; i <= 1; i++) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.28, 6), barMat);
    if (axis === "x") bar.position.set(along + i * 0.32, 1.75, wall + outward * 0.01);
    else {
      bar.position.set(wall + outward * 0.01, 1.75, along + i * 0.32);
    }
    scene.add(bar);
  }
}

export function addOfficeSet(scene: THREE.Scene): void {
  const mats = noirMaterials();
  const desk = new THREE.Group();
  desk.add(mesh(new THREE.BoxGeometry(1.35, 0.08, 0.7), mats.wood, 0, 0.78, 0));
  desk.add(mesh(new THREE.BoxGeometry(0.08, 0.74, 0.66), mats.wood, -0.6, 0.37, 0));
  desk.add(mesh(new THREE.BoxGeometry(0.08, 0.74, 0.66), mats.wood, 0.6, 0.37, 0));
  desk.add(mesh(new THREE.BoxGeometry(0.42, 0.28, 0.58), mats.wood, 0.38, 0.52, 0));
  desk.position.set(3.1, 0, 2.4);
  applyShadow(desk);

  const lamp = new THREE.Group();
  lamp.add(mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.04, 10), mats.brass, 0, 0.02, 0));
  lamp.add(mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.28, 8), mats.brass, 0, 0.18, 0));
  const shade = mesh(
    new THREE.SphereGeometry(0.11, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x1f6a45, roughness: 0.4, metalness: 0.2, emissive: 0x0d3a24, emissiveIntensity: 0.4 }),
    0,
    0.3,
    0,
  );
  lamp.add(shade);
  lamp.position.set(2.7, 0.82, 2.25);

  const phone = new THREE.Group();
  phone.add(mesh(new THREE.BoxGeometry(0.22, 0.06, 0.16), mats.metal, 0, 0.03, 0));
  const dial = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 12), mats.brass, 0.02, 0.07, 0);
  phone.add(dial);
  phone.add(mesh(new THREE.TorusGeometry(0.07, 0.018, 6, 12), mats.metal, -0.02, 0.1, 0.02));
  phone.position.set(3.35, 0.82, 2.45);

  const files = mesh(new THREE.BoxGeometry(0.28, 0.08, 0.36), new THREE.MeshStandardMaterial({ color: 0xc2a36a, roughness: 0.85 }), 2.85, 0.86, 2.55);
  const glass = mesh(
    new THREE.CylinderGeometry(0.035, 0.03, 0.09, 10),
    new THREE.MeshPhysicalMaterial({ color: 0xd8c7a0, roughness: 0.1, transmission: 0.4, transparent: true, opacity: 0.7 }),
    3.45,
    0.88,
    2.2,
  );
  const ash = mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.025, 10), mats.metal, 3.2, 0.84, 2.15);

  const chair = new THREE.Group();
  chair.add(mesh(new THREE.BoxGeometry(0.42, 0.06, 0.42), mats.wood, 0, 0.46, 0));
  chair.add(mesh(new THREE.BoxGeometry(0.42, 0.5, 0.06), mats.wood, 0, 0.74, -0.18));
  chair.position.set(3.1, 0, 1.7);

  const cabinet = new THREE.Group();
  cabinet.add(mesh(new THREE.BoxGeometry(0.7, 1.2, 0.5), mats.metal, 0, 0.6, 0));
  for (let i = 0; i < 3; i++) {
    cabinet.add(mesh(new THREE.BoxGeometry(0.62, 0.02, 0.02), mats.brass, 0, 0.3 + i * 0.32, 0.26));
  }
  cabinet.position.set(-3.3, 0, 6.2);

  const board = mesh(
    new THREE.BoxGeometry(1.1, 0.7, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x6a5438, roughness: 0.9 }),
    -4.0,
    1.8,
    4.2,
  );

  scene.add(desk, lamp, phone, files, glass, ash, chair, cabinet, board);
}

export function addCorridorDressing(scene: THREE.Scene): void {
  const mats = noirMaterials();
  for (const z of [12, 18, 24, 30, 36]) {
    const pipe = mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.6, 8), mats.metal, 0, 3.22, z);
    pipe.rotation.z = Math.PI / 2;
    scene.add(pipe);
    const radiator = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      radiator.add(mesh(new THREE.BoxGeometry(0.06, 0.55, 0.12), mats.metal, i * 0.09, 0.32, 0));
    }
    radiator.position.set(-2.22, 0, z);
    scene.add(radiator);
  }
  for (const z of [14, 22, 30]) {
    const puddle = new THREE.Mesh(
      new THREE.CircleGeometry(0.55, 16),
      new THREE.MeshStandardMaterial({
        color: 0x2a3034,
        roughness: 0.28,
        metalness: 0.08,
        transparent: true,
        opacity: 0.35,
      }),
    );
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.set(1.6, 0.015, z);
    scene.add(puddle);
  }
}

export function makeCellDoor(): THREE.Group {
  const mats = noirMaterials();
  const door = new THREE.Group();
  door.add(mesh(new THREE.BoxGeometry(1.35, 2.35, 0.06), mats.metal, 0, 0, 0));
  for (let i = -2; i <= 2; i++) {
    door.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.1, 6), mats.metal, i * 0.22, 0, 0.04));
  }
  door.add(mesh(new THREE.BoxGeometry(0.16, 0.22, 0.08), mats.brass, 0.48, -0.1, 0.06));
  door.position.set(0, 1.18, 36.15);
  applyShadow(door);
  return door;
}

export function addCellCot(scene: THREE.Scene): void {
  const mats = noirMaterials();
  const cot = new THREE.Group();
  cot.add(mesh(new THREE.BoxGeometry(1.6, 0.08, 0.7), mats.metal, 0, 0.32, 0));
  cot.add(mesh(new THREE.BoxGeometry(1.5, 0.08, 0.62), mats.fabric, 0, 0.4, 0));
  cot.position.set(1.3, 0, 40.4);
  scene.add(cot);
}

export function makeCoverFurniture(kind: "cabinet" | "desk" | "crate"): THREE.Group {
  const mats = noirMaterials();
  const g = new THREE.Group();
  if (kind === "cabinet") {
    const enamel = new THREE.MeshStandardMaterial({
      color: 0x3a433c,
      map: mats.metal.map,
      normalMap: mats.metal.normalMap,
      roughnessMap: mats.metal.roughnessMap,
      metalness: 0.45,
      roughness: 0.55,
    });
    g.add(mesh(new THREE.BoxGeometry(1.05, 1.02, 0.72), enamel, 0, 0.51, 0));
    for (let i = 0; i < 3; i++) {
      for (const side of [-1, 1]) {
        g.add(mesh(new THREE.BoxGeometry(0.92, 0.26, 0.04), enamel, 0, 0.22 + i * 0.3, side * 0.36));
        g.add(mesh(new THREE.BoxGeometry(0.16, 0.03, 0.03), mats.brass, 0, 0.22 + i * 0.3, side * 0.39));
        g.add(mesh(new THREE.BoxGeometry(0.22, 0.06, 0.01), mats.brass, 0.28, 0.3 + i * 0.3, side * 0.385));
      }
    }
  } else if (kind === "desk") {
    g.add(mesh(new THREE.BoxGeometry(1.12, 0.06, 0.78), mats.wood, 0, 0.78, 0));
    g.add(mesh(new THREE.BoxGeometry(0.08, 0.74, 0.08), mats.wood, -0.48, 0.37, -0.3));
    g.add(mesh(new THREE.BoxGeometry(0.08, 0.74, 0.08), mats.wood, 0.48, 0.37, -0.3));
    g.add(mesh(new THREE.BoxGeometry(0.08, 0.74, 0.08), mats.wood, -0.48, 0.37, 0.3));
    g.add(mesh(new THREE.BoxGeometry(0.08, 0.74, 0.08), mats.wood, 0.48, 0.37, 0.3));
    g.add(mesh(new THREE.BoxGeometry(0.46, 0.32, 0.7), mats.wood, 0.28, 0.42, 0));
    g.add(mesh(new THREE.BoxGeometry(0.26, 0.05, 0.32), new THREE.MeshStandardMaterial({ color: 0xc2a36a, roughness: 0.86 }), -0.22, 0.84, 0.05));
    g.add(mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.03, 10), mats.brass, 0.28, 0.83, -0.12));
  } else {
    g.add(mesh(new THREE.BoxGeometry(1.08, 0.92, 0.78), mats.wood, 0, 0.46, 0));
    g.add(mesh(new THREE.BoxGeometry(1.12, 0.05, 0.08), mats.wood, 0, 0.9, 0.36));
    g.add(mesh(new THREE.BoxGeometry(1.12, 0.05, 0.08), mats.wood, 0, 0.9, -0.36));
    g.add(mesh(new THREE.BoxGeometry(0.08, 0.92, 0.82), mats.metal, -0.52, 0.46, 0));
    g.add(mesh(new THREE.BoxGeometry(0.08, 0.92, 0.82), mats.metal, 0.52, 0.46, 0));
  }
  applyShadow(g);
  return g;
}

export function dressNightmare(scene: THREE.Scene): void {
  const mats = noirMaterials();
  const podium = new THREE.Group();
  podium.add(mesh(new THREE.BoxGeometry(2.2, 0.9, 0.9), mats.wood, 0, 0.45, 0));
  podium.add(mesh(new THREE.BoxGeometry(2.4, 0.08, 1.05), mats.wood, 0, 0.94, 0));
  podium.position.set(0, 0, -6.4);

  const scales = new THREE.Group();
  scales.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 8), mats.brass, 0, 0.7, 0));
  scales.add(mesh(new THREE.BoxGeometry(0.9, 0.03, 0.03), mats.brass, 0, 1.2, 0));
  scales.add(mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 12), mats.brass, -0.4, 0.95, 0));
  scales.add(mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 12), mats.brass, 0.4, 0.95, 0));
  scales.position.set(0, 0.95, -6.4);

  for (let i = 0; i < 6; i++) {
    const frame = new THREE.Mesh(
      new THREE.TorusGeometry(1.4 + (i % 3) * 0.3, 0.04, 6, 20),
      mats.metal,
    );
    frame.position.set(-7 + i * 2.6, 3.4 + (i % 2) * 0.6, -8 - (i % 3));
    frame.rotation.set(0.4, i * 0.5, 0.2);
    scene.add(frame);
  }
  scene.add(podium, scales);
}
