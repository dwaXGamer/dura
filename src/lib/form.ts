/** Shared shape for useActionState results. */
export type FormState = { ok: boolean; message: string; fields?: Record<string, string> };
export const EMPTY: FormState = { ok: false, message: "" };

export function str(form: FormData, key: string, max = 500): string {
  const v = form.get(key);
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

export function int(form: FormData, key: string): number | null {
  const v = str(form, key, 20);
  if (!/^\d{1,9}$/.test(v)) return null;
  return Number(v);
}

export function isEmail(v: string): boolean {
  return /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(v);
}

/** Accepts local (07..) or international (+263..) numbers and stores +263 form. */
export function normalisePhone(v: string): string | null {
  const d = v.replace(/[\s()-]/g, "");
  if (/^0[1-9]\d{7,9}$/.test(d)) return "+263" + d.slice(1);
  if (/^\+263[1-9]\d{7,9}$/.test(d)) return d;
  if (/^263[1-9]\d{7,9}$/.test(d)) return "+" + d;
  if (/^\+[1-9]\d{7,14}$/.test(d)) return d;
  return null;
}
