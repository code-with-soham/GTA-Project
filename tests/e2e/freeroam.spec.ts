import { test, expect } from "@playwright/test";
test("title screen, settings, street controls, vehicle, save and refresh", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(
    info.project.name.includes("WebGL")
      ? "/?renderer=webgl&benchmark=1"
      : "/?benchmark=1",
  );
  await page
    .getByRole("button", { name: "Graphics settings", exact: true })
    .click();
  await page
    .getByText("Graphics quality")
    .locator("..")
    .locator("select")
    .selectOption("Low");
  if (info.project.name.includes("WebGPU"))
    await page
      .getByLabel("Rendering API on next launch")
      .selectOption("WebGPU");
  await page.getByRole("button", { name: "Close menu" }).click();
  await page.getByRole("button", { name: "World map", exact: true }).click();
  await expect(
    page.getByRole("img", { name: "Map of Vice Horizon" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Play Free Roam" }).click();
  await expect(page.getByRole("button", { name: "Pause game" })).toBeVisible({
    timeout: 60000,
  });
  const save = async () => {
    await page.keyboard.press("F6");
    return await page.evaluate(() =>
      JSON.parse(
        JSON.parse(localStorage.getItem("project-vice:save:slot-1")!).payload,
      ),
    );
  };
  const before = await save();
  await page.keyboard.down("w");
  await expect
    .poll(async () => (await save()).player.z, { timeout: 22000 })
    .toBeLessThan(4.2);
  await page.keyboard.up("w");
  await page.keyboard.press("f");
  await expect(page.locator(".speedo")).toBeVisible();
  await page.keyboard.down("w");
  await expect
    .poll(async () => (await save()).car.z, { timeout: 20000 })
    .toBeLessThan(-6);
  await page.keyboard.up("w");
  await page.keyboard.down("Space");
  await page.waitForTimeout(1200);
  await page.keyboard.up("Space");
  const driven = await save();
  expect(driven.inCar).toBe(true);
  expect(driven).not.toHaveProperty("mission");
  expect(driven.player.z).toBeLessThan(before.player.z);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Continue Game" }).click();
  await expect(page.locator(".speedo")).toBeVisible({ timeout: 60000 });
  const restored = await save();
  expect(Math.abs(restored.car.z - driven.car.z)).toBeLessThan(1.5);
  expect(restored).not.toHaveProperty("mission");
  expect(errors).toEqual([]);
});
