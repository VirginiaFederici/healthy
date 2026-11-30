import { describe, expect, it } from "vitest";
import * as P from "./privacy.js";

describe("consent", () => {
  it("needs all three items of the current version", () => {
    expect(P.hasCurrentConsent(null)).toBe(false);
    expect(P.hasCurrentConsent({ consent: P.consentRecord("account") })).toBe(true);
    expect(
      P.hasCurrentConsent({ consent: { ...P.consentRecord("account"), version: "2020-01-01" } }),
    ).toBe(false);
    expect(P.hasCurrentConsent({ consent: { ...P.consentRecord("account"), terms: false } })).toBe(
      false,
    );
  });
  it("explains the international transfer according to where data lives", () => {
    const [, account] = P.consentItems("account");
    const [, device] = P.consentItems("device");
    expect(account.text).toMatch(/Estados Unidos/);
    expect(device.text).toMatch(/quedan en este dispositivo/);
  });
  it("health data is explicitly optional (sensitive data, art. 7)", () => {
    expect(P.consentItems("account")[0].text).toMatch(/datos sensibles.*opcional/s);
  });
});

describe("privacy notice", () => {
  const all = P.privacySections("account")
    .flatMap(([, ps]) => ps)
    .join(" ");
  it("covers purpose, place, retention, rights and the AAIP legends", () => {
    for (const needle of [
      "Solo para calcular",
      "Estados Unidos",
      "Hasta que los borres",
      "Acceso",
      "Rectificación",
      "Supresión",
      "artículo 14, inciso 3",
      "AGENCIA DE ACCESO A LA INFORMACIÓN PÚBLICA",
    ]) {
      expect(all).toContain(needle);
    }
  });
  it("terms keep legal rights intact", () => {
    expect(P.TERMS.join(" ")).toMatch(/Ley 25\.326.*Ley 24\.240/s);
  });
});

describe("web (cloud) texts", () => {
  it("say where the data lives and who is responsible, without claiming nobody can access it", () => {
    const all = P.privacySections("cloud")
      .flatMap(([h, ps]) => [h, ...ps])
      .join(" ");
    expect(all).toMatch(/Supabase.*San Pablo, Brasil/s);
    expect(all).toMatch(/responsable de esa base de datos/);
    expect(all).toMatch(/artículo 14, inciso 3/);
    expect(all).toMatch(/AGENCIA DE ACCESO A LA INFORMACIÓN PÚBLICA/);
    expect(P.consentSummary("cloud").join(" ")).not.toMatch(/no puede verlos/);
    expect(P.terms("cloud").join(" ")).not.toMatch(/no accede a tus datos/);
    expect(P.terms("cloud").join(" ")).toMatch(/Ley 25\.326.*Ley 24\.240/s);
    expect(P.consentItems("cloud")[1].text).toMatch(/Supabase/);
  });
  it("consent given for the Claude version doesn't count for the web one", () => {
    expect(P.hasCurrentConsent({ consent: P.consentRecord("account") }, "cloud")).toBe(false);
    expect(P.hasCurrentConsent({ consent: P.consentRecord("cloud") }, "cloud")).toBe(true);
  });
});
