import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 120000,
  workers: 1,
  use: {
    channel: "chrome",
    baseURL: "http://127.0.0.1:4173",
    launchOptions: { args: ["--enable-unsafe-swiftshader"] },
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "npm run preview -- --port 4173 --strictPort",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: true,
  },
  projects: [
    { name: "720p WebGL", use: { viewport: { width: 1280, height: 720 } } },
    {
      name: "1080p WebGPU",
      use: { viewport: { width: 1920, height: 1080 } },
    },
  ],
});
