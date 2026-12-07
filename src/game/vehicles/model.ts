import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createCar } from "../actors/car";
import { isBike, vehicles, type RoadVehicle } from "./registry";

export function roadModel(v: RoadVehicle) {
  const spec = vehicles[v.kind],
    { width: w, length: l, height: h, style } = spec;
  if (style === "sport") {
    const model = createCar(v.color);
    model.scale.set(w / 1.95, h / 1.15, l / 4.2);
    return model;
  }
  const model = new T.Group(),
    batches = new Map<number, T.BufferGeometry[]>();
  const paint = v.color,
    rubber = 0x22252a,
    glass = 0x374c58,
    metal = 0xa2adb0;
  const add = (
    color: number,
    geo: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
  ) => {
    geo.translate(x, y, z);
    if (!batches.has(color)) batches.set(color, []);
    batches.get(color)!.push(geo);
  };
  const box = (
    color: number,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
  ) => add(color, new T.BoxGeometry(width, height, depth), x, y, z);
  const wheel = (x: number, z: number, r: number, t: number) => {
    for (const [color, radius, thick] of [
      [rubber, r, t],
      [metal, r * 0.51, t + 0.012],
    ]) {
      add(
        color,
        new T.CylinderGeometry(radius, radius, thick, 14).rotateZ(Math.PI / 2),
        x,
        r,
        z,
      );
    }
  };
  if (isBike(v.kind)) {
    const r = l * 0.165;
    for (const sign of [-1, 1]) wheel(0, sign * l * 0.33, r, w * 0.31);
    box(metal, 0, 0.51, 0, 0.21, 0.16, l * 0.75);
    box(paint, 0, 0.68, -0.12, w * 0.61, 0.32, l * 0.32);
    box(rubber, 0, 0.76, 0.33, w * 0.57, 0.13, l * 0.37);
    for (const sign of [-1, 1])
      box(metal, sign * 0.115, 0.6, -l * 0.33, 0.049, 0.65, 0.066);
    box(metal, 0, h - 0.09, -l * 0.3, w, 0.047, 0.06);
    box(0xffe8b1, 0, h - 0.18, -l * 0.34, 0.18, 0.14, 0.1);
    box(0xd84947, 0, 0.69, l * 0.44, 0.15, 0.078, 0.04);
    if (style === "stepthrough")
      box(paint, 0, 0.52, -0.28, w * 0.7, 0.72, 0.12);
  } else {
    const r = Math.min(0.48, w * 0.195);
    for (const side of [-1, 1])
      for (const end of [-1, 1])
        wheel(side * w * 0.433, end * l * 0.31, r, w * 0.15);
    box(paint, 0, r + 0.19, 0, w, 0.52, l);
    const cargo = ["bed", "box", "medic", "ladder"].includes(style);
    const cabinDepth = cargo
      ? l * 0.31
      : style === "saloon" || style === "patrol"
        ? l * 0.49
        : l * 0.84;
    const cabinZ = cargo ? -l * 0.29 : style === "transit" ? 0 : 0.07;
    const base = r + 0.45,
      top = cargo ? Math.min(1.85, h) : h;
    box(glass, 0, (base + top) / 2, cabinZ, w * 0.9, top - base, cabinDepth);
    box(paint, 0, top, cabinZ, w * 0.93, 0.1, cabinDepth);
    for (const side of [-1, 1]) {
      for (let j = 0; j < 4; j++)
        box(
          paint,
          side * w * 0.451,
          (base + top) / 2,
          cabinZ + cabinDepth * (j / 3 - 0.5),
          0.034,
          top - base,
          0.071,
        );
      box(0xfce6b7, side * w * 0.34, r + 0.28, -l / 2, 0.32, 0.13, 0.035);
      box(0xe34a40, side * w * 0.34, r + 0.25, l / 2, 0.26, 0.14, 0.038);
    }
    if (style === "bed") {
      box(rubber, 0, base, 0.16 * l, w * 0.91, 0.07, l * 0.52);
      for (const sign of [-1, 1])
        box(paint, sign * w * 0.46, base + 0.14, 0.17 * l, 0.1, 0.35, l * 0.59);
      box(paint, 0, base + 0.14, l * 0.465, w, 0.35, 0.1);
    } else if (cargo) {
      box(
        style === "box" ? 0xd0cbb9 : paint,
        0,
        (base + h) / 2,
        l * 0.17,
        w,
        h - base,
        l * 0.63,
      );
      if (style === "medic")
        for (const s of [-1, 1]) {
          box(0xc3483e, s * w * 0.501, h * 0.7, l * 0.15, 0.02, 0.34, 0.12);
          box(0xc3483e, s * w * 0.501, h * 0.7, l * 0.15, 0.02, 0.12, 0.34);
        }
      if (style === "ladder")
        for (const s of [-1, 1])
          box(metal, s * 0.22, h + 0.08, 0, 0.07, 0.12, l * 0.87);
    }
    if (style === "patrol" || style === "medic" || style === "ladder") {
      for (const sign of [-1, 1])
        box(
          sign > 0 ? 0x4a8dce : 0xde5652,
          sign * 0.26,
          top + 0.12,
          cabinZ,
          0.5,
          0.14,
          0.24,
        );
    }
  }
  for (const [color, geos] of batches) {
    const geometry = mergeGeometries(geos);
    const mesh = new T.Mesh(
      geometry,
      new T.MeshStandardMaterial({ color, roughness: 0.52, metalness: 0.17 }),
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    model.add(mesh);
    geos.forEach((g) => g.dispose());
  }
  return model;
}
