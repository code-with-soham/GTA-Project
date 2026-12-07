import { describe, it, expect, beforeAll } from "vitest";
import { parcelsFor, activeBlocks } from "../../src/game/world/layout";
import { planBlock } from "../../src/game/world/blockPlan";
import { Physics, initializePhysics } from "../../src/engine/Physics";
import { FixedClock, FrameMonitor, FIXED_STEP } from "../../src/engine/timing";
import type { ControlFrame } from "../../src/engine/motion";
const idle: ControlFrame = {
  forward: 0,
  right: 0,
  sprint: false,
  crouch: false,
  jump: false,
  handbrake: false,
};
describe("streamed world", () => {
  it("repeats a seed and keeps roads open", () => {
    const p = parcelsFor(3, -1, -2);
    expect(p).toEqual(parcelsFor(3, -1, -2));
    expect(p).not.toEqual(parcelsFor(4, -1, -2));
    for (const b of p) {
      expect(b.x + b.hx).toBeLessThan(-7.2);
      expect(b.x - b.hx).toBeGreaterThan(-72.8);
    }
  });
  it("budgets active blocks and skips offshore parcels", () => {
    for (let z = 0; z < 2000; z += 31) {
      const cells = activeBlocks(0, z, 2);
      expect(cells.length).toBeLessThanOrEqual(25);
      expect(cells.every((c) => c.cx < 2)).toBe(true);
    }
    expect(planBlock(3, 3, -8, 1).batches).toEqual({});
    expect(planBlock(3, 0, 0, 1).batches.solid!.length % 8).toBe(0);
  });
});
describe("timing", () => {
  it("bounds fixed timestep catch-up and resets pause debt", () => {
    const c = new FixedClock();
    let n = 0;
    c.advance(3, () => n++);
    expect(n).toBe(5);
    c.reset();
    expect(c.advance(0, () => n++)).toBe(0);
  });
  it("reduces render resolution with cooldown after sustained slow frames", () => {
    const m = new FrameMonitor();
    for (let i = 0; i < 190; i++) m.sample(0.03);
    expect(m.statistics().p95).toBeCloseTo(30);
    expect(m.adapt()).toBe(true);
    expect(m.adapt()).toBe(false);
    expect(m.scale).toBeLessThan(0.9);
  });
});
describe("Rapier controls", () => {
  beforeAll(async () => {
    await initializePhysics();
  });
  function physics() {
    const p = new Physics();
    p.restore(
      { x: 0, y: 0.04, z: 0, yaw: 0 },
      { x: 3, y: 0.01, z: 0, yaw: 0 },
      false,
      100,
    );
    return p;
  }
  it("walks, jumps, lands and collides with a building", () => {
    const p = physics();
    try {
      p.stream([{ x: 0, z: -4, hx: 3, hz: 0.45 }], 0, 0);
      for (let i = 0; i < 110; i++)
        p.step({ ...idle, forward: 1 }, 0, FIXED_STEP, 1);
      expect(p.player.z).toBeLessThan(-2);
      expect(p.player.z).toBeGreaterThan(-4);
      p.step({ ...idle, jump: true }, 0, FIXED_STEP, 1);
      for (let i = 0; i < 11; i++) p.step(idle, 0, FIXED_STEP, 1);
      expect(p.player.y).toBeGreaterThan(0.35);
      for (let i = 0; i < 90; i++) p.step(idle, 0, FIXED_STEP, 1);
      expect(p.player.y).toBeLessThan(0.1);
      expect(
        p.cameraLimit({ x: 0, y: 1.5, z: 0 }, { x: 0, y: 0, z: -1 }, 8),
      ).toBeLessThan(4);
    } finally {
      p.dispose();
    }
  });
  it("drives, brakes before exit and returns to walking", () => {
    const p = physics();
    try {
      expect(p.toggleVehicle()).toBe("");
      for (let i = 0; i < 80; i++)
        p.step({ ...idle, forward: 1 }, 0, FIXED_STEP, 1);
      expect(p.player.z).toBeLessThan(-3);
      expect(p.toggleVehicle()).toContain("Slow");
      for (let i = 0; i < 120; i++)
        p.step({ ...idle, handbrake: true }, 0, FIXED_STEP, 1);
      expect(p.toggleVehicle()).toBe("");
      expect(p.driving).toBe(false);
    } finally {
      p.dispose();
    }
  });
});
