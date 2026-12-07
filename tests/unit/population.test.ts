import { describe, it, expect } from "vitest";
import { Scene, Group, Mesh, BufferGeometry } from "three";
import { createPopulation } from "../../src/game/actors";

describe("scripted street population", () => {
  it("replays the same routes for the same seed and reduces density at low quality", () => {
    const first = new Scene(),
      second = new Scene();
    const a = createPopulation(first, 555),
      b = createPopulation(second, 555);
    try {
      for (let i = 0; i < 50; i++) {
        a.update(0.05, 0, 0, 1);
        b.update(0.05, 0, 0, 1);
      }
      const row = (s: Scene) =>
        (s.children[0] as Group).children.map((actor) =>
          actor.position.toArray(),
        );
      expect(row(first)).toEqual(row(second));
      const positions = row(first),
        full = a.count();
      a.update(0.1, 0, 0, 0);
      expect(a.count()).toBeLessThan(full);
      expect(row(first)).not.toEqual(positions);
    } finally {
      a.dispose();
      b.dispose();
    }
    expect(first.children.length + second.children.length).toBe(0);
  });
  it("disposes shared geometry once when the population is removed", () => {
    const scene = new Scene(),
      population = createPopulation(scene, 13);
    const geometries = new Set<BufferGeometry>();
    scene.traverse((o) => {
      if (o instanceof Mesh) geometries.add(o.geometry);
    });
    let disposed = 0;
    for (const g of geometries)
      g.addEventListener("dispose", () => {
        disposed++;
      });
    population.dispose();
    expect(disposed).toBe(geometries.size);
  });
});
