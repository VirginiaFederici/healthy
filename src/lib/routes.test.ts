import { describe, expect, it } from "vitest";
import { isPublicPath, safeNextPath } from "./routes";

describe("isPublicPath", () => {
  it.each([
    ["/ingresar", true],
    ["/registro", true],
    ["/registro/revisa-tu-email", true],
    ["/recuperar", true],
    ["/auth/confirm", true],
    ["/hoy", false],
    ["/onboarding", false],
    ["/registrox", false],
    ["/api/anything", false],
  ])("%s -> %s", (path, expected) => {
    expect(isPublicPath(path)).toBe(expected);
  });
});

describe("safeNextPath (open-redirect protection)", () => {
  it.each([
    [undefined, "/hoy"],
    ["", "/hoy"],
    ["/onboarding", "/onboarding"],
    ["/hoy?x=1", "/hoy?x=1"],
    ["//evil.com", "/hoy"],
    ["/\\evil.com", "/hoy"],
    ["https://evil.com", "/hoy"],
    ["javascript:alert(1)", "/hoy"],
  ])("%s -> %s", (input, expected) => {
    expect(safeNextPath(input)).toBe(expected);
  });
});
