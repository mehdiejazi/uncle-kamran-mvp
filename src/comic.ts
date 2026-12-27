import { audio } from "./audio";

export interface ComicPanel {
  caption: string;
  speech?: { text: string; side?: "left" | "right" };
  monologue: string;
  art: string;
  sfx?: "phone" | "paper" | "guitar" | "click";
}

function artUrl(name: string): string {
  return `${import.meta.env.BASE_URL}art/${name}`;
}

export function preloadComicArt(): void {
  for (let i = 1; i <= 5; i++) {
    const img = new Image();
    img.src = artUrl(`comic-${i}.jpg`);
  }
}

export const COMIC_PANELS: ComicPanel[] = [
  {
    caption: "تهران — اواخر دههٔ ۱۳۴۰ — ساعت ۳:۱۷",
    monologue: "ساعت سه و هفده دقیقه. بارون بند نمیاد و این پرونده هم تموم نمی‌شه.",
    art: artUrl("comic-1.jpg"),
    sfx: "click",
  },
  {
    caption: "دفتر امنیت — خط داخلی",
    speech: {
      text: "سرگرد فرهمند: شریفی. پرونده‌های طبقهٔ سوم تا صبح روی میز من باشد.",
      side: "right",
    },
    monologue: "فرهمند هیچ‌وقت بلند حرف نمی‌زند. لازم هم نیست.",
    art: artUrl("comic-2.jpg"),
    sfx: "phone",
  },
  {
    caption: "بایگانی — طبقهٔ سوم",
    monologue: "حاشیهٔ پرونده کوتاه است: خوانده، حرف زده، جمع شده. پای امضا جای خالی مانده.",
    art: artUrl("comic-3.jpg"),
    sfx: "paper",
  },
  {
    caption: "راهرو طبقهٔ سوم",
    speech: {
      text: "نگهبان: ۳-ب هنوز بازجویی نشده. دستور از بالاست.",
      side: "left",
    },
    monologue: "اسمش را در پرونده خوانده‌ام. پشت یکی از این درها نشسته.",
    art: artUrl("comic-4.jpg"),
    sfx: "click",
  },
  {
    caption: "پیش از ورود به ۳-ب",
    monologue: "گزارش را می‌شود بست. آدم پشت در را نه.",
    art: artUrl("comic-5.jpg"),
    sfx: "guitar",
  },
];

export class ComicPlayer {
  private index = 0;
  private root: HTMLElement;
  private onDone: () => void;
  private keyHandler: (e: KeyboardEvent) => void;

  constructor(root: HTMLElement, onDone: () => void) {
    this.root = root;
    this.onDone = onDone;
    this.keyHandler = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "Enter" || e.code === "ArrowLeft") {
        e.preventDefault();
        this.advance();
      } else if (e.code === "ArrowRight" || e.code === "Backspace") {
        e.preventDefault();
        this.retreat();
      }
    };
  }

  start(): void {
    this.index = 0;
    preloadComicArt();
    this.render();
    window.addEventListener("keydown", this.keyHandler);
    audio.setMode("comic");
  }

  destroy(): void {
    window.removeEventListener("keydown", this.keyHandler);
    this.root.innerHTML = "";
  }

  private advance(): void {
    if (this.index >= COMIC_PANELS.length - 1) return;
    this.index += 1;
    this.render();
  }

  private retreat(): void {
    if (this.index <= 0) return;
    this.index -= 1;
    this.render();
  }

  private render(): void {
    const panel = COMIC_PANELS[this.index]!;
    if (panel.sfx === "phone") audio.playPhone();
    else if (panel.sfx === "paper") audio.playPaper();
    else if (panel.sfx === "guitar") audio.playGuitarChord();
    else audio.playClick();

    const last = this.index === COMIC_PANELS.length - 1;
    this.root.innerHTML = `
      <section class="screen comic-screen" dir="rtl">
        <div class="comic-stage">
          <div class="comic-panel" id="comic-hit">
            <img class="comic-art" src="${panel.art}" alt="" />
            <div class="caption">${panel.caption}</div>
            ${
              panel.speech
                ? `<div class="speech ${panel.speech.side === "right" ? "right" : ""} ${this.index === 1 ? "speech-low" : ""}">${panel.speech.text}</div>`
                : ""
            }
            <div class="monologue">${panel.monologue}</div>
          </div>
        </div>
        <div class="comic-footer">
          <div class="comic-hint">پنل ${this.index + 1} از ${COMIC_PANELS.length} — کلیک، لمس یا فاصله</div>
          <div class="row">
            ${this.index > 0 ? `<button class="btn" id="prev-panel">پنل قبل</button>` : ""}
            ${
              last
                ? `<button class="btn primary" id="start-stage">شروع مرحله اول</button>`
                : `<button class="btn" id="next-panel">پنل بعد</button>`
            }
          </div>
        </div>
        <div class="grain"></div>
        <div class="vignette"></div>
      </section>
    `;

    const hit = this.root.querySelector("#comic-hit");
    hit?.addEventListener("click", () => {
      if (!last) this.advance();
    });
    this.root.querySelector("#prev-panel")?.addEventListener("click", (e) => {
      e.stopPropagation();
      this.retreat();
    });
    this.root.querySelector("#next-panel")?.addEventListener("click", () => this.advance());
    this.root.querySelector("#start-stage")?.addEventListener("click", () => this.onDone());
  }
}
