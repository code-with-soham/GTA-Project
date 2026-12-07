import { beforeAll, describe, it, expect } from "vitest";
import { Scene } from "three";
import { Traffic } from "../../src/game/vehicles/Traffic";
import { initialFleet, vehicles } from "../../src/game/vehicles/registry";
import { initializePhysics, Physics } from "../../src/engine/Physics";
import { newGame } from "../../src/config";
import { validate } from "../../src/persistence/saves";

describe("road vehicles", () => {
  beforeAll(initializePhysics);
  it("retains the active vehicle and each parked vehicle across legacy migration and swaps", () => {
    const fresh = newGame(),
      old = JSON.parse(JSON.stringify(fresh));
    delete old.car.kind;
    delete old.car.id;
    delete old.traffic;
    for (const version of [0, 1, 2])
      expect(validate({ ...old, version }).traffic).toEqual(fresh.traffic);
    expect(() =>
      validate({
        ...fresh,
        traffic: [...fresh.traffic, { ...fresh.car, occupied: false }],
      }),
    ).toThrow();
    const scene = new Scene(),
      traffic = new Traffic(scene, fresh.traffic);
    const bike = traffic.remove("city-motorcycle");
    traffic.add({ ...fresh.car, occupied: false });
    const moved = validate({
      ...fresh,
      car: bike,
      traffic: traffic.snapshot(),
    });
    expect(moved.car.kind).toBe("motorcycle");
    expect(moved.traffic.find((v) => v.id === "starter")?.z).toBe(2);
    traffic.dispose();
    expect(scene.children).toHaveLength(0);
  });
  it("brakes for static obstructions and restores an empty driver pool on teardown", () => {
    const road = initialFleet(1).find((v) => v.kind === "sedan")!;
    const scene = new Scene(),
      traffic = new Traffic(scene, [{ ...road, x: 0, z: 12, speed: 8 }]);
    for (let i = 0; i < 120; i++)
      traffic.update(1 / 60, 0, 4, 20 + i / 60, 1, 0, 4);
    expect(traffic.snapshot()[0].speed).toBe(0);
    expect(traffic.remove(road.id).occupied).toBe(true);
    expect(scene.children.length).toBe(1);
    traffic.dispose();
    expect(scene.children).toHaveLength(0);
  });
  it("resolves physical contact with local traffic and reports the struck vehicle", () => {
    const p = new Physics(),
      state = newGame();
    try {
      p.configure("sedan");
      p.restore(state.player, { x: 0, y: 0, z: 28, yaw: 0 }, true, 100);
      const other = { ...state.traffic[0], x: 0, z: 0, yaw: 0 };
      let max = 0,
        contact: string | undefined;
      for (let i = 0; i < 400; i++) {
        p.syncTraffic([other]);
        p.step(
          {
            forward: 1,
            right: 0,
            crouch: false,
            jump: false,
            sprint: false,
            handbrake: false,
          },
          0,
          1 / 60,
          1,
        );
        max = Math.max(max, p.impact);
        contact = p.impactedTrafficId ?? contact;
      }
      expect(p.vehicle.z).toBeGreaterThan(2);
      expect(max).toBeGreaterThan(4);
      expect(contact).toBe(other.id);
      p.syncTraffic([]);
      expect(p.bodyCount()).toBe(2);
    } finally {
      p.dispose();
    }
  });
  it("builds the configured road fleet reproducibly", () => {
    expect(initialFleet(707)).toEqual(initialFleet(707));
    expect(new Set(initialFleet(707).map((v) => v.kind)).size).toBe(
      Object.keys(vehicles).length,
    );
  });
});
