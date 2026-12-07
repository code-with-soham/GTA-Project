import { test, expect } from "@playwright/test";
import { newGame } from "../../src/config";
import { encode } from "../../src/persistence/saves";
for (const outcome of ["WASTED", "BUSTED"] as const)
  test(
    outcome + " returns to free roam and persists the correct fee",
    async ({ page }) => {
      const s = newGame();
      s.wanted = outcome === "WASTED" ? 5 : 1;
      s.player.health = outcome === "WASTED" ? 1 : 100;
      await page.addInitScript((raw) => {
        if (!localStorage.getItem("project-vice:save:slot-1"))
          localStorage.setItem("project-vice:save:slot-1", raw);
      }, encode(s));
      await page.goto("/");
      await page.getByRole("button", { name: "Continue Game" }).click();
      await expect(page.locator(".outcome strong")).toHaveText(outcome, {
        timeout: 45000,
      });
      await expect(page.locator(".outcome")).toBeHidden({ timeout: 12000 });
      await expect(page.getByLabel("0 wanted stars")).toBeVisible();
      const recovered = await page.evaluate(() =>
        JSON.parse(
          JSON.parse(localStorage.getItem("project-vice:save:slot-1")!).payload,
        ),
      );
      expect(recovered.money).toBe(outcome === "WASTED" ? 150 : 200);
      expect(recovered.player.health).toBe(100);
      expect(recovered.wanted).toBe(0);
      expect(recovered.player.z).toBeCloseTo(
        outcome === "WASTED" ? -25 : 25,
        1,
      );
      await page.keyboard.down("w");
      await page.waitForTimeout(600);
      await page.keyboard.up("w");
      await page.keyboard.press("F6");
      const after = await page.evaluate(() =>
        JSON.parse(
          JSON.parse(localStorage.getItem("project-vice:save:slot-1")!).payload,
        ),
      );
      expect(Math.abs(after.player.x - recovered.player.x)).toBeGreaterThan(
        0.2,
      );
    },
  );
