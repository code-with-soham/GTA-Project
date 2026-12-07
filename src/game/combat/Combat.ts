import type { Target } from "./hits";
import { PerspectiveCamera, Ray, Scene, Vector3 } from "three";
import { weaponById, weapons, fire, reload, type Armory } from "./armory";
import { firstHit } from "./hits";
import { ImpactEffect } from "./effects";
import type { createPopulation } from "../actors";
import type { Physics } from "../../engine/Physics";
export class Combat {
  private cooldown = 0;
  private loading = 0;
  private feedback = 0;
  private defeated = false;
  get down() {
    return this.hit && this.defeated;
  }
  private recoil = 0;
  private ray = new Ray();
  private end = new Vector3();
  private effect: ImpactEffect;
  constructor(scene: Scene) {
    this.effect = new ImpactEffect(scene);
  }
  get reloading() {
    return this.loading > 0;
  }
  get hit() {
    return this.feedback > 0;
  }
  get kick() {
    return Math.min(1, this.recoil * 7);
  }
  select(a: Armory, id: string) {
    if (!weaponById.has(id)) return;
    a.selected = id;
    this.loading = 0;
    this.cooldown = 0.12;
  }
  cycle(a: Armory, step: number) {
    const i = weapons.findIndex((w) => w.id === a.selected);
    this.select(a, weapons[(i + weapons.length + step) % weapons.length].id);
  }
  startReload(a: Armory) {
    const w = weaponById.get(a.selected)!,
      slot = a.ammo[w.id];
    if (!this.loading && w.capacity > slot.loaded && slot.reserve > 0)
      this.loading = 0.85 + w.capacity * 0.008;
  }
  tick(
    dt: number,
    trigger: boolean,
    a: Armory,
    yaw: number,
    pitch: number,
    camera: PerspectiveCamera,
    physics: Physics,
    crowd: ReturnType<typeof createPopulation>,
    targets: Target[],
    applyDamage: (id: number, amount: number) => boolean,
    audio: (group: number) => void,
  ) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.feedback = Math.max(0, this.feedback - dt);
    this.recoil = Math.max(0, this.recoil - dt);
    this.effect.update(dt);
    if (this.loading > 0) {
      this.loading = Math.max(0, this.loading - dt);
      if (!this.loading) reload(a);
      return false;
    }
    if (!trigger || this.cooldown > 0 || physics.driving) return false;
    if (!fire(a)) {
      this.startReload(a);
      return false;
    }
    const w = weaponById.get(a.selected)!;
    this.cooldown = w.interval;
    this.recoil = 0.18;
    audio(w.group);
    const player = physics.player;
    let defeated = false;
    const damage = (target: (typeof targets)[number], amount: number) => {
      const applied = applyDamage(target.index, amount);
      if (applied) {
        target.health = Math.max(0, target.health - amount);
        defeated ||= target.health === 0;
      }
      return applied;
    };
    let aimPitch = w.capacity ? pitch : 0.015;
    if (w.capacity) {
      this.ray.origin.copy(camera.position);
      camera.getWorldDirection(this.ray.direction);
      const range = physics.obstruction(
        this.ray.origin,
        this.ray.direction,
        w.reach + 5,
      );
      const aimed = firstHit(this.ray, range, targets);
      this.ray.at(aimed.distance, this.end);
    }
    this.ray.origin.set(player.x, player.y + 1.3, player.z);
    if (w.capacity) {
      // Cover between the camera and avatar must never turn the ray backwards.
      this.end.sub(this.ray.origin);
      if (this.end.dot(this.ray.direction) <= 0) return false;
      this.end.normalize();
      yaw = Math.atan2(-this.end.x, -this.end.z);
      aimPitch = Math.asin(-this.end.y);
    }
    let struck = false;
    for (let pellet = 0; pellet < w.pellets; pellet++) {
      const angle = yaw + (pellet - (w.pellets - 1) / 2) * 0.034;
      this.ray.direction.set(
        -Math.sin(angle) * Math.cos(aimPitch),
        -Math.sin(aimPitch),
        -Math.cos(angle) * Math.cos(aimPitch),
      );
      const limit = physics.obstruction(
        this.ray.origin,
        this.ray.direction,
        w.reach,
      );
      const result = firstHit(this.ray, limit, targets);
      if (result.target && damage(result.target, w.power)) struck = true;
      this.ray.at(result.distance, this.end);
      if (w.radius) {
        for (const t of targets)
          if (
            t !== result.target &&
            this.end.distanceTo(t.position) < w.radius &&
            damage(t, w.power * 0.7)
          )
            struck = true;
      }
      if (w.capacity && pellet === Math.floor(w.pellets / 2))
        this.effect.show(this.ray.origin, this.end, w.radius);
    }
    crowd.frighten(player.x, player.z, w.capacity ? 34 : 5);
    if (struck) {
      a.hits++;
      this.defeated = defeated;
      this.feedback = defeated ? 0.65 : 0.22;
    }
    return struck;
  }
  reset() {
    this.cooldown = this.loading = this.recoil = this.feedback = 0;
    this.effect.clear();
  }
  dispose() {
    this.effect.dispose();
  }
}
