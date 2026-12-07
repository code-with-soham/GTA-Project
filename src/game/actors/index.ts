import { Fall } from "./fall";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { createCar, disposeActor } from "./car";
import { randomFor } from "../world/layout";
export { createCar, disposeActor };
export async function createAvatar() {
  const { scene: object } = await new GLTFLoader().loadAsync(
    "./assets/characters/player.glb",
  );
  const bones: Record<string, T.Bone> = {};
  object.traverse((o) => {
    if (o instanceof T.Bone) bones[o.name] = o;
    if (o instanceof T.Mesh) {
      o.castShadow = true;
      o.frustumCulled = false;
    }
  });
  const pack = object.getObjectByName("Backpack");
  if (pack) pack.visible = false;
  const held = new T.Group();
  const casing = new T.Mesh(
    new T.BoxGeometry(0.11, 0.22, 0.14),
    new T.MeshStandardMaterial({ color: 0x304e55, metalness: 0.35 }),
  );
  const emitter = new T.Mesh(
    new T.CylinderGeometry(0.047, 0.066, 0.27, 6),
    new T.MeshStandardMaterial({ color: 0xe3ae6d, emissive: 0x48351e }),
  );
  emitter.position.y = -0.13;
  held.add(casing, emitter);
  bones.HandR?.add(held);
  held.visible = false;
  let phase = 0,
    gait = 0;
  return {
    object,
    equip: (group: number) => {
      held.visible = group > 0;
      held.scale.set(0.83, group === 1 ? 2.2 : group > 4 ? 1.65 : 1, 1);
    },
    backpack: (v: boolean) => {
      if (pack) pack.visible = v;
    },
    update(
      dt: number,
      speed: number,
      pose: "stand" | "crouch" | "air" | "drive",
      aiming = false,
      swing = 0,
    ) {
      phase += dt * (3 + speed * 1.5);
      const blend = 1 - Math.exp(-dt * 12);
      gait += (Math.min(1, speed / 4) - gait) * blend;
      const strike = swing;
      for (const side of ["L", "R"]) {
        const swing = Math.sin(phase + (side === "L" ? 0 : Math.PI)) * gait;
        const targets: Record<string, number> = {
          Thigh:
            pose === "drive"
              ? -1.3
              : pose === "crouch"
                ? -0.65 + swing * 0.3
                : pose === "air"
                  ? -0.32
                  : swing * 0.55,
          Shin:
            pose === "stand"
              ? Math.max(0, -swing) * 0.72
              : pose === "air"
                ? 0.65
                : 1.14,
          Arm: aiming
            ? 1.28 + strike * 0.4
            : strike > 0 && side === "R"
              ? 1.4 * strike
              : pose === "drive"
                ? -1.05
                : -swing * 0.44,
          Forearm: aiming ? -0.38 : -0.12 - gait * 0.25,
        };
        for (const [name, a] of Object.entries(targets)) {
          const b = bones[name + side];
          if (b) b.rotation.x += (a - b.rotation.x) * blend;
        }
      }
      if (bones.Pelvis)
        bones.Pelvis.position.y +=
          ((pose === "crouch" ? 0.72 : 0.93) +
            Math.sin(phase * 2) * gait * 0.022 -
            bones.Pelvis.position.y) *
          blend;
      if (bones.Head) bones.Head.rotation.y = Math.sin(phase * 0.28) * 0.035;
    },
    dispose: () => disposeActor(object),
  };
}
export function pedestrian(shirt: number, sphere: T.SphereGeometry) {
  const group = new T.Group();
  const skin = new T.MeshStandardMaterial({ color: 0xc08e6c }),
    top = new T.MeshStandardMaterial({ color: shirt }),
    dark = new T.MeshStandardMaterial({ color: 0x323239 });
  const body = (
    parent: T.Object3D,
    mat: T.Material,
    p: number[],
    size: number[],
  ) => {
    const m = new T.Mesh(sphere, mat);
    m.scale.set(size[0], size[1], size[2]);
    m.position.set(p[0], p[1], p[2]);
    parent.add(m);
    return m;
  };
  body(group, skin, [0, 1.58, 0], [0.123, 0.155, 0.128]);
  body(group, dark, [0, 1.677, 0.013], [0.125, 0.077, 0.13]);
  body(group, top, [0, 1.1, 0], [0.215, 0.34, 0.131]);
  const limbs: T.Group[] = [];
  for (const s of [-1, 1]) {
    const leg = new T.Group();
    leg.position.set(s * 0.104, 0.86, 0);
    body(leg, dark, [0, -0.41, 0], [0.089, 0.43, 0.093]);
    group.add(leg);
    limbs.push(leg);
    const arm = new T.Group();
    arm.position.set(s * 0.207, 1.34, 0);
    body(arm, skin, [0, -0.213, 0], [0.062, 0.242, 0.063]);
    group.add(arm);
    limbs.push(arm);
  }
  return { group, limbs, fall: new Fall(group, limbs) };
}
export function createPopulation(scene: T.Scene, seed: number) {
  const root = new T.Group(),
    rnd = randomFor(seed, 32, 913);
  scene.add(root);
  const colors = [0xa55945, 0x587181, 0xe8c9ac, 0xc38f47, 0x577864];
  const sphere = new T.SphereGeometry(1, 8, 6);
  const people = Array.from({ length: 10 }, (_, i) => ({
    ...pedestrian(colors[i % 5], sphere),
    phase: i === 1 ? 1 : i === 3 ? 0.65 : i === 5 ? 3.1 : rnd() * 210,
    health: 100,
    panic: 0,
    offset: 0,
    escape: 1,
    flinch: 0,
    index: i,
    lane:
      i === 3
        ? 10.9
        : i === 5
          ? 9.1
          : ((i % 3) - 1) * 80 + (i % 2 ? 9.5 : -9.5),
    dir: i === 5 ? -1 : i % 2 ? 1 : -1,
  }));
  people.forEach((v) => root.add(v.group));
  let time = 0,
    visible = 0;
  return {
    count: () => visible,
    inspect: () =>
      people
        .filter((p) => p.group.visible)
        .map((p) => ({
          index: p.index,
          health: p.health,
          active: p.health > 0,
          x: p.group.position.x,
          z: p.group.position.z,
          tilt: Math.abs(p.group.rotation.z),
        })),
    targets: () =>
      people
        .filter((p) => p.group.visible && p.health > 0)
        .map((p) => ({
          position: p.group.position,
          health: p.health,
          index: p.index,
        })),
    frighten(x: number, z: number, reach: number) {
      for (const p of people)
        if (
          p.health > 0 &&
          p.group.visible &&
          Math.hypot(p.group.position.x - x, p.group.position.z - z) < reach
        ) {
          p.panic = 5;
          p.escape = p.group.position.z < z ? -1 : 1;
        }
    },
    damage(index: number, amount: number) {
      const p = people[index];
      if (!p || p.health <= 0) return false;
      p.health = Math.max(0, p.health - amount);
      p.flinch = 0.3;
      if (p.health === 0) {
        p.group.rotation.order = "YXZ";
        p.fall.begin(Math.cos(p.group.rotation.y) > 0 ? -1 : 1);
      }
      return true;
    },
    reactions: () => ({
      panicked: people.filter((p) => p.panic > 0 && p.health > 0).length,
      down: people.filter((p) => p.health <= 0).length,
      affected: people.filter((p) => p.health < 100).length,
    }),
    update(dt: number, x: number, z: number, quality: number) {
      time += dt;
      const step = dt;
      visible = 0;
      const wrap = (value: number, center: number, span: number) =>
        ((((value - center + span / 2) % span) + span) % span) +
        center -
        span / 2;
      people.forEach((p, i) => {
        if (p.health <= 0) {
          if (
            Math.hypot(x - p.group.position.x, z - p.group.position.z) < 120
          ) {
            p.fall.advance(step);
            visible += Number(p.group.visible);
            return;
          }
          p.health = 100;
          p.panic = p.offset = p.flinch = 0;
          p.group.rotation.z = 0;
        }
        p.panic = Math.max(0, p.panic - step);
        p.flinch = Math.max(0, p.flinch - step);
        if (p.panic > 0 && p.flinch <= 0) p.offset += p.escape * step * 3.6;
        const scheduled =
            (i === 1 || i === 3 || i === 5 ? Math.max(0, time - 9) : time) +
            p.phase,
          rest = (i === 1 && time < 9) || scheduled % 12 > 9,
          walk = Math.floor(scheduled / 12) * 9 + Math.min(9, scheduled % 12),
          zz = wrap(p.phase + p.dir * walk * 1.1 + p.offset, z, 160);
        p.group.visible =
          (i < 4 + quality * 6 || Math.hypot(p.lane - x, zz - z) < 36) &&
          Math.abs(p.lane - x) < 120;
        if (!p.group.visible) return;
        const near = Math.hypot(x - p.lane, z - zz) < 3;
        p.group.position.set(p.lane, 0.08, zz);
        p.group.rotation.z = p.flinch * 0.65;
        p.group.rotation.y =
          p.panic > 0
            ? p.escape > 0
              ? Math.PI
              : 0
            : near
              ? Math.atan2(p.lane - x, zz - z)
              : p.dir > 0
                ? Math.PI
                : 0;
        p.limbs.forEach(
          (l, j) =>
            (l.rotation.x =
              p.panic > 0
                ? Math.sin(time * 12 + j * Math.PI * 0.5) * 0.88
                : rest
                  ? 0
                  : Math.sin(walk * 5.4) *
                    0.38 *
                    (j === 1 || j === 2 ? -1 : 1)),
        );
        visible++;
      });
    },
    dispose: () => disposeActor(root),
  };
}
