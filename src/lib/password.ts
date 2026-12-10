import { hash, verify } from "@node-rs/argon2";

// OWASP argon2id baseline: 19 MiB, 2 passes, 1 lane.
const OPTS = { algorithm: 2 as const, memoryCost: 19456, timeCost: 2, parallelism: 1 };

export const MIN_PASSWORD = 12;

export function passwordProblem(pw: string): string | null {
  if (pw.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters.`;
  if (pw.length > 200) return "That password is too long.";
  if (/^(.)\1+$/.test(pw)) return "That password is too easy to guess.";
  const common = ["password", "123456", "qwerty", "efarm", "letmein", "admin"];
  if (common.some((c) => pw.toLowerCase().includes(c))) return "That password is too easy to guess.";
  return null;
}

export function hashPassword(pw: string): Promise<string> {
  return hash(pw, OPTS);
}

// Verified against when the email is unknown, so timing does not reveal which emails exist.
let dummy: Promise<string> | null = null;

export async function verifyPassword(stored: string | null, pw: string): Promise<boolean> {
  if (!stored) {
    dummy ??= hash("not-a-real-password-just-timing", OPTS);
    await verify(await dummy, pw).catch(() => false);
    return false;
  }
  return verify(stored, pw).catch(() => false);
}
