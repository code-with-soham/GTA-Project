import { test, expect } from "@playwright/test";
import { newGame } from "../../src/config";
import { encode } from "../../src/persistence/saves";

test("walk to a motorcycle, ride, step off and restore the same vehicle", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Play Free Roam" }).click();
  await expect(page.getByRole("button", { name: "Pause game" })).toBeVisible({
    timeout: 60000,
  });
  await page.keyboard.down("a");
  await expect(page.locator(".hud-help")).toContainText("Vela 900", {
    timeout: 9000,
  });
  await page.keyboard.up("a");
  await page.keyboard.press("f");
  await expect(page.locator(".speedo")).toContainText("Vela 900");
  await page.keyboard.down("w");
  await expect
    .poll(async () => Number(await page.locator(".speedo strong").innerText()))
    .toBeGreaterThan(4);
  await page.keyboard.up("w");
  await page.keyboard.down("Space");
  await expect(page.locator(".speedo strong")).toHaveText("0");
  await page.keyboard.up("Space");
  await page.keyboard.press("f");
  await expect(page.locator(".speedo")).toBeHidden();
  await page.keyboard.press("F6");
  await page.reload();
  await page.getByRole("button", { name: "Continue Game" }).click();
  await expect(page.locator(".hud-help")).toContainText("Vela 900", {
    timeout: 60000,
  });
});
test("take over an occupied sedan, collide and reload its condition", async ({
  page,
}) => {
  const state = newGame();
  state.player.x = -3;
  state.player.z = 25;
  const obstacle = state.traffic.find((v) => v.kind === "truck")!;
  Object.assign(obstacle, { x: -3, z: -17, occupied: false });
  const saved = encode(state);
  await page.addInitScript((raw) => {
    if (!localStorage.getItem("project-vice:save:slot-1"))
      localStorage.setItem("project-vice:save:slot-1", raw);
  }, saved);
  await page.goto("/");
  await page.getByRole("button", { name: "Continue Game" }).click();
  await expect(page.locator(".hud-help")).toContainText(
    "Take vehicle · Palma LX",
    { timeout: 60000 },
  );
  await page.keyboard.press("f");
  await expect(page.getByLabel("1 wanted stars")).toBeVisible();
  await expect(page.locator(".speedo")).toContainText("Palma LX");
  await page.keyboard.down("w");
  await expect(page.locator(".speedo small")).not.toContainText(
    "100% condition",
    { timeout: 18000 },
  );
  await page.keyboard.up("w");
  await page.keyboard.press("F6");
  const condition = await page.locator(".speedo small").innerText();
  await page.reload();
  await page.getByRole("button", { name: "Continue Game" }).click();
  await expect(page.locator(".speedo small")).toHaveText(condition, {
    timeout: 60000,
  });
});
