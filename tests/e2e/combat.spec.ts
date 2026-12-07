import { test, expect } from "@playwright/test";
import { newGame } from "../../src/config";
import { encode } from "../../src/persistence/saves";
test("select, aim, hit a pedestrian, reload and restore weapon progress", async ({
  page,
}) => {
  const s = newGame();
  Object.assign(s.player, { x: 9.5, z: 6, yaw: 0 });
  await page.addInitScript((raw) => {
    if (!localStorage.getItem("project-vice:save:slot-1"))
      localStorage.setItem("project-vice:save:slot-1", raw);
  }, encode(s));
  await page.goto("/?benchmark=1");
  await page.getByRole("button", { name: "Continue Game" }).click();
  await expect(page.getByRole("button", { name: "Pause game" })).toBeVisible({
    timeout: 60000,
  });
  await page.keyboard.press("Tab");
  await page.getByRole("button", { name: "Sidearms", exact: true }).click();
  await page.getByRole("button", { name: /Coral Nine/ }).click();
  await expect(page.locator(".weapon-hud")).toContainText("12 / 48");
  const canvas = page
    .getByRole("application")
    .or(page.locator("canvas"))
    .last();
  await canvas.hover();
  await page.mouse.down({ button: "right" });
  await expect(page.getByLabel("Aim reticle")).toBeVisible();
  await page.mouse.up({ button: "right" });
  await page.waitForTimeout(450);
  await page.mouse.click(
    (page.viewportSize()?.width ?? 1280) / 2,
    (page.viewportSize()?.height ?? 720) / 2,
  );
  await expect(page.locator(".weapon-hud")).toContainText("11 / 48");
  const combat = () =>
    page.evaluate(
      () =>
        (
          window as unknown as {
            viceMetrics: () => { combat: { hits: number; panicked: number } };
          }
        ).viceMetrics().combat,
    );
  const event = await combat();
  expect(event.hits).toBe(1);
  expect(event.panicked).toBeGreaterThan(0);
  await expect(page.getByLabel("2 wanted stars")).toBeVisible();
  await expect(page.locator(".heat")).toContainText(/Pursuit|Engaged/);
  await page.keyboard.press("r");
  await expect(page.locator(".weapon-hud")).toContainText("12 / 47");
  await page.keyboard.press("F6");
  await page.reload();
  await page.getByRole("button", { name: "Continue Game" }).click();
  await expect(page.locator(".weapon-hud")).toContainText("Coral Nine", {
    timeout: 60000,
  });
  await expect(page.locator(".weapon-hud")).toContainText("12 / 47");
});
