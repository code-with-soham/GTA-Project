import { newArmory } from "./game/combat/armory";
import { initialFleet } from "./game/vehicles/registry";
import type { GameState, Settings, Quality } from "./types";
export const qualities: Quality[] = [
  "Automatic Adaptive",
  "Ultra Low",
  "Low",
  "Medium",
  "High",
  "Ultra",
  "Cinematic",
];
export const defaultSettings: Settings = {
  backend: "WebGL 2",
  quality: "Automatic Adaptive",
  volume: 0.65,
  music: 0.35,
  sensitivity: 1,
  muted: false,
  reducedMotion: false,
  bindings: {
    forward: "KeyW",
    back: "KeyS",
    left: "KeyA",
    right: "KeyD",
    sprint: "ShiftLeft",
    jump: "Space",
    crouch: "ControlLeft",
    interact: "KeyE",
    vehicle: "KeyF",
    weapons: "Tab",
    reload: "KeyR",
    camera: "KeyV",
    map: "KeyM",
    pause: "Escape",
    save: "F6",
    load: "F9",
    inventory: "KeyI",
    phone: "KeyG",
    cheats: "F2",
    horn: "KeyH",
    lookBehind: "KeyC",
  },
};
export const newGame = (seed = 61985): GameState => ({
  version: 2,
  seed,
  player: {
    x: 3,
    y: 0.015,
    z: 12,
    yaw: 0,
    health: 100,
    armor: 0,
    stamina: 100,
  },
  traffic: initialFleet(seed),
  car: {
    id: "starter",
    kind: "coupe",
    x: 6,
    z: 2,
    yaw: 0,
    speed: 0,
    color: 0x3a555d,
    health: 100,
    fuel: 100,
  },
  inCar: false,
  minutes: 1115,
  weather: "clear",
  money: 250,
  bank: 0,

  inventory: ["Car keys"],
  achievements: [],
  wanted: 0,
  armory: newArmory(),
  playedSeconds: 0,
});
export const keyLabel = (code: string) =>
  code
    .replace(/^Key|^Digit/g, "")
    .replace("ControlLeft", "Ctrl")
    .replace("ShiftLeft", "Shift")
    .replace("Escape", "Esc");
export const clockLabel = (minutes: number) =>
  [Math.floor(minutes / 60) % 24, Math.floor(minutes) % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
