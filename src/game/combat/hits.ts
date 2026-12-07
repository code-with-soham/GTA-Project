import { Ray, Sphere, Vector3 } from "three";
export interface Target {
  position: Vector3;
  health: number;
  index: number;
}
export function firstHit(ray: Ray, max: number, targets: Target[]) {
  let closest: Target | undefined,
    distance = max;
  const sphere = new Sphere(),
    hit = new Vector3();
  for (const t of targets) {
    if (t.health <= 0) continue;
    for (const [height, radius] of [
      [0.68, 0.42],
      [1.18, 0.42],
      [1.6, 0.23],
    ]) {
      sphere.center.copy(t.position);
      sphere.center.y += height;
      sphere.radius = radius;
      if (ray.intersectSphere(sphere, hit)) {
        const d = ray.origin.distanceTo(hit);
        if (d <= distance) {
          closest = t;
          distance = d;
        }
      }
    }
  }
  return { target: closest, distance };
}
