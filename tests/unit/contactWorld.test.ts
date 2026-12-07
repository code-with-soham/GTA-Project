import { beforeAll, it, expect } from "vitest";
import { Scene, Vector3 } from "three";
import { Physics, initializePhysics } from "../../src/engine/Physics";
import { createPopulation } from "../../src/game/actors";
import { newGame } from "../../src/config";
import { Traffic } from "../../src/game/vehicles/Traffic";
beforeAll(initializePhysics);
const idle = {
  forward: 0,
  right: 0,
  jump: false,
  handbrake: false,
  sprint: false,
  crouch: false,
};
it("walk capsules never mask target geometry or a solid wall and retire with their actor", () => {
  const p = new Physics(),
    s = newGame();
  try {
    p.restore(s.player, { ...s.car, y: 0 }, false, 100);
    const target = { position: new Vector3(3, 0, 9), index: 1, health: 100 };
    const origin = new Vector3(3, 1, 12),
      dir = new Vector3(0, 0, -1);
    p.syncPedestrians([target]);
    p.step(idle, 0, 1 / 60, 1);
    expect(p.bodyCount()).toBe(3);
    expect(p.obstruction(origin, dir, 12)).toBe(12);
    p.stream([{ x: 3, z: 10, hx: 1, hz: 0.3 }], 3, 12);
    p.step(idle, 0, 1 / 60, 1);
    expect(p.obstruction(origin, dir, 12)).toBeCloseTo(1.7, 2);
    p.syncPedestrians([{ ...target, health: 0 }]);
    expect(p.bodyCount()).toBe(2);
    p.syncPedestrians([{ ...target, position: new Vector3(3, 0, -90) }]);
    expect(p.bodyCount()).toBe(2);
  } finally {
    p.dispose();
  }
});
it("a fall progresses over time, stays settled nearby and recycles only after departure", () => {
  const crowd = createPopulation(new Scene(), 1);
  crowd.update(1 / 60, 9.5, 6, 0);
  const sample = () => crowd.inspect().find((p) => p.index === 1)!;
  expect(crowd.damage(1, 100)).toBe(true);
  expect(crowd.damage(1, 10)).toBe(false);
  for (let i = 0; i < 12; i++) crowd.update(1 / 60, 9.5, 6, 0);
  expect(sample().tilt).toBeGreaterThan(0.1);
  expect(sample().tilt).toBeLessThan(1.45);
  for (let i = 0; i < 600; i++) crowd.update(1 / 60, 9.5, 6, 0);
  expect(sample().health).toBe(0);
  expect(sample().active).toBe(false);
  expect(sample().tilt).toBeCloseTo(Math.PI / 2);
  crowd.update(1 / 60, 9.5, 250, 0);
  expect(sample().health).toBe(100);
  crowd.dispose();
});
it("independent vehicles share no overlap history, and promotion clears the retired vehicle", () => {
  const s = newGame(),
    scene = new Scene(),
    v = { ...s.traffic[0], x: 9.5, z: 3, speed: 6 };
  const traffic = new Traffic(scene, [v]);
  const target = { position: new Vector3(9.5, 0.08, 2), index: 1, health: 100 };
  let events = 0;
  const advance = () =>
    traffic.update(1 / 60, 5, 5, 10, 1, 5, 5, 0, [target], () => {
      events++;
      return true;
    });
  advance();
  expect(v.speed).toBeLessThan(6);
  for (let i = 0; i < 6; i++) advance();
  expect(events).toBe(1);
  traffic.remove(v.id);
  traffic.add({ ...v, id: "city-sedan", speed: 7 });
  advance();
  expect(events).toBe(2);
  traffic.dispose();
  expect(scene.children).toHaveLength(0);
});
