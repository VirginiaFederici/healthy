import { describe, expect, it } from "vitest";
import { fmt, formatNumber } from ".";

describe("fmt", () => {
  it("fills placeholders and leaves unknown ones visible", () => {
    expect(fmt("Hola, {name}", { name: "Vir" })).toBe("Hola, Vir");
    expect(fmt("{a} y {b}", { a: 1 })).toBe("1 y {b}");
  });
  it("formats numbers the Argentine way", () => {
    expect(formatNumber(2300.5)).toBe("2.300,5");
    expect(formatNumber(12500)).toBe("12.500");
  });
});
