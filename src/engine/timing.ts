export const FIXED_STEP = 1 / 60;
const MAX_STEPS = 5;

export class FixedClock {
  private remainder = 0;

  advance(elapsed: number, simulate: (dt: number) => void) {
    this.remainder += Math.max(0, Math.min(elapsed, MAX_STEPS * FIXED_STEP));
    for (
      let steps = 0;
      steps < MAX_STEPS && this.remainder >= FIXED_STEP;
      steps++
    ) {
      simulate(FIXED_STEP);
      this.remainder -= FIXED_STEP;
    }
    return this.remainder / FIXED_STEP;
  }

  reset() {
    this.remainder = 0;
  }
}

export function approach(value: number, target: number, maximumChange: number) {
  return (
    value + Math.max(-maximumChange, Math.min(maximumChange, target - value))
  );
}

export function angleDelta(from: number, to: number) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

export class FrameMonitor {
  private readonly samples = new Float32Array(240);
  private index = 0;
  private count = 0;
  private nextReview = 5;
  private elapsed = 0;
  scale = 0.9;

  sample(deltaSeconds: number) {
    if (deltaSeconds <= 0 || !Number.isFinite(deltaSeconds)) return;
    this.samples[this.index] = deltaSeconds * 1000;
    this.index = (this.index + 1) % this.samples.length;
    this.count = Math.min(this.count + 1, this.samples.length);
    this.elapsed += deltaSeconds;
  }

  statistics() {
    if (!this.count) return { fps: 0, p95: 0, low: 0 };
    const sorted = this.samples.slice(0, this.count).sort();
    let total = 0;
    for (const sample of sorted) total += sample;
    return {
      fps: (1000 * this.count) / total,
      p95: sorted[Math.ceil(this.count * 0.95) - 1],
      low: 1000 / sorted[Math.ceil(this.count * 0.99) - 1],
    };
  }

  adapt() {
    if (this.elapsed < this.nextReview || this.count < 24) return false;
    const { p95, low } = this.statistics();
    this.nextReview = this.elapsed + 5;
    const previous = this.scale;
    if (p95 > 22) this.scale = Math.max(0.45, this.scale - 0.12);
    if (p95 < 15 && low > 36) this.scale = Math.min(1.15, this.scale + 0.05);
    return previous !== this.scale;
  }
}
