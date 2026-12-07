import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
type Row = [number, number, number, number];
function shell(rows: Row[]) {
  const pts: number[] = [];
  const rings = rows.map(([z, width, lo, hi]) => [
    [-width * 0.9, lo, z],
    [width * 0.9, lo, z],
    [width, lo + 0.09, z],
    [width * 0.91, hi, z],
    [-width * 0.91, hi, z],
    [-width, lo + 0.09, z],
  ]);
  const tri = (a: number[], b: number[], c: number[]) =>
    pts.push(...a, ...b, ...c);
  for (let r = 0; r < rings.length - 1; r++)
    for (let j = 0; j < 6; j++) {
      const k = (j + 1) % 6;
      tri(rings[r][j], rings[r + 1][j], rings[r][k]);
      tri(rings[r][k], rings[r + 1][j], rings[r + 1][k]);
    }
  for (const [idx, flip] of [
    [0, 1],
    [rings.length - 1, 0],
  ])
    for (let j = 1; j < 5; j++)
      tri(rings[idx][0], rings[idx][j + flip], rings[idx][j + 1 - flip]);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
  g.computeVertexNormals();
  return g;
}
export function createCar(color = 0x354c56) {
  const car = new T.Group(),
    parts = new Map<T.Material, T.BufferGeometry[]>();
  const paint = new T.MeshStandardMaterial({
      color,
      metalness: 0.3,
      roughness: 0.27,
      side: T.DoubleSide,
    }),
    black = new T.MeshStandardMaterial({ color: 0x202128, roughness: 0.58 }),
    glass = new T.MeshStandardMaterial({
      color: 0x394751,
      metalness: 0.32,
      roughness: 0.17,
      side: T.DoubleSide,
    }),
    rim = new T.MeshStandardMaterial({
      color: 0x9b9d9d,
      metalness: 0.55,
      roughness: 0.32,
    }),
    red = new T.MeshBasicMaterial({ color: 0xff493b }),
    white = new T.MeshBasicMaterial({ color: 0xffebc4 });
  const add = (
    m: T.Material,
    g: T.BufferGeometry,
    x = 0,
    y = 0,
    z = 0,
    rz = 0,
  ) => {
    g.rotateZ(rz);
    g.translate(x, y, z);
    const free = g.index ? g.toNonIndexed() : g;
    free.deleteAttribute("uv");
    if (free !== g) g.dispose();
    if (!parts.has(m)) parts.set(m, []);
    parts.get(m)!.push(free);
  };
  const box = (
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) => add(m, new T.BoxGeometry(w, h, d), x, y, z);
  add(
    paint,
    shell([
      [-2.13, 0.75, 0.26, 0.48],
      [-1.85, 0.98, 0.24, 0.61],
      [-0.75, 1, 0.22, 0.76],
      [0.58, 1, 0.22, 0.78],
      [1.58, 1, 0.25, 0.76],
      [2.03, 0.94, 0.29, 0.73],
    ]),
  );
  add(
    glass,
    shell([
      [-0.87, 0.88, 0.68, 0.735],
      [-0.24, 0.74, 0.72, 1.12],
      [0.52, 0.76, 0.73, 1.14],
      [1.26, 0.89, 0.72, 0.77],
    ]),
  );
  box(paint, 0, 1.13, 0.17, 1.42, 0.05, 0.76);
  box(black, 0, 0.37, 2.035, 1.79, 0.12, 0.05);
  box(black, 0, 0.3, -2.1, 1.65, 0.055, 0.12);
  for (const s of [-1, 1]) {
    box(red, s * 0.56, 0.58, 2.045, 0.62, 0.09, 0.035);
    box(white, s * 0.57, 0.488, -2.12, 0.42, 0.055, 0.05);
    box(paint, s * 0.99, 0.8, -0.47, 0.22, 0.11, 0.25);
    box(black, s * 0.986, 0.44, 0, 0.025, 0.04, 2.2);
    box(black, s * 0.59, 0.84, 1.68, 0.075, 0.2, 0.22);
    for (const z of [-1.33, 1.29]) {
      add(
        black,
        new T.CylinderGeometry(0.347, 0.347, 0.21, 20),
        s * 0.92,
        0.347,
        z,
        Math.PI / 2,
      );
      add(
        rim,
        new T.CylinderGeometry(0.231, 0.231, 0.027, 20),
        s * 1.025,
        0.347,
        z,
        Math.PI / 2,
      );
      add(
        black,
        new T.CylinderGeometry(0.173, 0.173, 0.029, 20),
        s * 1.041,
        0.347,
        z,
        Math.PI / 2,
      );
      for (let i = 0; i < 5; i++) {
        const g = new T.BoxGeometry(0.031, 0.045, 0.33);
        g.rotateX((i * Math.PI) / 5);
        add(rim, g, s * 1.055, 0.347, z);
      }
    }
  }
  box(paint, 0, 0.96, 1.73, 2.02, 0.075, 0.36);
  for (let i = 0; i < 6; i++)
    box(black, 0, 0.776, 1.28 + i * 0.069, 1.18, 0.027, 0.035);
  for (const [m, gs] of parts) {
    const g = mergeGeometries(gs);
    const mesh = new T.Mesh(g, m);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    car.add(mesh);
    gs.forEach((p) => p.dispose());
  }
  return car;
}
export function disposeActor(root: T.Object3D) {
  const resources = new Set<{ dispose: () => void }>();
  root.traverse((o) => {
    if (o instanceof T.Mesh) {
      resources.add(o.geometry);
      for (const m of [o.material].flat()) {
        resources.add(m);
        if (m.map) resources.add(m.map);
      }
      if (o instanceof T.SkinnedMesh) resources.add(o.skeleton);
    }
  });
  resources.forEach((o) => o.dispose());
  root.removeFromParent();
}
