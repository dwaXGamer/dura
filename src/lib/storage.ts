import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { put } from "@vercel/blob";
import { randomToken } from "./crypto";

export const MAX_UPLOAD = 8 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/avif", "image/heic", "image/heif"]);

export const LOCAL_UPLOAD_DIR = path.join(process.cwd(), ".data", "uploads");

/**
 * Re-encodes every upload to WebP. This strips EXIF (including GPS),
 * drops anything that is not really an image and keeps pages light on mobile data.
 */
export async function saveImage(file: File, kind: "products" | "avatars"): Promise<string> {
  if (!ALLOWED.has(file.type)) throw new Error("Use a JPG, PNG, WebP or AVIF photo.");
  if (file.size > MAX_UPLOAD) throw new Error("Photos must be 8 MB or smaller.");
  const input = Buffer.from(await file.arrayBuffer());
  const size = kind === "avatars" ? 400 : 1400;
  let out: Buffer;
  try {
    out = await sharp(input, { limitInputPixels: 60_000_000 })
      .rotate()
      .resize(kind === "avatars" ? { width: size, height: size, fit: "cover" } : { width: size, height: size, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 78 })
      .toBuffer();
  } catch {
    throw new Error("That file could not be read as a photo.");
  }
  const name = `${kind}/${new Date().toISOString().slice(0, 7)}/${randomToken(12)}.webp`;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(name, out, { access: "public", contentType: "image/webp", addRandomSuffix: false });
    return blob.url;
  }
  const full = path.join(LOCAL_UPLOAD_DIR, name);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, out);
  return `/media/${name}`;
}

export function imageFiles(form: FormData, field: string): File[] {
  return form.getAll(field).filter((f): f is File => f instanceof File && f.size > 0);
}
