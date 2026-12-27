import { audio } from "./audio";

export interface ComicPanel {
  caption: string;
  speech?: { text: string; side?: "left" | "right" };
  monologue: string;
  art: string;
  sfx?: "phone" | "paper" | "guitar" | "click";
}

const amber = "#e0a14a";
const paper = "#efe4cf";

function rainLines(): string {
  let s = "";
  for (let i = 0; i < 46; i++) {
    const x = 16 + ((i * 37) % 770);
    const y = 8 + ((i * 53) % 500);
    s += `<line x1="${x}" y1="${y}" x2="${x - 10}" y2="${y + 34}" stroke="#9bb0c4" stroke-opacity="0.38" stroke-width="1.2"/>`;
  }
  return s;
}

function noirFrame(): string {
  return `<rect x="10" y="10" width="780" height="500" fill="none" stroke="#0a0908" stroke-width="16"/>
    <rect x="22" y="22" width="756" height="476" fill="none" stroke="#c9a15a" stroke-width="2"/>`;
}

function blindShadows(): string {
  let s = "";
  for (let y = 40; y < 500; y += 18) {
    s += `<rect x="24" y="${y}" width="752" height="7" fill="#000" opacity="0.16"/>`;
  }
  return s;
}

function panelArt(kind: number): string {
  const common = `viewBox="0 0 800 520" xmlns="http://www.w3.org/2000/svg"`;
  if (kind === 0) {
    return `<svg ${common}>
      <defs>
        <linearGradient id="night" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#1a2430"/>
          <stop offset="1" stop-color="#0c0a09"/>
        </linearGradient>
        <linearGradient id="lamp" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#e0a14a" stop-opacity="0.55"/>
          <stop offset="1" stop-color="#e0a14a" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <rect width="800" height="520" fill="url(#night)"/>
      <rect x="48" y="36" width="340" height="280" fill="#15202a" stroke="${amber}" stroke-width="5"/>
      <rect x="64" y="52" width="308" height="248" fill="#243848"/>
      <rect x="64" y="52" width="308" height="248" fill="url(#lamp)"/>
      ${rainLines()}
      <rect x="200" y="52" width="8" height="248" fill="#0c1218" opacity="0.55"/>
      <rect x="64" y="160" width="308" height="8" fill="#0c1218" opacity="0.55"/>
      <circle cx="620" cy="118" r="58" fill="#14100c" stroke="${amber}" stroke-width="6"/>
      <circle cx="620" cy="118" r="4" fill="${paper}"/>
      <line x1="620" y1="118" x2="620" y2="78" stroke="${paper}" stroke-width="4"/>
      <line x1="620" y1="118" x2="652" y2="132" stroke="${paper}" stroke-width="3"/>
      <text x="620" y="200" text-anchor="middle" fill="${amber}" font-size="30" font-family="Vazirmatn, sans-serif">۳:۱۷</text>
      <rect x="430" y="292" width="300" height="168" fill="#241c16" stroke="#4a3828" stroke-width="3"/>
      <rect x="458" y="322" width="110" height="16" fill="${amber}" opacity="0.75"/>
      <rect x="458" y="352" width="180" height="8" fill="#6a5644"/>
      <rect x="458" y="372" width="150" height="8" fill="#6a5644"/>
      <ellipse cx="230" cy="455" rx="78" ry="16" fill="#000" opacity="0.5"/>
      <path d="M168 455c8-118 116-118 124 0z" fill="#2a221c"/>
      <rect x="196" y="300" width="70" height="18" rx="4" fill="#1a1410"/>
      <circle cx="231" cy="292" r="30" fill="#c4a07a"/>
      <path d="M201 286c8-28 52-28 60 0" fill="#1a1410"/>
      <rect x="188" y="332" width="86" height="110" fill="#3a2e26"/>
      <rect x="176" y="338" width="22" height="78" fill="#2f261f"/>
      <rect x="264" y="338" width="22" height="78" fill="#2f261f"/>
      <circle cx="220" cy="292" r="8" fill="none" stroke="#d8e2e8" stroke-width="2"/>
      <circle cx="242" cy="292" r="8" fill="none" stroke="#d8e2e8" stroke-width="2"/>
      ${blindShadows()}
      ${noirFrame()}
    </svg>`;
  }
  if (kind === 1) {
    return `<svg ${common}>
      <rect width="800" height="520" fill="#100d0b"/>
      <rect x="0" y="0" width="800" height="520" fill="#16110e"/>
      <ellipse cx="400" cy="120" rx="220" ry="70" fill="#e0a14a" opacity="0.08"/>
      <rect x="0" y="368" width="800" height="152" fill="#1b1511"/>
      <rect x="230" y="200" width="340" height="190" rx="14" fill="#2c221b" stroke="${amber}" stroke-width="4"/>
      <circle cx="400" cy="298" r="62" fill="#14100c" stroke="${paper}" stroke-width="6"/>
      <circle cx="400" cy="298" r="12" fill="${amber}"/>
      <g stroke="${paper}" stroke-width="3">
        <line x1="400" y1="250" x2="400" y2="262"/>
        <line x1="400" y1="334" x2="400" y2="346"/>
        <line x1="352" y1="298" x2="364" y2="298"/>
        <line x1="436" y1="298" x2="448" y2="298"/>
      </g>
      <rect x="312" y="176" width="176" height="30" rx="12" fill="#3a2d24" stroke="#6d5a48"/>
      <path d="M230 250c-48 12-58 78-8 98" fill="none" stroke="#8a7058" stroke-width="9"/>
      <path d="M570 250c48 12 58 78 8 98" fill="none" stroke="#8a7058" stroke-width="9"/>
      <path d="M250 168c-30-40 10-70 40-40" fill="none" stroke="${amber}" stroke-width="3" opacity="0.7"/>
      <path d="M550 168c30-40-10-70-40-40" fill="none" stroke="${amber}" stroke-width="3" opacity="0.7"/>
      <text x="400" y="140" text-anchor="middle" fill="${amber}" font-size="28" font-family="Vazirmatn">خط داخلی</text>
      ${rainLines()}
      ${blindShadows()}
      ${noirFrame()}
    </svg>`;
  }
  if (kind === 2) {
    return `<svg ${common}>
      <rect width="800" height="520" fill="#120f0c"/>
      <rect x="40" y="40" width="720" height="400" fill="#1d1713" stroke="#3b2d23" stroke-width="4"/>
      <rect x="90" y="90" width="200" height="270" fill="#efe4cf" transform="rotate(-4 190 225)"/>
      <rect x="300" y="100" width="200" height="270" fill="#e6d7bb"/>
      <rect x="520" y="86" width="190" height="280" fill="#dcc9a8" transform="rotate(3 615 226)"/>
      <text x="190" y="150" text-anchor="middle" fill="#1a120c" font-size="20" font-family="Vazirmatn">پرونده ۳-ب</text>
      <text x="400" y="160" text-anchor="middle" fill="#1a120c" font-size="20" font-family="Vazirmatn">دانشجو</text>
      <text x="615" y="150" text-anchor="middle" fill="#1a120c" font-size="18" font-family="Vazirmatn">طبقه سوم</text>
      <line x1="120" y1="190" x2="250" y2="186" stroke="#8a7358"/>
      <line x1="120" y1="220" x2="240" y2="216" stroke="#8a7358"/>
      <line x1="120" y1="250" x2="230" y2="246" stroke="#8a7358"/>
      <line x1="330" y1="200" x2="470" y2="200" stroke="#8a7358"/>
      <line x1="330" y1="230" x2="460" y2="230" stroke="#8a7358"/>
      <circle cx="430" cy="300" r="28" fill="none" stroke="#8d2b24" stroke-width="3"/>
      <text x="430" y="306" text-anchor="middle" fill="#8d2b24" font-size="14" font-family="Vazirmatn">محرمانه</text>
      <rect x="0" y="430" width="800" height="90" fill="#0c0a09"/>
      <ellipse cx="400" cy="455" rx="90" ry="14" fill="#000" opacity="0.4"/>
      ${blindShadows()}
      ${noirFrame()}
    </svg>`;
  }
  if (kind === 3) {
    return `<svg ${common}>
      <rect width="800" height="520" fill="#10161a"/>
      <polygon points="0,80 800,40 800,470 0,500" fill="#182026"/>
      <rect x="50" y="78" width="130" height="340" fill="#2c343a" stroke="${amber}" stroke-width="3"/>
      <rect x="220" y="70" width="130" height="348" fill="#3a2a1c" stroke="${amber}" stroke-width="6"/>
      <rect x="390" y="78" width="130" height="340" fill="#2c343a" stroke="${amber}" stroke-width="3"/>
      <rect x="560" y="86" width="130" height="332" fill="#2c343a" stroke="${amber}" stroke-width="3"/>
      <g stroke="#9aa6ae" stroke-width="3">
        <line x1="78" y1="110" x2="78" y2="390"/>
        <line x1="108" y1="110" x2="108" y2="390"/>
        <line x1="138" y1="110" x2="138" y2="390"/>
        <line x1="248" y1="104" x2="248" y2="390"/>
        <line x1="278" y1="104" x2="278" y2="390"/>
        <line x1="308" y1="104" x2="308" y2="390"/>
      </g>
      <text x="115" y="250" text-anchor="middle" fill="${paper}" font-size="22" font-family="Vazirmatn">۳-آ</text>
      <text x="285" y="250" text-anchor="middle" fill="${amber}" font-size="24" font-family="Vazirmatn">۳-ب</text>
      <text x="455" y="250" text-anchor="middle" fill="${paper}" font-size="22" font-family="Vazirmatn">۳-ج</text>
      <text x="625" y="250" text-anchor="middle" fill="${paper}" font-size="22" font-family="Vazirmatn">۳-د</text>
      <circle cx="720" cy="70" r="28" fill="${amber}" opacity="0.9"/>
      <ellipse cx="720" cy="70" rx="70" ry="40" fill="${amber}" opacity="0.12"/>
      <rect x="0" y="430" width="800" height="90" fill="#0a0c0e"/>
      ${rainLines()}
      ${blindShadows()}
      ${noirFrame()}
    </svg>`;
  }
  return `<svg ${common}>
    <rect width="800" height="520" fill="#0b0908"/>
    <ellipse cx="400" cy="120" rx="180" ry="50" fill="#e0a14a" opacity="0.1"/>
    <ellipse cx="400" cy="478" rx="150" ry="18" fill="#000" opacity="0.5"/>
    <rect x="318" y="168" width="164" height="22" rx="6" fill="#1a1410"/>
    <circle cx="400" cy="214" r="52" fill="#c4a07a"/>
    <path d="M348 200c10-40 94-40 104 0" fill="#1a1410"/>
    <rect x="338" y="268" width="124" height="170" fill="#3a2e26"/>
    <rect x="300" y="286" width="40" height="130" fill="#2f261f"/>
    <rect x="460" y="286" width="40" height="130" fill="#2f261f"/>
    <circle cx="382" cy="210" r="5" fill="#1a120c"/>
    <circle cx="418" cy="210" r="5" fill="#1a120c"/>
    <path d="M378 236c14 10 30 10 44 0" fill="none" stroke="#6a4a38" stroke-width="3"/>
    <text x="400" y="90" text-anchor="middle" fill="${amber}" font-size="26" font-family="Vazirmatn">پرونده</text>
    <rect x="70" y="300" width="150" height="90" fill="#efe4cf" opacity="0.9"/>
    <text x="145" y="350" text-anchor="middle" fill="#1a120c" font-size="16" font-family="Vazirmatn">امضا</text>
    <circle cx="382" cy="210" r="11" fill="none" stroke="#d8e2e8" stroke-width="2"/>
    <circle cx="418" cy="210" r="11" fill="none" stroke="#d8e2e8" stroke-width="2"/>
    ${blindShadows()}
    ${noirFrame()}
  </svg>`;
}

export const COMIC_PANELS: ComicPanel[] = [
  {
    caption: "تهران — اواخر دههٔ ۱۳۴۰ — ساعت ۳:۱۷",
    monologue: "ساعت سه و هفده دقیقه. بارون بند نمیاد و این پرونده هم تموم نمی‌شه.",
    art: panelArt(0),
    sfx: "click",
  },
  {
    caption: "دفتر امنیت — خط داخلی",
    speech: {
      text: "سرگرد فرهمند: شریفی. پرونده‌های طبقهٔ سوم تا صبح روی میز من باشد.",
      side: "right",
    },
    monologue: "فرهمند هیچ‌وقت بلند حرف نمی‌زند. لازم هم نیست.",
    art: panelArt(1),
    sfx: "phone",
  },
  {
    caption: "بایگانی — طبقهٔ سوم",
    monologue: "حاشیهٔ پرونده کوتاه است: خوانده، حرف زده، جمع شده. پای امضا جای خالی مانده.",
    art: panelArt(2),
    sfx: "paper",
  },
  {
    caption: "راهرو طبقهٔ سوم",
    speech: {
      text: "نگهبان: ۳-ب هنوز بازجویی نشده. دستور از بالاست.",
      side: "left",
    },
    monologue: "اسمش را در پرونده خوانده‌ام. پشت یکی از این درها نشسته.",
    art: panelArt(3),
    sfx: "click",
  },
  {
    caption: "پیش از ورود به ۳-ب",
    monologue: "گزارش را می‌شود بست. آدم پشت در را نه.",
    art: panelArt(4),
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
      if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        this.advance();
      }
    };
  }

  start(): void {
    this.index = 0;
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
            ${panel.art}
            <div class="caption">${panel.caption}</div>
            ${
              panel.speech
                ? `<div class="speech ${panel.speech.side === "right" ? "right" : ""}">${panel.speech.text}</div>`
                : ""
            }
            <div class="monologue">${panel.monologue}</div>
          </div>
        </div>
        <div class="comic-footer">
          <div class="comic-hint">پنل ${this.index + 1} از ${COMIC_PANELS.length} — کلیک، لمس یا فاصله</div>
          <div class="row">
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
    this.root.querySelector("#next-panel")?.addEventListener("click", () => this.advance());
    this.root.querySelector("#start-stage")?.addEventListener("click", () => this.onDone());
  }
}
