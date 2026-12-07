import type { Armory } from "./game/combat/armory";
import type { RoadVehicle, StreetVehicle } from "./game/vehicles/registry";
export type Weather = "clear" | "cloudy" | "rain" | "storm" | "fog";
export type Quality =
  | "Automatic Adaptive"
  | "Ultra Low"
  | "Low"
  | "Medium"
  | "High"
  | "Ultra"
  | "Cinematic";
export interface Settings {
  backend: "WebGL 2" | "WebGPU";
  quality: Quality;
  volume: number;
  music: number;
  sensitivity: number;
  muted: boolean;
  reducedMotion: boolean;
  bindings: Record<string, string>;
}
export interface GameState {
  version: 2;
  seed: number;
  player: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    health: number;
    armor: number;
    stamina: number;
  };
  car: RoadVehicle;
  traffic: StreetVehicle[];
  inCar: boolean;
  minutes: number;
  weather: Weather;
  money: number;
  bank: number;

  inventory: string[];
  achievements: string[];
  wanted: number;
  armory: Armory;
  playedSeconds: number;
}
export interface Telemetry {
  speed: number;
  nearCar: boolean;
  nearbyName?: string;
  occupied?: boolean;
  aiming?: boolean;
  hit?: boolean;
  defeated?: boolean;
  response?: string;
  outcome?: "WASTED" | "BUSTED";
  hurt?: boolean;
  reloading?: boolean;
  heading: number;
  fps: number;
}
export interface PerformanceStats {
  fps: number;
  averageFps: number;
  p95Ms: number;
  onePercentLow: number;
  drawCalls: number;
  triangles: number;
  bodies: number;
  npcs: number;
  chunks: number;
  renderer: string;
  scale: number;
  geometries: number;
  textures: number;
  combat?: { shots: number; hits: number; panicked: number; down: number };
  position?: { x: number; z: number };
  people?: {
    index: number;
    health: number;
    active: boolean;
    x: number;
    z: number;
    tilt: number;
  }[];
  contacts?: {
    player: number;
    traffic: number;
    speedBefore: number;
    speedAfter: number;
  };
  pedestrians?: number;
  vehicles?: number;
  officers?: number;
  response?: string;
  longTasks: number;
  longestTaskMs: number;
}
export type GameAction =
  | "pause"
  | "map"
  | "weapons"
  | "cheats"
  | "inventory"
  | "phone"
  | "interact"
  | "save"
  | "load";
export interface GameCallbacks {
  onTick: (state: GameState, telemetry: Telemetry) => void;
  onAction: (action: GameAction) => void;
  onNotify: (text: string) => void;
  onRecovery: () => void;
}
