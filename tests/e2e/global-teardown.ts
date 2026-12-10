import { PrismaClient } from "@prisma/client";
import { ADMIN_DB, E2E_DB_NAME } from "../../playwright.config";

/** Drops only the database this run created. Set E2E_KEEP_DB=1 to keep it for debugging. */
export default async function globalTeardown() {
  if (process.env.E2E_KEEP_DB === "1" || !/^efarm_e2e_\d+$/.test(E2E_DB_NAME)) return;
  const admin = new PrismaClient({ datasources: { db: { url: ADMIN_DB } } });
  await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${E2E_DB_NAME}" WITH (FORCE)`);
  await admin.$disconnect();
}
