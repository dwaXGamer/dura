import { describe, expect, it } from "vitest";
import { formatMoney, parseMoney } from "@/lib/money";
import { canMove, restocksOnCancel } from "@/lib/orderflow";
import { orderNumber, safeNext, slugify } from "@/lib/text";
import { normalisePhone } from "@/lib/form";

describe("money", () => {
  it("parses and formats cents", () => {
    expect(parseMoney("12")).toBe(1200);
    expect(parseMoney("12.5")).toBe(1250);
    expect(parseMoney("$1,200.05")).toBe(120005);
    expect(parseMoney("1.234")).toBeNull();
    expect(parseMoney("-3")).toBeNull();
    expect(parseMoney("abc")).toBeNull();
    expect(formatMoney(120005)).toBe("$1,200.05");
    expect(formatMoney(5)).toBe("$0.05");
  });
});

describe("order flow", () => {
  it("lets each side make only its own moves", () => {
    expect(canMove("SUPPLIER", "PENDING", "CONFIRMED")).toBe(true);
    expect(canMove("BUYER", "PENDING", "CONFIRMED")).toBe(false);
    expect(canMove("BUYER", "PENDING", "CANCELLED")).toBe(true);
    expect(canMove("BUYER", "CONFIRMED", "CANCELLED")).toBe(false);
    expect(canMove("SUPPLIER", "SHIPPED", "COMPLETED")).toBe(false);
    expect(canMove("BUYER", "SHIPPED", "COMPLETED")).toBe(true);
    expect(canMove("ADMIN", "COMPLETED", "CANCELLED")).toBe(false);
  });
  it("restocks only when goods never left", () => {
    expect(restocksOnCancel("PENDING")).toBe(true);
    expect(restocksOnCancel("PACKED")).toBe(true);
    expect(restocksOnCancel("SHIPPED")).toBe(false);
  });
});

describe("text and input", () => {
  it("makes readable order numbers", () => {
    expect(orderNumber()).toMatch(/^DU-[2-9A-HJ-NP-Z]{6}$/);
  });
  it("only allows local redirects", () => {
    expect(safeNext("/orders")).toBe("/orders");
    expect(safeNext("//evil.com")).toBe("/");
    expect(safeNext("https://evil.com")).toBe("/");
    expect(safeNext("/\\evil.com")).toBe("/");
  });
  it("normalises Zimbabwe phone numbers", () => {
    expect(normalisePhone("077 123 4567")).toBe("+263771234567");
    expect(normalisePhone("+263 77 123 4567")).toBe("+263771234567");
    expect(normalisePhone("12")).toBeNull();
  });
  it("slugifies", () => {
    expect(slugify("Grains & Cereals")).toBe("grains-cereals");
  });
});
