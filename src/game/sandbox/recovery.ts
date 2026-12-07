import type { GameState } from "../../types";
export const services = {
  WASTED: {
    name: "Ocean Hospital",
    x: 9.5,
    z: -25,
    fee: 100,
    yaw: -Math.PI / 2,
  },
  BUSTED: { name: "Harbor Police", x: -9.5, z: 25, fee: 50, yaw: Math.PI / 2 },
};
export type Outcome = keyof typeof services;
export function hurt(player: GameState["player"], amount: number) {
  const absorbed = Math.min(player.armor, amount);
  player.armor -= absorbed;
  player.health = Math.max(0, player.health - (amount - absorbed));
}
export function recover(s: GameState, outcome: Outcome) {
  const service = services[outcome];
  const fee = Math.min(s.money, service.fee);
  s.money -= fee;
  s.wanted = 0;
  s.inCar = false;
  s.car.speed = 0;
  Object.assign(s.player, {
    x: service.x,
    z: service.z,
    yaw: service.yaw,
    y: 0.02,
    health: 100,
    armor: 0,
    stamina: 100,
  });
  for (const v of [s.car, ...s.traffic]) {
    if (Math.hypot(s.player.x - v.x, s.player.z - v.z) < 3) s.player.z += 4;
  }
  return fee;
}
