import { PedestrianContacts } from "./pedestrianContacts";
import type { Target } from "../combat/hits";
import * as T from "three";
import { disposeActor, pedestrian } from "../actors";
import { roadModel } from "./model";
import { vehicles, type StreetVehicle } from "./registry";

export class Traffic {
  private actors = new Map<
    string,
    { vehicle: StreetVehicle; model: T.Group; contacts: PedestrianContacts }
  >();
  private drivers: {
    person: ReturnType<typeof pedestrian>;
    age: number;
    side: number;
    index: number;
    health: number;
  }[] = [];
  private driverId = 200;
  constructor(
    private scene: T.Scene,
    entries: StreetVehicle[],
  ) {
    entries.forEach((v) => this.add(v));
  }
  add(vehicle: StreetVehicle) {
    const model = roadModel(vehicle);
    model.position.set(vehicle.x, 0, vehicle.z);
    model.rotation.y = vehicle.yaw;
    this.scene.add(model);
    this.actors.set(vehicle.id, {
      vehicle,
      model,
      contacts: new PedestrianContacts(),
    });
  }
  remove(id: string) {
    const actor = this.actors.get(id)!;
    this.actors.delete(id);
    disposeActor(actor.model);
    if (actor.vehicle.occupied) {
      const person = pedestrian(0x9d6751, new T.SphereGeometry(1, 8, 6));
      const side = Math.cos(actor.vehicle.yaw) > 0 ? -1 : 1;
      person.group.position.set(
        actor.vehicle.x + side * 1.35,
        0.07,
        actor.vehicle.z,
      );
      person.group.rotation.y = side * Math.PI * 0.5;
      this.scene.add(person.group);
      this.drivers.push({
        person,
        age: 0,
        side,
        index: this.driverId++,
        health: 100,
      });
    }
    return actor.vehicle;
  }
  driverTargets() {
    return this.drivers
      .filter((d) => d.health > 0)
      .map((d) => ({
        index: d.index,
        position: d.person.group.position,
        health: d.health,
      }));
  }
  damageDriver(index: number, amount: number) {
    const driver = this.drivers.find((d) => d.index === index);
    if (!driver || driver.health <= 0) return false;
    driver.health = Math.max(0, driver.health - amount);
    if (!driver.health) {
      driver.person.fall.begin();
      driver.age = 0;
    }
    return true;
  }
  closest(x: number, z: number, limit: number) {
    let found: StreetVehicle | undefined;
    for (const { vehicle: v, model } of this.actors.values()) {
      const d = Math.hypot(v.x - x, v.z - z);
      if (model.visible && d < limit) {
        found = v;
        limit = d;
      }
    }
    return found;
  }
  damage(id: string | undefined, loss: number) {
    const actor = id && this.actors.get(id);
    if (actor) {
      actor.vehicle.health = Math.max(0, actor.vehicle.health - loss);
      if (!actor.vehicle.health) actor.vehicle.speed = 0;
    }
  }
  snapshot() {
    return Array.from(this.actors.values(), (a) => ({ ...a.vehicle }));
  }
  visibleCount() {
    let n = 0;
    for (const a of this.actors.values()) if (a.model.visible) n++;
    return n;
  }
  update(
    dt: number,
    x: number,
    z: number,
    time: number,
    quality: number,
    activeX: number,
    activeZ: number,
    wanted = 0,
    targets: readonly Target[] = [],
    contact?: (id: number, speed: number, x: number, z: number) => boolean,
  ) {
    const near: StreetVehicle[] = [];
    for (const { vehicle: v, model, contacts } of this.actors.values()) {
      const before = { x: v.x, y: 0, z: v.z, yaw: v.yaw };
      const dir = Math.cos(v.yaw) > 0 ? -1 : 1;
      if (v.kind === "police" && wanted >= 2 && v.occupied && v.health > 0) {
        const road = Math.min(80, Math.round(x / 80) * 80);
        if (Math.abs(v.x - road) > 12 || Math.abs(v.z - z) > 180) {
          v.x = road - 3;
          v.z = z + 60;
          v.speed = 0;
        }
        const delta = z - v.z;
        const speed = Math.min(
          18 + wanted * 4,
          Math.max(0, Math.abs(delta) - 5),
        );
        v.speed = T.MathUtils.damp(v.speed, speed, 2, dt);
        v.yaw = delta > 0 ? Math.PI : 0;
        v.z += Math.sign(delta) * Math.min(Math.abs(delta), dt * v.speed);
      } else if (v.occupied && v.health > 0) {
        // Street traffic yields to an obstacle in its lane and waits at alternating lights.
        const ahead = (activeZ - v.z) * dir;
        const playerAhead =
          Math.abs(activeX - v.x) < 2.35 && ahead >= 0 && ahead < 11;
        let laneBlocked = false;
        for (const { vehicle: other } of this.actors.values()) {
          const gap = (other.z - v.z) * dir;
          if (
            other !== v &&
            Math.abs(other.x - v.x) < 2.1 &&
            gap > 0 &&
            gap < (other.speed < 1 ? 6 : 10)
          ) {
            laneBlocked = true;
            break;
          }
        }
        const crossing = (((v.z * dir) % 80) + 80) % 80;
        const red =
          crossing > 65 && crossing < 72 && Math.floor(time / 7) % 2 === 0;
        const waiting =
          (v.kind === "sedan" && time < 12) ||
          playerAhead ||
          laneBlocked ||
          red;
        const target = waiting ? 0 : Math.min(14, vehicles[v.kind].top * 0.33);
        v.speed += T.MathUtils.clamp(target - v.speed, -12 * dt, 3 * dt);
        v.z += dir * v.speed * dt;
        // Relocate distant commuters only beyond the visible radius, along the road grid.
        if (Math.abs(v.z - z) > 380 || Math.abs(v.x - x) > 380) {
          v.z = T.MathUtils.clamp(z - dir * 280, -7540, 7540);
          v.x = Math.min(80, Math.round(x / 80) * 80) + (dir < 0 ? -3 : 3);
        }
        if (Math.abs(v.z) > 7550) {
          v.yaw += Math.PI;
          v.x += dir < 0 ? 6 : -6;
          v.speed = 0;
        }
      }
      const distance = Math.hypot(v.x - x, v.z - z);
      const moved = Math.hypot(v.x - before.x, v.z - before.z);
      if (contact && distance < 65 && moved < 2 && v.occupied) {
        const hits = contacts.update(
          before,
          { x: v.x, y: 0, z: v.z, yaw: v.yaw },
          vehicles[v.kind],
          targets,
          moved / dt,
        );
        for (const id of hits)
          if (contact(id, moved / dt, v.x, v.z)) v.speed *= 0.76;
      } else contacts.reset();
      model.visible = distance < 110 + quality * 130;
      if (model.visible) {
        model.position.set(v.x, 0, v.z);
        model.rotation.y = v.yaw;
      }
      if (distance < 65) near.push(v);
    }
    this.drivers = this.drivers.filter((d) => {
      d.age += dt;
      if (d.age > 8) {
        disposeActor(d.person.group);
        return false;
      }
      if (d.health <= 0) {
        d.person.fall.advance(dt);
        return true;
      }
      d.person.group.position.x += d.side * dt * 2.1;
      d.person.group.position.z += dt * 1.3;
      d.person.limbs.forEach(
        (b, j) =>
          (b.rotation.x = Math.sin(d.age * 10 + j * Math.PI * 0.5) * 0.55),
      );
      return true;
    });
    return near;
  }
  dispose() {
    for (const a of this.actors.values()) disposeActor(a.model);
    this.actors.clear();
    for (const d of this.drivers) disposeActor(d.person.group);
    this.drivers = [];
  }
}
