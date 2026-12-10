import { describe, expect, it } from "vitest";
import { formatMoney, formatTotals, parseMoney, sumByCurrency } from "@/lib/money";
import { checkTiers, unitPrice } from "@/lib/pricing";
import { actionLabel, canDispute, canMove, isStale, restocksOnCancel, statusLabel } from "@/lib/orderflow";
import { toTsQuery } from "@/lib/tsquery";

const HOUR = 3600_000;
const DAY = 24 * HOUR;

describe("currencies", () => {
  it("formats ZiG and keeps currencies apart in totals", () => {
    expect(formatMoney(150000, "ZWG")).toBe("ZiG 1,500.00");
    expect(parseMoney("ZiG 30")).toBe(3000);
    const totals = sumByCurrency([{ currency: "USD", cents: 500 }, { currency: "ZWG", cents: 9000 }, { currency: "USD", cents: 250 }]);
    expect(totals).toEqual([{ currency: "USD", cents: 750 }, { currency: "ZWG", cents: 9000 }]);
    expect(formatTotals(totals)).toBe("$7.50 + ZiG 90.00");
  });
});

describe("bulk pricing", () => {
  const tiers = [{ minQuantity: 10, priceCents: 90 }, { minQuantity: 50, priceCents: 75 }];
  it("uses the best tier the quantity reaches", () => {
    expect(unitPrice(100, tiers, 1)).toBe(100);
    expect(unitPrice(100, tiers, 10)).toBe(90);
    expect(unitPrice(100, tiers, 49)).toBe(90);
    expect(unitPrice(100, tiers, 500)).toBe(75);
  });
  it("rejects tiers that do not get cheaper as quantity grows", () => {
    expect(checkTiers(100, 1, tiers).ok).toBe(true);
    expect(checkTiers(100, 1, [{ minQuantity: 10, priceCents: 120 }]).ok).toBe(false);
    expect(checkTiers(100, 1, [{ minQuantity: 10, priceCents: 80 }, { minQuantity: 20, priceCents: 85 }]).ok).toBe(false);
    expect(checkTiers(100, 20, [{ minQuantity: 10, priceCents: 80 }]).ok).toBe(false);
    expect(checkTiers(100, 1, [{ minQuantity: 50, priceCents: 75 }, { minQuantity: 10, priceCents: 90 }])).toEqual({ ok: true, tiers });
  });
});

describe("delivery quotes", () => {
  it("lets the buyer approve or refuse a quote, never the supplier", () => {
    expect(canMove("SUPPLIER", "PENDING", "QUOTED")).toBe(true);
    expect(canMove("BUYER", "QUOTED", "CONFIRMED")).toBe(true);
    expect(canMove("BUYER", "QUOTED", "CANCELLED")).toBe(true);
    expect(canMove("SUPPLIER", "QUOTED", "CONFIRMED")).toBe(false);
    expect(restocksOnCancel("QUOTED")).toBe(true);
    expect(actionLabel("CONFIRMED", "BUYER")).toBe("Accept delivery fee");
  });
  it("words collection orders differently", () => {
    expect(statusLabel("SHIPPED", "COLLECTION")).toBe("Ready to collect");
    expect(statusLabel("SHIPPED", "DELIVERY")).toBe("On the way");
  });
});

describe("automatic expiry and completion", () => {
  const now = new Date("2026-11-16T12:00:00Z");
  const ago = (ms: number) => new Date(now.getTime() - ms);
  it("cancels unanswered orders and quotes after 48 hours", () => {
    expect(isStale("PENDING", ago(47 * HOUR), now)).toBeNull();
    expect(isStale("PENDING", ago(49 * HOUR), now)).toBe("expire");
    expect(isStale("QUOTED", ago(49 * HOUR), now)).toBe("expire");
    expect(isStale("CONFIRMED", ago(30 * DAY), now)).toBeNull();
  });
  it("completes delivered orders after 7 days", () => {
    expect(isStale("DELIVERED", ago(6 * DAY), now)).toBeNull();
    expect(isStale("DELIVERED", ago(8 * DAY), now)).toBe("complete");
  });
  it("allows problem reports from shipping until 7 days after completing", () => {
    expect(canDispute("CONFIRMED", ago(0), now)).toBe(false);
    expect(canDispute("SHIPPED", ago(0), now)).toBe(true);
    expect(canDispute("COMPLETED", ago(6 * DAY), now)).toBe(true);
    expect(canDispute("COMPLETED", ago(8 * DAY), now)).toBe(false);
    expect(canDispute("CANCELLED", ago(0), now)).toBe(false);
  });
});

describe("search query", () => {
  it("turns words into prefix matches and drops anything else", () => {
    expect(toTsQuery("Tomatoes  maize")).toBe("tomatoes:* & maize:*");
    expect(toTsQuery("a' | b) & !c")).toBe("a:* & b:* & c:*");
    expect(toTsQuery("  ")).toBe("");
  });
});
