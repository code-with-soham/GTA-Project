import { it, expect } from "vitest";
import { hurt, recover } from "../../src/game/sandbox/recovery";
import { newGame } from "../../src/config";
it("absorbs damage with armor first and restores the player without negative balances", () => {
  const s = newGame();
  s.player.armor = 20;
  s.money = 14;
  s.wanted = 4;
  hurt(s.player, 35);
  expect(s.player.armor).toBe(0);
  expect(s.player.health).toBe(85);
  hurt(s.player, 110);
  expect(s.player.health).toBe(0);
  expect(recover(s, "WASTED")).toBe(14);
  expect(s.money).toBe(0);
  expect(s.wanted).toBe(0);
  expect(s.player.health).toBe(100);
  expect(s.player.z).toBe(-25);
});
