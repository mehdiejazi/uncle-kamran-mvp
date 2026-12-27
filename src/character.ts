import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { applyShadow, noirMaterials } from "./graphics/materials";

export interface ActorRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Object3D;
  torso: THREE.Object3D;
  coat: THREE.Object3D;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  gun: THREE.Group;
  blob: THREE.Mesh;
  mixer?: THREE.AnimationMixer;
  actions?: Record<string, THREE.AnimationAction>;
  currentAction?: string;
  lastAnimMs?: number;
  skinned?: boolean;
}

interface LoadedHuman {
  scene: THREE.Object3D;
  animations: THREE.AnimationClip[];
  scale: number;
  footOffset: number;
}

let loaded: LoadedHuman | null = null;
let loadPromise: Promise<void> | null = null;

const TINT: Record<"kamran" | "guard" | "student", number> = {
  kamran: 0x1c2028,
  guard: 0x2d3338,
  student: 0x2a3128,
};

export function preloadCharacters(): Promise<void> {
  if (!loadPromise) {
    loadPromise = new Promise((resolve) => {
      const url = `${import.meta.env.BASE_URL}models/Soldier.glb`;
      new GLTFLoader().load(
        url,
        (gltf) => {
          const box = new THREE.Box3().setFromObject(gltf.scene);
          const size = new THREE.Vector3();
          box.getSize(size);
          const scale = 1.75 / Math.max(size.y, 0.001);
          loaded = {
            scene: gltf.scene,
            animations: gltf.animations,
            scale,
            footOffset: -box.min.y * scale,
          };
          resolve();
        },
        undefined,
        () => resolve(),
      );
    });
  }
  return loadPromise;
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

function shadowBlob(): THREE.Mesh {
  const blob = new THREE.Mesh(
    new THREE.CircleGeometry(0.38, 16),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38 }),
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.02;
  return blob;
}

function tintModel(root: THREE.Object3D, kind: "kamran" | "guard" | "student"): void {
  const tint = new THREE.Color(TINT[kind]);
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    const apply = (mat: THREE.Material) => {
      const next = mat.clone() as THREE.MeshStandardMaterial;
      const name = `${mat.name} ${mesh.name}`.toLowerCase();
      const skin = /skin|head|face|eye|teeth/.test(name);
      if (!skin && next.color) {
        next.color.multiply(tint).multiplyScalar(kind === "kamran" ? 0.72 : 0.85);
      } else if (next.color) {
        next.color.multiplyScalar(0.82);
      }
      if ("roughness" in next) next.roughness = Math.min(0.92, (next.roughness ?? 0.6) + 0.12);
      if ("metalness" in next) next.metalness = Math.min(next.metalness ?? 0, 0.08);
      if ("envMapIntensity" in next) next.envMapIntensity = 0.35;
      return next;
    };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(apply) : apply(mesh.material);
  });
}

function createSkinned(kind: "kamran" | "guard" | "student"): ActorRig | null {
  if (!loaded) return null;
  const root = new THREE.Group();
  const body = new THREE.Group();
  const model = cloneSkinned(loaded.scene);
  model.scale.setScalar(loaded.scale);
  model.position.y = loaded.footOffset;
  model.rotation.y = Math.PI;
  tintModel(model, kind);
  body.add(model);
  const blob = shadowBlob();
  root.add(body, blob);

  const mixer = new THREE.AnimationMixer(model);
  const actions: Record<string, THREE.AnimationAction> = {};
  for (const clip of loaded.animations) {
    actions[clip.name] = mixer.clipAction(clip);
  }
  const idle = actions.Idle ?? actions.idle ?? Object.values(actions)[0];
  idle?.play();

  const dummy = new THREE.Group();
  const gun = new THREE.Group();
  return {
    root,
    body,
    head: model,
    torso: model,
    coat: model,
    leftArm: dummy,
    rightArm: dummy,
    leftLeg: dummy,
    rightLeg: dummy,
    gun,
    blob,
    mixer,
    actions,
    currentAction: idle ? (actions.Idle ? "Idle" : Object.keys(actions)[0]) : undefined,
    lastAnimMs: performance.now(),
    skinned: true,
  };
}

function createProcedural(kind: "kamran" | "guard" | "student"): ActorRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const coatColor = TINT[kind];
  const skin = kind === "student" ? 0xc9a27e : 0xb89270;
  const cloth = fabric(coatColor);
  const pantMat = fabric(0x1c1a18);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.42, 4, 10), cloth);
  torso.position.y = 1.16;
  const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.86, 12, 1, true), cloth);
  coat.position.y = 0.98;
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 14, 12),
    new THREE.MeshStandardMaterial({ color: skin, roughness: 0.62 }),
  );
  head.position.y = 1.58;
  const leftArm = limb(cloth, 0.055, 0.42);
  leftArm.position.set(-0.3, 1.4, 0);
  const rightArm = limb(cloth, 0.055, 0.42);
  rightArm.position.set(0.3, 1.4, 0);
  const leftLeg = limb(pantMat, 0.065, 0.52);
  leftLeg.position.set(-0.11, 0.78, 0);
  const rightLeg = limb(pantMat, 0.065, 0.52);
  rightLeg.position.set(0.11, 0.78, 0);
  const gun = new THREE.Group();
  const blob = shadowBlob();
  body.add(torso, coat, head, leftArm, rightArm, leftLeg, rightLeg);
  root.add(blob);
  applyShadow(root, true, false);
  return { root, body, head, torso, coat, leftArm, rightArm, leftLeg, rightLeg, gun, blob };
}

export function createActor(kind: "kamran" | "guard" | "student"): ActorRig {
  return createSkinned(kind) ?? createProcedural(kind);
}

function fadeTo(rig: ActorRig, name: string): void {
  if (!rig.actions || rig.currentAction === name) return;
  const next = rig.actions[name];
  if (!next) return;
  const prev = rig.currentAction ? rig.actions[rig.currentAction] : undefined;
  next.reset().setEffectiveWeight(1).fadeIn(0.18).play();
  prev?.fadeOut(0.18);
  rig.currentAction = name;
}

export function animateActor(
  rig: ActorRig,
  t: number,
  moving: boolean,
  aiming: boolean,
  crouch: boolean,
  speed = 1,
): void {
  if (rig.skinned && rig.mixer) {
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0, (now - (rig.lastAnimMs ?? now)) / 1000));
    rig.lastAnimMs = now;
    const run = moving && !crouch && !aiming && speed >= 1;
    const walk = moving || crouch;
    const want = run && rig.actions?.Run ? "Run" : walk && rig.actions?.Walk ? "Walk" : rig.actions?.Idle ? "Idle" : rig.currentAction;
    if (want) fadeTo(rig, want);
    const action = rig.currentAction ? rig.actions?.[rig.currentAction] : undefined;
    if (action) action.timeScale = crouch ? 0.7 : aiming ? 0.85 : 1;
    rig.mixer.update(dt);
    rig.body.position.y = crouch ? -0.22 : 0;
    return;
  }

  const amp = moving ? 0.55 * speed : 0.04;
  const swing = Math.sin(t * (moving ? 9 : 2)) * amp;
  rig.leftLeg.rotation.x = swing;
  rig.rightLeg.rotation.x = -swing;
  rig.leftArm.rotation.x = aiming ? -1.15 : -swing * 0.7;
  rig.rightArm.rotation.x = aiming ? -1.25 : swing * 0.7;
  rig.rightArm.rotation.z = aiming ? -0.15 : 0;
  rig.body.position.y = (crouch ? -0.28 : 0) + Math.sin(t * 1.6) * 0.012;
  rig.body.scale.y = crouch ? 0.82 : 1;
  rig.head.rotation.x = aiming ? -0.08 : Math.sin(t * 1.4) * 0.03;
}
