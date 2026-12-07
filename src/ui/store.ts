import { create } from "zustand";
import { newGame } from "../config";
import type { GameState, Telemetry } from "../types";
export const useLive = create<{ state: GameState; telemetry: Telemetry }>(
  () => ({
    state: newGame(),
    telemetry: { speed: 0, nearCar: false, heading: 0, fps: 0 },
  }),
);
