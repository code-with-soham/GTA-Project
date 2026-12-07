import { it, expect } from "vitest";
import {
  DistrictStream,
  type BlockRequest,
} from "../../src/game/world/districtStream";
import { planBlock } from "../../src/game/world/blockPlan";
it("retires all resident render groups after repeated travel and LOD changes", () => {
  const resident = new Set<number>();
  let count = 0;
  const world = new DistrictStream<number>(99, {
    install() {
      resident.add(++count);
      return count;
    },
    remove(n) {
      expect(resident.delete(n)).toBe(true);
    },
  });
  for (const q of [0, 1, 0.23, 1])
    for (const z of [0, -240, 800, 0]) {
      for (let i = 0; i < 35; i++) world.update(0, z, q);
      expect(resident.size).toBe(world.count);
      expect(world.count).toBeLessThanOrEqual(25);
    }
  expect(count).toBeGreaterThan(60);
  world.dispose();
  world.dispose();
  expect(resident.size).toBe(0);
});
it("discards worker results after the player leaves the requested neighborhood", () => {
  const reqs: BlockRequest[] = [];
  const installs: number[] = [];
  const s = new DistrictStream<number>(5, {
    install() {
      installs.push(1);
      return installs.length;
    },
    remove() {},
    request(req) {
      reqs.push(req);
    },
  });
  s.update(0, 0, 0.7);
  s.update(0, 0, 0.7);
  expect(reqs.length).toBe(1);
  const stale = reqs[0];
  s.update(0, -800, 0.7);
  s.receive({
    request: stale,
    plan: planBlock(stale.seed, stale.cx, stale.cz, stale.detail),
  });
  s.update(0, -800, 0.7);
  expect(s.footprints.every((p) => p.z < -550)).toBe(true);
  expect(s.count).toBe(1);
  s.dispose();
});
