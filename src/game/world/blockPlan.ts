import {
  BLOCK_SIZE,
  COAST_X,
  parcelsFor,
  randomFor,
  ROAD_HALF_WIDTH,
  type Parcel,
} from "./layout";

export const kinds = [
  "solid",
  "asphalt",
  "glass",
  "column",
  "trunk",
  "fronds",
  "light",
  "canopy",
  "sand",
] as const;
export type Kind = (typeof kinds)[number];
export type Sign = {
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  angle: number;
  name: number;
};
export type BlockPlan = {
  batches: Partial<Record<Kind, Float32Array>>;
  signs: Sign[];
};
type Piece = (
  kind: Kind,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  depth: number,
  color: number,
  angle?: number,
) => void;
const ivory = 0xf1e2c7;
const glass = 0xa1b5b6;
const shopGlass = 0x859c9b;
const steel = 0x505653;

function facade(parcel: Parcel, add: Piece, signs: Sign[], detail: number) {
  const { x, z, hx, hz, style, paint, trim, facing, floors, sign } = parcel;
  const w = hx * 2,
    d = hz * 2;
  const front = x + facing * hx,
    roadFace = -facing;
  const floorHeight = 2.85,
    groundHeight = 3.7;
  const height = groundHeight + floorHeight * floors;
  add("solid", x, height / 2 + 0.08, z, w, height, d, paint);
  // Continuous storefront glass, inset end piers and a projecting concrete canopy.
  add("glass", front + facing * 0.05, 1.8, z, 0.1, 2.75, d - 1.8, shopGlass);
  add("solid", front + facing * 0.7, 3.45, z, 1.9, 0.32, d + 0.8, ivory);
  for (let i = -2; i <= 2; i++) {
    add(
      "solid",
      front + facing * 0.11,
      1.75,
      z + (i * (d - 2)) / 4,
      0.3,
      3.5,
      0.3,
      trim,
    );
  }
  // Horizontal bands distinguish the Art Deco oceanfront from the inland offices.
  const floorStride = floors > 7 && detail === 0 ? 2 : 1;
  for (let level = 0; level < floors; level += floorStride) {
    const y = groundHeight + level * floorHeight + 1.3;
    const windowHeight = style === 1 ? 1.24 : 1.58;
    add("glass", x, y, z, w + 0.065, windowHeight, d + 0.065, glass);
    if (level % 2 === 0 || detail) {
      add(
        "solid",
        x,
        y - windowHeight / 2 - 0.1,
        z,
        w + 0.38,
        0.22,
        d + 0.38,
        ivory,
      );
    }
  }
  // Glass boxes share one tiling window texture. Concrete fins break up the mass.
  for (let bay = -1; bay <= 1; bay++) {
    const zz = z + bay * hz * 0.88;
    add(
      "solid",
      front + facing * 0.12,
      height / 2 + 1.95,
      zz,
      0.48,
      height - 3.6,
      style === 2 ? 1.45 : 0.54,
      paint,
    );
  }
  for (const side of [-1, 1]) {
    add(
      "solid",
      x + side * (hx - 0.38),
      height / 2,
      z - hz,
      0.83,
      height,
      0.44,
      paint,
    );
    add(
      "solid",
      x + side * (hx - 0.38),
      height / 2,
      z + hz,
      0.83,
      height,
      0.44,
      paint,
    );
  }
  add("solid", x, height + 0.22, z, w + 0.55, 0.44, d + 0.55, ivory);
  add("solid", x, height + 0.49, z, w, 0.14, d, trim);
  if (style === 0 || style === 3) {
    add(
      "solid",
      x - facing * 0.9,
      height + 1.25,
      z,
      w * 0.82,
      2,
      d * 0.77,
      paint,
    );
    add(
      "solid",
      x - facing * 0.9,
      height + 2.4,
      z,
      w * 0.83,
      0.32,
      d * 0.78,
      ivory,
    );
    add("solid", front, height / 2 + 2.2, z, 0.8, height + 3, 2.2, trim);
    for (let fin = -1; fin <= 1; fin++) {
      add(
        "solid",
        front + facing * 0.52,
        height / 2 + 2.45,
        z + fin * 0.72,
        0.34,
        height + 4 - Math.abs(fin) * 1.2,
        0.3,
        ivory,
      );
    }
  } else if (style === 1) {
    add("column", x - facing * (hx / 2), height + 0.8, z, 3.2, 1.6, 3.2, paint);
    add("solid", x, height + 1.2, z + hz * 0.45, 4, 2.1, 3, 0x92988c);
  } else {
    add("solid", x, height + 1.15, z, w * 0.7, 2.2, d * 0.6, paint);
    add("solid", x, height + 2.5, z, w * 0.62, 0.48, d * 0.55, trim);
  }
  // Each business has a sign facing the street and a blade sign facing the approach.
  const nameY = 4.7;
  add(
    "solid",
    front + facing * 0.22,
    nameY,
    z,
    0.4,
    1.28,
    Math.min(12.4, d * 0.67),
    trim,
  );
  signs.push({
    x: front + facing * 0.44,
    y: nameY,
    z,
    width: Math.min(12.1, d * 0.66),
    height: 1.18,
    angle: (facing * Math.PI) / 2,
    name: sign,
  });
  if (detail > 0) {
    const bladeX = front + facing * 1.8,
      bladeZ = z + hz * 0.74;
    add("solid", bladeX, 5.8, bladeZ, 3.7, 1.16, 0.22, trim);
    for (const s of [-1, 1])
      signs.push({
        x: bladeX,
        y: 5.8,
        z: bladeZ + s * 0.13,
        width: 3.5,
        height: 0.98,
        angle: s > 0 ? 0 : Math.PI,
        name: sign,
      });
    if (style === 1 || style === 2) {
      for (let awning = 0; awning < 9; awning++) {
        add(
          "solid",
          front + facing * 1.05,
          3.22,
          z - d * 0.36 + awning * d * 0.09,
          2.2,
          0.22,
          d * 0.09,
          awning % 2 ? 0xf0e1c6 : trim,
        );
        add(
          "solid",
          front + facing * 2.08,
          3.04,
          z - d * 0.36 + awning * d * 0.09,
          0.1,
          0.42,
          d * 0.09,
          awning % 2 ? 0xf0e1c6 : trim,
        );
      }
    }
    // Small hotel entrance with two glass panels, brass frame and a step.
    add(
      "solid",
      front + facing * 0.2,
      1.38,
      z - 2.6,
      0.22,
      2.74,
      2.22,
      0xc2a886,
    );
    add(
      "glass",
      front + facing * 0.35,
      1.38,
      z - 2.6,
      0.13,
      2.5,
      1.94,
      0x657671,
    );
    add("solid", front + facing * 0.72, 0.15, z - 2.6, 1.55, 0.23, 2.6, ivory);
  }
  void roadFace;
}

function palm(add: Piece, x: number, z: number, height: number, angle: number) {
  add("trunk", x, 0.08, z, height, height, height, 0xffffff, angle);
  add(
    "fronds",
    x + Math.sin(angle) * height * 0.054,
    height + 0.08,
    z + Math.cos(angle) * height * 0.054,
    height,
    height,
    height,
    0xffffff,
    angle,
  );
}

function bench(add: Piece, x: number, z: number) {
  for (const dz of [-0.74, 0.74]) {
    add("solid", x, 0.31, z + dz, 0.57, 0.48, 0.13, steel);
    add("solid", x + 0.26, 0.64, z + dz, 0.09, 0.94, 0.1, steel);
  }
  for (const dx of [-0.18, 0, 0.18])
    add("solid", x + dx, 0.58, z, 0.15, 0.09, 1.96, 0xa27856);
  for (const dy of [0.84, 1.02])
    add("solid", x + 0.28, dy, z, 0.11, 0.13, 1.96, 0xa27856);
}

function streetlamp(add: Piece, x: number, z: number, inward: number) {
  add("column", x, 0.36, z, 0.42, 0.72, 0.42, 0x596461);
  add("column", x, 3.15, z, 0.16, 5.96, 0.16, 0x73827d);
  add("solid", x + inward * 0.69, 6.1, z, 1.52, 0.12, 0.13, 0x687774);
  add("solid", x + inward * 1.27, 6.04, z, 0.72, 0.16, 0.32, steel);
  add("light", x + inward * 1.29, 5.94, z, 0.6, 0.05, 0.25, 0xffe3a7);
}

function stripes(add: Piece, bx: number, bz: number, shore: boolean) {
  const right = bx + BLOCK_SIZE;
  // A full centered marking owned by the block to the east or south of a road.
  for (const offset of [-0.13, 0.13]) {
    add("solid", bx + offset, 0.013, bz + 40, 0.1, 0.012, 60, 0xe7bc64);
    const length = shore ? 20 : 60;
    add(
      "solid",
      bx + 10 + length / 2,
      0.013,
      bz + offset,
      length,
      0.012,
      0.1,
      0xe7bc64,
    );
  }
  for (const side of [-1, 1]) {
    add("solid", bx + side * 5.3, 0.018, bz + 40, 0.09, 0.015, 60, 0xcccbc1);
    for (let n = 0; n < 8; n++) {
      const v = -5.1 + 1.45 * n;
      add("solid", bx + v, 0.02, bz + side * 8.7, 0.71, 0.016, 2, 0xe3ded0);
      if (!shore || side > 0)
        add("solid", bx + side * 8.7, 0.02, bz + v, 2, 0.016, 0.71, 0xe3ded0);
    }
  }
  if (!shore)
    add("solid", right - 1.2, 0.026, bz + 10.9, 5.2, 0.02, 0.23, 0xe3ded0);
}

function trafficSignal(add: Piece, x: number, z: number) {
  add("column", x, 2.4, z, 0.13, 4.8, 0.13, 0x57645f);
  add("solid", x, 4.25, z, 0.39, 1.1, 0.38, 0x39423b);
  for (let i = 0; i < 3; i++) {
    add(
      i === 2 ? "light" : "solid",
      x,
      4.56 - i * 0.31,
      z + 0.2,
      0.22,
      0.21,
      0.035,
      [0x753a32, 0x8b7642, 0x9fe7ad][i],
    );
  }
}

export function planBlock(
  seed: number,
  cx: number,
  cz: number,
  detail: number,
): BlockPlan {
  const pieces: Partial<Record<Kind, number[]>> = {};
  const signs: Sign[] = [];
  const add: Piece = (kind, x, y, z, w, h, d, color, angle = 0) => {
    (pieces[kind] ??= []).push(x, y, z, w, h, d, color, angle);
  };
  const bx = cx * BLOCK_SIZE,
    bz = cz * BLOCK_SIZE;
  const random = randomFor(seed + 4289, cx, cz);
  const shore = cx === 1;
  if (bx >= COAST_X) return { batches: {}, signs };
  const landWidth = shore ? 32 : 80;
  add(
    "asphalt",
    bx + landWidth / 2,
    -0.072,
    bz + 40,
    landWidth,
    0.14,
    80,
    0x77716f,
  );
  stripes(add, bx, bz, shore);
  const sidewalkW = shore ? 24 : 80 - 2 * ROAD_HALF_WIDTH;
  add(
    "solid",
    bx + ROAD_HALF_WIDTH + sidewalkW / 2,
    0.015,
    bz + 40,
    sidewalkW,
    0.13,
    65.6,
    0xb9b8a7,
  );
  // Joint lines and inset paving help ground the foreground at walking speed.
  if (detail)
    for (let k = 0; k < 12; k++) {
      const zz = bz + 9.2 + 5.2 * k;
      add("solid", bx + 9.4, 0.083, zz, 4.25, 0.008, 0.038, 0x99998b);
      if (!shore)
        add("solid", bx + 70.6, 0.083, zz, 4.25, 0.008, 0.038, 0x99998b);
    }
  if (shore) {
    add("solid", 108.2, -0.03, bz + 40, 9, 0.2, 80, 0xb6a084);
    add("sand", 119, -0.1, bz + 40, 13.5, 0.18, 80, 0xeecc99);
    for (let k = 0; k < (detail ? 4 : 2); k++) {
      const zz = bz + 13 + k * 15;
      palm(add, 110, zz, 7.6 + random() * 2.6, random() * Math.PI * 2);
      add("column", 117.5, 1.14, zz + 2, 0.07, 2.3, 0.07, 0x795b46);
      add("canopy", 117.5, 2.34, zz + 2, 3, 1, 3, k % 2 ? 0xe09378 : 0x9cbdb9);
      add(
        "solid",
        118,
        0.13,
        zz + 4,
        1.13,
        0.12,
        2.05,
        k % 2 ? 0xc1cebb : ivory,
        0.17,
      );
    }
  } else {
    for (const parcel of parcelsFor(seed, cx, cz))
      facade(parcel, add, signs, detail);
  }
  for (const side of shore ? [1] : [1, -1]) {
    const xx = side === 1 ? bx + 8.65 : bx + 71.35;
    const count = detail === 0 ? 2 : 4;
    for (let k = 0; k < count; k++) {
      const zz = bz + ((k + 0.5) * 61) / count + 9;
      add("solid", xx, 0.09, zz, 1.17, 0.04, 1.4, 0x887c69);
      palm(add, xx, zz, 7.7 + random() * 3.8, random() * Math.PI * 2);
    }
    streetlamp(add, xx, bz + 38, -side);
    if (detail) {
      bench(add, xx + side * 1.25, bz + 33);
      add("column", xx, 0.55, bz + 30.2, 0.55, 0.97, 0.55, 0x526b63);
      add("column", xx, 1.02, bz + 30.2, 0.59, 0.12, 0.59, 0x364740);
    }
  }
  trafficSignal(add, bx + 7.8, bz + 7.8);
  const batches: BlockPlan["batches"] = {};
  for (const kind of kinds)
    if (pieces[kind]) batches[kind] = new Float32Array(pieces[kind]);
  return { batches, signs };
}
