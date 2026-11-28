import { describe, expect, it } from "vitest";
import { loginSchema, password, signupSchema } from "./auth-schemas";

describe("password policy", () => {
  it.each([
    ["abc12345", true],
    ["abcdefgh", false],
    ["12345678", false],
    ["ab1", false],
    ["a1".repeat(40), false],
  ])("%s -> %s", (pw, ok) => {
    expect(password.safeParse(pw).success).toBe(ok);
  });
});

describe("signupSchema", () => {
  it("normalises email and requires matching passwords", () => {
    const ok = signupSchema.safeParse({
      email: "  Vir@Example.COM ",
      password: "abc12345",
      passwordConfirm: "abc12345",
    });
    expect(ok.success && ok.data.email).toBe("vir@example.com");

    const bad = signupSchema.safeParse({
      email: "vir@example.com",
      password: "abc12345",
      passwordConfirm: "abc12346",
    });
    expect(bad.success).toBe(false);
    expect(bad.error?.issues[0]?.path).toEqual(["passwordConfirm"]);
  });

  it("rejects invalid emails with a Spanish message", () => {
    const r = loginSchema.safeParse({ email: "no-es-un-email", password: "x" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe("Escribí un email válido.");
  });
});
