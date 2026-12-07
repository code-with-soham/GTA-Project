import { execFileSync } from "node:child_process";
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import os from "node:os";
import assert from "node:assert/strict";

function command(exe, args) {
  try {
    return execFileSync(exe, args, {
      encoding: "utf8",
      timeout: 3500,
      windowsHide: true,
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return null;
  }
}
function powerState() {
  if (process.platform !== "win32") return null;
  const power = command("pwsh.exe", [
    "-NonInteractive",
    "-NoProfile",
    "-Command",
    "Add-Type -AssemblyName System.Windows.Forms; $p=[System.Windows.Forms.SystemInformation]::PowerStatus; [PSCustomObject]@{source=$p.PowerLineStatus.ToString();percent=[Math]::Round(100*$p.BatteryLifePercent)}|ConvertTo-Json -Compress",
  ]);
  return {
    battery: power ? JSON.parse(power) : null,
    plan: command("powercfg", ["/getactivescheme"]),
  };
}
const power = powerState();
const root = fileURLToPath(new URL("../../dist/", import.meta.url));
await stat(path.join(root, "index.html"));
const mime = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".webp": "image/webp",
  ".glb": "model/gltf-binary",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
};
const server = createServer(async (req, res) => {
  try {
    const file = path.resolve(
      root,
      "." +
        new URL(req.url, "http://localhost").pathname.replace(
          /\/$/,
          "/index.html",
        ),
    );
    if (!file.startsWith(path.resolve(root) + path.sep)) {
      res.writeHead(403).end();
      return;
    }
    res.setHeader(
      "Content-Type",
      mime[path.extname(file)] ?? "application/octet-stream",
    );
    res.end(await readFile(file));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
let browser;
try {
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  const width = Number(process.env.VICE_WIDTH) || 1280,
    height = Number(process.env.VICE_HEIGHT) || 720;
  const renderer = ["webgl", "webgpu"].includes(process.env.VICE_RENDERER)
    ? "&renderer=" + process.env.VICE_RENDERER
    : "";
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(
    "http://127.0.0.1:" + server.address().port + "/?benchmark=1" + renderer,
  );
  await page.evaluate(() => document.fonts.ready);
  const out = fileURLToPath(
    new URL("../../test-results/benchmark/", import.meta.url),
  );
  await mkdir(out, { recursive: true });
  await page.screenshot({
    path: path.join(out, "menu.jpg"),
    type: "jpeg",
    quality: 85,
  });
  await page.getByRole("button", { name: "Play Free Roam" }).click();
  await page
    .getByRole("button", { name: "Pause game" })
    .waitFor({ timeout: 60000 });
  await page.waitForFunction(() => window.viceMetrics()?.chunks >= 8, null, {
    timeout: 30000,
  });
  await page.screenshot({
    path: path.join(out, "street.jpg"),
    type: "jpeg",
    quality: 85,
  });
  const contact = process.env.VICE_SCENARIO === "contact";
  const recovery = process.env.VICE_SCENARIO === "recovery";
  const pursuit = process.env.VICE_SCENARIO === "pursuit";
  const trafficScenario = pursuit || process.env.VICE_SCENARIO === "traffic";
  const combatScenario = process.env.VICE_SCENARIO === "combat";
  if (trafficScenario || combatScenario || recovery || contact) {
    await page.keyboard.press("F6");
    await page.evaluate(
      ({ combat, pursuit, recovery, contact }) => {
        const key = "project-vice:save:slot-1";
        const envelope = JSON.parse(localStorage.getItem(key));
        const state = JSON.parse(envelope.payload);
        Object.assign(state.car, { x: -6, z: 24 });
        Object.assign(state.player, { x: 6, z: 5 });
        state.traffic.forEach((vehicle, i) => {
          Object.assign(vehicle, {
            occupied: true,
            x: i % 2 ? -3 : 2,
            z: 32 - i * 9,
            yaw: i % 2 ? 0 : Math.PI,
          });
          if (vehicle.kind === "sedan")
            Object.assign(vehicle, { x: 6, z: 2, yaw: 0 });
        });
        if (contact) {
          Object.assign(state.player, { x: 9.5, z: 25, yaw: 0 });
          Object.assign(state.car, { x: 9.5, z: 23, yaw: 0 });
        }
        if (combat) {
          Object.assign(state.player, { x: 9.5, z: 6, yaw: 0 });
          state.armory.selected = "nova-pop";
        }
        if (recovery) {
          state.wanted = 5;
          state.player.health = 1;
        }
        if (pursuit) {
          state.wanted = 5;
          state.player.armor = 100;
        }
        envelope.payload = JSON.stringify(state);
        let h = 2166136261;
        for (let i = 0; i < envelope.payload.length; i++)
          h = Math.imul(h ^ envelope.payload.charCodeAt(i), 16777619);
        envelope.checksum = (h >>> 0).toString(16);
        localStorage.setItem(key, JSON.stringify(envelope));
      },
      { combat: combatScenario, pursuit, recovery, contact },
    );
    await page.keyboard.press("F9");
    if (trafficScenario)
      await page.getByText(/Take vehicle.*Palma LX/).waitFor();
    else if (combatScenario)
      await page
        .locator(".weapon-hud")
        .filter({ hasText: "Nova Pop" })
        .waitFor();
  }
  const cdp = await browser.newBrowserCDPSession();
  const gpu = (await cdp.send("SystemInfo.getInfo")).gpu;
  if (!trafficScenario && !combatScenario && !recovery && !contact) {
    await page.keyboard.down("w");
    await page
      .getByText("Enter car", { exact: false })
      .last()
      .waitFor({ timeout: 30000 });
    await page.keyboard.up("w");
  }
  if (!combatScenario && !recovery) {
    await page.keyboard.press("f");
    await page.locator(".speedo").waitFor();
  }
  const perf = await page.context().newCDPSession(page);
  await perf.send("Performance.enable");
  const taskSeconds = async () =>
    (await perf.send("Performance.getMetrics")).metrics.find(
      (m) => m.name === "TaskDuration",
    )?.value;
  const taskStart = await taskSeconds();
  await page.evaluate(() => {
    window.runSamples = [];
    let prev = performance.now();
    const record = (now) => {
      if (!window.runSamples) return;
      window.runSamples.push(now - prev);
      prev = now;
      requestAnimationFrame(record);
    };
    requestAnimationFrame(record);
  });
  const before = await page.evaluate(() => ({
    internal: [
      document.querySelector("canvas").width,
      document.querySelector("canvas").height,
    ],
    memory: performance.memory?.usedJSHeapSize,
    stats: window.viceMetrics(),
  }));
  const start = Date.now();
  if (recovery) {
    await page
      .locator(".outcome strong")
      .filter({ hasText: "WASTED" })
      .waitFor();
    await page.locator(".outcome").waitFor({ state: "hidden" });
  } else if (combatScenario) {
    await page.mouse.move(width / 2, height / 2);
    await page.mouse.down();
  } else {
    await page.keyboard.down("w");
    if (contact) {
      await page.waitForFunction(
        () => window.viceMetrics().contacts.player >= 2,
        null,
        { timeout: 12000 },
      );
      await page.keyboard.up("w");
      await page.keyboard.down("Space");
    } else
      await page.waitForFunction(
        () => {
          const box = document.querySelector("svg.minimap")?.viewBox.baseVal;
          return box && box.y + box.height / 2 < -142;
        },
        null,
        { timeout: 90000, polling: 100 },
      );
  }
  // Continue well along the boulevard to exercise chunk retirement and installation.
  const cruiseMs = Math.min(
    140000,
    Math.max(1000, Number(process.env.VICE_CRUISE_MS) || 8500),
  );
  const samplesDuringDrive = [];
  const cruiseStart = Date.now();
  while (Date.now() - cruiseStart < cruiseMs) {
    await page.waitForTimeout(
      Math.min(4000, cruiseMs - (Date.now() - cruiseStart)),
    );
    samplesDuringDrive.push({
      gpuPercent: command("nvidia-smi.exe", [
        "--query-gpu=utilization.gpu",
        "--format=csv,noheader,nounits",
      ]),
      ...(await page.evaluate(() => ({
        internal: [
          document.querySelector("canvas").width,
          document.querySelector("canvas").height,
        ],
        heapBytes: performance.memory?.usedJSHeapSize,
        stats: window.viceMetrics(),
      }))),
    });
  }
  if (contact) await page.keyboard.up("Space");
  if (combatScenario) await page.mouse.up();
  else await page.keyboard.up("w");
  const measured = await page.evaluate(() => {
    const samples = window.runSamples;
    window.runSamples = null;
    return {
      samples,
      internal: [
        document.querySelector("canvas").width,
        document.querySelector("canvas").height,
      ],
      memory: performance.memory?.usedJSHeapSize,
      stats: window.viceMetrics(),
    };
  });
  const elapsed = (Date.now() - start) / 1000;
  const taskEnd = await taskSeconds();
  await page.keyboard.press("F6");
  const final = await page.evaluate(() =>
    JSON.parse(
      JSON.parse(localStorage.getItem("project-vice:save:slot-1")).payload,
    ),
  );
  const sorted = measured.samples.slice(1).sort((a, b) => a - b),
    sum = sorted.reduce((a, b) => a + b, 0);
  const quantile = (q) => sorted[Math.ceil(sorted.length * q) - 1],
    round = (n) => Math.round(n * 100) / 100;
  const report = {
    date: new Date().toISOString(),
    power,
    webglStatus: gpu.featureStatus?.webgl ?? "unknown",
    mainThreadTaskPercent:
      taskStart != null && taskEnd != null
        ? round(((taskEnd - taskStart) * 100) / elapsed)
        : null,
    scenario: contact
      ? "Pedestrian contacts and response"
      : recovery
        ? "Police damage, defeat and hospital recovery"
        : pursuit
          ? "Five-star road pursuit"
          : combatScenario
            ? "On-foot arcade combat and crowd reactions"
            : trafficScenario
              ? "Dense traffic and occupied sedan takeover"
              : "Free-roam boulevard drive",
    platform: os.type() + " " + os.release(),
    cpu: os.cpus()[0]?.model,
    chrome: browser.version(),
    viewport: [width, height],
    graphics: "Automatic Adaptive",
    backend: measured.stats.renderer,
    gpu: gpu.auxAttributes?.glRenderer ?? gpu.devices[0]?.deviceString,
    activeGpu: gpu.devices[0],
    durationSeconds: round(elapsed),
    frames: sorted.length,
    averageFps: round((sorted.length * 1000) / sum),
    p95Ms: round(quantile(0.95)),
    p99Ms: round(quantile(0.99)),
    onePercentLowFps: round(1000 / quantile(0.99)),
    distanceMeters:
      recovery || combatScenario ? 0 : round((contact ? 23 : 2) - final.car.z),
    samplesDuringDrive,
    longTasksDuringRun: measured.stats.longTasks - before.stats.longTasks,
    start: before,
    end: {
      internal: measured.internal,
      memory: measured.memory,
      stats: measured.stats,
    },
    errors,
  };
  if (contact)
    assert(
      measured.stats.contacts.player >= 2 &&
        measured.stats.combat.down > 0 &&
        measured.stats.officers > 0,
      "Contact and response missing",
    );
  else if (recovery)
    assert(
      final.money === 150 && final.player.health === 100 && final.wanted === 0,
      "Recovery did not persist",
    );
  else if (combatScenario)
    assert(
      measured.stats.combat.shots >= 4 &&
        measured.stats.combat.hits > 0 &&
        measured.stats.combat.affected >= 2,
      "Combat scenario did not engage multiple pedestrians",
    );
  else
    assert(
      sorted.length > 5 && report.distanceMeters > 150,
      "Drive did not traverse multiple chunks",
    );
  if (pursuit)
    assert(
      samplesDuringDrive.some((s) => s.stats.officers === 6),
      "Full response did not spawn",
    );
  assert.equal(errors.length, 0, errors.join("\n"));
  const json = JSON.stringify(report, null, 2);
  await writeFile(path.join(out, "result.json"), json);
  console.log(json);
} finally {
  await browser?.close();
  server.close();
}
