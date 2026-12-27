import * as THREE from "three";
import { audio } from "./audio";
import { animateActor, createActor, type ActorRig } from "./character";
import { placeShoulderCamera } from "./camera";
import type { Input } from "./input";
import { labelTexture } from "./textures";
import { noirMaterials } from "./graphics/materials";
import {
  addCellCot,
  addCeilingLamp,
  addCorridorDressing,
  addOfficeSet,
  addRoomTrim,
  addWindowDressing,
  makeCellDoor,
  makeCoverFurniture,
} from "./graphics/props";
import type { StageChoice } from "./narrative";

export interface AABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

type GuardState = "patrol" | "suspicious" | "combat";

interface Guard {
  rig: ActorRig;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  state: GuardState;
  suspicion: number;
  waypoints: { x: number; z: number }[];
  wp: number;
  shootCd: number;
  cone: THREE.Mesh;
  alive: boolean;
  investigate: { x: number; z: number } | null;
}

interface CoverSpot {
  x: number;
  z: number;
  box: AABB;
}

export interface StageHud {
  objective: HTMLElement;
  prompt: HTMLElement;
  alert: HTMLElement;
  hp: HTMLElement;
  adrenaline: HTMLElement;
  ammo: HTMLElement;
  coverBadge: HTMLElement;
  hitMarker: HTMLElement;
  vars: HTMLElement;
  dialogue: HTMLElement;
  lockHint: HTMLElement;
}

export interface StageCallbacks {
  onNightmare: (choice: StageChoice) => void;
  onDeath: () => void;
  varsText: () => string;
}

function clamp(n: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, n));
}

function resolveCircle(x: number, z: number, r: number, boxes: AABB[]): { x: number; z: number } {
  let px = x;
  let pz = z;
  for (const b of boxes) {
    const cx = clamp(px, b.minX, b.maxX);
    const cz = clamp(pz, b.minZ, b.maxZ);
    let dx = px - cx;
    let dz = pz - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      if (d2 < 1e-8) {
        const left = px - b.minX;
        const right = b.maxX - px;
        const down = pz - b.minZ;
        const up = b.maxZ - pz;
        const m = Math.min(left, right, down, up);
        if (m === left) px = b.minX - r;
        else if (m === right) px = b.maxX + r;
        else if (m === down) pz = b.minZ - r;
        else pz = b.maxZ + r;
      } else {
        const d = Math.sqrt(d2);
        const push = (r - d) / d;
        px += dx * push;
        pz += dz * push;
      }
    }
  }
  return { x: px, z: pz };
}

function segmentHitsAabb(x0: number, z0: number, x1: number, z1: number, b: AABB): boolean {
  const dx = x1 - x0;
  const dz = z1 - z0;
  let t0 = 0;
  let t1 = 1;
  const clip = (p: number, q: number): boolean => {
    if (Math.abs(p) < 1e-8) return q >= 0;
    const r = q / p;
    if (p < 0) {
      if (r > t1) return false;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return false;
      if (r < t1) t1 = r;
    }
    return true;
  };
  return (
    clip(-dx, x0 - b.minX) &&
    clip(dx, b.maxX - x0) &&
    clip(-dz, z0 - b.minZ) &&
    clip(dz, b.maxZ - z0) &&
    t0 < t1
  );
}

function losClear(x0: number, z0: number, x1: number, z1: number, walls: AABB[]): boolean {
  for (const w of walls) {
    if (segmentHitsAabb(x0, z0, x1, z1, w)) return false;
  }
  return true;
}

export class StageGame {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(62, 1, 0.08, 90);
  private walls: AABB[] = [];
  private losWalls: AABB[] = [];
  private covers: CoverSpot[] = [];
  private player = { x: 0, z: 1.2, yaw: 0, hp: 100, crouch: false, inCover: false };
  private camYaw = 0;
  private camPitch = 0.18;
  private aiming = false;
  private bullet = false;
  private adrenaline = 100;
  private ammo = 24;
  private reloadCd = 0;
  private recoil = 0;
  private hitFlash = 0;
  private sprinting = false;
  private shootCd = 0;
  private walkT = 0;
  private hasKey = false;
  private cellOpen = false;
  private freed = false;
  private choiceMade = false;
  private paused = false;
  private dead = false;
  private radioUsed = false;
  private rig: ActorRig;
  private student: ActorRig;
  private guards: Guard[] = [];
  private rain: THREE.LineSegments;
  private windowRain: THREE.LineSegments[] = [];
  private tracers: { line: THREE.Line; life: number }[] = [];
  private shotDir = new THREE.Vector3();
  private muzzle: THREE.PointLight;
  private flash = 0;
  private hud: StageHud;
  private cb: StageCallbacks;
  private doorMesh: THREE.Object3D;
  private keyMesh: THREE.Group;
  private muzzleFlash: THREE.Mesh;
  private radioMesh: THREE.Mesh;
  private time = 0;
  private footCd = 0;

  constructor(hud: StageHud, cb: StageCallbacks) {
    this.hud = hud;
    this.cb = cb;
    this.scene.background = new THREE.Color(0x0c1016);
    this.scene.fog = new THREE.FogExp2(0x121820, 0.032);

    const mats = noirMaterials();
    const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(22, 52), mats.floor);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(0, 0, 20);
    floorMesh.receiveShadow = true;
    this.scene.add(floorMesh);

    const ceilMat = mats.plaster.clone();
    ceilMat.side = THREE.DoubleSide;
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(22, 52), ceilMat);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, 3.4, 20);
    ceil.receiveShadow = true;
    this.scene.add(ceil);

    const addBox = (
      x: number,
      z: number,
      w: number,
      d: number,
      h: number,
      mat: THREE.Material,
      y = 0,
      solid = true,
      blocksLos = true,
    ) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y + h / 2, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      if (solid) {
        const box = { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 };
        this.walls.push(box);
        if (blocksLos) this.losWalls.push(box);
      }
      return mesh;
    };

    const wallMat = mats.plaster;
    const brickMat = mats.brick;
    const woodMat = mats.wood;
    const metalMat = mats.metal;

    // Outer shell with window gaps so rain stays outside and is only seen through glass.
    this.addExteriorWallX(0, -2.4, 18, brickMat, [-4.2, 4.2]);
    this.addExteriorWallX(0, 43.2, 18, brickMat, [-3.4, 3.4]);
    this.addExteriorWallZ(-8.6, 20, 46, brickMat, [2, 10, 18, 26, 34, 40]);
    this.addExteriorWallZ(8.6, 20, 46, brickMat, [2, 10, 18, 26, 34, 40]);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(18.4, 0.28, 46.4), mats.brick);
    roof.position.set(0, 3.54, 20.4);
    roof.castShadow = true;
    roof.receiveShadow = true;
    this.scene.add(roof);
    addRoomTrim(this.scene, 0, 4, 8.2, 11.6);
    addRoomTrim(this.scene, 0, 22, 4.6, 27.4);
    addOfficeSet(this.scene);
    addCorridorDressing(this.scene);
    addCellCot(this.scene);

    // Start office
    addBox(-4.2, 4, 0.4, 12, 3.4, wallMat);
    addBox(4.2, 4, 0.4, 12, 3.4, wallMat);
    addBox(-2.7, 8.1, 3.2, 0.4, 3.4, wallMat);
    addBox(2.7, 8.1, 3.2, 0.4, 3.4, wallMat);

    // Corridor walls
    addBox(-2.5, 22, 0.4, 28, 3.4, wallMat);
    addBox(2.5, 22, 0.4, 28, 3.4, wallMat);

    // Cell 3B room
    addBox(-2.5, 39.2, 0.4, 6.4, 3.4, wallMat);
    addBox(2.5, 39.2, 0.4, 6.4, 3.4, wallMat);
    addBox(0, 42.3, 5.4, 0.4, 3.4, wallMat);
    this.walls.push({ minX: -0.75, maxX: 0.75, minZ: 36.0, maxZ: 36.3 });
    this.losWalls.push({ minX: -0.75, maxX: 0.75, minZ: 36.0, maxZ: 36.3 });

    // Side cells (blocked)
    for (const z of [13, 19, 25, 31]) {
      addBox(-5.4, z, 5.2, 0.28, 3.2, wallMat);
      addBox(5.4, z, 5.2, 0.28, 3.2, wallMat);
      const doorL = new THREE.Group();
      doorL.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.2, 1.1), metalMat));
      for (let i = -2; i <= 2; i++) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.0, 6), metalMat);
        bar.position.set(0.05, 0, i * 0.18);
        doorL.add(bar);
      }
      doorL.position.set(-2.72, 1.1, z + 1.6);
      const doorR = doorL.clone();
      doorR.position.x = 2.72;
      this.scene.add(doorL, doorR);
    }

    // Cover crates / cabinets
    const crate = (x: number, z: number, kind: "cabinet" | "desk" | "crate") => {
      const block = addBox(x, z, 1.15, 0.85, 1.05, woodMat, 0, true, true);
      block.visible = false;
      const furniture = makeCoverFurniture(kind);
      furniture.position.set(x, 0, z);
      this.scene.add(furniture);
      this.covers.push({
        x,
        z: z + (z < 20 ? 0.85 : -0.85),
        box: { minX: x - 0.7, maxX: x + 0.7, minZ: z - 0.6, maxZ: z + 0.6 },
      });
    };
    crate(-1.15, 12.4, "cabinet");
    crate(1.2, 17.2, "desk");
    crate(-1.2, 23.5, "crate");
    crate(1.15, 29.2, "cabinet");

    addBox(-3.2, 2.2, 1.3, 0.55, 1.7, woodMat).visible = false;
    addBox(3.1, 2.4, 1.4, 0.6, 1.15, woodMat).visible = false;
    addBox(-3.3, 6.2, 0.7, 1.6, 1.2, metalMat).visible = false;

    this.keyMesh = new THREE.Group();
    const brass = new THREE.MeshStandardMaterial({
      color: 0xd4b06a,
      metalness: 0.72,
      roughness: 0.28,
      emissive: 0x6a4a18,
      emissiveIntensity: 0.55,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.01, 8, 14), brass);
    ring.rotation.x = Math.PI / 2;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.11), brass);
    shaft.position.z = 0.07;
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.03, 0.02), brass);
    tooth.position.set(0, -0.01, 0.11);
    const dossier = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.018, 0.3),
      new THREE.MeshStandardMaterial({ color: 0xc2a36a, roughness: 0.86 }),
    );
    dossier.position.set(0.16, -0.01, 0.02);
    this.keyMesh.add(ring, shaft, tooth, dossier);
    this.keyMesh.position.set(3.1, 1.22, 2.4);
    const keyGlow = new THREE.PointLight(0xe0a14a, 1.4, 2.2, 2);
    keyGlow.position.set(0, 0.12, 0);
    this.keyMesh.add(keyGlow);
    this.scene.add(this.keyMesh);

    this.radioMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.18, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x3a2a1c }),
    );
    this.radioMesh.position.set(-3.2, 1.85, 2.2);
    this.scene.add(this.radioMesh);

    this.doorMesh = makeCellDoor();
    this.scene.add(this.doorMesh);

    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(0.7, 0.35),
      new THREE.MeshBasicMaterial({ map: labelTexture("۳-ب") }),
    );
    label.position.set(0, 2.55, 36.05);
    this.scene.add(label);

    // Sodium lamps
    const lampPositions: [number, number][] = [
      [0, 3],
      [0, 11],
      [0, 18],
      [0, 26],
      [0, 33],
      [0, 39],
    ];
    for (const [x, z] of lampPositions) addCeilingLamp(this.scene, x, z);

    this.scene.add(new THREE.AmbientLight(0x6a5848, 0.22));
    this.scene.add(new THREE.HemisphereLight(0x4f78a8, 0x3a2c20, 0.42));
    const fill = new THREE.DirectionalLight(0xffe0b8, 0.35);
    fill.position.set(2, 6, -2);
    this.scene.add(fill);
    const moon = new THREE.DirectionalLight(0x4f78a8, 0.85);
    moon.position.set(-8, 10, 6);
    moon.castShadow = true;
    moon.shadow.mapSize.set(1024, 1024);
    moon.shadow.bias = -0.0003;
    moon.shadow.normalBias = 0.04;
    moon.shadow.camera.near = 1;
    moon.shadow.camera.far = 40;
    moon.shadow.camera.left = -14;
    moon.shadow.camera.right = 14;
    moon.shadow.camera.top = 14;
    moon.shadow.camera.bottom = -14;
    this.scene.add(moon);

    this.rig = createActor("kamran");
    this.scene.add(this.rig.root);
    this.student = createActor("student");
    this.student.root.position.set(0, 0, 39.2);
    this.student.root.rotation.y = Math.PI;
    this.scene.add(this.student.root);

    this.muzzle = new THREE.PointLight(0xffd8a0, 0, 4, 2);
    this.scene.add(this.muzzle);
    this.muzzleFlash = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0 }),
    );
    this.scene.add(this.muzzleFlash);

    this.spawnGuard(0.2, 13.5, [
      { x: 0.2, z: 11 },
      { x: 0.2, z: 16 },
    ]);
    this.spawnGuard(-0.4, 21, [
      { x: -0.6, z: 19 },
      { x: 0.6, z: 24 },
    ]);
    this.spawnGuard(0.5, 28.5, [
      { x: 0.4, z: 26.5 },
      { x: -0.3, z: 31 },
    ]);
    this.spawnGuard(0, 34.2, [
      { x: -0.5, z: 33.4 },
      { x: 0.5, z: 35.2 },
    ]);

    const rainGeo = new THREE.BufferGeometry();
    const rainCount = 420;
    const pos = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      this.writeRainDrop(pos, i, this.randomOutsideRain());
    }
    rainGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.rain = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({ color: 0x9bb0c0, transparent: true, opacity: 0.34 }),
    );
    this.scene.add(this.rain);

    this.syncPlayerMesh();
    this.updateHud();
  }

  resize(w: number, h: number): void {
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  debugTeleport(x: number, z: number): void {
    this.player.x = x;
    this.player.z = z;
    this.syncPlayerMesh();
  }

  debugState(): {
    x: number;
    z: number;
    hasKey: boolean;
    cellOpen: boolean;
    freed: boolean;
    hp: number;
    rainInside: number;
  } {
    return {
      x: this.player.x,
      z: this.player.z,
      hasKey: this.hasKey,
      cellOpen: this.cellOpen,
      freed: this.freed,
      hp: this.player.hp,
      rainInside: this.debugRainInsideCount(),
    };
  }

  debugRainInsideCount(): number {
    let inside = 0;
    const countDrop = (attr: THREE.BufferAttribute) => {
      for (let i = 0; i < attr.count; i += 2) {
        if (this.isInsideBuilding(attr.getX(i), attr.getY(i), attr.getZ(i))) inside += 1;
      }
    };
    countDrop(this.rain.geometry.getAttribute("position") as THREE.BufferAttribute);
    return inside;
  }

  setPaused(v: boolean): void {
    this.paused = v;
  }

  isPaused(): boolean {
    return this.paused;
  }

  update(dtRaw: number, input: Input): void {
    if (this.dead) return;
    const dialogueOpen = !this.hud.dialogue.classList.contains("hidden");
    if (dialogueOpen) {
      input.releaseLock();
      this.activateDialogueChoice(input);
    }
    if (this.paused || this.choiceMade || dialogueOpen) {
      this.hud.lockHint.classList.add("hidden");
      input.endFrame();
      return;
    }

    if (input.bulletPressed) this.toggleBullet();
    const scale = this.bullet ? 0.3 : 1;
    const dt = dtRaw * scale;
    this.time += dtRaw;
    this.shootCd = Math.max(0, this.shootCd - dtRaw);
    this.reloadCd = Math.max(0, this.reloadCd - dtRaw);
    this.recoil = Math.max(0, this.recoil - dtRaw * 8);
    this.hitFlash = Math.max(0, this.hitFlash - dtRaw * 6);
    this.flash = Math.max(0, this.flash - dtRaw * 14);
    this.muzzle.intensity = this.flash * 10;
    (this.muzzleFlash.material as THREE.MeshBasicMaterial).opacity = this.flash * 0.9;
    this.muzzleFlash.scale.setScalar(0.7 + this.flash * 1.4);
    if (this.ammo <= 0 && this.reloadCd <= 0) {
      this.ammo = 24;
    }

    if (this.bullet) {
      this.adrenaline = Math.max(0, this.adrenaline - dtRaw * 28);
      if (this.adrenaline <= 0) this.setBullet(false);
    } else {
      this.adrenaline = Math.min(100, this.adrenaline + dtRaw * 12);
    }

    this.camYaw -= input.mouseDX * 0.0024;
    this.camPitch = clamp(this.camPitch + input.mouseDY * 0.002 - this.recoil * 0.01, -0.15, 0.55);
    this.aiming = input.shootHeld || input.keys.has("KeyQ");

    if (input.coverPressed) this.toggleCover();
    if (input.interactPressed) this.tryInteract();

    const axis = input.axis();
    const moving = Math.hypot(axis.x, axis.y) > 0.08 && !this.player.inCover;
    this.sprinting = moving && !this.player.crouch && !this.aiming && Math.hypot(axis.x, axis.y) > 0.7;
    if (this.player.inCover) {
      this.player.crouch = true;
      this.player.x += -axis.x * dt * 1.4 * Math.cos(this.camYaw);
      this.player.z += axis.x * dt * 1.4 * Math.sin(this.camYaw);
    } else if (moving) {
      const speed = (this.player.crouch ? 1.7 : 3.3) * (this.aiming ? 0.72 : 1);
      const sin = Math.sin(this.camYaw);
      const cos = Math.cos(this.camYaw);
      const moveX = -axis.x * cos + axis.y * sin;
      const moveZ = axis.x * sin + axis.y * cos;
      this.player.x += moveX * speed * dt;
      this.player.z += moveZ * speed * dt;
      this.player.yaw = Math.atan2(moveX, moveZ);
      this.walkT += dt * (this.player.crouch ? 6 : 9);
      this.footCd -= dtRaw;
      if (this.footCd <= 0) {
        audio.playFoot(this.player.crouch);
        this.footCd = this.player.crouch ? 0.48 : 0.34;
      }
    } else {
      this.walkT += dt * 2;
    }

    if (input.keys.has("KeyC") === false && !this.player.inCover) {
      // crouch hold optional via cover only
    }
    if (!this.player.inCover && input.keys.has("ControlLeft")) this.player.crouch = true;
    else if (!this.player.inCover) this.player.crouch = false;

    const resolved = resolveCircle(this.player.x, this.player.z, 0.34, this.walls);
    this.player.x = clamp(resolved.x, -8, 8);
    this.player.z = clamp(resolved.z, -1.6, 42.4);

    if (this.aiming || moving) this.player.yaw = this.camYaw;

    if ((input.shootPressed || input.shootHeld) && this.shootCd <= 0 && !this.freed && this.ammo > 0 && this.reloadCd <= 0) {
      this.firePlayer();
    } else if ((input.shootPressed || input.shootHeld) && this.ammo <= 0 && this.reloadCd <= 0) {
      this.reloadCd = 1.15;
    }

    this.updateGuards(dt, dtRaw);
    this.updateRain(dtRaw);
    this.updateTracers(dtRaw);
    this.updateCamera();
    this.syncPlayerMesh();
    animateActor(this.rig, this.walkT, moving, this.aiming, this.player.crouch, this.sprinting ? 1 : 0.6);
    animateActor(this.student, this.time, false, false, false);
    this.updatePrompt();
    this.updateHud();
    this.hud.lockHint.classList.toggle("hidden", input.pointerLocked || input.isTouch || this.paused);
    input.endFrame();
  }

  dispose(): void {
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
    });
  }

  private spawnGuard(x: number, z: number, waypoints: { x: number; z: number }[]): void {
    const rig = createActor("guard");
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(2.4, 7.2, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xe0a14a,
        transparent: true,
        opacity: 0.12,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    cone.rotation.x = Math.PI / 2;
    cone.position.set(0, 0.9, 3.4);
    cone.visible = false;
    rig.root.add(cone);
    this.scene.add(rig.root);
    this.guards.push({
      rig,
      x,
      z,
      yaw: 0,
      hp: 3,
      state: "patrol",
      suspicion: 0,
      waypoints,
      wp: 0,
      shootCd: 0.6,
      cone,
      alive: true,
      investigate: null,
    });
  }

  private toggleCover(): void {
    if (this.player.inCover) {
      this.player.inCover = false;
      this.player.crouch = false;
      return;
    }
    let best: CoverSpot | null = null;
    let bestD = 1.35;
    for (const c of this.covers) {
      const d = Math.hypot(this.player.x - c.x, this.player.z - c.z);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    if (best) {
      this.player.inCover = true;
      this.player.crouch = true;
      this.player.x = best.x;
      this.player.z = best.z;
    }
  }

  private toggleBullet(): void {
    if (this.bullet) this.setBullet(false);
    else if (this.adrenaline > 12) this.setBullet(true);
  }

  private setBullet(on: boolean): void {
    this.bullet = on;
    audio.setBulletTime(on);
    document.body.classList.toggle("bullet-time", on);
  }

  private firePlayer(): void {
    this.shootCd = this.bullet ? 0.18 : 0.28;
    this.ammo = Math.max(0, this.ammo - 1);
    audio.playShot();
    this.flash = 1;
    this.recoil = 1;
    this.camera.getWorldDirection(this.shotDir);
    const origin = this.camera.position.clone().addScaledVector(this.shotDir, 0.35);
    this.muzzle.position.copy(origin);
    this.muzzleFlash.position.copy(origin);

    let hitGuard: Guard | null = null;
    let hitDist = 28;
    for (const g of this.guards) {
      if (!g.alive) continue;
      const gx = g.x - origin.x;
      const gz = g.z - origin.z;
      const proj = gx * this.shotDir.x + gz * this.shotDir.z;
      if (proj < 0.2 || proj > hitDist) continue;
      const px = origin.x + this.shotDir.x * proj;
      const pz = origin.z + this.shotDir.z * proj;
      const lat = Math.hypot(g.x - px, g.z - pz);
      if (lat < 0.48 && losClear(this.player.x, this.player.z, g.x, g.z, this.losWalls)) {
        hitDist = proj;
        hitGuard = g;
      }
    }

    const end = origin.clone().addScaledVector(this.shotDir, hitGuard ? hitDist : 22);
    this.spawnTracer(origin, end);
    if (hitGuard) {
      hitGuard.hp -= 1;
      hitGuard.state = "combat";
      hitGuard.suspicion = 1;
      hitGuard.rig.stagger = 1;
      this.hitFlash = 1;
      audio.playHit();
      if (hitGuard.hp <= 0) {
        hitGuard.alive = false;
        hitGuard.rig.fallen = 0.01;
        hitGuard.cone.visible = false;
      }
    }
    for (const g of this.guards) {
      if (!g.alive) continue;
      if (Math.hypot(g.x - this.player.x, g.z - this.player.z) < 16) {
        g.state = "combat";
        g.suspicion = 1;
      }
    }
  }

  private spawnTracer(a: THREE.Vector3, b: THREE.Vector3): void {
    const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xfff1c2 }));
    this.scene.add(line);
    this.tracers.push({ line, life: 0.05 });
  }

  private updateTracers(dt: number): void {
    for (const t of this.tracers) t.life -= dt;
    this.tracers = this.tracers.filter((t) => {
      if (t.life > 0) return true;
      this.scene.remove(t.line);
      t.line.geometry.dispose();
      return false;
    });
  }

  private updateGuards(dt: number, dtRaw: number): void {
    let anyCombat = false;
    let anySus = false;
    for (const g of this.guards) {
      if (!g.alive) {
        animateActor(g.rig, this.time, false, false, false);
        continue;
      }
      const sees = this.guardSees(g);
      const heard =
        (this.sprinting && Math.hypot(g.x - this.player.x, g.z - this.player.z) < 6.5) ||
        false;
      if (sees) {
        g.suspicion = Math.min(1, g.suspicion + dt * (this.player.crouch ? 0.55 : 1.15));
        if (g.suspicion > 0.35 && g.state === "patrol") {
          g.state = "suspicious";
          audio.playAlert();
        }
        if (g.suspicion >= 1) g.state = "combat";
      } else if (heard && g.state === "patrol") {
        g.suspicion = Math.min(1, g.suspicion + dt * 0.7);
        g.investigate = { x: this.player.x, z: this.player.z };
        if (g.suspicion > 0.4) {
          g.state = "suspicious";
          audio.playAlert();
        }
      } else if (g.state !== "combat") {
        g.suspicion = Math.max(0, g.suspicion - dt * 0.25);
        if (g.suspicion <= 0.05 && g.state === "suspicious" && !g.investigate) g.state = "patrol";
      }

      if (g.state === "combat") anyCombat = true;
      if (g.state === "suspicious") anySus = true;

      const mat = g.cone.material as THREE.MeshBasicMaterial;
      mat.color.set(g.state === "combat" ? 0xc4452d : g.state === "suspicious" ? 0xe0a14a : 0x8aa06a);
      mat.opacity = g.state === "patrol" ? 0.1 : 0.18;

      let tx = g.x;
      let tz = g.z;
      if (g.state === "patrol") {
        const wp = g.waypoints[g.wp]!;
        tx = wp.x;
        tz = wp.z;
        if (Math.hypot(wp.x - g.x, wp.z - g.z) < 0.25) g.wp = (g.wp + 1) % g.waypoints.length;
      } else if (g.state === "suspicious") {
        const dest = g.investigate ?? { x: this.player.x, z: this.player.z };
        tx = dest.x;
        tz = dest.z;
        if (g.investigate && Math.hypot(g.x - dest.x, g.z - dest.z) < 0.5) {
          g.investigate = null;
          g.state = "patrol";
        }
      } else {
        tx = this.player.x;
        tz = this.player.z;
      }

      const dx = tx - g.x;
      const dz = tz - g.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.08) {
        const spd = g.state === "combat" ? 2.3 : 1.35;
        g.x += (dx / dist) * spd * dt;
        g.z += (dz / dist) * spd * dt;
        g.yaw = Math.atan2(dx, dz);
      } else if (sees) {
        g.yaw = Math.atan2(this.player.x - g.x, this.player.z - g.z);
      }
      const res = resolveCircle(g.x, g.z, 0.32, this.walls);
      g.x = res.x;
      g.z = res.z;
      g.rig.root.position.set(g.x, 0, g.z);
      g.rig.root.rotation.y = g.yaw;
      animateActor(g.rig, this.time * 8 + g.x, dist > 0.1, g.state === "combat", false, g.state === "combat" ? 1 : 0.55);

      g.shootCd -= dt;
      if (g.state === "combat" && sees && g.shootCd <= 0 && dist < 14) {
        g.shootCd = 0.85 + Math.random() * 0.4;
        audio.playShot();
        const blocked = this.player.inCover && this.coverBlocks(g);
        const hitChance = blocked ? 0.04 : this.player.inCover ? 0.1 : this.bullet ? 0.22 : 0.42;
        if (Math.random() < hitChance) {
          this.player.hp -= 9;
          audio.playHurt();
          if (this.player.hp <= 0) {
            this.player.hp = 0;
            this.dead = true;
            this.setBullet(false);
            this.cb.onDeath();
          }
        }
        const a = new THREE.Vector3(g.x, 1.3, g.z);
        const b = new THREE.Vector3(this.player.x, 1.2, this.player.z);
        this.spawnTracer(a, b);
      }
    }
    this.hud.alert.textContent = anyCombat ? "درگیری" : anySus ? "مشکوک" : "گشت";
    void dtRaw;
  }

  private guardSees(g: Guard): boolean {
    const dx = this.player.x - g.x;
    const dz = this.player.z - g.z;
    const dist = Math.hypot(dx, dz);
    const range = this.player.crouch ? 7.2 : 11;
    if (dist > range) return false;
    const ang = Math.atan2(dx, dz);
    let diff = ang - g.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > 0.62) return false;
    if (this.player.inCover && dist > 3.2) return false;
    return losClear(g.x, g.z, this.player.x, this.player.z, this.losWalls);
  }

  private coverBlocks(g: Guard): boolean {
    for (const c of this.covers) {
      if (Math.hypot(this.player.x - c.x, this.player.z - c.z) > 1.2) continue;
      const toPlayerX = this.player.x - g.x;
      const toPlayerZ = this.player.z - g.z;
      const toCoverX = c.box.minX + (c.box.maxX - c.box.minX) * 0.5 - g.x;
      const toCoverZ = c.box.minZ + (c.box.maxZ - c.box.minZ) * 0.5 - g.z;
      if (toCoverX * toPlayerX + toCoverZ * toPlayerZ > 0) return true;
    }
    return this.player.inCover;
  }

  private tryInteract(): void {
    const p = this.player;
    if (!this.hasKey && Math.hypot(p.x - 3.1, p.z - 2.4) < 1.5) {
      this.hasKey = true;
      this.keyMesh.visible = false;
      audio.playPaper();
      this.hud.objective.textContent = "کلید ۳-ب دستتان است. انتهای راهرو.";
      return;
    }
    if (!this.radioUsed && Math.hypot(p.x + 3.2, p.z - 2.2) < 1.5) {
      this.radioUsed = true;
      audio.playDistract();
      for (const g of this.guards) {
        if (!g.alive) continue;
        g.investigate = { x: -3.2, z: 2.2 };
        if (g.state === "patrol") g.state = "suspicious";
      }
      return;
    }
    if (!this.cellOpen && Math.hypot(p.x - 0, p.z - 36.1) < 1.7) {
      if (!this.hasKey) {
        this.hud.prompt.textContent = "قفل است. کلید در دفتر مانده.";
        return;
      }
      this.cellOpen = true;
      this.doorMesh.rotation.y = -1.2;
      this.doorMesh.position.x = -0.7;
      audio.playDoor();
      this.walls = this.walls.filter((w) => !(w.minZ >= 35.9 && w.maxZ <= 36.4));
      this.losWalls = this.losWalls.filter((w) => !(w.minZ >= 35.9 && w.maxZ <= 36.4));
      return;
    }
    if (this.cellOpen && !this.freed && Math.hypot(p.x - 0, p.z - 39.2) < 1.8) {
      this.freed = true;
      this.showChoice();
    }
  }

  private activateDialogueChoice(input: Input): void {
    if (input.choicePressed == null) return;
    const buttons = this.hud.dialogue.querySelectorAll("button");
    const btn = buttons[input.choicePressed] as HTMLButtonElement | undefined;
    btn?.click();
  }

  private showChoice(): void {
    if (document.pointerLockElement) document.exitPointerLock();
    this.hud.dialogue.classList.remove("hidden");
    this.hud.dialogue.innerHTML = `
      <h3>دانشجو</h3>
      <p>اگر بروم، پرونده باید بسوزد. یا به فرهمند دروغ بگویید. هیچ‌کدام تمیز نیست.</p>
      <p class="pause-vars">${this.cb.varsText()}</p>
      <div class="row">
        <button class="btn primary" data-choice="quietEscape">خروج از در پشتی. پرونده بسوزد.</button>
        <button class="btn" data-choice="falseReport">گزارش ساختگی به سرگرد فرهمند</button>
      </div>
    `;
    this.hud.dialogue.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        const choice = (btn as HTMLButtonElement).dataset.choice as StageChoice;
        this.choiceMade = true;
        this.setBullet(false);
        this.hud.dialogue.classList.add("hidden");
        this.cb.onNightmare(choice);
      });
    });
  }

  private updatePrompt(): void {
    const p = this.player;
    let text = "";
    if (!this.hasKey && Math.hypot(p.x - 3.1, p.z - 2.4) < 1.5) text = "کلید [E] را بزنید — برداشتن کلید";
    else if (!this.radioUsed && Math.hypot(p.x + 3.2, p.z - 2.2) < 1.5) text = "رادیو [E] را بزنید — روشن کردن رادیو";
    else if (!this.cellOpen && Math.hypot(p.x, p.z - 36.1) < 1.7)
      text = this.hasKey ? "در [E] را بزنید — باز کردن ۳-ب" : "۳-ب قفل است";
    else if (this.cellOpen && !this.freed && Math.hypot(p.x, p.z - 39.2) < 1.8) text = "زندانی [E] را بزنید — حرف زدن";
    else if (!this.player.inCover) {
      for (const c of this.covers) {
        if (Math.hypot(p.x - c.x, p.z - c.z) < 1.35) {
          text = "C / پناه — پشت سنگر";
          break;
        }
      }
    }
    this.hud.prompt.textContent = text;
    this.hud.prompt.classList.toggle("hidden", !text || this.freed);
  }

  private updateHud(): void {
    this.hud.hp.style.width = `${this.player.hp}%`;
    this.hud.adrenaline.style.width = `${this.adrenaline}%`;
    this.hud.ammo.textContent = this.reloadCd > 0 ? "خشاب…" : `فشنگ ${this.ammo}`;
    this.hud.coverBadge.classList.toggle("hidden", !this.player.inCover);
    this.hud.hitMarker.classList.toggle("hidden", this.hitFlash <= 0);
    this.hud.hitMarker.classList.toggle("on", this.hitFlash > 0);
    this.hud.vars.textContent = this.cb.varsText();
    if (!this.hasKey) this.hud.objective.textContent = "کلید ۳-ب در دفتر است. بعد بروید سراغ سلول.";
    else if (!this.cellOpen) this.hud.objective.textContent = "با کلید به ۳-ب بروید. راهرو شلوغ است.";
    else if (!this.freed) this.hud.objective.textContent = "۳-ب باز است. زندانی هنوز آنجاست.";
  }

  private updateRain(dt: number): void {
    this.advanceRain(this.rain, dt, 9, 8, true);
    for (const streaks of this.windowRain) {
      this.advanceRain(streaks, dt, 2.4, 1.5, false);
    }
  }

  private advanceRain(
    lines: THREE.LineSegments,
    dt: number,
    speed: number,
    resetHeight: number,
    recycleOutside: boolean,
  ): void {
    const attr = lines.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < attr.count; i += 2) {
      let y = attr.getY(i) - dt * speed;
      let y2 = attr.getY(i + 1) - dt * speed;
      if (y < (recycleOutside ? 0 : 0.95)) {
        y += resetHeight;
        y2 += resetHeight;
      }
      attr.setY(i, y);
      attr.setY(i + 1, y2);
      if (recycleOutside && this.isInsideBuilding(attr.getX(i), y, attr.getZ(i))) {
        this.writeRainDrop(attr.array as Float32Array, i / 2, this.randomOutsideRain());
      }
    }
    attr.needsUpdate = true;
  }

  private isInsideBuilding(x: number, y: number, z: number): boolean {
    return x > -8.42 && x < 8.42 && z > -2.22 && z < 43.02 && y >= -0.05 && y <= 3.5;
  }

  private randomOutsideRain(): { x: number; y: number; z: number } {
    const y = 0.4 + Math.random() * 7.2;
    const band = Math.floor(Math.random() * 4);
    if (band === 0) return { x: -9.15 - Math.random() * 4.6, y, z: -6 + Math.random() * 54 };
    if (band === 1) return { x: 9.15 + Math.random() * 4.6, y, z: -6 + Math.random() * 54 };
    if (band === 2) return { x: -13 + Math.random() * 26, y, z: -2.7 - Math.random() * 4.4 };
    return { x: -13 + Math.random() * 26, y, z: 43.5 + Math.random() * 4.4 };
  }

  private writeRainDrop(
    pos: Float32Array,
    index: number,
    drop: { x: number; y: number; z: number },
  ): void {
    const o = index * 6;
    pos[o] = drop.x;
    pos[o + 1] = drop.y;
    pos[o + 2] = drop.z;
    pos[o + 3] = drop.x - 0.05;
    pos[o + 4] = drop.y - 0.45;
    pos[o + 5] = drop.z;
  }

  private addExteriorWallX(
    cx: number,
    z: number,
    width: number,
    mat: THREE.Material,
    windowCenters: number[],
  ): void {
    this.addGappedWall("x", z, cx, width, mat, windowCenters);
  }

  private addExteriorWallZ(
    x: number,
    cz: number,
    depth: number,
    mat: THREE.Material,
    windowCenters: number[],
  ): void {
    this.addGappedWall("z", x, cz, depth, mat, windowCenters);
  }

  private addGappedWall(
    axis: "x" | "z",
    fixed: number,
    center: number,
    length: number,
    mat: THREE.Material,
    windowCenters: number[],
  ): void {
    const half = length / 2;
    const start = center - half;
    const end = center + half;
    const gap = 1.45;
    const sill = 1.05;
    const head = 2.45;
    const thickness = 0.5;
    const cuts = windowCenters
      .map((c) => ({ a: c - gap / 2, b: c + gap / 2 }))
      .sort((p, q) => p.a - q.a);

    const addSeg = (a: number, b: number, y: number, h: number) => {
      if (b - a < 0.05 || h < 0.05) return;
      const mid = (a + b) / 2;
      const span = b - a;
      if (axis === "x") this.addSolidBox(mid, fixed, span, thickness, h, mat, y);
      else this.addSolidBox(fixed, mid, thickness, span, h, mat, y);
    };

    let cursor = start;
    for (const cut of cuts) {
      addSeg(cursor, cut.a, 0, 3.4);
      addSeg(cut.a, cut.b, 0, sill);
      addSeg(cut.a, cut.b, head, 3.4 - head);
      this.addWindow(axis, fixed, (cut.a + cut.b) / 2, gap, head - sill, sill);
      cursor = cut.b;
    }
    addSeg(cursor, end, 0, 3.4);
  }

  private addSolidBox(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    mat: THREE.Material,
    y: number,
  ): void {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y + h / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    this.walls.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
    this.losWalls.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
  }

  private addWindow(
    axis: "x" | "z",
    wall: number,
    along: number,
    width: number,
    height: number,
    sill: number,
  ): void {
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(width - 0.08, height - 0.08),
      noirMaterials().glass,
    );
    const outward = axis === "x" ? Math.sign(wall === 0 ? -1 : wall) || -1 : Math.sign(wall) || 1;
    if (axis === "x") {
      glass.position.set(along, sill + height / 2, wall + outward * 0.02);
    } else {
      glass.rotation.y = Math.PI / 2;
      glass.position.set(wall + outward * 0.02, sill + height / 2, along);
    }
    this.scene.add(glass);
    addWindowDressing(this.scene, axis, wall, along, outward);

    glass.position.add(
      axis === "x" ? new THREE.Vector3(0, 0, outward * 0.03) : new THREE.Vector3(outward * 0.03, 0, 0),
    );

    const streakCount = 10;
    const spos = new Float32Array(streakCount * 6);
    for (let i = 0; i < streakCount; i++) {
      const t = (i + 0.5) / streakCount;
      const y = sill + 0.15 + Math.random() * (height - 0.3);
      if (axis === "x") {
        const x = along - width / 2 + t * width;
        const z = wall + outward * 0.06;
        spos[i * 6] = x;
        spos[i * 6 + 1] = y;
        spos[i * 6 + 2] = z;
        spos[i * 6 + 3] = x - 0.02;
        spos[i * 6 + 4] = y - 0.22;
        spos[i * 6 + 5] = z;
      } else {
        const z = along - width / 2 + t * width;
        const x = wall + outward * 0.06;
        spos[i * 6] = x;
        spos[i * 6 + 1] = y;
        spos[i * 6 + 2] = z;
        spos[i * 6 + 3] = x;
        spos[i * 6 + 4] = y - 0.22;
        spos[i * 6 + 5] = z - 0.02;
      }
    }
    const sgeo = new THREE.BufferGeometry();
    sgeo.setAttribute("position", new THREE.BufferAttribute(spos, 3));
    const streaks = new THREE.LineSegments(
      sgeo,
      new THREE.LineBasicMaterial({ color: 0xb7c6d2, transparent: true, opacity: 0.38 }),
    );
    this.scene.add(streaks);
    this.windowRain.push(streaks);

    if (axis === "x") {
      this.walls.push({
        minX: along - width / 2,
        maxX: along + width / 2,
        minZ: wall - 0.25,
        maxZ: wall + 0.25,
      });
    } else {
      this.walls.push({
        minX: wall - 0.25,
        maxX: wall + 0.25,
        minZ: along - width / 2,
        maxZ: along + width / 2,
      });
    }
  }

  private updateCamera(): void {
    placeShoulderCamera(
      this.camera,
      this.player.x,
      this.player.z,
      this.camYaw,
      this.camPitch,
      this.player.crouch,
      this.aiming,
      this.walls,
      3.25,
      0.22,
    );
    this.camera.fov = this.bullet ? 54 : this.aiming ? 50 : 62;
    this.camera.updateProjectionMatrix();
  }

  private syncPlayerMesh(): void {
    this.rig.root.position.set(this.player.x, 0, this.player.z);
    this.rig.root.rotation.y = this.player.yaw;
  }
}

