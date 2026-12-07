export const classes = [
  "Unarmed",
  "Melee",
  "Sidearms",
  "Revolvers",
  "Compact",
  "Scatter",
  "Rifles",
  "Precision",
  "Heavy",
  "Burst",
] as const;
export interface Weapon {
  id: string;
  group: number;
  name: string;
  power: number;
  capacity: number;
  interval: number;
  reach: number;
  pellets: number;
  radius: number;
}
const variants: [string, number, number, number][][] = [
  [["Bare hands", 18, 0, 0.45]],
  [
    ["Boardwalk Baton", 28, 0, 0.51],
    ["Pier Paddle", 37, 0, 0.67],
    ["Reef Club", 32, 0, 0.57],
  ],
  [
    ["Coral Nine", 26, 12, 0.24],
    ["Palmetto", 22, 16, 0.19],
    ["Neon Finch", 31, 9, 0.32],
  ],
  [
    ["Tidewheel", 39, 6, 0.39],
    ["Sundial", 46, 5, 0.49],
  ],
  [
    ["Skimmer", 14, 24, 0.1],
    ["Mako Mini", 16, 22, 0.12],
    ["Chroma Bee", 12, 32, 0.08],
  ],
  [
    ["Seaspray", 12, 5, 0.7],
    ["Palma Fan", 10, 8, 0.54],
    ["Drift Comet", 15, 4, 0.84],
  ],
  [
    ["Ridgeline", 24, 24, 0.16],
    ["Seaglass", 20, 30, 0.13],
    ["Monsoon", 27, 18, 0.22],
  ],
  [
    ["Nightglass", 68, 4, 0.95],
    ["Halo Needle", 54, 6, 0.76],
  ],
  [
    ["Arc Drum", 20, 48, 0.12],
    ["Breaker Coil", 44, 12, 0.4],
  ],
  [
    ["Nova Pop", 40, 4, 0.9],
    ["Aurora Bloom", 33, 6, 0.73],
    ["Lagoon Star", 51, 3, 1.08],
  ],
];
export const weapons: Weapon[] = variants.flatMap((group, index) =>
  group.map(([name, power, capacity, interval]) => ({
    id: name.toLowerCase().replaceAll(" ", "-"),
    group: index,
    name,
    power,
    capacity,
    interval,
    reach: [2.1, 2.6, 42, 50, 38, 24, 64, 95, 57, 43][index],
    pellets: index === 5 ? 5 : 1,
    radius: index === 9 ? 4 : 0,
  })),
);
export interface Armory {
  selected: string;
  ammo: Record<string, { loaded: number; reserve: number }>;
  hits: number;
  shots: number;
}
export const weaponById = new Map(weapons.map((w) => [w.id, w]));
export function newArmory(): Armory {
  return {
    selected: weapons[0].id,
    ammo: Object.fromEntries(
      weapons.map((w) => [
        w.id,
        { loaded: w.capacity, reserve: w.capacity * 4 },
      ]),
    ),
    hits: 0,
    shots: 0,
  };
}
export function validArmory(value: unknown): value is Armory {
  if (!value || typeof value !== "object") return false;
  const a = value as Armory;
  const count = (n: number) => Number.isSafeInteger(n) && n >= 0 && n <= 1e12;
  return (
    weaponById.has(a.selected) &&
    count(a.hits) &&
    count(a.shots) &&
    !!a.ammo &&
    Object.keys(a.ammo).length === weapons.length &&
    weapons.every((w) => {
      const slot = a.ammo[w.id];
      return (
        slot &&
        count(slot.loaded) &&
        slot.loaded <= w.capacity &&
        count(slot.reserve)
      );
    })
  );
}
export function reload(a: Armory) {
  const w = weaponById.get(a.selected)!,
    slot = a.ammo[w.id];
  const transfer = Math.min(w.capacity - slot.loaded, slot.reserve);
  slot.loaded += transfer;
  slot.reserve -= transfer;
  return transfer;
}
export function fire(a: Armory) {
  const w = weaponById.get(a.selected)!,
    slot = a.ammo[w.id];
  if (w.capacity && slot.loaded === 0) return false;
  if (w.capacity) slot.loaded--;
  a.shots++;
  return true;
}
