import * as T from "three";
import { createHorizon } from "./horizon";
import { randomFor } from "./layout";
import { DistrictStream, type BlockRequest } from "./districtStream";
import { createScenery } from "./scenery";
import type { Weather } from "../../types";
export function createWorld(scene: T.Scene, seed: number) {
  const root = new T.Group();
  scene.add(root);
  const horizonMesh = createHorizon(seed);
  root.add(horizonMesh.root);
  const scenery = createScenery();
  const hemi = new T.HemisphereLight(0xffe2ce, 0xad9c91, 2.0),
    sun = new T.DirectionalLight(0xffcca0, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -36,
    right: 36,
    top: 36,
    bottom: -36,
    far: 150,
  });
  sun.shadow.normalBias = 0.06;
  root.add(hemi, sun, sun.target);
  const skyG = new T.SphereGeometry(470, 40, 22),
    p = skyG.attributes.position,
    colors = new Float32Array(p.count * 3),
    skyTint = new T.Color();
  skyG.setAttribute("color", new T.BufferAttribute(colors, 3));
  const skyMat = new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.BackSide,
      fog: false,
      depthWrite: false,
    }),
    sky = new T.Mesh(skyG, skyMat);
  sky.renderOrder = -10;
  root.add(sky);
  const orb = new T.Mesh(
    new T.CircleGeometry(14, 40),
    new T.MeshBasicMaterial({
      color: 0xffdfad,
      fog: false,
      side: T.DoubleSide,
    }),
  );
  orb.rotation.y = Math.PI * 0.12;
  root.add(orb);
  const sea = new T.Mesh(
    new T.PlaneGeometry(3000, 4000),
    new T.MeshStandardMaterial({ color: 0x54959a, roughness: 0.38 }),
  );
  sea.rotation.x = -Math.PI / 2;
  root.add(sea);
  const foam = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial({ color: 0xc2dfcc }),
    90,
  );
  root.add(foam);
  const rand = randomFor(seed, 941, 38),
    waves = Array.from({ length: 90 }, () => [
      125 + rand() ** 2 * 200,
      rand() * 400 - 200,
      rand() * 5 + 1,
      rand() * 10,
    ]);
  const temp = new T.Object3D();
  const rainGeom = new T.BufferGeometry(),
    drops = new Float32Array(420 * 6);
  for (let i = 0; i < drops.length; i += 6) {
    const x = rand() * 38 - 19,
      y = rand() * 20,
      z = rand() * 38 - 19;
    drops.set([x, y, z, x + 0.035, y + 0.45, z], i);
  }
  rainGeom.setAttribute("position", new T.BufferAttribute(drops, 3));
  const rain = new T.LineSegments(
    rainGeom,
    new T.LineBasicMaterial({
      color: 0xb7c7d1,
      transparent: true,
      opacity: 0.4,
    }),
  );
  root.add(rain);
  let wet = 0,
    t = 0,
    lastLight = -1,
    work: Worker | undefined,
    inFlight: BlockRequest | undefined;
  try {
    work = new Worker(
      new URL("../../workers/district.worker.ts", import.meta.url),
      { type: "module" },
    );
  } catch {
    /* Main-thread planner works without workers. */
  }
  const stream = new DistrictStream<T.Group>(seed, {
    install: (plan, near) => {
      const group = scenery.build(plan, near);
      root.add(group);
      return group;
    },
    remove: scenery.unload,
    request: work
      ? (request) => {
          inFlight = request;
          work!.postMessage({ ...request, epoch: 0 });
        }
      : undefined,
  });
  if (work) {
    work.onmessage = (e) => {
      if (inFlight?.key === e.data.key) {
        stream.receive({ request: inFlight!, plan: e.data.plan });
        inFlight = undefined;
      }
    };
    work.onerror = () => {
      work?.terminate();
      work = undefined;
      inFlight = undefined;
      stream.useSynchronousPlanner();
    };
  }
  const fog = new T.FogExp2(0xe7b398, 0.009);
  scene.fog = fog;
  const top = new T.Color(),
    horizon = new T.Color(),
    night = new T.Color(0x323346),
    nightTop = new T.Color(0x16182d),
    day = new T.Color(0xf0af8f),
    dayTop = new T.Color(0x9494b5),
    noon = new T.Color(0xaad8ec),
    blue = new T.Color(0x619ac4);
  function update(
    x: number,
    z: number,
    minutes: number,
    dt: number,
    quality: number,
    weather: Weather = "clear",
  ) {
    t += dt;
    stream.update(x, z, quality);
    horizonMesh.update(x, z, quality);
    wet +=
      (Number(weather === "rain" || weather === "storm") - wet) *
      (1 - Math.exp(-dt * 0.75));
    if (lastLight < 0 || Math.abs(minutes - lastLight) > 0.2) {
      lastLight = minutes;
      const elevation = Math.sin((minutes / 1440 - 0.25) * Math.PI * 2),
        twilight = T.MathUtils.clamp((elevation + 0.25) * 3.4, 0, 1),
        daylight = T.MathUtils.clamp(elevation * 2.2, 0, 1);
      horizon.copy(night).lerp(day, twilight).lerp(noon, daylight);
      top.copy(nightTop).lerp(dayTop, twilight).lerp(blue, daylight);
      for (let i = 0; i < p.count; i++) {
        const h = Math.max(0, p.getY(i) / 470);
        skyTint.copy(horizon).lerp(top, Math.min(1, h * 2.6));
        skyTint.toArray(colors, i * 3);
      }
      skyG.attributes.color.needsUpdate = true;
      fog.color.copy(horizon);
      hemi.intensity = 0.85 + twilight * 0.9;
      sun.intensity = 0.5 + twilight * 1.55;
      orb.visible = elevation > -0.26;
    }
    fog.density = 0.006 + wet * 0.007 + (weather === "fog" ? 0.008 : 0);
    sky.position.set(x, 0, z);
    orb.position.set(
      x - 90,
      Math.max(9, Math.sin((minutes / 1440 - 0.25) * Math.PI * 2) * 200 + 32),
      z - 380,
    );
    sun.position.set(x - 32, 43, z - 35);
    sun.target.position.set(x, 0, z);
    sea.position.set(1625, -0.12, z);
    if (dt === 0 || Math.floor(t * 12) !== Math.floor((t - dt) * 12)) {
      for (let i = 0; i < waves.length; i++) {
        const [xx, zz, w, phase] = waves[i];
        temp.position.set(
          xx + Math.sin(t * 0.45 + phase) * 0.65,
          -0.08,
          zz + Math.round(z / 160) * 160,
        );
        temp.scale.set(0.16, w * 0.025, w * (1 + 0.13 * Math.sin(t + phase)));
        temp.rotation.set(0, 0.22, 0);
        temp.updateMatrix();
        foam.setMatrixAt(i, temp.matrix);
      }
      foam.instanceMatrix.needsUpdate = true;
      foam.computeBoundingSphere();
    }
    rain.visible = wet > 0.05;
    rain.position.set(x, 3 - ((t * 12) % 5), z);
  }
  return {
    update,
    colliders: () => stream.footprints,
    chunkCount: () => stream.count,
    dispose: () => {
      work?.terminate();
      stream.dispose();
      scenery.dispose();
      horizonMesh.dispose();
      for (const obj of [sky, orb, sea, foam, rain]) {
        obj.geometry.dispose();
        obj.material.dispose();
      }
      foam.dispose();
      sun.shadow.dispose();
      root.removeFromParent();
      scene.fog = null;
    },
  };
}
