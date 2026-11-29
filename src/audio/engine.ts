import { ACTS } from "../data/acts";
import { FEEL } from "../data/feel";
import { MIX, WARD_CHIME_ROOT_HZ, type AudioCue } from "../data/audio";

/**
 * Audio thesis: the orchestra is the network. Spell hits are notes quantized to the 1/16 grid at the act BPM,
 * so a good route plays a phrase. Tonal recipes follow the Arcane Overflow SFX layer (oscillator + filtered
 * noise voices, Math.random only for audio so the sim stream is never touched); crackle, choir and the
 * adaptive music are new. Every sound is synthesized: a file in the manifest can replace any cue later.
 */
const PENT = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24];
const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const dbToGain = (db: number) => Math.pow(10, db / 20);

export interface MusicState { act: number; wave: number; boss: boolean; stasis: boolean; overflow: boolean; playing: boolean; title: boolean }

export class AudioEngine {
  ctx: AudioContext | null = null;
  private master!: GainNode; private lowpass!: BiquadFilterNode; private comp!: DynamicsCompressorNode;
  private music!: GainNode; private sfx!: GainNode; private ui!: GainNode; private voice!: GainNode;
  private musicDuck!: GainNode; private sfxDuck!: GainNode;
  private noiseBuf: AudioBuffer | null = null;
  private nextStep = 0; private stepIndex = 0; private timer: number | null = null;
  private quantSlots = new Map<number, number>();
  private last = new Map<string, number>();
  vol = { master: 0.8, music: 0.6, sfx: 0.8, ui: 0.7 };
  state: MusicState = { act: 1, wave: 1, boss: false, stasis: false, overflow: false, playing: false, title: true };
  private choir: { gain: GainNode; oscs: OscillatorNode[] } | null = null;
  private heartbeatT = 0;

  /** Must be called from a user gesture (browser autoplay rules). */
  unlock(): void {
    if (this.ctx) { if (this.ctx.state === "suspended") void this.ctx.resume(); return; }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const c = new AC(); this.ctx = c;
    this.comp = c.createDynamicsCompressor(); this.comp.threshold.value = -14; this.comp.ratio.value = 4; this.comp.connect(c.destination);
    this.lowpass = c.createBiquadFilter(); this.lowpass.type = "lowpass"; this.lowpass.frequency.value = 20000; this.lowpass.Q.value = 0.6; this.lowpass.connect(this.comp);
    this.master = c.createGain(); this.master.connect(this.lowpass);
    this.musicDuck = c.createGain(); this.musicDuck.connect(this.master);
    this.sfxDuck = c.createGain(); this.sfxDuck.connect(this.master);
    this.music = c.createGain(); this.music.connect(this.musicDuck);
    this.sfx = c.createGain(); this.sfx.connect(this.sfxDuck);
    this.ui = c.createGain(); this.ui.connect(this.comp);
    this.voice = c.createGain(); this.voice.connect(this.comp);
    const n = c.sampleRate * 1.5; this.noiseBuf = c.createBuffer(1, n, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.applyVolumes();
    this.nextStep = c.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 25);
  }

  applyVolumes(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.vol.master, t, 0.05);
    this.music.gain.setTargetAtTime(this.vol.music * 0.55, t, 0.05);
    this.sfx.gain.setTargetAtTime(this.vol.sfx * 0.8, t, 0.05);
    this.ui.gain.setTargetAtTime(this.vol.ui * this.vol.master * 0.6, t, 0.05);
    this.voice.gain.setTargetAtTime(this.vol.master, t, 0.05);
  }

  private get bpm(): number { return this.state.title ? 76 : ACTS[this.state.act - 1].bpm; }
  private get root(): number { return 45 + (this.state.title ? 2 : ACTS[this.state.act - 1].key); }
  private get stepDur(): number { return 60 / this.bpm / 4; }

  setState(s: Partial<MusicState>): void {
    const prev = { ...this.state };
    Object.assign(this.state, s);
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (prev.stasis !== this.state.stasis) {
      // Stasis: low-pass master to 800 Hz over the 8 f ramp, SFX −6 dB, choir pad in. Exit snaps back over 6 f.
      const ramp = (this.state.stasis ? FEEL.stasis.timeRampFrames : FEEL.stasis.exitFrames) / 60;
      this.lowpass.frequency.cancelScheduledValues(t);
      this.lowpass.frequency.setValueAtTime(this.lowpass.frequency.value, t);
      this.lowpass.frequency.exponentialRampToValueAtTime(this.state.stasis ? FEEL.stasis.lowpassHz : 20000, t + ramp);
      this.sfxDuck.gain.setTargetAtTime(this.state.stasis ? dbToGain(MIX.stasisSfxDuckDb) : 1, t, ramp / 3);
      if (this.state.stasis) this.startChoir(); else this.stopChoir();
    }
  }

  /** Danger telegraphs always duck music 3 dB. */
  duckForTelegraph(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.musicDuck.gain.cancelScheduledValues(t);
    this.musicDuck.gain.setValueAtTime(dbToGain(MIX.telegraphMusicDuckDb), t);
    this.musicDuck.gain.setTargetAtTime(1, t + 0.4, 0.3);
  }

  private throttle(key: string, ms: number): boolean {
    const now = performance.now(); if ((this.last.get(key) ?? 0) + ms > now) return false; this.last.set(key, now); return true;
  }

  /** Next 1/16 boundary with a small polyphony budget per slot. */
  private quantized(): number {
    const c = this.ctx!; const sd = this.stepDur;
    const base = this.nextStep - sd * Math.max(0, Math.floor((this.nextStep - c.currentTime) / sd));
    for (let k = 0; k < 4; k++) {
      const t = Math.max(c.currentTime + 0.005, base + k * sd);
      const key = Math.round(t / sd);
      const used = this.quantSlots.get(key) ?? 0;
      if (used < 3) { this.quantSlots.set(key, used + 1); if (this.quantSlots.size > 64) this.quantSlots.clear(); return t; }
    }
    return c.currentTime + 0.01;
  }

  private tone(o: { f0: number; f1?: number; type?: OscillatorType; dur?: number; gain?: number; atk?: number; bus?: AudioNode; at?: number; detune?: number }): void {
    const c = this.ctx; if (!c) return;
    const t = o.at ?? c.currentTime; const dur = o.dur ?? 0.12;
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type ?? "sine"; osc.frequency.setValueAtTime(o.f0, t); if (o.detune) osc.detune.value = o.detune;
    if (o.f1) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.gain ?? 0.3), t + (o.atk ?? 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(o.bus ?? this.sfx); osc.start(t); osc.stop(t + dur + 0.05);
  }

  private noise(o: { dur?: number; gain?: number; filter?: BiquadFilterType; freq?: number; q?: number; at?: number; bus?: AudioNode; sweep?: number }): void {
    const c = this.ctx; if (!c || !this.noiseBuf) return;
    const t = o.at ?? c.currentTime; const dur = o.dur ?? 0.15;
    const src = c.createBufferSource(); src.buffer = this.noiseBuf;
    const g = c.createGain(); g.gain.setValueAtTime(o.gain ?? 0.25, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node: AudioNode = src;
    if (o.filter) { const f = c.createBiquadFilter(); f.type = o.filter; f.frequency.setValueAtTime(o.freq ?? 1200, t); if (o.sweep) f.frequency.exponentialRampToValueAtTime(o.sweep, t + dur); if (o.q) f.Q.value = o.q; node.connect(f); node = f; }
    node.connect(g); g.connect(o.bus ?? this.sfx);
    src.start(t, Math.random() * 1.2); src.stop(t + dur + 0.05);
  }

  /** Spell-hit note: crackle + a pentatonic pitch climbing +1 semitone per hop, on the 1/16 grid. */
  hop(hop: number, routed: boolean): void {
    if (!this.ctx || !this.throttle("hop" + (hop % 6), 30)) return;
    const at = this.quantized();
    const m = this.root + 24 + PENT[Math.min(PENT.length - 1, hop)] + hop * FEEL_SEMITONE;
    this.tone({ f0: mtof(m), type: "triangle", dur: 0.22, gain: 0.16, at });
    this.tone({ f0: mtof(m + 12), type: "sine", dur: 0.12, gain: 0.05, at });
    this.noise({ dur: 0.06, gain: 0.14, filter: "bandpass", freq: 4200 + hop * 400, q: 1.2, at });
    if (routed) this.tone({ f0: mtof(m + 7), type: "sine", dur: 0.3, gain: 0.04, at });
  }

  wardChime(semitone: number): void {
    if (!this.ctx || !this.throttle("chime" + semitone, 45)) return;
    const at = this.quantized();
    const f = WARD_CHIME_ROOT_HZ * Math.pow(2, semitone / 12);
    this.tone({ f0: f, type: "sine", dur: 0.7, gain: 0.12, at });
    this.tone({ f0: f * 2.01, type: "sine", dur: 0.4, gain: 0.04, at });
    this.tone({ f0: f * 3.0, type: "triangle", dur: 0.2, gain: 0.02, at });
  }

  cue(cue: AudioCue, p: { pitch?: number; intensity?: number } = {}): void {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime; const r = this.root;
    switch (cue) {
      case "spell.chain.fizzle": if (this.throttle(cue, 60)) this.noise({ dur: 0.03, gain: 0.1, filter: "highpass", freq: 2500 }); break;
      case "spell.lance": this.tone({ f0: mtof(r + 36), f1: mtof(r + 24), type: "sawtooth", dur: 0.25, gain: 0.07, at: this.quantized() }); this.noise({ dur: 0.2, gain: 0.08, filter: "highpass", freq: 3000 }); break;
      case "spell.nova": { const at = this.quantized(); this.tone({ f0: mtof(r + 12), f1: mtof(r), type: "sine", dur: 0.5, gain: 0.25, at }); this.noise({ dur: 0.4, gain: 0.12, filter: "lowpass", freq: 1800, sweep: 300, at }); break; }
      case "spell.gravity": this.tone({ f0: mtof(r + 5), f1: mtof(r - 7), type: "sine", dur: 0.9, gain: 0.2 }); break;
      case "ward.place": this.tone({ f0: 90, f1: 48, type: "sine", dur: 0.22, gain: 0.35 }); this.tone({ f0: WARD_CHIME_ROOT_HZ * 2, type: "sine", dur: 0.5, gain: 0.05, at: t + 0.04 }); this.noise({ dur: 0.35, gain: 0.05, filter: "bandpass", freq: 5000, sweep: 9000, q: 3 }); break;
      case "ward.invalid": this.tone({ f0: 110, type: "square", dur: 0.16, gain: 0.06, bus: this.ui }); this.tone({ f0: 104, type: "square", dur: 0.16, gain: 0.05, bus: this.ui }); break;
      case "ward.recall": this.tone({ f0: WARD_CHIME_ROOT_HZ, f1: WARD_CHIME_ROOT_HZ / 2, type: "sine", dur: 0.25, gain: 0.08, bus: this.ui }); break;
      case "enemy.kill": if (this.throttle(cue, 25)) this.tone({ f0: mtof(r + 31 + (p.pitch ?? 0)), f1: mtof(r + 19), type: "sine", dur: 0.09, gain: 0.07 }); break;
      case "mote.collect": if (this.throttle(cue, 40)) this.tone({ f0: mtof(r + 43 + Math.floor(Math.random() * 3) * 2), type: "sine", dur: 0.06, gain: 0.03, at: this.quantized() }); break;
      case "bubble.hit": this.tone({ f0: 2600, f1: 2100, type: "sine", dur: 0.12, gain: 0.12 }); this.noise({ dur: 0.08, gain: 0.18, filter: "highpass", freq: 3500 }); this.tone({ f0: 70, f1: 40, type: "sine", dur: 0.2, gain: 0.3 }); break;
      case "stasis.enter": this.noise({ dur: 0.35, gain: 0.12, filter: "lowpass", freq: 4000, sweep: 300 }); this.tone({ f0: 220, f1: 110, type: "sine", dur: 0.4, gain: 0.1 }); break;
      case "stasis.exit": this.noise({ dur: 0.18, gain: 0.12, filter: "bandpass", freq: 400, sweep: 5000, q: 0.8 }); this.tone({ f0: 330, f1: 660, type: "sine", dur: 0.12, gain: 0.08 }); break;
      case "overflow.start": this.tone({ f0: 110, f1: 32, type: "sine", dur: 1.2, gain: 0.6 }); this.noise({ dur: 0.5, gain: 0.2, filter: "lowpass", freq: 6000, sweep: 200 }); for (let i = 0; i < 4; i++) this.tone({ f0: mtof(r + 24 + PENT[i * 2]), type: "sawtooth", dur: 0.6, gain: 0.04, at: t + i * 0.05 }); break;
      case "fracture.crack": for (let i = 0; i < 9; i++) { this.noise({ dur: 0.05, gain: 0.25, filter: "highpass", freq: 2500 + Math.random() * 4000, at: t + i * 0.08 + Math.random() * 0.04 }); this.tone({ f0: 3000 + Math.random() * 2000, type: "sine", dur: 0.06, gain: 0.05, at: t + i * 0.08 }); } break;
      case "fracture.shatter": this.noise({ dur: 1.6, gain: 0.45, filter: "highpass", freq: 1500, sweep: 6000 }); for (let i = 0; i < 14; i++) this.tone({ f0: 1800 + Math.random() * 4000, type: "sine", dur: 0.5 + Math.random(), gain: 0.04, at: t + Math.random() * 0.8 }); this.swell(); break;
      case "boss.spawn": [0, 7, 12].forEach((s, i) => this.tone({ f0: mtof(r + s), type: "sawtooth", dur: 1.6, gain: 0.08, atk: 0.04, at: t + i * 0.02 })); this.tone({ f0: 55, f1: 40, type: "sine", dur: 1.4, gain: 0.5 }); break;
      case "telegraph": if (this.throttle(cue, 400)) { this.tone({ f0: mtof(r + 30), type: "square", dur: 0.05, gain: 0.03 }); this.duckForTelegraph(); } break;
      case "ui.move": this.tone({ f0: 1200, type: "sine", dur: 0.04, gain: 0.05, bus: this.ui }); break;
      case "ui.confirm": this.tone({ f0: WARD_CHIME_ROOT_HZ, type: "sine", dur: 0.2, gain: 0.1, bus: this.ui }); this.tone({ f0: WARD_CHIME_ROOT_HZ * 1.5, type: "sine", dur: 0.3, gain: 0.08, bus: this.ui, at: t + 0.06 }); break;
      case "ui.back": this.tone({ f0: WARD_CHIME_ROOT_HZ * 1.5, f1: WARD_CHIME_ROOT_HZ, type: "sine", dur: 0.15, gain: 0.08, bus: this.ui }); break;
      default: break;
    }
  }

  /** Fracture swell: brass/choir rising into silence and a new key. */
  swell(): void {
    const c = this.ctx; if (!c) return; const t = c.currentTime; const r = this.root;
    for (const s of [0, 7, 12, 15, 19, 24]) {
      const o = c.createOscillator(); o.type = "sawtooth"; o.frequency.value = mtof(r + s); o.detune.value = (Math.random() - 0.5) * 14;
      const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(3500, t + 2.2);
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 1.8); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);
      o.connect(f); f.connect(g); g.connect(this.music); o.start(t); o.stop(t + 3.3);
    }
  }

  private startChoir(): void {
    const c = this.ctx; if (!c || this.choir) return; const t = c.currentTime; const r = this.root;
    const gain = c.createGain(); gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(0.06, t + 0.3); gain.connect(this.music);
    const oscs: OscillatorNode[] = [];
    for (const s of [12, 19, 24, 27]) for (const det of [-8, 8]) {
      const o = c.createOscillator(); o.type = "sawtooth"; o.frequency.value = mtof(r + s); o.detune.value = det;
      const f1 = c.createBiquadFilter(); f1.type = "bandpass"; f1.frequency.value = 700; f1.Q.value = 6;
      const f2 = c.createBiquadFilter(); f2.type = "bandpass"; f2.frequency.value = 1150; f2.Q.value = 8;
      o.connect(f1); o.connect(f2); f1.connect(gain); f2.connect(gain); o.start(t); oscs.push(o);
    }
    this.choir = { gain, oscs };
  }
  private stopChoir(): void {
    const c = this.ctx; if (!c || !this.choir) return; const t = c.currentTime; const ch = this.choir; this.choir = null;
    ch.gain.gain.cancelScheduledValues(t); ch.gain.gain.setValueAtTime(ch.gain.gain.value, t); ch.gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    for (const o of ch.oscs) o.stop(t + 0.15);
  }

  /** Look-ahead sequencer for the adaptive act theme: pad + pulse; +arp at wave 3; +drums at the boss. */
  private schedule(): void {
    const c = this.ctx; if (!c) return;
    const sd = this.stepDur;
    while (this.nextStep < c.currentTime + 0.12) {
      this.playStep(this.stepIndex, this.nextStep);
      this.nextStep += sd; this.stepIndex = (this.stepIndex + 1) % 128;
    }
    if (this.state.stasis && this.state.playing) {
      this.heartbeatT += 0.025;
      if (this.heartbeatT > 0.85) { this.heartbeatT = 0; this.tone({ f0: 58, f1: 42, type: "sine", dur: 0.14, gain: 0.25 }); this.tone({ f0: 52, f1: 40, type: "sine", dur: 0.12, gain: 0.18, at: c.currentTime + 0.18 }); }
    }
  }

  private playStep(i: number, t: number): void {
    const s = this.state; const r = this.root; const sd = this.stepDur;
    const prog = [0, -4, 3, -2];
    const chord = prog[Math.floor(i / 32) % 4];
    const quiet = s.stasis ? 0.5 : 1;
    if (i % 32 === 0) {
      for (const n of [0, 7, 10, 15]) {
        const c = this.ctx!; const o = c.createOscillator(); o.type = "sawtooth"; o.frequency.value = mtof(r + 12 + chord + n); o.detune.value = (Math.random() - 0.5) * 12;
        const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = s.title ? 700 : 1100;
        const g = c.createGain(); const dur = sd * 32;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.028 * quiet, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.05);
        o.connect(f); f.connect(g); g.connect(this.music); o.start(t); o.stop(t + dur * 1.1);
      }
    }
    if (s.title || !s.playing) { if (i % 8 === 0) this.tone({ f0: mtof(r + 24 + chord + PENT[(i / 8) % 5]), type: "sine", dur: sd * 6, gain: 0.025, bus: this.music, at: t }); return; }
    if (i % 2 === 0) this.tone({ f0: mtof(r + chord - 12 + (i % 8 === 4 ? 7 : 0)), type: "sawtooth", dur: sd * 1.6, gain: 0.05 * quiet, bus: this.music, at: t });
    if (s.wave >= 3 || s.boss) { const n = PENT[(i * 3 + Math.floor(i / 16)) % 7]; this.tone({ f0: mtof(r + 24 + chord + n), type: "triangle", dur: sd * 0.9, gain: 0.028 * quiet, bus: this.music, at: t }); }
    if (s.boss || s.overflow) {
      if (i % 8 === 0) this.tone({ f0: 120, f1: 40, type: "sine", dur: 0.22, gain: 0.3 * quiet, bus: this.music, at: t });
      if (i % 8 === 4) this.noise({ dur: 0.12, gain: 0.08 * quiet, filter: "bandpass", freq: 1800, at: t, bus: this.music });
      if (i % 2 === 1) this.noise({ dur: 0.03, gain: 0.03 * quiet, filter: "highpass", freq: 7000, at: t, bus: this.music });
    }
    if (s.boss && i % 16 === 0) this.tone({ f0: mtof(r + chord), type: "sawtooth", dur: sd * 14, gain: 0.03, atk: 0.05, bus: this.music, at: t });
  }

  /** Voice slot playback: plays only when a delivered file exists; returns whether anything played. */
  playVoice(url: string | undefined): boolean {
    if (!url || !this.ctx) return false;
    const el = new Audio(url); const src = this.ctx.createMediaElementSource(el); src.connect(this.voice); void el.play().catch(() => undefined);
    return true;
  }
}

const FEEL_SEMITONE = FEEL.hop.semitonePerHop;
