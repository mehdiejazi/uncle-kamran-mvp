import * as THREE from "three";
import { audio } from "./audio";
import { animateActor, createActor, type ActorRig } from "./character";
import { placeShoulderCamera } from "./camera";
import type { Input } from "./input";
import { labelTexture } from "./textures";
import { noirMaterials } from "./graphics/materials";
import { dressNightmare } from "./graphics/props";
import type { LoyaltyChoice } from "./narrative";

export interface NightmareHud {
  objective: HTMLElement;
  prompt: HTMLElement;
  dialogue: HTMLElement;
  lockHint: HTMLElement;
}

export interface NightmareCallbacks {
  onComplete: (choice: LoyaltyChoice) => void;
}

interface Mirror {
  id: number;
  x: number;
  z: number;
  mesh: THREE.Mesh;
  crack: THREE.LineSegments;
  used: boolean;
  current: string;
  accusation: string;
  light: THREE.PointLight;
}

const MIRROR_DATA = [
  {
    current: "سلطنت‌طلبان",
    accusation: "قسم خوردی. اسمش را نگفتی.",
  },
  {
    current: "چپ‌گرایان",
    accusation: "دانشجو را دیدی. یونیفرم ماند.",
  },
  {
    current: "اسلام‌گرایان",
    accusation: "وجدان گفتی. سجده نکردی.",
  },
  {
    current: "جمهوری‌خواهان",
    accusation: "از قانون گفتی. از نهاد رفتی.",
  },
];

function clamp(n: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, n));
}

export class NightmareGame {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(60, 1, 0.08, 120);
  private player = { x: 0, z: 2.2, yaw: Math.PI };
  private camYaw = Math.PI;
  private camPitch = 0.16;
  private rig: ActorRig;
  private walkT = 0;
  private time = 0;
  private mirrors: Mirror[] = [];
  private judge: THREE.Mesh;
  private judgeLight: THREE.PointLight;
  private clocks: THREE.Group[] = [];
  private flags: THREE.Mesh[] = [];
  private debris: THREE.Points;
  private shards: THREE.Mesh[] = [];
  private usedCount = 0;
  private judgeReady = false;
  private asked = false;
  private done = false;
  private paused = false;
  private hud: NightmareHud;
  private cb: NightmareCallbacks;
  private speaking = false;

  constructor(hud: NightmareHud, cb: NightmareCallbacks) {
    this.hud = hud;
    this.cb = cb;
    this.scene.background = new THREE.Color(0x120814);
    this.scene.fog = new THREE.FogExp2(0x1a1020, 0.028);

    const floor = new THREE.Mesh(new THREE.CircleGeometry(16, 48), noirMaterials().marble);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);
    dressNightmare(this.scene);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(16.1, 0.08, 8, 48),
      new THREE.MeshStandardMaterial({ color: 0x6a5a40, metalness: 0.4, roughness: 0.5 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.04;
    this.scene.add(ring);

    this.scene.add(new THREE.AmbientLight(0x4a3048, 0.2));
    this.scene.add(new THREE.HemisphereLight(0x6a78b0, 0x3a1820, 0.4));
    const moon = new THREE.DirectionalLight(0xd0d8e4, 0.7);
    moon.position.set(6, 14, 4);
    moon.castShadow = true;
    moon.shadow.mapSize.set(1024, 1024);
    moon.shadow.bias = -0.0003;
    this.scene.add(moon);
    const rim = new THREE.DirectionalLight(0xc45a6a, 0.45);
    rim.position.set(-6, 5, -4);
    this.scene.add(rim);

    // benches
    for (let row = 0; row < 3; row++) {
      for (const side of [-1, 1]) {
        const bench = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.38, 0.55), noirMaterials().wood);
        bench.castShadow = true;
        bench.receiveShadow = true;
        bench.position.set(side * 6.2, 0.28, 2.4 + row * 1.5);
        this.scene.add(bench);
      }
    }

    const dock = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3, 1.4, 0.18, 20),
      new THREE.MeshStandardMaterial({ color: 0x3a3028, roughness: 0.7 }),
    );
    dock.position.set(0, 0.09, 3.4);
    this.scene.add(dock);

    const podium = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 1.1, 1.1),
      new THREE.MeshStandardMaterial({ color: 0x241c18, roughness: 0.8 }),
    );
    podium.position.set(0, 0.55, -6.4);
    this.scene.add(podium);

    this.judge = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 2.2),
      new THREE.MeshStandardMaterial({
        color: 0x8899aa,
        metalness: 0.9,
        roughness: 0.12,
        emissive: 0x000000,
        map: labelTexture("قاضی", "#d8dee6", "#1a222c"),
      }),
    );
    this.judge.position.set(0, 2.3, -5.8);
    this.scene.add(this.judge);
    this.judgeLight = new THREE.PointLight(0xdde6f0, 0, 8, 1.6);
    this.judgeLight.position.set(0, 2.6, -5.2);
    this.scene.add(this.judgeLight);

    const positions: [number, number][] = [
      [0, -2.4],
      [5.2, 1.4],
      [0, 8.4],
      [-5.2, 1.4],
    ];
    MIRROR_DATA.forEach((data, i) => {
      const [x, z] = positions[i]!;
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.5, 2.4),
      new THREE.MeshPhysicalMaterial({
        color: 0xa8b6c4,
        metalness: 0.95,
        roughness: 0.06,
        clearcoat: 0.7,
        emissive: 0x334466,
        emissiveIntensity: 0.45,
        map: labelTexture(data.current, "#e8eef4", "#1b2430"),
      }),
      );
      mesh.position.set(x, 1.5, z);
      mesh.lookAt(0, 1.5, 1.6);
      const crackGeo = new THREE.BufferGeometry();
      const pts: number[] = [];
      for (let k = 0; k < 8; k++) {
        pts.push((Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 2, 0.03);
        pts.push((Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 2, 0.03);
      }
      crackGeo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
      const crack = new THREE.LineSegments(
        crackGeo,
        new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }),
      );
      mesh.add(crack);
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(1.7, 2.6, 0.08),
        noirMaterials().brass,
      );
      frame.position.copy(mesh.position);
      frame.quaternion.copy(mesh.quaternion);
      frame.translateZ(-0.05);
      this.scene.add(frame);
      const light = new THREE.PointLight(0x9ec0d8, 4.2, 8, 1.6);
      light.position.set(x, 2.2, z);
      this.scene.add(mesh, light);
      this.mirrors.push({
        id: i,
        x,
        z,
        mesh,
        crack,
        used: false,
        current: data.current,
        accusation: data.accusation,
        light,
      });
    });

    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group();
      const face = new THREE.Mesh(
        new THREE.CircleGeometry(0.7, 24),
        new THREE.MeshStandardMaterial({ color: 0xd8c7a4, roughness: 0.6 }),
      );
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.72, 0.05, 8, 24),
        new THREE.MeshStandardMaterial({ color: 0x8a7040, metalness: 0.5 }),
      );
      const handA = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.42, 0.04),
        new THREE.MeshBasicMaterial({ color: 0x1a120c }),
      );
      handA.position.y = 0.16;
      handA.name = "handA";
      const handB = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.3, 0.04),
        new THREE.MeshBasicMaterial({ color: 0x5a2018 }),
      );
      handB.position.y = 0.1;
      handB.name = "handB";
      g.add(face, rim, handA, handB);
      g.position.set(-8 + i * 4, 5.2 + (i % 2) * 0.8, -10 + (i % 3));
      this.scene.add(g);
      this.clocks.push(g);
    }

    for (let i = 0; i < 4; i++) {
      const flag = new THREE.Mesh(
        new THREE.PlaneGeometry(1.4, 0.9),
        new THREE.MeshStandardMaterial({
          color: [0x6b1d1d, 0x1d3a6b, 0x1d6b3a, 0x6b5a1d][i],
          side: THREE.DoubleSide,
          roughness: 0.8,
        }),
      );
      flag.position.set(-6 + i * 4, 3.6, -12);
      this.scene.add(flag);
      this.flags.push(flag);
    }

    const debrisCount = 220;
    const dpos = new Float32Array(debrisCount * 3);
    for (let i = 0; i < debrisCount; i++) {
      dpos[i * 3] = (Math.random() - 0.5) * 28;
      dpos[i * 3 + 1] = Math.random() * 8;
      dpos[i * 3 + 2] = (Math.random() - 0.5) * 28;
    }
    const dgeo = new THREE.BufferGeometry();
    dgeo.setAttribute("position", new THREE.BufferAttribute(dpos, 3));
    this.debris = new THREE.Points(
      dgeo,
      new THREE.PointsMaterial({ color: 0xc8d0d8, size: 0.05, transparent: true, opacity: 0.55 }),
    );
    this.scene.add(this.debris);

    this.rig = createActor("kamran");
    this.scene.add(this.rig.root);
    this.hud.objective.textContent = "چهار آینه. هر کدام یک تکه از امشب.";
    this.sync();
    this.camera.position.set(0, 1.85, 5.6);
    this.camera.lookAt(0, 1.3, -1);
  }

  resize(w: number, h: number): void {
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  debugTeleport(x: number, z: number): void {
    this.player.x = x;
    this.player.z = z;
    this.sync();
  }

  debugState(): { used: number; judgeReady: boolean; asked: boolean } {
    return { used: this.usedCount, judgeReady: this.judgeReady, asked: this.asked };
  }

  setPaused(v: boolean): void {
    this.paused = v;
  }

  isPaused(): boolean {
    return this.paused;
  }

  update(dt: number, input: Input): void {
    if (this.done) {
      input.endFrame();
      return;
    }
    const dialogueOpen = !this.hud.dialogue.classList.contains("hidden");
    if (dialogueOpen) {
      input.releaseLock();
      this.activateDialogueChoice(input);
    }
    if (this.paused || dialogueOpen) {
      this.updateCamera();
      this.hud.lockHint.classList.add("hidden");
      input.endFrame();
      return;
    }

    this.time += dt;
    this.camYaw -= input.mouseDX * 0.0024;
    this.camPitch = clamp(this.camPitch + input.mouseDY * 0.002, -0.1, 0.5);

    if (!this.speaking) {
      const axis = input.axis();
      const moving = Math.hypot(axis.x, axis.y) > 0.08;
      if (moving) {
        const sin = Math.sin(this.camYaw);
        const cos = Math.cos(this.camYaw);
        const moveX = -axis.x * cos + axis.y * sin;
        const moveZ = axis.x * sin + axis.y * cos;
        this.player.x += moveX * 3.1 * dt;
        this.player.z += moveZ * 3.1 * dt;
        this.player.yaw = Math.atan2(moveX, moveZ);
        this.walkT += dt * 8;
      } else this.walkT += dt * 2;
      const r = Math.hypot(this.player.x, this.player.z);
      if (r > 14.6) {
        this.player.x *= 14.6 / r;
        this.player.z *= 14.6 / r;
      }
      if (input.interactPressed) this.tryInteract();
      animateActor(this.rig, this.walkT, moving, false, false, moving ? 1 : 0.6);
    }

    this.updateWorld(dt);
    this.updateCamera();
    this.sync();
    this.updatePrompt();
    this.hud.lockHint.classList.toggle("hidden", input.pointerLocked || input.isTouch || this.paused);
    input.endFrame();
  }

  dispose(): void {
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
    });
  }

  private tryInteract(): void {
    if (this.speaking) return;
    for (const m of this.mirrors) {
      if (m.used) continue;
      if (Math.hypot(this.player.x - m.x, this.player.z - m.z) < 2.1) {
        this.speakMirror(m);
        return;
      }
    }
    if (this.judgeReady && !this.asked && Math.hypot(this.player.x - 0, this.player.z + 5.8) < 2.3) {
      this.askLoyalty();
    }
  }

  private activateDialogueChoice(input: Input): void {
    if (input.choicePressed == null) return;
    const buttons = this.hud.dialogue.querySelectorAll("button");
    const btn = buttons[input.choicePressed] as HTMLButtonElement | undefined;
    btn?.click();
  }

  private speakMirror(m: Mirror): void {
    this.speaking = true;
    m.used = true;
    this.usedCount += 1;
    audio.playMirror();
    (m.crack.material as THREE.LineBasicMaterial).opacity = 0.9;
    (m.mesh.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.9;
    m.light.intensity = 5;
    this.camYaw = Math.atan2(m.x - this.player.x, m.z - this.player.z);
    if (document.pointerLockElement) document.exitPointerLock();
    this.hud.dialogue.classList.remove("hidden");
    this.hud.dialogue.innerHTML = `
      <h3>${m.current}</h3>
      <p>${m.accusation}</p>
      <button class="btn primary" id="nm-next">ادامه</button>
    `;
    this.hud.dialogue.querySelector("#nm-next")?.addEventListener("click", () => {
      this.hud.dialogue.classList.add("hidden");
      this.speaking = false;
      if (this.usedCount >= 4) {
        this.judgeReady = true;
        this.judgeLight.intensity = 6;
        (this.judge.material as THREE.MeshStandardMaterial).emissive = new THREE.Color(0x445566);
        (this.judge.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.8;
        this.hud.objective.textContent = "آینهٔ قاضی روشن است.";
      } else {
        this.hud.objective.textContent = `آینه‌های دیده‌شده: ${this.usedCount} از ۴`;
      }
    });
  }

  private askLoyalty(): void {
    this.asked = true;
    this.speaking = true;
    audio.playGuitarChord();
    if (document.pointerLockElement) document.exitPointerLock();
    this.hud.dialogue.classList.remove("hidden");
    this.hud.dialogue.innerHTML = `
      <h3>قاضی خودِ شماست</h3>
      <p>در آینه صورت کامران شریفی است. پرسش کوتاه است: به چه وفادارید؟</p>
      <div class="row">
        <button class="btn" data-loy="unnamedPeople">به مردمی که هنوز اسم ندارند</button>
        <button class="btn" data-loy="unwrittenLaw">به قانونی که هنوز نوشته نشده</button>
        <button class="btn" data-loy="refusingLie">به سکوتی که نمی‌گذارد دروغ بلند شود</button>
      </div>
    `;
    this.hud.dialogue.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        const choice = (btn as HTMLButtonElement).dataset.loy as LoyaltyChoice;
        this.shatter(choice);
      });
    });
  }

  private shatter(choice: LoyaltyChoice): void {
    audio.playShatter();
    this.hud.dialogue.innerHTML = `
      <h3>آینه‌ها می‌شکنند</h3>
      <p>تکه‌ها چیزی نشان می‌دهند. هیچ‌کدام کامل نیست. پرونده هنوز باز است.</p>
      <button class="btn primary" id="nm-end">دیدن سرانجام این برش</button>
    `;
    for (const m of this.mirrors) {
      m.mesh.visible = false;
      for (let i = 0; i < 7; i++) {
        const shard = new THREE.Mesh(
          new THREE.TetrahedronGeometry(0.12 + Math.random() * 0.1),
          new THREE.MeshStandardMaterial({ color: 0xc5d2de, metalness: 0.8, roughness: 0.2 }),
        );
        shard.position.set(m.x, 1.4, m.z);
        shard.userData.v = new THREE.Vector3((Math.random() - 0.5) * 3, 1 + Math.random() * 2, (Math.random() - 0.5) * 3);
        this.scene.add(shard);
        this.shards.push(shard);
      }
    }
    this.judge.visible = false;
    this.hud.dialogue.querySelector("#nm-end")?.addEventListener("click", () => {
      this.done = true;
      this.hud.dialogue.classList.add("hidden");
      this.cb.onComplete(choice);
    });
  }

  private updateWorld(dt: number): void {
    for (let i = 0; i < this.clocks.length; i++) {
      const g = this.clocks[i]!;
      g.position.y += Math.sin(this.time * 0.7 + i) * 0.002;
      const a = g.getObjectByName("handA");
      const b = g.getObjectByName("handB");
      if (a) a.rotation.z += dt * (i % 2 === 0 ? 1.4 : -1.1);
      if (b) b.rotation.z += dt * (i % 2 === 0 ? -0.8 : 0.9);
    }
    for (let i = 0; i < this.flags.length; i++) {
      this.flags[i]!.rotation.y = Math.sin(this.time * 0.8 + i) * 0.5;
      this.flags[i]!.rotation.z = Math.sin(this.time * 1.3 + i) * 0.08;
    }
    const attr = this.debris.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < attr.count; i++) {
      attr.setY(i, attr.getY(i) + Math.sin(this.time + i) * 0.004);
    }
    attr.needsUpdate = true;
    for (const s of this.shards) {
      const v = s.userData.v as THREE.Vector3;
      s.position.addScaledVector(v, dt);
      v.y -= dt * 1.4;
      s.rotation.x += dt * 2;
    }
  }

  private updatePrompt(): void {
    if (this.speaking) {
      this.hud.prompt.classList.add("hidden");
      return;
    }
    let text = "";
    for (const m of this.mirrors) {
      if (!m.used && Math.hypot(this.player.x - m.x, this.player.z - m.z) < 2.1) {
        text = `E / تعامل — آینهٔ ${m.current}`;
        break;
      }
    }
    if (!text && this.judgeReady && !this.asked && Math.hypot(this.player.x, this.player.z + 5.8) < 2.3) {
      text = "E / تعامل — آینهٔ قاضی";
    }
    this.hud.prompt.textContent = text;
    this.hud.prompt.classList.toggle("hidden", !text);
  }

  private updateCamera(): void {
    placeShoulderCamera(
      this.camera,
      this.player.x,
      this.player.z,
      this.camYaw,
      this.camPitch,
      false,
      false,
      [],
      5.2,
      0.2,
    );
    const r = Math.hypot(this.camera.position.x, this.camera.position.z);
    if (r > 14.8) {
      this.camera.position.x *= 14.8 / r;
      this.camera.position.z *= 14.8 / r;
    }
  }

  private sync(): void {
    this.rig.root.position.set(this.player.x, 0, this.player.z);
    this.rig.root.rotation.y = this.player.yaw;
  }
}
