import { newArmory, validArmory } from "../game/combat/armory";
import {
  initialFleet,
  vehicles,
  type RoadVehicle,
} from "../game/vehicles/registry";
import type { GameState, Settings } from "../types";
import { defaultSettings, newGame, qualities } from "../config";
const prefix = "project-vice:";
const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const number = (v: unknown, lo: number, hi: number): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;
const strings = (v: unknown): v is string[] =>
  Array.isArray(v) &&
  v.length <= 64 &&
  v.every((x) => typeof x === "string" && x.length < 128);
function checksum(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++)
    h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(16);
}
export function validate(v: unknown): GameState {
  if (!object(v)) throw Error("Invalid save file.");
  if (v.version === 0) {
    const defaults = newGame();
    return validate({
      ...defaults,
      ...v,
      traffic:
        v.car && !v.traffic ? undefined : (v.traffic ?? defaults.traffic),
      version: 1,
    });
  }
  if (v.version === 1) {
    const migrated = { ...v, version: 2 };
    Reflect.deleteProperty(migrated, "mission");
    return validate({
      ...migrated,
      inventory: strings(v.inventory)
        ? v.inventory.filter((x) => x !== "Sealed parcel")
        : v.inventory,
      achievements: strings(v.achievements)
        ? v.achievements.filter((x) => x !== "First Delivery")
        : v.achievements,
    });
  }
  const p = v.player,
    c = v.car;
  if (
    v.version !== 2 ||
    !object(p) ||
    !object(c) ||
    !number(v.seed, 0, 0xffffffff) ||
    !Number.isInteger(v.seed) ||
    !number(v.minutes, 0, 1440) ||
    !number(v.playedSeconds, 0, 1e10) ||
    !number(v.money, 0, 1e12) ||
    !number(v.bank, 0, 1e12) ||
    !number(v.wanted, 0, 5) ||
    !Number.isInteger(v.wanted) ||
    !["clear", "rain", "storm", "fog", "cloudy"].includes(String(v.weather)) ||
    typeof v.inCar !== "boolean" ||
    !strings(v.inventory) ||
    !strings(v.achievements) ||
    ![p.x, p.z, c.x, c.z].every((n) => number(n, -8000, 8000)) ||
    !number(p.y, -1, 500) ||
    ![p.yaw, c.yaw].every((n) => number(n, -1e8, 1e8)) ||
    ![p.health, p.stamina, p.armor, c.health, c.fuel].every((n) =>
      number(n, 0, 100),
    ) ||
    !number(c.color, 0, 0xffffff) ||
    !number(c.speed, -200, 200)
  )
    throw Error("This save has invalid or unsupported data.");
  // Early free-roam and story saves both used a single coupe.
  const singleCar =
    c.kind === undefined && c.id === undefined && v.traffic === undefined;
  const car = singleCar ? { ...c, id: "starter", kind: "coupe" } : c;
  const traffic = singleCar ? initialFleet(v.seed as number) : v.traffic;
  const validVehicle = (entry: unknown): entry is RoadVehicle =>
    object(entry) &&
    typeof entry.id === "string" &&
    /^(starter|city-[a-z]+)$/.test(entry.id) &&
    typeof entry.kind === "string" &&
    Object.prototype.hasOwnProperty.call(vehicles, entry.kind) &&
    [entry.x, entry.z].every((value) => number(value, -8000, 8000)) &&
    number(entry.yaw, -1e8, 1e8) &&
    number(entry.speed, -200, 200) &&
    number(entry.color, 0, 0xffffff) &&
    [entry.health, entry.fuel].every((value) => number(value, 0, 100));
  if (
    !validVehicle(car) ||
    !Array.isArray(traffic) ||
    traffic.length > 32 ||
    !traffic.every(
      (t) => object(t) && typeof t.occupied === "boolean" && validVehicle(t),
    ) ||
    new Set([car.id, ...traffic.map((t) => t.id)]).size !== traffic.length + 1
  )
    throw Error("Invalid vehicle roster.");
  const armory = v.armory === undefined ? newArmory() : v.armory;
  if (!validArmory(armory)) throw Error("Invalid weapon inventory.");
  return { ...v, car, traffic, armory } as unknown as GameState;
}
export interface Saved {
  date: string;
  state: GameState;
  recovered?: boolean;
}
export function encode(state: GameState) {
  const payload = JSON.stringify(validate(state));
  return JSON.stringify({
    format: "vice-save",
    version: 1,
    date: new Date().toISOString(),
    checksum: checksum(payload),
    payload,
  });
}
export function decode(raw: string): Saved {
  if (raw.length > 250000) throw Error("Save file exceeds 250 KB.");
  const data: unknown = JSON.parse(raw);
  if (object(data) && data.version === 0)
    return { date: new Date().toISOString(), state: validate(data) };
  if (
    !object(data) ||
    data.format !== "vice-save" ||
    data.version !== 1 ||
    typeof data.payload !== "string" ||
    checksum(data.payload) !== data.checksum ||
    typeof data.date !== "string" ||
    !Number.isFinite(Date.parse(data.date))
  )
    throw Error("Save integrity check failed.");
  return { date: data.date, state: validate(JSON.parse(data.payload)) };
}
export class Saves {
  constructor(private storage: () => Storage = () => localStorage) {}
  private key(slot: number) {
    if (![1, 2, 3].includes(slot)) throw Error("Invalid slot.");
    return prefix + "save:slot-" + slot;
  }
  read(slot: number): Saved | null {
    const key = this.key(slot);
    for (const suffix of ["", ":backup"]) {
      try {
        const raw = this.storage().getItem(key + suffix);
        if (raw) return { ...decode(raw), recovered: !!suffix };
      } catch {
        /* Attempt recovery. */
      }
    }
    return null;
  }
  write(slot: number, state: GameState) {
    const raw = encode(state),
      store = this.storage(),
      key = this.key(slot),
      old = store.getItem(key);
    if (old) {
      let valid = false;
      try {
        decode(old);
        valid = true;
      } catch {
        /* Preserve the valid backup. */
      }
      if (valid) store.setItem(key + ":backup", old);
    }
    store.setItem(key, raw);
  }
  clear(slot: number) {
    const k = this.key(slot);
    this.storage().removeItem(k + ":backup");
    this.storage().removeItem(k);
  }
  settings(): Settings {
    let s: Partial<Settings> = {};
    try {
      s =
        JSON.parse(this.storage().getItem(prefix + "settings:v1") || "{}") ||
        {};
    } catch {
      /* use defaults */
    }
    const defaults = structuredClone(defaultSettings);
    if (s.backend === "WebGPU" || s.backend === "WebGL 2")
      defaults.backend = s.backend;
    if (qualities.includes(s.quality!)) defaults.quality = s.quality!;
    for (const prop of ["volume", "music", "sensitivity"] as const)
      if (
        number(
          s[prop],
          prop === "sensitivity" ? 0.12 : 0,
          prop === "sensitivity" ? 3 : 1,
        )
      )
        defaults[prop] = s[prop]!;
    for (const prop of ["muted", "reducedMotion"] as const)
      if (typeof s[prop] === "boolean") defaults[prop] = s[prop]!;
    if (object(s.bindings)) {
      if (
        s.bindings.save === "F5" &&
        s.bindings.journal === "KeyJ" &&
        !Object.entries(s.bindings).some(([k, v]) => k !== "save" && v === "F6")
      )
        s.bindings.save = "F6";
      const bindings = {
        ...defaults.bindings,
        ...Object.fromEntries(
          Object.entries(s.bindings).filter(
            ([k, v]) =>
              k in defaults.bindings && typeof v === "string" && v.length < 32,
          ),
        ),
      };
      if (
        new Set(Object.values(bindings)).size === Object.keys(bindings).length
      )
        defaults.bindings = bindings;
    }
    return defaults;
  }
  preferences(settings: Settings) {
    this.storage().setItem(prefix + "settings:v1", JSON.stringify(settings));
  }
}
export const saves = new Saves();
