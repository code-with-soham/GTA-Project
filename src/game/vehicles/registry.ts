export const vehicles = {
  coupe: {
    name: "Marlin GT",
    style: "sport",
    width: 1.95,
    length: 4.2,
    height: 1.15,
    top: 41,
    acceleration: 7.8,
    steer: 1,
  },
  supercar: {
    name: "Solstice R",
    style: "sport",
    width: 2.08,
    length: 4.5,
    height: 1.04,
    top: 52,
    acceleration: 10.2,
    steer: 1.05,
  },
  sedan: {
    name: "Palma LX",
    style: "saloon",
    width: 1.84,
    length: 4.6,
    height: 1.48,
    top: 34,
    acceleration: 6.3,
    steer: 1,
  },
  suv: {
    name: "Cypress Trail",
    style: "wagon",
    width: 2,
    length: 4.8,
    height: 1.85,
    top: 32,
    acceleration: 5.8,
    steer: 0.87,
  },
  motorcycle: {
    name: "Vela 900",
    style: "bike",
    width: 0.8,
    length: 2.12,
    height: 1.2,
    top: 46,
    acceleration: 9.5,
    steer: 1.3,
  },
  scooter: {
    name: "Lido 50",
    style: "stepthrough",
    width: 0.7,
    length: 1.72,
    height: 1.07,
    top: 20,
    acceleration: 5.4,
    steer: 1.45,
  },
  pickup: {
    name: "Sawgrass Utility",
    style: "bed",
    width: 2.1,
    length: 5.2,
    height: 1.72,
    top: 31,
    acceleration: 5.4,
    steer: 0.86,
  },
  van: {
    name: "Portside Cargo",
    style: "cargo",
    width: 2.05,
    length: 5.1,
    height: 2.23,
    top: 27,
    acceleration: 4.8,
    steer: 0.83,
  },
  bus: {
    name: "Coastliner",
    style: "transit",
    width: 2.45,
    length: 8.8,
    height: 2.95,
    top: 21,
    acceleration: 3.3,
    steer: 0.64,
  },
  truck: {
    name: "Breakwater Box",
    style: "box",
    width: 2.35,
    length: 6.4,
    height: 2.8,
    top: 23,
    acceleration: 3.9,
    steer: 0.72,
  },
  police: {
    name: "Harbor Patrol",
    style: "patrol",
    width: 1.94,
    length: 4.72,
    height: 1.5,
    top: 40,
    acceleration: 7.6,
    steer: 0.98,
  },
  ambulance: {
    name: "County Rescue",
    style: "medic",
    width: 2.2,
    length: 5.8,
    height: 2.55,
    top: 31,
    acceleration: 5.3,
    steer: 0.79,
  },
  firetruck: {
    name: "Engine Eight",
    style: "ladder",
    width: 2.45,
    length: 7.2,
    height: 2.75,
    top: 25,
    acceleration: 4.2,
    steer: 0.7,
  },
} as const;
export type VehicleKind = keyof typeof vehicles;
export interface RoadVehicle {
  id: string;
  kind: VehicleKind;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  color: number;
  health: number;
  fuel: number;
}
export interface StreetVehicle extends RoadVehicle {
  occupied: boolean;
}
export const isBike = (kind: VehicleKind) =>
  kind === "motorcycle" || kind === "scooter";
export function initialFleet(seed: number): StreetVehicle[] {
  const kinds = Object.keys(vehicles) as VehicleKind[];
  const colors = [0x99635c, 0x396776, 0xc4a76a, 0x536353, 0x686580];
  return kinds.map((kind, i) => {
    const west = i % 2 === 0;
    const color =
      kind === "police"
        ? 0x26384b
        : kind === "ambulance"
          ? 0xe7e5d7
          : kind === "firetruck"
            ? 0xb84032
            : colors[(i + seed) % colors.length];
    const parked =
      kind === "motorcycle" || kind === "scooter" || kind === "pickup";
    return {
      id: "city-" + kind,
      kind,
      color,
      occupied: !parked,
      x: kind === "motorcycle" ? -5 : kind === "sedan" ? -3 : west ? -3 : -77,
      z:
        kind === "motorcycle"
          ? 12
          : kind === "sedan"
            ? 23
            : (i - 6) * 24 + ((seed % 11) - 5),
      yaw: west ? 0 : Math.PI,
      speed: 0,
      health: 100,
      fuel: 100,
    };
  });
}
