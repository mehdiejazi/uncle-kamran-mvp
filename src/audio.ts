type MusicMode = "title" | "comic" | "stage" | "nightmare" | "silent";

interface Voice {
  stop: (when?: number) => void;
}

function midi(n: number): number {
  return 440 * Math.pow(2, (n - 69) / 12);
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private rainSrc: AudioBufferSourceNode | null = null;
  private hissSrc: AudioBufferSourceNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private musicTimer: number | null = null;
  private step = 0;
  private nextNoteTime = 0;
  private mode: MusicMode = "silent";
  private muted = false;
  private bullet = false;
  private heartTimer: number | null = null;
  private started = false;
  private voices: Voice[] = [];

  get isMuted(): boolean {
    return this.muted;
  }

  get ready(): boolean {
    return this.started;
  }

  async unlock(): Promise<void> {
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = "lowpass";
      this.filter.frequency.value = 12000;
      this.filter.Q.value = 0.7;
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.rainGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.22;
      this.sfxGain.gain.value = 0.55;
      this.rainGain.gain.value = 0.0;
      this.musicGain.connect(this.filter);
      this.sfxGain.connect(this.filter);
      this.rainGain.connect(this.filter);
      this.filter.connect(this.master);
      this.master.connect(this.ctx.destination);
      this.master.gain.value = this.muted ? 0 : 0.9;
      this.noiseBuf = this.makeNoise(2.4);
    }
    if (this.ctx.state !== "running") await this.ctx.resume();
    if (!this.started) {
      this.started = true;
      this.startBeds();
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.9, this.ctx.currentTime, 0.03);
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setBulletTime(on: boolean): void {
    this.bullet = on;
    if (!this.ctx || !this.filter) return;
    const t = this.ctx.currentTime;
    this.filter.frequency.setTargetAtTime(on ? 680 : 12000, t, 0.08);
    if (this.musicGain) this.musicGain.gain.setTargetAtTime(on ? 0.16 : 0.22, t, 0.08);
    if (on) this.startHeartbeat();
    else this.stopHeartbeat();
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    const beat = () => {
      if (!this.bullet || !this.ctx || !this.sfxGain) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(62, t);
      osc.frequency.exponentialRampToValueAtTime(38, t + 0.16);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.22, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.2);
    };
    beat();
    this.heartTimer = window.setInterval(beat, 780);
  }

  private stopHeartbeat(): void {
    if (this.heartTimer !== null) {
      clearInterval(this.heartTimer);
      this.heartTimer = null;
    }
  }

  setMode(mode: MusicMode): void {
    this.mode = mode;
    if (!this.ctx || !this.rainGain) return;
    const t = this.ctx.currentTime;
    const rain =
      mode === "title" ? 0.07 : mode === "comic" ? 0.11 : mode === "stage" ? 0.09 : mode === "nightmare" ? 0.05 : 0;
    this.rainGain.gain.setTargetAtTime(rain, t, 0.4);
    if (mode === "silent") this.stopMusic();
    else this.startMusic();
  }

  playPhone(): void {
    this.blip(() => {
      if (!this.ctx || !this.sfxGain) return;
      const t0 = this.ctx.currentTime;
      for (let i = 0; i < 6; i++) {
        const o1 = this.ctx.createOscillator();
        const o2 = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o1.frequency.value = 440;
        o2.frequency.value = 480;
        o1.type = "sine";
        o2.type = "sine";
        const start = t0 + i * 0.38;
        g.gain.setValueAtTime(0, start);
        g.gain.linearRampToValueAtTime(0.18, start + 0.02);
        g.gain.setValueAtTime(0.18, start + 0.16);
        g.gain.linearRampToValueAtTime(0, start + 0.22);
        o1.connect(g);
        o2.connect(g);
        g.connect(this.sfxGain);
        o1.start(start);
        o2.start(start);
        o1.stop(start + 0.24);
        o2.stop(start + 0.24);
      }
    });
  }

  playPaper(): void {
    this.noiseBurst(0.18, 1800, 0.22, 0.9);
  }

  playClick(): void {
    this.tone(620, 0.05, "square", 0.05);
  }

  playGuitarChord(): void {
    this.blip(() => {
      const chord = [45, 52, 57, 60, 64];
      chord.forEach((n, i) => this.pluck(midi(n), 1.8, 0.11, i * 0.03));
    });
  }

  playShot(): void {
    this.blip(() => {
      if (!this.ctx || !this.sfxGain || !this.noiseBuf) return;
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 1400;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.7, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      src.start(t);
      src.stop(t + 0.18);
      this.tone(90, 0.12, "sawtooth", 0.18);
    });
  }

  playHit(): void {
    this.tone(180, 0.08, "square", 0.08);
  }

  playHurt(): void {
    this.tone(110, 0.16, "sawtooth", 0.12);
  }

  playAlert(): void {
    this.tone(520, 0.09, "triangle", 0.1);
    this.tone(390, 0.12, "triangle", 0.08, 0.08);
  }

  playDoor(): void {
    this.tone(140, 0.2, "triangle", 0.1);
    this.noiseBurst(0.12, 600, 0.12, 0.4);
  }

  playMirror(): void {
    this.blip(() => {
      this.tone(740, 0.4, "sine", 0.08);
      this.tone(370, 0.7, "triangle", 0.06, 0.05);
      this.noiseBurst(0.25, 2400, 0.08, 1.4);
    });
  }

  playShatter(): void {
    this.noiseBurst(0.55, 3200, 0.28, 2.2);
    this.tone(220, 0.5, "sawtooth", 0.08);
  }

  playFoot(soft = false): void {
    this.noiseBurst(0.05, soft ? 400 : 700, soft ? 0.04 : 0.07, 0.5);
  }

  playDistract(): void {
    this.tone(880, 0.08, "square", 0.06);
    this.tone(660, 0.1, "square", 0.05, 0.1);
  }

  private blip(fn: () => void): void {
    if (!this.started || this.muted) return;
    fn();
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    delay = 0,
  ): void {
    this.blip(() => {
      if (!this.ctx || !this.sfxGain) return;
      const t = this.ctx.currentTime + delay;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(t);
      o.stop(t + dur + 0.02);
    });
  }

  private noiseBurst(dur: number, freq: number, vol: number, q: number): void {
    this.blip(() => {
      if (!this.ctx || !this.sfxGain || !this.noiseBuf) return;
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = freq;
      f.Q.value = q;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(f);
      f.connect(g);
      g.connect(this.sfxGain);
      src.start(t);
      src.stop(t + dur + 0.02);
    });
  }

  private makeNoise(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  private startBeds(): void {
    if (!this.ctx || !this.noiseBuf || !this.rainGain || !this.musicGain) return;
    this.rainSrc = this.ctx.createBufferSource();
    this.rainSrc.buffer = this.noiseBuf;
    this.rainSrc.loop = true;
    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = "bandpass";
    rainFilter.frequency.value = 1800;
    rainFilter.Q.value = 0.6;
    this.rainSrc.connect(rainFilter);
    rainFilter.connect(this.rainGain);
    this.rainSrc.start();

    this.hissSrc = this.ctx.createBufferSource();
    this.hissSrc.buffer = this.noiseBuf;
    this.hissSrc.loop = true;
    const hissF = this.ctx.createBiquadFilter();
    hissF.type = "highpass";
    hissF.frequency.value = 4000;
    const hissG = this.ctx.createGain();
    hissG.gain.value = 0.018;
    this.hissSrc.connect(hissF);
    hissF.connect(hissG);
    hissG.connect(this.musicGain);
    this.hissSrc.start();
  }

  private startMusic(): void {
    if (!this.ctx || this.musicTimer !== null) return;
    this.nextNoteTime = this.ctx.currentTime + 0.05;
    this.step = 0;
    this.musicTimer = window.setInterval(() => this.scheduler(), 40);
  }

  private stopMusic(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    for (const v of this.voices) v.stop();
    this.voices = [];
  }

  private scheduler(): void {
    if (!this.ctx || this.mode === "silent") return;
    const tempo = this.mode === "nightmare" ? 0.42 : this.bullet ? 0.46 : 0.32;
    while (this.nextNoteTime < this.ctx.currentTime + 0.18) {
      this.playStep(this.step, this.nextNoteTime);
      this.nextNoteTime += tempo;
      this.step = (this.step + 1) % 16;
    }
  }

  private playStep(step: number, time: number): void {
    const nightmare = this.mode === "nightmare";
    const detune = nightmare ? 0.985 : this.bullet ? 0.97 : 1;
    // A minor / Phrygian-blues: Am – B♭ – Am – E
    const roots = [45, 45, 46, 46, 45, 45, 40, 40];
    const bar = Math.floor(step / 2) % roots.length;
    const root = roots[bar]!;
    const arp = [0, 7, 12, 15, 12, 7, 3, 10];
    const note = root + arp[step % arp.length]!;
    if (step % 2 === 0) this.pluck(midi(note) * detune, nightmare ? 1.6 : 1.15, nightmare ? 0.09 : 0.075, 0, time);
    if (step === 0 || step === 8) {
      this.pianoChord(
        [root, root + 7, root + (nightmare ? 8 : 10), root + 12].map((n) => midi(n) * detune),
        time,
        nightmare ? 2.4 : 1.8,
      );
    }
    if (this.mode === "stage" && step === 12) {
      this.pluck(midi(root + 19) * detune, 0.7, 0.04, 0, time);
    }
  }

  private pluck(freq: number, dur: number, vol: number, delay = 0, when?: number): void {
    if (!this.ctx || !this.musicGain) return;
    const t = (when ?? this.ctx.currentTime) + delay;
    const sr = this.ctx.sampleRate;
    const n = Math.max(2, Math.floor(sr / freq));
    const buf = this.ctx.createBuffer(1, Math.floor(sr * dur), sr);
    const data = buf.getChannelData(0);
    const ring = new Float32Array(n);
    for (let i = 0; i < n; i++) ring[i] = Math.random() * 2 - 1;
    let idx = 0;
    for (let i = 0; i < data.length; i++) {
      const next = (idx + 1) % n;
      const v = 0.996 * 0.5 * (ring[idx]! + ring[next]!);
      ring[idx] = v;
      data[i] = v;
      idx = next;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const g = this.ctx.createGain();
    const f = this.ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = this.bullet || this.mode === "nightmare" ? 1400 : 2800;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.musicGain);
    src.start(t);
    src.stop(t + dur);
    this.voices.push({ stop: (whenStop) => src.stop(whenStop) });
    if (this.voices.length > 40) this.voices.splice(0, 10);
  }

  private pianoChord(freqs: number[], time: number, dur: number): void {
    if (!this.ctx || !this.musicGain) return;
    for (const freq of freqs) {
      const o = this.ctx.createOscillator();
      const o2 = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = "sine";
      o2.type = "triangle";
      o.frequency.value = freq;
      o2.frequency.value = freq * 2.01;
      g.gain.setValueAtTime(0.0001, time);
      g.gain.exponentialRampToValueAtTime(0.045, time + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      o.connect(g);
      o2.connect(g);
      g.connect(this.musicGain);
      o.start(time);
      o2.start(time);
      o.stop(time + dur + 0.05);
      o2.stop(time + dur + 0.05);
    }
  }
}

export const audio = new AudioEngine();
