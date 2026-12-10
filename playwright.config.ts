import { defineConfig } from "@playwright/test";

const PORT = 3301;
// Each run gets its own new database, created in global setup and dropped in teardown.
// Nothing that existed before the run is ever reset or deleted.
const SERVER = process.env.E2E_PG_SERVER || "postgresql://efarm_app:app_local@127.0.0.1:55435";
process.env.E2E_DB_NAME ||= `efarm_e2e_${Date.now()}`;
export const E2E_DB_NAME = process.env.E2E_DB_NAME;
export const ADMIN_DB = `${SERVER}/postgres`;
export const TEST_DB = `${SERVER}/${E2E_DB_NAME}`;
export const CRON_SECRET = "e2e-cron-secret";

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  retries: 0,
  reporter: [["list"]],
  globalSetup: "./tests/e2e/global-setup.ts",
  globalTeardown: "./tests/e2e/global-teardown.ts",
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  webServer: {
    // Runs the production build, so the real CSP and headers are tested. Build first (pnpm test:e2e does).
    command: `corepack pnpm exec next start --port ${PORT}`,
    port: PORT,
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      DATABASE_URL: TEST_DB,
      SITE_URL: `http://localhost:${PORT}`,
      APP_SECRET: "dGVzdC1vbmx5LXNlY3JldC10ZXN0LW9ubHktc2VjcmV0LTMyYg==",
      BLOB_READ_WRITE_TOKEN: "",
      // Messages are written to the outbox and the log instead of a real provider, so tests can read codes.
      MESSAGES_LOG_ONLY: "1",
      CRON_SECRET: CRON_SECRET,
    },
  },
});
