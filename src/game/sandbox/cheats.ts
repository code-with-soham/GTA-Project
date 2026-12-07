import type { GameState } from "../../types";
export const cheats = {
  VICEMOSTWANTED: "Set five wanted stars",
  VICECLEAR: "Clear wanted level",
  VICEHEALTH: "Restore health",
  VICEARMOR: "Restore armor",
  VICECASH: "Add $100,000",
  VICENIGHT: "Set midnight",
  VICEDAY: "Set midday",
  VICERAIN: "Rain",
  VICESUN: "Clear skies",
} as const;
export type Cheat = keyof typeof cheats;
export function applyCheat(s: GameState, code: Cheat) {
  switch (code) {
    case "VICEMOSTWANTED":
      s.wanted = 5;
      break;
    case "VICECLEAR":
      s.wanted = 0;
      break;
    case "VICEHEALTH":
      s.player.health = 100;
      break;
    case "VICEARMOR":
      s.player.armor = 100;
      break;
    case "VICECASH":
      s.money = Math.min(1e12, s.money + 100000);
      break;
    case "VICENIGHT":
      s.minutes = 0;
      break;
    case "VICEDAY":
      s.minutes = 720;
      break;
    case "VICERAIN":
      s.weather = "rain";
      break;
    case "VICESUN":
      s.weather = "clear";
      break;
  }
}
