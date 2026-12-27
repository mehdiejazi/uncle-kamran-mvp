import "./style.css";
import * as THREE from "three";
import { audio } from "./audio";
import { ComicPlayer } from "./comic";
import { Input } from "./input";
import {
  applyDelta,
  defaultVars,
  LOYALTY_CHOICES,
  STAGE_CHOICES,
  VAR_KEYS,
  VAR_LABELS,
  type LoyaltyChoice,
  type NarrativeVars,
  type StageChoice,
} from "./narrative";
import {
  enterFullscreenFromGesture,
  onFullscreenChange,
  syncFullscreenButton,
  toggleFullscreen,
} from "./fullscreen";
import { GraphicsPipeline } from "./graphics/pipeline";
import { preloadCharacters } from "./character";
import { NightmareGame } from "./nightmare";
import { StageGame } from "./stage";

type Screen = "title" | "comic" | "stage" | "nightmare" | "summary";

const app = document.querySelector<HTMLDivElement>("#app")!;

app.innerHTML = `
  <canvas id="gl"></canvas>
  <div id="ui"></div>
  <button class="btn mute-btn" id="mute">صدا: روشن</button>
  <button class="btn fs-btn" id="fullscreen" type="button" aria-pressed="false" aria-label="تمام‌صفحه" title="تمام‌صفحه">
    <span class="fs-icon" aria-hidden="true">⛶</span>
    <span class="fs-label">تمام‌صفحه</span>
  </button>
  <button class="btn quality-btn" id="quality" type="button">کیفیت: خودکار</button>
`;

const canvas = document.querySelector<HTMLCanvasElement>("#gl")!;
const ui = document.querySelector<HTMLDivElement>("#ui")!;
const muteBtn = document.querySelector<HTMLButtonElement>("#mute")!;
const fullscreenBtn = document.querySelector<HTMLButtonElement>("#fullscreen")!;
const qualityBtn = document.querySelector<HTMLButtonElement>("#quality")!;

const gfx = new GraphicsPipeline(canvas);
const renderer = gfx.renderer;

function viewportSize(): { w: number; h: number } {
  const vv = window.visualViewport;
  const w = Math.max(1, Math.round(canvas.clientWidth || vv?.width || window.innerWidth));
  const h = Math.max(1, Math.round(canvas.clientHeight || vv?.height || window.innerHeight));
  return { w, h };
}

const input = new Input(canvas);
let vars: NarrativeVars = defaultVars();
let screen: Screen = "title";
let comic: ComicPlayer | null = null;
let stage: StageGame | null = null;
let nightmare: NightmareGame | null = null;
let last = performance.now();
let titleScene: THREE.Scene | null = null;
let titleCam: THREE.PerspectiveCamera | null = null;
let pausedUi = false;

function varsLine(): string {
  return VAR_KEYS.map((k) => `${VAR_LABELS[k]} ${vars[k]}`).join(" · ");
}

function resize(): void {
  const { w, h } = viewportSize();
  gfx.setSize(w, h);
  stage?.resize(w, h);
  nightmare?.resize(w, h);
  titleCam && ((titleCam.aspect = w / h), titleCam.updateProjectionMatrix());
}

function scheduleResize(): void {
  resize();
  requestAnimationFrame(() => {
    resize();
    requestAnimationFrame(resize);
  });
}

window.addEventListener("resize", scheduleResize);
window.addEventListener("orientationchange", scheduleResize);
window.visualViewport?.addEventListener("resize", scheduleResize);
window.visualViewport?.addEventListener("scroll", scheduleResize);
onFullscreenChange(() => {
  syncFullscreenButton(fullscreenBtn);
  scheduleResize();
});
syncFullscreenButton(fullscreenBtn);
resize();

async function ensureAudio(): Promise<void> {
  await audio.unlock();
}

muteBtn.addEventListener("click", async () => {
  await ensureAudio();
  const muted = audio.toggleMute();
  muteBtn.textContent = muted ? "صدا: خاموش" : "صدا: روشن";
});

fullscreenBtn.addEventListener("click", () => {
  void toggleFullscreen().then(() => {
    syncFullscreenButton(fullscreenBtn);
    scheduleResize();
  });
});

qualityBtn.addEventListener("click", () => {
  gfx.cycleQuality();
  qualityBtn.textContent = gfx.qualityLabel();
  scheduleResize();
});

function showTitle(): void {
  cleanupPlay();
  screen = "title";
  audio.setMode("title");
  document.body.classList.remove("bullet-time", "playing");
  canvas.style.visibility = "visible";
  setupTitleScene();
  ui.innerHTML = `
    <section class="screen title-screen" dir="rtl">
      <p class="title-kicker">برش قابل بازی — نسخهٔ آزمایشی</p>
      <h1>عمو کامران:<br/>تهران — راه سوم</h1>
      <p class="title-sub">تهران، اواخر دههٔ ۱۳۴۰. یک پیش‌درآمد، یک طبقهٔ بازداشت، یک کابوس. پرونده امشب بسته نمی‌شود.</p>
      <div class="title-actions">
        <button class="btn primary" id="btn-start">شروع از پیش‌درآمد</button>
        <button class="btn" id="btn-comic">پیش‌درآمد: ساعت سه و هفده دقیقه</button>
        <button class="btn" id="btn-stage">فصل اول: زندانیان طبقه سوم</button>
        <button class="btn" id="btn-night">کابوس اول: دادگاه آینه‌ها</button>
      </div>
      <div class="grain"></div>
      <div class="vignette"></div>
    </section>
  `;
  const go = (fn: () => void) => {
    if (input.isTouch) enterFullscreenFromGesture();
    void (async () => {
      await ensureAudio();
      audio.playClick();
      fn();
    })();
  };
  ui.querySelector("#btn-start")?.addEventListener("click", () => void go(showComic));
  ui.querySelector("#btn-comic")?.addEventListener("click", () => void go(showComic));
  ui.querySelector("#btn-stage")?.addEventListener("click", () => void go(() => void showStage()));
  ui.querySelector("#btn-night")?.addEventListener("click", () => void go(() => void showNightmare()));
}

function setupTitleScene(): void {
  titleScene = new THREE.Scene();
  titleScene.background = new THREE.Color(0x0b0908);
  titleScene.fog = new THREE.FogExp2(0x0b0908, 0.05);
  const { w, h } = viewportSize();
  titleCam = new THREE.PerspectiveCamera(50, w / h, 0.1, 40);
  titleCam.position.set(0, 1.6, 6);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 20),
    new THREE.MeshStandardMaterial({ color: 0x1a1612, roughness: 0.9 }),
  );
  floor.rotation.x = -Math.PI / 2;
  titleScene.add(floor);
  const lamp = new THREE.PointLight(0xffb15a, 12, 16, 1.5);
  lamp.position.set(1.5, 3, 2);
  titleScene.add(lamp, new THREE.AmbientLight(0x665544, 0.3));
  const silhouette = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.35, 1.1, 4, 8),
    new THREE.MeshStandardMaterial({ color: 0x161310, roughness: 0.8 }),
  );
  silhouette.position.set(0.2, 1.05, 1.2);
  titleScene.add(silhouette);
}

function showComic(): void {
  cleanupPlay();
  screen = "comic";
  document.body.classList.remove("playing");
  canvas.style.visibility = "hidden";
  comic = new ComicPlayer(ui, () => {
    if (input.isTouch) enterFullscreenFromGesture();
    void showStage();
  });
  comic.start();
}

function hudShell(kind: "stage" | "nightmare"): void {
  const touch = input.isTouch;
  ui.innerHTML = `
    <div class="hud" dir="rtl">
      <div class="hud-top">
        <div class="objective" id="objective"></div>
        <div class="hud-side">
          <div class="vars-mini" id="vars-mini">${kind === "stage" ? varsLine() : "کابوس — بدون سلاح"}</div>
          ${
            kind === "stage"
              ? `<div class="bars">
                  <div class="bar-label">جان</div>
                  <div class="bar hp"><span id="hp" style="width:100%"></span></div>
                  <div class="bar-label">آدرنالین / زمان آهسته</div>
                  <div class="bar"><span id="adr" style="width:100%"></span></div>
                </div>`
              : ""
          }
        </div>
      </div>
      <div class="crosshair"></div>
      <div class="alert-pill" id="alert">${kind === "stage" ? "گشت" : ""}</div>
      <div class="prompt hidden" id="prompt"></div>
      <div class="lock-hint" id="lock-hint">${touch ? "برای نگاه، صفحه را بکشید" : "برای نگاه کلیک کنید — ESC توقف"}</div>
      <div class="dialogue hidden" id="dialogue"></div>
      <div class="pause hidden" id="pause">
        <h2>توقف</h2>
        <p>بازی ایستاده. برای ادامه دکمه را بزنید یا ESC.</p>
        <div class="row">
          <button class="btn primary" id="resume">ادامه</button>
          <button class="btn" id="to-title">بازگشت به عنوان</button>
        </div>
      </div>
      <div class="death hidden" id="death">
        <h2>کامران افتاد</h2>
        <p>طبقه دوباره دست نگهبان‌هاست. می‌شود از اول رفت.</p>
        <button class="btn primary" id="retry">تلاش دوباره</button>
      </div>
      ${
        touch
          ? `<div class="touch">
              <div class="look-zone"></div>
              <div class="joy"><div class="joy-knob"></div></div>
              <div class="thumb-btns">
                ${kind === "stage" ? `<button id="btn-shoot">شلیک</button><button id="btn-bullet">زمان آهسته</button><button id="btn-cover">پناه</button>` : ""}
                <button id="btn-use">تعامل</button>
              </div>
            </div>`
          : `<div class="desktop-hint">WASD حرکت · ماوس نگاه · کلیک شلیک · Shift زمان آهسته · C پناه · E تعامل</div>`
      }
      <div class="grain"></div>
      <div class="vignette" id="vig"></div>
    </div>
  `;
  input.bindTouch(ui);
  ui.querySelector("#resume")?.addEventListener("click", () => setPaused(false));
  ui.querySelector("#to-title")?.addEventListener("click", () => showTitle());
  ui.querySelector("#retry")?.addEventListener("click", () => {
    if (input.isTouch) enterFullscreenFromGesture();
    void showStage();
  });
}

function onCanvasClick(e?: MouseEvent): void {
  const target = (e?.target as HTMLElement | null) ?? null;
  if (target?.closest("button, .pause, .death, .choice-panel, .summary")) return;
  void ensureAudio();
  if ((screen === "stage" || screen === "nightmare") && !pausedUi) input.requestLock();
}

function setPaused(v: boolean): void {
  pausedUi = v;
  stage?.setPaused(v);
  nightmare?.setPaused(v);
  ui.querySelector("#pause")?.classList.toggle("hidden", !v);
  if (v) input.releaseLock();
}

async function showStage(): Promise<void> {
  await preloadCharacters();
  cleanupPlay();
  screen = "stage";
  document.body.classList.add("playing");
  canvas.style.visibility = "visible";
  audio.setMode("stage");
  hudShell("stage");
  stage = new StageGame(
    {
      objective: ui.querySelector("#objective")!,
      prompt: ui.querySelector("#prompt")!,
      alert: ui.querySelector("#alert")!,
      hp: ui.querySelector("#hp")!,
      adrenaline: ui.querySelector("#adr")!,
      vars: ui.querySelector("#vars-mini")!,
      dialogue: ui.querySelector("#dialogue")!,
      lockHint: ui.querySelector("#lock-hint")!,
    },
    {
      varsText: varsLine,
      onDeath: () => {
        input.releaseLock();
        ui.querySelector("#death")?.classList.remove("hidden");
      },
      onNightmare: (choice: StageChoice) => {
        vars = applyDelta(vars, STAGE_CHOICES[choice].delta);
        void showNightmare(choice);
      },
    },
  );
  {
    const { w, h } = viewportSize();
    stage.resize(w, h);
  }
}

async function showNightmare(fromChoice?: StageChoice): Promise<void> {
  await preloadCharacters();
  cleanupPlay();
  screen = "nightmare";
  document.body.classList.add("playing");
  canvas.style.visibility = "visible";
  audio.setMode("nightmare");
  audio.setBulletTime(false);
  document.body.classList.remove("bullet-time");
  hudShell("nightmare");
  if (fromChoice) {
    const d = ui.querySelector("#dialogue")!;
    d.classList.remove("hidden");
    d.innerHTML = `<h3>بعد از انتخاب</h3><p>${STAGE_CHOICES[fromChoice].body}</p><button class="btn primary" id="enter-nm">ورود به کابوس</button>`;
    d.querySelector("#enter-nm")?.addEventListener("click", () => d.classList.add("hidden"));
  }
  const nm = new NightmareGame(
    {
      objective: ui.querySelector("#objective")!,
      prompt: ui.querySelector("#prompt")!,
      dialogue: ui.querySelector("#dialogue")!,
      lockHint: ui.querySelector("#lock-hint")!,
    },
    {
      onComplete: (choice: LoyaltyChoice) => {
        vars = applyDelta(vars, LOYALTY_CHOICES[choice].delta);
        showSummary(choice);
      },
    },
  );
  nightmare = nm;
  {
    const { w, h } = viewportSize();
    nightmare.resize(w, h);
  }
  if (fromChoice) nightmare.setPaused(true);
  ui.querySelector("#enter-nm")?.addEventListener("click", () => nightmare?.setPaused(false));
}

function showSummary(choice: LoyaltyChoice): void {
  cleanupPlay();
  screen = "summary";
  document.body.classList.remove("playing");
  canvas.style.visibility = "hidden";
  audio.setMode("title");
  const cards = VAR_KEYS.map(
    (k) => `<div class="var-card"><span>${VAR_LABELS[k]}</span><b>${vars[k]}</b></div>`,
  ).join("");
  ui.innerHTML = `
    <section class="screen title-screen" dir="rtl">
      <div class="summary">
        <h2>پایان این برش</h2>
        <p>${LOYALTY_CHOICES[choice].body}</p>
        <p>وضع روایت بعد از این انتخاب:</p>
        <div class="var-grid">${cards}</div>
        <p>باقی پرونده برای بعد می‌ماند. امشب همین بود.</p>
        <button class="btn primary" id="replay">تکرار تجربه</button>
      </div>
      <div class="grain"></div>
      <div class="vignette"></div>
    </section>
  `;
  ui.querySelector("#replay")?.addEventListener("click", () => {
    if (input.isTouch) enterFullscreenFromGesture();
    vars = defaultVars();
    showTitle();
  });
}

function cleanupPlay(): void {
  comic?.destroy();
  comic = null;
  stage?.dispose();
  stage = null;
  nightmare?.dispose();
  nightmare = null;
  titleScene = null;
  titleCam = null;
  pausedUi = false;
  input.releaseLock();
}

function loop(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (input.pausePressed && (screen === "stage" || screen === "nightmare")) {
    const currently = stage?.isPaused() || nightmare?.isPaused() || false;
    setPaused(!currently);
    input.pausePressed = false;
  }

  if (screen === "title" && titleScene && titleCam) {
    titleCam.position.x = Math.sin(now * 0.0002) * 0.4;
    titleCam.lookAt(0.2, 1.2, 1.2);
    gfx.render(titleScene, titleCam, now);
  } else if (screen === "stage" && stage) {
    stage.update(dt, input);
    gfx.render(stage.scene, stage.camera, now);
    ui.querySelector("#vig")?.classList.toggle("bullet", document.body.classList.contains("bullet-time"));
  } else if (screen === "nightmare" && nightmare) {
    nightmare.update(dt, input);
    gfx.render(nightmare.scene, nightmare.camera, now);
  } else {
    renderer.clear();
  }
  requestAnimationFrame(loop);
}

document.addEventListener("click", onCanvasClick);
void preloadCharacters();
showTitle();
requestAnimationFrame(loop);

declare global {
  interface Window {
    __kamran?: {
      screen: () => Screen;
      vars: () => NarrativeVars;
      jump: (s: Screen) => void;
      stage: () => StageGame | null;
      nightmare: () => NightmareGame | null;
    };
  }
}

window.__kamran = {
  screen: () => screen,
  vars: () => vars,
  jump: (s) => {
    if (s === "title") showTitle();
    if (s === "comic") showComic();
    if (s === "stage") void showStage();
    if (s === "nightmare") void showNightmare();
  },
  stage: () => stage,
  nightmare: () => nightmare,
};
