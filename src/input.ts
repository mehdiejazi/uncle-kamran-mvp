export class Input {
  readonly keys = new Set<string>();
  mouseDX = 0;
  mouseDY = 0;
  shootHeld = false;
  shootPressed = false;
  bulletPressed = false;
  coverPressed = false;
  interactPressed = false;
  pausePressed = false;
  choicePressed: number | null = null;
  pointerLocked = false;
  lookTouchId: number | null = null;
  lookLastX = 0;
  lookLastY = 0;
  joyTouchId: number | null = null;
  joyX = 0;
  joyY = 0;
  isTouch = false;
  private canvas: HTMLCanvasElement;
  private joyEl: HTMLElement | null = null;
  private knobEl: HTMLElement | null = null;
  private lookDrag = false;
  private lookButton = -1;
  private lookLastMouseX = 0;
  private lookLastMouseY = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.isTouch =
      window.matchMedia("(pointer: coarse)").matches &&
      !window.matchMedia("(pointer: fine)").matches;

    window.addEventListener("keydown", (e) => this.onKey(e, true));
    window.addEventListener("keyup", (e) => this.onKey(e, false));
    window.addEventListener("mousemove", (e) => this.onMouseMove(e));
    window.addEventListener("mousedown", (e) => this.onMouseDown(e));
    window.addEventListener("mouseup", (e) => this.onMouseUp(e));
    window.addEventListener("contextmenu", (e) => {
      e.preventDefault();
    });
    document.addEventListener("pointerlockchange", () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
    });
  }

  private touchBound = false;

  bindTouch(_root: HTMLElement): void {
    this.joyEl = document.querySelector(".joy");
    this.knobEl = document.querySelector(".joy-knob");
    if (this.touchBound) return;
    this.touchBound = true;

    document.addEventListener("pointerdown", (ev) => {
      const t = ev.target as HTMLElement | null;
      if (!t) return;
      if (t.closest("#btn-shoot")) {
        ev.preventDefault();
        this.shootPressed = true;
        this.shootHeld = true;
      } else if (t.closest("#btn-bullet")) {
        ev.preventDefault();
        this.bulletPressed = true;
      } else if (t.closest("#btn-cover")) {
        ev.preventDefault();
        this.coverPressed = true;
      } else if (t.closest("#btn-use")) {
        ev.preventDefault();
        this.interactPressed = true;
      } else if (t.closest(".joy")) {
        this.onJoy(ev, true);
      } else if (t.closest(".look-zone")) {
        this.lookTouchId = ev.pointerId;
        this.lookLastX = ev.clientX;
        this.lookLastY = ev.clientY;
      }
    });
    window.addEventListener("pointermove", (e) => this.onPointerMove(e));
    window.addEventListener("pointerup", (e) => {
      this.onPointerUp(e);
      const t = e.target as HTMLElement | null;
      if (t?.closest("#btn-shoot")) this.shootHeld = false;
    });
    window.addEventListener("pointercancel", (e) => {
      this.onPointerUp(e);
      this.shootHeld = false;
    });
  }

  requestLock(): void {
    if (this.pointerLocked) return;
    void this.canvas.requestPointerLock();
  }

  releaseLock(): void {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  endFrame(): void {
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.shootPressed = false;
    this.bulletPressed = false;
    this.coverPressed = false;
    this.interactPressed = false;
    this.pausePressed = false;
    this.choicePressed = null;
  }

  axis(): { x: number; y: number } {
    let x = this.joyX;
    let y = this.joyY;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) x -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) x += 1;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) y += 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) y -= 1;
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  private onKey(e: KeyboardEvent, down: boolean): void {
    if (down) this.keys.add(e.code);
    else this.keys.delete(e.code);
    if (!down) return;
    if (e.code === "ShiftLeft" || e.code === "ShiftRight") this.bulletPressed = true;
    if (e.code === "KeyC") this.coverPressed = true;
    if (e.code === "KeyE") this.interactPressed = true;
    if (e.code === "Escape") this.pausePressed = true;
    if (e.code === "Digit1" || e.code === "Numpad1") this.choicePressed = 0;
    if (e.code === "Digit2" || e.code === "Numpad2") this.choicePressed = 1;
    if (e.code === "Digit3" || e.code === "Numpad3") this.choicePressed = 2;
  }

  dialogueOpen(): boolean {
    const dialogue = document.querySelector("#dialogue");
    return !!dialogue && !dialogue.classList.contains("hidden");
  }

  private onMouseMove(e: MouseEvent): void {
    if (this.dialogueOpen()) return;
    if (this.pointerLocked) {
      this.mouseDX += e.movementX;
      this.mouseDY += e.movementY;
      return;
    }
    if (!this.lookDrag) return;
    const dx = e.movementX || e.clientX - this.lookLastMouseX;
    const dy = e.movementY || e.clientY - this.lookLastMouseY;
    this.mouseDX += dx;
    this.mouseDY += dy;
    this.lookLastMouseX = e.clientX;
    this.lookLastMouseY = e.clientY;
  }

  private onMouseDown(e: MouseEvent): void {
    if (e.button === 0) {
      this.shootHeld = true;
      this.shootPressed = true;
    }
    if (e.button === 2) this.bulletPressed = true;
    const target = e.target as HTMLElement | null;
    const overUiButton = !!target?.closest("button, .pause, .death, .choice-panel, .summary");
    if (!this.pointerLocked && (e.button === 0 || e.button === 2) && !overUiButton) {
      this.lookDrag = true;
      this.lookButton = e.button;
      this.lookLastMouseX = e.clientX;
      this.lookLastMouseY = e.clientY;
    }
  }

  private onMouseUp(e: MouseEvent): void {
    if (e.button === 0) this.shootHeld = false;
    if (e.button === this.lookButton) {
      this.lookDrag = false;
      this.lookButton = -1;
    }
  }

  private onJoy(e: PointerEvent, start: boolean): void {
    if (!start || !this.joyEl) return;
    this.joyTouchId = e.pointerId;
    this.joyEl.setPointerCapture(e.pointerId);
    this.updateJoy(e);
  }

  private onPointerMove(e: PointerEvent): void {
    if (e.pointerId === this.joyTouchId) this.updateJoy(e);
    if (e.pointerId === this.lookTouchId) {
      this.mouseDX += e.clientX - this.lookLastX;
      this.mouseDY += e.clientY - this.lookLastY;
      this.lookLastX = e.clientX;
      this.lookLastY = e.clientY;
    }
  }

  private onPointerUp(e: PointerEvent): void {
    if (e.pointerId === this.joyTouchId) {
      this.joyTouchId = null;
      this.joyX = 0;
      this.joyY = 0;
      if (this.knobEl) {
        this.knobEl.style.left = "35px";
        this.knobEl.style.top = "35px";
      }
    }
    if (e.pointerId === this.lookTouchId) this.lookTouchId = null;
  }

  private updateJoy(e: PointerEvent): void {
    if (!this.joyEl || !this.knobEl) return;
    const r = this.joyEl.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const max = 40;
    const len = Math.hypot(dx, dy);
    if (len > max) {
      dx = (dx / len) * max;
      dy = (dy / len) * max;
    }
    this.joyX = dx / max;
    this.joyY = -dy / max;
    this.knobEl.style.left = `${35 + dx}px`;
    this.knobEl.style.top = `${35 + dy}px`;
  }
}
