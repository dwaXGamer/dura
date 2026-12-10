export const PROVINCES = [
  "Harare",
  "Bulawayo",
  "Manicaland",
  "Mashonaland Central",
  "Mashonaland East",
  "Mashonaland West",
  "Masvingo",
  "Matabeleland North",
  "Matabeleland South",
  "Midlands",
] as const;

export type Province = (typeof PROVINCES)[number];

export function isProvince(v: unknown): v is Province {
  return typeof v === "string" && (PROVINCES as readonly string[]).includes(v);
}

export const UNITS = ["kg", "tonne", "bag", "crate", "box", "bunch", "dozen", "tray", "litre", "head", "bird", "each", "hour", "day"] as const;
