export const BLOCK_SIZE = 80;
export const COAST_X = 125;
export const ROAD_HALF_WIDTH = 7.2;
export type Footprint = { x: number; z: number; hx: number; hz: number };
export type Parcel = Footprint & {
  floors: number;
  style: number;
  paint: number;
  trim: number;
  sign: number;
  facing: 1 | -1;
};

export const SIGN_NAMES = [
  "MIRAMAR",
  "PALM RADIO",
  "CORAL CLUB",
  "SOLANA",
  "AZURE",
  "TIDE ROOM",
  "SUNSET INN",
  "CIELO",
  "OCEANA",
  "CASA FLORA",
  "THE PALMS",
  "ISLA",
  "VISTA",
  "SUNDIAL",
  "GULL MOTEL",
  "LIDO",
  "OCEAN HOSPITAL",
  "HARBOR POLICE",
] as const;

const paints = [
  0xf3d6b4, 0xefad99, 0x9ed0c4, 0xe9d6be, 0xa5c4d3, 0xc3adc3, 0xe6b79d,
  0xefddb0,
];
const trims = [
  0x77aeac, 0xa35452, 0x478c89, 0x899e98, 0x648f9c, 0xa1748b, 0xa86d54,
  0xa5a17a,
];

export function randomFor(seed: number, cx: number, cz: number) {
  let state =
    (seed ^
      Math.imul(cx + 1597, 0x27d4eb2d) ^
      Math.imul(cz - 3391, 0x165667b1)) >>>
    0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let n = Math.imul(state ^ (state >>> 15), state | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

export function parcelsFor(seed: number, cx: number, cz: number): Parcel[] {
  if (cx >= 1) return [];
  const random = randomFor(seed, cx, cz);
  const list: Parcel[] = [];
  for (let col = 0; col < 2; col++) {
    for (let row = 0; row < 2; row++) {
      const style = Math.floor(random() * 4);
      const palette = Math.floor(random() * paints.length);
      const downtown = cx < -1;
      const floors = downtown
        ? 7 + Math.floor(random() * 10)
        : 2 + Math.floor(random() * 4);
      const facing = col === 0 ? -1 : 1;
      const sign =
        cx === 0 && cz === -1 && col === 0 && row === 1
          ? 16
          : cx === -1 && cz === 0 && col === 1 && row === 0
            ? 17
            : Math.abs(cz * 7 + cx * 3 + col * 9 + row * 5) % 16;
      list.push({
        x: cx * BLOCK_SIZE + (col === 0 ? 25 : 55),
        z: cz * BLOCK_SIZE + (row === 0 ? 25 : 55),
        hx: 10.1 + random() * 2.1,
        hz: 10.3 + random() * 2.1,
        floors,
        style,
        paint: paints[palette],
        trim: trims[palette],
        sign,
        facing,
      });
    }
  }
  return list;
}

export function activeBlocks(x: number, z: number, radius: number) {
  const centerX = Math.floor(x / BLOCK_SIZE);
  const centerZ = Math.floor(z / BLOCK_SIZE);
  const cells: { cx: number; cz: number; distance: number }[] = [];
  for (let cx = centerX - radius; cx <= centerX + radius; cx++) {
    for (let cz = centerZ - radius; cz <= centerZ + radius; cz++) {
      if (cx * BLOCK_SIZE >= COAST_X) continue;
      const dx = (cx + 0.5) * BLOCK_SIZE - x;
      const dz = (cz + 0.5) * BLOCK_SIZE - z;
      cells.push({ cx, cz, distance: dx * dx + dz * dz });
    }
  }
  return cells.sort((a, b) => a.distance - b.distance);
}
