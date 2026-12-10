// Local demo data: three demo accounts plus the test listings and photos from the old PHP database backup.
// Usage: pnpm db:seed-demo [path-to-backup.sql]
// Refuses to run against anything but a local database.
import { readFileSync, mkdirSync, existsSync } from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { hash } from "@node-rs/argon2";
import sharp from "sharp";

const url = process.env.DATABASE_URL || "";
if (!/@(127\.0\.0\.1|localhost):/.test(url)) {
  console.error("Refusing: DATABASE_URL is not a local database.");
  process.exit(1);
}
const OLD = path.join(process.env.HOME || "", "Desktop", "Dura");
const dump = process.argv[2] || path.join(OLD, "admin", "backups", "efarm_backup_2025-09-23_23-53-45.sql");

/** Parses the tuples of a MySQL "INSERT INTO `t` VALUES (...),(...);" line. */
function tuples(sql: string, table: string): (string | number | null)[][] {
  const line = sql.split("\n").find((l) => l.startsWith(`INSERT INTO \`${table}\` VALUES `));
  if (!line) return [];
  const s = line.slice(line.indexOf("VALUES ") + 7);
  const rows: (string | number | null)[][] = [];
  let i = 0;
  while (i < s.length) {
    if (s[i] !== "(") { i++; continue; }
    i++;
    const row: (string | number | null)[] = [];
    while (s[i] !== ")") {
      if (s[i] === "'") {
        let v = "";
        i++;
        while (s[i] !== "'") {
          if (s[i] === "\\") { const n = s[i + 1]; v += n === "n" ? "\n" : n === "r" ? "" : n; i += 2; } else { v += s[i]; i++; }
        }
        i++;
        row.push(v);
      } else {
        let v = "";
        while (s[i] !== "," && s[i] !== ")") v += s[i++];
        row.push(v === "NULL" ? null : Number(v));
      }
      if (s[i] === ",") i++;
    }
    rows.push(row);
    i++;
  }
  return rows;
}

const db = new PrismaClient();
const PASSWORD = "demo password 2026";
const pw = await hash(PASSWORD, { algorithm: 2, memoryCost: 19456, timeCost: 2, parallelism: 1 });

const shop = { shopStatus: "ACTIVE" as const, bio: "Demo shop for local testing.", payEcocash: "077 000 0000 (demo)", payBank: "Demo Bank, Harare branch\nAccount 0000000000" };
const people = [
  { email: "admin@demo.local", name: "Demo Admin", role: "ADMIN" as const, label: "admin" },
  { email: "farm@demo.local", name: "Tendai Demo", role: "MEMBER" as const, label: "member with a shop", businessName: "Green Valley Demo Farm", province: "Mashonaland East", district: "Marondera", ...shop, deliveryNote: "Free delivery in Marondera. Harare and further are quoted." },
  { email: "livestock@demo.local", name: "Rudo Demo", role: "MEMBER" as const, label: "member with a shop", businessName: "Highveld Demo Livestock", province: "Midlands", district: "Gweru", ...shop, offersDelivery: false },
  { email: "buyer@demo.local", name: "Chipo Demo", role: "MEMBER" as const, label: "member (buyer)", province: "Harare", district: "Avondale" },
];
const ids: Record<string, string> = {};
for (const p of people) {
  const u = await db.user.upsert({
    where: { email: p.email },
    create: { ...(({ label: _l, ...rest }) => rest)(p), phone: "+263770000000", passwordHash: pw, status: "ACTIVE" },
    update: {},
  });
  ids[p.email] = u.id;
}

if (!existsSync(dump)) {
  console.log(`No backup at ${dump}, skipping products.`);
} else if ((await db.product.count()) > 0) {
  console.log("Products already exist, skipping import.");
} else {
  const sql = readFileSync(dump, "utf8");
  const oldCats = new Map(tuples(sql, "categories").map((r) => [r[0] as number, String(r[1])]));
  const newCats = await db.category.findMany();
  const byName = (n: string) => newCats.find((c) => c.name.toLowerCase() === n.toLowerCase().replace("fertilizers", "fertilisers"));
  const out = path.join(process.cwd(), ".data", "uploads", "products", "demo");
  mkdirSync(out, { recursive: true });
  let n = 0;
  for (const r of tuples(sql, "products")) {
    const [, , title, description, catId, subId, price, unit, minQ, , stock, imagesJson, , , , province] = r;
    const cat = newCats.find((c) => c.id === catId && c.parentId === null);
    if (!cat) continue;
    const sub = subId ? byName(oldCats.get(subId as number) ?? "") : undefined;
    const images: string[] = [];
    for (const rel of JSON.parse(String(imagesJson || "[]")) as string[]) {
      const src = path.join(OLD, rel);
      if (!existsSync(src)) continue;
      const name = `${randomBytes(9).toString("base64url")}.webp`;
      await sharp(src).rotate().resize({ width: 1400, height: 1400, fit: "inside", withoutEnlargement: true }).webp({ quality: 78 }).toFile(path.join(out, name));
      images.push(`/media/products/demo/${name}`);
    }
    const seller = cat.slug === "livestock" || cat.slug === "machinery" ? ids["livestock@demo.local"]! : ids["farm@demo.local"]!;
    await db.product.create({
      data: {
        sellerId: seller, title: String(title), description: String(description || title), categoryId: cat.id,
        subcategoryId: sub && sub.parentId === cat.id ? sub.id : null,
        priceCents: Math.round(Number(price) * 100), unit: String(unit || "each"), minQuantity: Math.max(1, Number(minQ) || 1),
        stock: Math.max(Number(stock) || 0, 10), images, province: (province as string) || (seller === ids["farm@demo.local"] ? "Mashonaland East" : "Midlands"),
        status: images.length ? "PUBLISHED" : "DRAFT", featured: n < 4,
      },
    });
    n++;
  }
  console.log(`Imported ${n} products from the old backup.`);
}
console.log(`\nDemo accounts (password: "${PASSWORD}"):\n  ${people.map((p) => `${p.email}  ${p.label}`).join("\n  ")}`);
await db.$disconnect();
