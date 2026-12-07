import { test, expect } from "@playwright/test";
test("menu input, portable saves and focus-loss pause", async ({ page }) => {
  await page.goto("/?renderer=webgl");
  await page.getByRole("button", { name: "Play Free Roam" }).click();
  await expect(page.getByRole("button", { name: "Pause game" })).toBeVisible({
    timeout: 60000,
  });
  await page.keyboard.down("w");
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(
    page.getByRole("heading", { name: "Game paused" }),
  ).toBeVisible();
  await page.keyboard.up("w");
  await page.getByRole("button", { name: "Save & load" }).click();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const download = await downloading;
  await page.getByLabel("Transfer slot").selectOption("2");
  await page
    .locator("input[type=file]")
    .setInputFiles((await download.path())!);
  await expect(
    page.getByText("Save imported. Select Load to play."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close menu" }).click();
  await page.keyboard.press("i");
  await page.getByLabel("Wear backpack").check();
  await page.keyboard.press("Escape");
  await page.keyboard.press("F6");
  const files = await page.evaluate(() =>
    [1, 2].map((n) =>
      JSON.parse(
        JSON.parse(localStorage.getItem("project-vice:save:slot-" + n)!)
          .payload,
      ),
    ),
  );
  expect(files[0].inventory).toContain("Backpack worn");
  expect(files[1].inventory).not.toContain("Backpack worn");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Save & load" }).click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Delete slot 1" }).click();
  await expect(page.getByRole("button", { name: "Play Free Roam" })).toBeVisible();
  await page.reload();
  expect(
    await page.evaluate(() => localStorage.getItem("project-vice:save:slot-1")),
  ).toBeNull();
});

test("falls back to WebGL 2 when a selected WebGPU adapter is unavailable", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "gpu", {
      value: undefined,
      configurable: true,
    }),
  );
  await page.goto("/?renderer=webgpu&benchmark=1");
  await page.getByRole("button", { name: "Play Free Roam" }).click();
  await expect(page.getByRole("button", { name: "Pause game" })).toBeVisible({
    timeout: 60000,
  });
  const backend = await page.evaluate(
    () =>
      (
        window as unknown as { viceMetrics(): { renderer: string } }
      ).viceMetrics().renderer,
  );
  expect(backend).toBe("WebGL 2");
});
