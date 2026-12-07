import type { Group } from "three";

// Constrained arcade ragdoll. The body pivots at the feet and each limb
// swings independently with a damped joint. No additional world bodies.
export class Fall {
  private speed = 0;
  private age = 0;
  private joints = [0, 0, 0, 0];
  constructor(
    private root: Group,
    private limbs: Group[],
  ) {}
  private direction = 1;
  begin(direction = 1) {
    this.direction = direction;
    this.age = 0;
    this.speed = 1.3;
    this.joints = [1.2, -3.6, -1.7, 3.1];
  }
  advance(dt: number) {
    if (this.age >= 1.25) return;
    this.age += dt;
    const r = this.root.rotation;
    let tilt = Math.abs(r.z);
    this.speed += dt * 13 * Math.sin(0.28 + tilt);
    tilt += this.speed * dt;
    if (tilt > Math.PI / 2) {
      tilt = Math.PI / 2;
      this.speed = -this.speed * 0.13;
    }
    r.z = tilt * this.direction;
    this.root.position.y = 0.08 + 0.22 * Math.sin(tilt);
    this.limbs.forEach((limb, i) => {
      const angle = limb.rotation.x,
        rest = [0.25, -0.72, -0.23, 0.48][i];
      this.joints[i] += ((rest - angle) * 22 - 4 * this.joints[i]) * dt;
      limb.rotation.x = Math.max(
        -1.3,
        Math.min(1.3, angle + this.joints[i] * dt),
      );
    });
    if (this.age >= 1.25) r.z = (this.direction * Math.PI) / 2;
  }
}
