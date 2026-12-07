import * as T from "three";
import { asphaltTexture } from "./horizon";
import { SIGN_NAMES } from "./layout";
import type { BlockPlan, Kind } from "./blockPlan";
function fronds() {
  const positions: number[] = [],
    colors: number[] = [];
  const tri = (a: number[], b: number[], c: number[], color: T.Color) => {
    positions.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) colors.push(color.r, color.g, color.b);
  };
  for (let f = 0; f < 10; f++) {
    const a = f * 2.4,
      len = 0.32 + (f % 3) * 0.047,
      color = new T.Color([0x39593b, 0x4e6940, 0x657b48][f % 3]);
    const point = (t: number, side: number) => [
      Math.cos(a) * len * t - Math.sin(a) * side,
      0.16 * Math.sin(t * 2.85) - 0.125 * t + side * 0.04,
      Math.sin(a) * len * t + Math.cos(a) * side,
    ];
    for (let j = 0; j < 12; j++) {
      const t = j / 12,
        n = (j + 1) / 12,
        w = 0.056 * Math.sin(Math.PI * (t + 0.045));
      tri(point(t, -0.005), point(t, 0.005), point(n, 0), color);
      for (const s of [-1, 1])
        tri(
          point(t, 0),
          point(n, 0),
          point(Math.min(1, n + 0.07), s * w),
          color,
        );
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}
function trunk() {
  const g = new T.CylinderGeometry(0.015, 0.024, 1, 9, 8);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) + 0.5;
    p.setXYZ(i, p.getX(i), y, p.getZ(i) + 0.054 * y * y);
  }
  g.computeVertexNormals();
  return g;
}
function canvasTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!);
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
export function createScenery() {
  const grain = asphaltTexture(),
    road = new T.MeshStandardMaterial({ map: grain, roughness: 0.9 });
  const box = new T.BoxGeometry(),
    grey = new T.MeshStandardMaterial({ roughness: 0.9 }),
    palm = new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      roughness: 1,
    });
  const windows = canvasTexture(256, 32, (c) => {
    const grad = c.createLinearGradient(0, 0, 0, 32);
    grad.addColorStop(0, "#d1e3e0");
    grad.addColorStop(0.55, "#688795");
    grad.addColorStop(1, "#42616c");
    c.fillStyle = grad;
    c.fillRect(0, 0, 256, 32);
    for (let i = 0; i < 12; i++) {
      c.fillStyle = "#344b50";
      c.fillRect(i * 22, 0, 2, 32);
      if (i % 4 === 2) {
        c.fillStyle = "#d6b18a";
        c.fillRect(i * 22 + 2, 0, 18, 30);
      }
    }
  });
  const glass = new T.MeshStandardMaterial({ map: windows, roughness: 0.4 }),
    wood = new T.MeshStandardMaterial({ color: 0x8b7260 }),
    lamp = new T.MeshBasicMaterial();
  const geoms: Record<Kind, T.BufferGeometry> = {
    solid: box,
    asphalt: box,
    glass: box,
    column: new T.CylinderGeometry(0.5, 0.5, 1, 10),
    trunk: trunk(),
    fronds: fronds(),
    light: box,
    canopy: new T.ConeGeometry(0.5, 1, 10),
    sand: box,
  };
  const mats: Record<Kind, T.Material> = {
    solid: grey,
    asphalt: road,
    glass,
    column: grey,
    trunk: wood,
    fronds: palm,
    light: lamp,
    canopy: grey,
    sand: grey,
  };
  const signs = SIGN_NAMES.map((name) =>
    canvasTexture(256, 32, (c) => {
      c.fillStyle = "#333e41";
      c.fillRect(0, 0, 256, 32);
      c.font = "bold 23px Georgia";
      c.textAlign = "center";
      c.fillStyle = "#ffe7be";
      c.fillText(name, 128, 24, 246);
    }),
  );
  const signMats = signs.map((map) => new T.MeshBasicMaterial({ map })),
    plane = new T.PlaneGeometry(),
    obj = new T.Object3D(),
    tint = new T.Color();
  function build(plan: BlockPlan, near: boolean) {
    const group = new T.Group();
    for (const [k, values] of Object.entries(plan.batches)) {
      const kind = k as Kind;
      const mesh = new T.InstancedMesh(
        geoms[kind],
        mats[kind],
        values.length / 8,
      );
      for (let i = 0; i < values.length; i += 8) {
        obj.position.set(values[i], values[i + 1], values[i + 2]);
        obj.scale.set(values[i + 3], values[i + 4], values[i + 5]);
        obj.rotation.set(0, values[i + 7], 0);
        obj.updateMatrix();
        mesh.setMatrixAt(i / 8, obj.matrix);
        mesh.setColorAt(i / 8, tint.setHex(values[i + 6]));
      }
      mesh.receiveShadow = true;
      mesh.castShadow = near && ["solid", "trunk", "fronds"].includes(kind);
      mesh.computeBoundingSphere();
      group.add(mesh);
    }
    if (near)
      for (const s of plan.signs) {
        if (s.width < 4) continue;
        const m = new T.Mesh(plane, signMats[s.name]);
        m.position.set(s.x, s.y, s.z);
        m.rotation.y = s.angle;
        m.scale.set(s.width, s.height, 1);
        group.add(m);
      }
    return group;
  }
  return {
    build,
    unload: (g: T.Group) => {
      g.traverse((o) => {
        if (o instanceof T.InstancedMesh) o.dispose();
      });
      g.removeFromParent();
    },
    dispose: () => {
      new Set([
        ...Object.values(geoms),
        plane,
        ...Object.values(mats),
        ...signMats,
        ...signs,
        windows,
        grain,
      ]).forEach((r) => r.dispose());
    },
  };
}
