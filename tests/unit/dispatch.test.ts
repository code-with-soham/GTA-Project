import { it, expect, beforeAll } from "vitest";
import { Scene } from "three";
import { Dispatch } from "../../src/game/police/Dispatch";
import { Physics, initializePhysics } from "../../src/engine/Physics";
import { newGame } from "../../src/config";
beforeAll(initializePhysics);
it("bounds escalating response, follows the player, arrests and clears after losing contact", () => {
  const scene = new Scene(),
    dispatch = new Dispatch(scene),
    s = newGame(),
    physics = new Physics();
  try {
    physics.restore(s.player, { ...s.car, y: 0 }, false, 100);
    dispatch.report(s, 2);
    expect(s.wanted).toBe(2);
    for (let i = 0; i < 100; i++) dispatch.update(1 / 60, s, physics, true);
    dispatch.report(s, 4);
    expect(s.wanted).toBe(5);
    let arrest = false;
    for (let i = 0; i < 600; i++)
      arrest ||= dispatch.update(1 / 60, s, physics, false).busted;
    expect(arrest).toBe(true);
    expect(dispatch.targets().length).toBe(6);
    expect(dispatch.damage(100, 12)).toBe(true);
    expect(dispatch.targets()[0].health).toBe(88);
    physics.player.z = 600;
    for (let i = 0; i < 4000; i++) dispatch.update(1 / 60, s, physics, false);
    expect(s.wanted).toBe(0);
    expect(dispatch.targets()).toHaveLength(0);
  } finally {
    dispatch.dispose();
    physics.dispose();
  }
  expect(scene.children.length).toBe(0);
});
