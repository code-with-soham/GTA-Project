import type { Settings } from "../types";

export class CityAudio {
  private context?: AudioContext;
  private master?: GainNode;
  private motor?: OscillatorNode;
  private motorLevel?: GainNode;
  private ambience?: GainNode;
  private filter?: BiquadFilterNode;
  private musicLevel?: GainNode;
  private nextStep = 0;
  private nextNote = 0;
  private note = 0;
  private paused = true;

  activate(settings: Settings) {
    if (settings.muted || this.paused) return;
    if (!this.context) {
      try {
        this.context = new AudioContext();
      } catch {
        return;
      }
      const ctx = this.context;
      this.master = ctx.createGain();
      this.master.connect(ctx.destination);
      this.master.gain.value = 0;
      this.motor = ctx.createOscillator();
      this.motor.type = "sawtooth";
      this.motorLevel = ctx.createGain();
      this.motorLevel.gain.value = 0;
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.frequency.value = 210;
      this.motor
        .connect(engineFilter)
        .connect(this.motorLevel)
        .connect(this.master);
      this.motor.start();
      const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
      const samples = noise.getChannelData(0);
      let previous = 0;
      for (let i = 0; i < samples.length; i++) {
        previous = (previous + (Math.random() * 2 - 1) * 0.04) / 1.025;
        samples[i] = previous * 3.2;
      }
      const surf = ctx.createBufferSource();
      surf.buffer = noise;
      surf.loop = true;
      this.filter = ctx.createBiquadFilter();
      this.filter.frequency.value = 450;
      this.ambience = ctx.createGain();
      surf.connect(this.filter).connect(this.ambience).connect(this.master);
      surf.start();
      this.musicLevel = ctx.createGain();
      this.musicLevel.connect(this.master);
    }
    if (this.context.state === "suspended")
      void this.context.resume().catch(() => {});
    this.apply(settings);
  }

  apply(settings: Settings) {
    if (!this.context) return;
    this.master?.gain.setTargetAtTime(
      this.paused || settings.muted ? 0 : Math.min(1, settings.volume),
      this.context.currentTime,
      0.06,
    );
    this.musicLevel?.gain.setTargetAtTime(
      Math.min(1, settings.music),
      this.context.currentTime,
      0.06,
    );
  }

  pause(value: boolean, settings: Settings) {
    this.paused = value;
    this.apply(settings);
  }

  update(
    speed: number,
    driving: boolean,
    grounded: boolean,
    x: number,
    wet: boolean,
  ) {
    const ctx = this.context;
    if (!ctx || ctx.state !== "running" || this.paused) return;
    const t = ctx.currentTime;
    const rev = speed < 2 ? 0 : (speed % 7) / 7;
    this.motor?.frequency.setTargetAtTime(40 + 13 * rev + 0.95 * speed, t, 0.1);
    this.motorLevel?.gain.setTargetAtTime(
      driving ? 0.04 + 0.009 * rev : 0,
      t,
      0.1,
    );
    this.ambience?.gain.setTargetAtTime(
      0.12 + Math.max(0, Math.min(0.2, (x - 30) / 390)) + (wet ? 0.16 : 0),
      t,
      0.4,
    );
    this.filter?.frequency.setTargetAtTime(wet ? 1600 : 600, t, 0.4);
    if (
      !driving &&
      speed > 1 &&
      grounded &&
      t >= this.nextStep &&
      this.master
    ) {
      this.tone(86, 0.075, 0.055, this.master, "triangle");
      this.nextStep = t + Math.max(0.23, 0.58 - speed * 0.037);
    }
    if (driving && t >= this.nextNote && this.musicLevel) {
      const notes = [138.59, 207.65, 277.18, 246.94, 123.47, 185, 220, 185];
      this.tone(
        notes[this.note++ % notes.length],
        0.75,
        0.035,
        this.musicLevel,
        "sine",
      );
      this.nextNote = t + 0.39;
    }
  }

  outcome(arrest: boolean) {
    if (!this.master) return;
    this.tone(arrest ? 220 : 116, 1.24, 0.14, this.master, "triangle");
    this.tone(arrest ? 330 : 87, 1.7, 0.085, this.master, "sine");
  }
  strike(group: number) {
    if (!this.master || this.paused) return;
    this.tone(
      group < 2 ? 86 : 116 + group * 21,
      0.085,
      0.1,
      this.master,
      group < 2 ? "sine" : "triangle",
    );
    if (group > 1)
      this.tone(48 + group * 4, 0.13, 0.065, this.master, "sawtooth");
  }
  horn() {
    if (!this.master || this.paused) return;
    this.tone(221, 0.32, 0.07, this.master, "sawtooth");
    this.tone(278, 0.32, 0.035, this.master, "square");
  }

  private tone(
    frequency: number,
    length: number,
    volume: number,
    target: AudioNode,
    type: OscillatorType,
  ) {
    const ctx = this.context;
    if (!ctx) return;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = ctx.currentTime;
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    oscillator.connect(gain).connect(target);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
    oscillator.start(t);
    oscillator.stop(t + length);
  }

  dispose() {
    void this.context?.close().catch(() => {});
  }
}
