import { test, expect } from "@playwright/test";
test("typed sandbox code can be reset without overwriting the clean save", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Play Free Roam" }).click();
  await expect(page.getByRole("button", { name: "Pause game" })).toBeVisible({
    timeout: 60000,
  });
  await page.keyboard.press("F6");
  const payload = () =>
    page.evaluate(() =>
      JSON.parse(
        JSON.parse(localStorage.getItem("project-vice:save:slot-1")!).payload,
      ),
    );
  const clean = await payload();
  await page.keyboard.press("F2");
  await page.getByRole("textbox", { name: "Cheat code" }).fill("vicecash");
  await page.getByRole("button", { name: "Activate", exact: true }).click();
  await expect(page.locator(".hudtop b")).toHaveText("$100,250");
  await page.keyboard.press("F6");
  expect((await payload()).money).toBe(clean.money);
  await page.keyboard.press("F2");
  await page.getByRole("button", { name: "Reset cheat session" }).click();
  await expect(page.locator(".hudtop b")).toHaveText("$250");
  await page.keyboard.press("F6");
  expect((await payload()).money).toBe(clean.money);
});
