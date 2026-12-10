import type { Currency } from "@prisma/client";

/** All money is whole cents of the product's currency. Totals are never added across currencies. */
export const CURRENCIES: { code: Currency; label: string }[] = [
  { code: "USD", label: "US dollars (USD)" },
  { code: "ZWG", label: "Zimbabwe Gold (ZiG)" },
];

export function isCurrency(v: string): v is Currency {
  return v === "USD" || v === "ZWG";
}

export function formatMoney(cents: number, currency: Currency = "USD"): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100).toLocaleString("en-US");
  const num = `${whole}.${String(abs % 100).padStart(2, "0")}`;
  return currency === "ZWG" ? `${sign}ZiG ${num}` : `${sign}$${num}`;
}

/** Parses "12", "12.5", "12.50", "$1,200.00", "ZiG 30". Returns null for anything else. */
export function parseMoney(input: string): number | null {
  const s = input.trim().replace(/^(\$|zig\s*)/i, "").replace(/,/g, "");
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  return Number(whole) * 100 + Number(frac.padEnd(2, "0"));
}

export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2);
}

/** Groups amounts by currency, e.g. a cart with USD and ZiG items. */
export function sumByCurrency(rows: { currency: Currency; cents: number }[]): { currency: Currency; cents: number }[] {
  const m = new Map<Currency, number>();
  for (const r of rows) m.set(r.currency, (m.get(r.currency) ?? 0) + r.cents);
  return [...m.entries()].map(([currency, cents]) => ({ currency, cents }));
}

export function formatTotals(rows: { currency: Currency; cents: number }[]): string {
  return rows.length === 0 ? formatMoney(0) : rows.map((r) => formatMoney(r.cents, r.currency)).join(" + ");
}
