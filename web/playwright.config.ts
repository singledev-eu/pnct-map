import { defineConfig, devices } from "@playwright/test";

// Browsers live in node_modules (PLAYWRIGHT_BROWSERS_PATH=0, set by `npm run test:e2e`).
// E2E_BASE_URL runs the suite against a deployed site instead of the local preview server.
const remote = process.env.E2E_BASE_URL;
// The fake-door test is off in the default build, so its spec runs against a second build with it on
// (dist-fake-door, npm run test:e2e). Against a deployed site: only when that site has it on (FAKE_DOOR=1).
const FAKE_DOOR_SPEC = /fake-door\.spec\.ts/;
const FAKE_DOOR_OFF_SPEC = /fake-door-off\.spec\.ts/;
const remoteOn = process.env.FAKE_DOOR === "1";
const chrome = { ...devices["Desktop Chrome"], channel: "chromium", viewport: { width: 1440, height: 900 } };

export default defineConfig({
  testDir: "./tests/e2e",
  // E2E_TIMEOUT_MS: a longer limit per test on a machine without a GPU (software WebGL is several times slower).
  timeout: Number(process.env.E2E_TIMEOUT_MS ?? 60_000),
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  // One retry, so a one-off timeout doesn't block a deploy. A test that passes only on the retry is
  // reported as "flaky": the list reporter counts it, and scripts/e2e-flaky-report.mjs (run after
  // the tests by npm run test:e2e / test:e2e:remote / deploy) prints a warning with its trace.
  // A test that fails both attempts still fails the run. (--fail-on-flaky-tests would also fail on
  // flaky tests; deliberately not used.)
  retries: 1,
  reporter: [["list"], ["json", { outputFile: "playwright-report/e2e-results.json" }]],
  use: {
    baseURL: remote ?? "http://localhost:4173/",
    trace: "on-first-retry",
  },
  projects: [
    { name: "chromium", testIgnore: remote && remoteOn ? FAKE_DOOR_OFF_SPEC : FAKE_DOOR_SPEC, use: chrome },
    ...(remote ? [] : [{ name: "fake-door", testMatch: [FAKE_DOOR_SPEC, /bottom-sheet\.spec\.ts/], use: { ...chrome, baseURL: "http://localhost:4174/" } }]),
  ],
  webServer: remote
    ? undefined
    : [
        { command: "npm run preview", url: "http://localhost:4173/", reuseExistingServer: false, timeout: 30_000 },
        { command: "npx vite preview --strictPort --port 4174 --outDir dist-fake-door", url: "http://localhost:4174/", reuseExistingServer: false, timeout: 30_000 },
      ],
});
