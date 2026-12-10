// Creates (or promotes) an admin. Usage:
//   ADMIN_EMAIL=you@example.com ADMIN_NAME="Your Name" ADMIN_PASSWORD="..." pnpm admin:create
import { PrismaClient } from "@prisma/client";
import { hash } from "@node-rs/argon2";

const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
const name = (process.env.ADMIN_NAME || "Dura Admin").trim();
const password = process.env.ADMIN_PASSWORD || "";
if (!email || password.length < 12) {
  console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 12 characters).");
  process.exit(1);
}

const db = new PrismaClient();
const passwordHash = await hash(password, { algorithm: 2, memoryCost: 19456, timeCost: 2, parallelism: 1 });
const user = await db.user.upsert({
  where: { email },
  create: { email, name, phone: process.env.ADMIN_PHONE || "+263000000000", passwordHash, role: "ADMIN", status: "ACTIVE" },
  update: { role: "ADMIN", status: "ACTIVE", passwordHash },
});
console.log(`Admin ready: ${user.email}`);
await db.$disconnect();
