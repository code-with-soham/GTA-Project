import * as T from "three";
import { pedestrian, disposeActor } from "../actors";
import type { Physics } from "../../engine/Physics";
import type { GameState } from "../../types";
import type { Target } from "../combat/hits";

export const response = [0, 1, 2, 3, 4, 6];
const officerBase = 100;
export class Dispatch {
  private root = new T.Group();
  private officers = Array.from({ length: response[5] }, (_, i) => {
    const person = pedestrian(
      i >= 3 ? 0x26323b : 0x255682,
      new T.SphereGeometry(1, 8, 6),
    );
    const cap = new T.Mesh(
      new T.BoxGeometry(0.29, 0.09, 0.32),
      new T.MeshStandardMaterial({ color: 0x142335 }),
    );
    cap.position.set(0, 1.73, -0.03);
    person.group.add(cap);
    person.group.visible = false;
    this.root.add(person.group);
    return {
      ...person,
      health: 100,
      delay: 0,
      cooldown: 0,
      index: officerBase + i,
    };
  });
  private lost = 0;
  private arrest = 0;
  private lastReport = 0;
  private phase = 0;
  mode = "Patrol";
  constructor(scene: T.Scene) {
    scene.add(this.root);
  }
  report(s: GameState, amount: number) {
    if (this.lastReport > 0) return;
    s.wanted = Math.min(5, s.wanted + amount);
    this.lost = 0;
    this.lastReport = 0.9;
  }
  targets(): Target[] {
    return this.officers
      .filter((o) => o.group.visible && o.health > 0)
      .map((o) => ({
        position: o.group.position,
        health: o.health,
        index: o.index,
      }));
  }
  damage(index: number, amount: number) {
    const unit = this.officers[index - officerBase];
    if (!unit?.group.visible || unit.health <= 0) return false;
    unit.health = Math.max(0, unit.health - amount);
    unit.group.rotation.z = 0.25;
    if (!unit.health) {
      unit.delay = 8;
      unit.group.rotation.order = "YXZ";
      unit.fall.begin();
    }
    return true;
  }
  reset() {
    this.lost = this.arrest = this.lastReport = this.phase = 0;
    this.mode = "Patrol";
    for (const unit of this.officers) {
      unit.group.visible = false;
      unit.health = 100;
      unit.delay = 0;
      unit.cooldown = 0;
      unit.group.rotation.z = 0;
    }
  }
  update(dt: number, s: GameState, physics: Physics, aggressive: boolean) {
    this.lastReport = Math.max(0, this.lastReport - dt);
    if (!s.wanted) {
      if (this.mode !== "Patrol") this.reset();
      return { damage: 0, busted: false };
    }
    this.phase += dt;
    const p = physics.player;
    let nearest = Infinity,
      damage = 0;
    for (const [i, o] of this.officers.entries()) {
      if (i >= response[s.wanted]) {
        o.group.visible = false;
        continue;
      }
      if (o.delay > 0) {
        o.fall.advance(dt);
        o.delay -= dt;
        if (o.delay <= 0) o.group.visible = false;
        continue;
      }
      const pos = o.group.position;
      if (!o.group.visible) {
        if (this.phase < 0.5 + i * 0.65) continue;
        const road = Math.min(80, Math.round(p.x / 80) * 80);
        pos.set(
          road + (i % 2 ? -8.7 : 8.7),
          0.08,
          p.z + (i % 2 ? 1 : -1) * (22 + i * 2),
        );
        o.group.visible = true;
        o.group.rotation.z = 0;
        o.health = i >= 3 ? 150 : 100;
        o.cooldown = 1.6 + i * 0.32;
      }
      const dx = p.x - pos.x,
        dz = p.z - pos.z,
        d = Math.hypot(dx, dz);
      const direction = {
        x: dx / Math.max(0.01, d),
        y: 0,
        z: dz / Math.max(0.01, d),
      };
      const clear =
        physics.cameraLimit({ x: pos.x, y: 1.2, z: pos.z }, direction, d) >=
        d - 0.01;
      o.group.rotation.z = T.MathUtils.damp(o.group.rotation.z, 0, 8, dt);
      o.group.rotation.y = Math.atan2(-dx, -dz);
      o.cooldown -= dt;
      if (clear && d < 75) nearest = Math.min(nearest, d);
      const stop = physics.driving ? 3.6 : 1.28;
      if (clear && d > stop && d < 85) {
        const step = Math.min(d - stop, (3.2 + s.wanted * 0.62) * dt);
        pos.x += direction.x * step;
        pos.z += direction.z * step;
        o.limbs.forEach(
          (limb, j) =>
            (limb.rotation.x =
              Math.sin(this.phase * 10 + j * Math.PI * 0.5) * 0.52),
        );
      }
      if (clear && d < 15 && o.cooldown <= 0 && (s.wanted >= 2 || aggressive)) {
        damage += 3 + s.wanted * 1.5;
        o.cooldown = 2.15 + i * 0.18;
      }
    }
    this.lost = nearest > 55 ? this.lost + dt : 0;
    this.arrest =
      !physics.driving && nearest < 2 && !aggressive && physics.speed < 1.1
        ? this.arrest + dt
        : 0;
    this.mode =
      this.arrest > 0
        ? "Arresting"
        : this.lost > 2
          ? "Searching"
          : nearest < 15 && s.wanted >= 2
            ? "Engaged"
            : s.wanted >= 2
              ? "Pursuit"
              : "Investigating";
    if (this.lost > 10) {
      s.wanted--;
      this.lost = 0;
      if (!s.wanted) this.reset();
    }
    return { damage, busted: this.arrest >= 2 };
  }
  dispose() {
    disposeActor(this.root);
  }
}
