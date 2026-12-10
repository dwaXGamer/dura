import { execSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import { ADMIN_DB, E2E_DB_NAME, TEST_DB } from "../../playwright.config";

export const ADMIN = { email: "admin@test.local", password: "the maize field at dawn" };

export default async function globalSetup() {
  if (!/^efarm_e2e_\d+$/.test(E2E_DB_NAME)) throw new Error(`Unexpected e2e database name ${E2E_DB_NAME}`);
  const admin = new PrismaClient({ datasources: { db: { url: ADMIN_DB } } });
  await admin.$executeRawUnsafe(`CREATE DATABASE "${E2E_DB_NAME}"`); // fails if it already exists, by design
  await admin.$disconnect();
  const env = { ...process.env, DATABASE_URL: TEST_DB };
  execSync("corepack pnpm exec prisma migrate deploy", { env, stdio: "pipe" });
  execSync("node scripts/create-admin.ts", { env: { ...env, ADMIN_EMAIL: ADMIN.email, ADMIN_PASSWORD: ADMIN.password }, stdio: "pipe" });
}
