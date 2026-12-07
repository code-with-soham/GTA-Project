import type { PerformanceStats } from "../../src/types";
type BenchmarkWindow = Window & {
  viceMetrics: () => Required<PerformanceStats>;
};
import { test, expect, type Page } from "@playwright/test";
import { newGame } from "../../src/config";
import { encode } from "../../src/persistence/saves";
import { mkdir, writeFile } from "node:fs/promises";

const baseline = process.env.VICE_BASELINE;
const capture = baseline || process.env.VICE_EVIDENCE;
const out = "docs/evidence/phase1/" + (baseline ? "before" : "after");
const metrics = (page: Page) =>
  page.evaluate(() => (window as BenchmarkWindow).viceMetrics());
async function start(page: Page, drive = false, traffic = false) {
  page.on("pageerror", (e) => console.log(e.message));
  page.on("requestfailed", (r) => console.log(r.url(), r.failure()));
  page.on("response", (r) => {
    if (r.status() >= 400) console.log(r.url(), r.status());
  });
  const state = newGame();
  state.player.x = state.car.x = 9.5;
  state.player.z = drive ? 25 : 6;
  state.car.z = 23;
  if (traffic) {
    state.playedSeconds = 8;
    state.player.x = 5;
    state.car.x = 5;
    Object.assign(state.traffic[0], {
      x: 9.5,
      z: 22,
      yaw: 0,
      speed: 13,
      occupied: true,
    });
  }
  await page.addInitScript(
    (raw) => localStorage.setItem("project-vice:save:slot-1", raw),
    encode(state),
  );
  await page.goto((baseline || "") + "/?benchmark=1&renderer=webgl");
  await page.getByRole("button", { name: "Continue Game" }).click();
  await expect(page.getByRole("button", { name: "Pause game" })).toBeVisible({
    timeout: 35000,
  });
  await page.waitForFunction(
    () => (window as BenchmarkWindow).viceMetrics()?.chunks >= 8,
  );
}
async function record(page: Page, label: string) {
  if (!capture) return;
  await mkdir(out, { recursive: true });
  const name = out + "/" + label + "-" + page.viewportSize()!.height;
  const result = await page.evaluate(() => ({
    url: location.origin,
    script: document.scripts[0].src,
    locked: !!document.pointerLockElement,
    hud: document.querySelector(".hud")?.textContent,
    stats: (window as BenchmarkWindow).viceMetrics(),
  }));
  await writeFile(name + ".json", JSON.stringify(result, null, 2));
  await page.screenshot({ path: name + ".jpg", quality: 90 });
  console.log(label, result.stats.combat, result.hud);
}
test("aim held through consecutive attacks, visible fall and inactive body", async ({
  page,
}) => {
  await start(page);
  await page.keyboard.press("Tab");
  await page.getByRole("button", { name: "Sidearms", exact: true }).click();
  await page.getByRole("button", { name: /Coral Nine/ }).click();
  await page.locator("canvas").hover();
  await page.mouse.down({ button: "right" });
  await expect(page.getByLabel("Aim reticle")).toBeVisible();
  await page.waitForTimeout(350);
  await record(page, "aim");
  const history: number[] = [];
  await page.mouse.down();
  if (baseline) await page.waitForTimeout(980);
  else {
    await expect
      .poll(
        async () => {
          const entry = (await metrics(page)).people.find(
            (p) => p.index === 1,
          )!;
          if (history.at(-1) !== entry.health) history.push(entry.health);
          return entry.health;
        },
        { intervals: [25], timeout: 3500 },
      )
      .toBe(0);
  }
  await page.mouse.up();
  if (!baseline)
    await expect(page.getByText("Down", { exact: true })).toBeVisible();
  await page.waitForTimeout(800);
  await record(page, "combat");
  await page.mouse.up({ button: "right" });
  if (baseline) return;
  expect(
    await page.evaluate(
      () => document.pointerLockElement === document.querySelector("canvas"),
    ),
  ).toBe(true);
  const result = await metrics(page);
  expect(history.filter((h) => h < 100)).toEqual([74, 48, 22, 0]);
  expect(result.combat.hits).toBe(4);
  expect(result.combat.shots).toBe(4);
  expect(result.combat.down).toBeGreaterThan(0);
  const fallen = result.people.find((p) => p.health === 0)!;
  expect(fallen.tilt).toBeGreaterThan(1.3);
  expect(fallen.active).toBe(false);
  await page.waitForTimeout(600);
  const settled = (await metrics(page)).people.find(
    (p) => p.index === fallen.index,
  );
  expect(settled).toEqual(fallen);
  expect((await metrics(page)).officers).toBeGreaterThan(0);
});
test("drive through a pedestrian group, lose momentum and trigger dispatch", async ({
  page,
}) => {
  await start(page, true);
  await page.keyboard.press("f");
  await expect(page.locator(".speedo")).toBeVisible();
  await page.keyboard.down("w");
  await page.waitForFunction(() => {
    const box =
      document.querySelector<SVGSVGElement>("svg.minimap")!.viewBox.baseVal;
    return box.y + box.height / 2 < 1;
  });
  await page.keyboard.up("w");
  await page.keyboard.down("Space");
  await page.waitForTimeout(850);
  await page.keyboard.up("Space");
  await page.keyboard.down("c");
  await page.waitForTimeout(170);
  await record(page, "drive");
  await page.keyboard.up("c");
  if (baseline) return;
  const m = await metrics(page);
  expect(m.contacts.player).toBe(2);
  await page.waitForTimeout(450);
  expect((await metrics(page)).contacts.player).toBe(2);
  expect(m.contacts.speedAfter).toBeLessThan(m.contacts.speedBefore);
  expect(m.combat.down).toBeGreaterThan(0);
  expect(m.officers).toBeGreaterThan(0);
  await expect(page.getByLabel("2 wanted stars")).toBeVisible();
});
test("walking stops at a living pedestrian and does not injure them", async ({
  page,
}) => {
  await start(page);
  await page.keyboard.down("w");
  await page.waitForTimeout(1500);
  await page.keyboard.up("w");
  const snapshot = await metrics(page);
  expect(snapshot.position.z).toBeGreaterThan(2.6);
  expect(snapshot.position.z).toBeLessThan(3);
  expect(snapshot.people.find((p) => p.index === 1)?.health).toBe(100);
  expect(snapshot.contacts.player).toBe(0);
});
test("NPC traffic affects pedestrians without blaming the player", async ({
  page,
}) => {
  await start(page, false, true);
  await expect
    .poll(async () => (await metrics(page)).contacts.traffic)
    .toBeGreaterThan(0);
  await expect
    .poll(async () => (await metrics(page)).combat.down)
    .toBeGreaterThan(0);
  await expect(page.getByLabel("0 wanted stars")).toBeVisible();
  expect((await metrics(page)).contacts.player).toBe(0);
});

test("pre-fleet save retains cash, outfit and settings after a normal quick save", async ({
  page,
}) => {
  const old = JSON.parse(JSON.stringify(newGame()));
  old.version = 0;
  old.money = 3879;
  old.inventory.push("Backpack worn");
  delete old.traffic;
  delete old.car.id;
  delete old.car.kind;
  delete old.armory;
  await page.addInitScript((raw) => {
    localStorage.setItem("project-vice:save:slot-1", raw);
    localStorage.setItem(
      "project-vice:settings:v1",
      JSON.stringify({ volume: 0.27, sensitivity: 1.5 }),
    );
  }, JSON.stringify(old));
  await page.goto("/");
  await page.getByRole("button", { name: "Continue Game" }).click();
  await expect(page.getByRole("button", { name: "Pause game" })).toBeVisible({
    timeout: 60000,
  });
  await page.keyboard.press("F6");
  const saved = await page.evaluate(() => ({
    state: JSON.parse(
      JSON.parse(localStorage.getItem("project-vice:save:slot-1")!).payload,
    ),
    settings: JSON.parse(localStorage.getItem("project-vice:settings:v1")!),
  }));
  expect(saved.state).toMatchObject({
    version: 2,
    money: 3879,
    inventory: old.inventory,
  });
  expect(saved.settings).toMatchObject({ volume: 0.27, sensitivity: 1.5 });
});
