import { describe, it, expect } from "vitest";
import { Vector3, Ray, Scene } from "three";
import {
  newArmory,
  weapons,
  fire,
  reload,
  validArmory,
} from "../../src/game/combat/armory";
import { firstHit } from "../../src/game/combat/hits";
import { createPopulation } from "../../src/game/actors";
describe("arcade combat", () => {
  it("preserves independent magazines across selection and transfers only available reserve", () => {
    const a = newArmory();
    expect(weapons.length).toBeGreaterThanOrEqual(25);
    a.selected = "coral-nine";
    for (let i = 0; i < 12; i++) expect(fire(a)).toBe(true);
    expect(fire(a)).toBe(false);
    a.ammo[a.selected].reserve = 3;
    expect(reload(a)).toBe(3);
    expect(a.ammo[a.selected]).toEqual({ loaded: 3, reserve: 0 });
    expect(a.ammo.palmetto.loaded).toBe(16);
    expect(validArmory(a)).toBe(true);
    a.ammo.palmetto.loaded = 17;
    expect(validArmory(a)).toBe(false);
  });
  it("selects the nearest visible target within reach and respects solid occlusion", () => {
    const ray = new Ray(new Vector3(0, 1.19, 0), new Vector3(0, 0, -1));
    const near = { health: 100, position: new Vector3(0, 0, -2), index: 1 };
    const far = { ...near, position: new Vector3(0, 0, -7), index: 2 };
    expect(firstHit(ray, 10, [far, near]).target).toBe(near);
    expect(firstHit(ray, 1, [near, far]).target).toBeUndefined();
    expect(firstHit(ray, 10, [{ ...near, health: 0 }, far]).target).toBe(far);
  });
  it("causes nearby pedestrians to flee and removes defeated actors from hit detection", () => {
    const scene = new Scene(),
      crowd = createPopulation(scene, 61985);
    crowd.update(1, 9.5, 6, 1);
    const t = crowd.targets().find((v) => v.index === 1)!;
    crowd.frighten(t.position.x, t.position.z, 7);
    expect(crowd.reactions().panicked).toBeGreaterThan(0);
    expect(crowd.damage(1, 50)).toBe(true);
    expect(crowd.targets().find((v) => v.index === 1)?.health).toBe(50);
    expect(crowd.damage(1, 50)).toBe(true);
    expect(crowd.targets().some((v) => v.index === 1)).toBe(false);
    expect(crowd.reactions().down).toBe(1);
    crowd.dispose();
    expect(scene.children).toHaveLength(0);
  });
});
