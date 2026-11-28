import { describe, expect, it } from "vitest";
import { profileFormToObject, profileSchema } from "./schema";

const TODAY = new Date("2026-11-28T12:00:00Z");

function form(entries: Array<[string, string]>) {
  const fd = new FormData();
  for (const [k, v] of entries) fd.append(k, v);
  return fd;
}

const valid: Array<[string, string]> = [
  ["display_name", "  Vir "],
  ["birth_year", "1990"],
  ["sex", "female"],
  ["height_cm", "177"],
  ["weight_kg", "62"],
  ["gym_weekdays", "4"],
  ["gym_weekdays", "1"],
  ["gym_weekdays", "1"],
  ["other_training_weekdays", "6"],
  ["daily_steps_band", "8k_12k"],
  ["liked_foods", "Pollo, yogur ,, banana"],
  ["disliked_foods", ""],
];

describe("profileSchema", () => {
  it("parses the example profile from FormData", () => {
    const r = profileSchema(TODAY).parse(profileFormToObject(form(valid)));
    expect(r).toMatchObject({
      display_name: "Vir",
      birth_year: 1990,
      height_cm: 177,
      gym_weekdays: [1, 4],
      other_training_weekdays: [6],
      meatless_weekdays: [],
      liked_foods: ["pollo", "yogur", "banana"],
      disliked_foods: [],
      cooking_ability: "no_cocino",
      timezone: "America/Argentina/Cordoba",
    });
  });

  it("rejects people under 18 with a Spanish message", () => {
    const entries = valid.map(([k, v]): [string, string] => [k, k === "birth_year" ? "2010" : v]);
    const r = profileSchema(TODAY).safeParse(profileFormToObject(form(entries)));
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toMatch(/mayores de 18/);
  });

  it.each(["12/07/91", "91", "1991-07-12", "abcd", ""])(
    "asks for only the year when birth year is %j",
    (input) => {
      const entries = valid.map(([k, v]): [string, string] => [k, k === "birth_year" ? input : v]);
      const r = profileSchema(TODAY).safeParse(profileFormToObject(form(entries)));
      expect(r.success).toBe(false);
      expect(r.error?.issues[0]?.message).toBe("Escribí solo el año, con 4 números. Ej: 1991");
    },
  );

  it("rejects weekdays outside 1-7 and invalid time zones fall back to Córdoba", () => {
    const bad = profileSchema(TODAY).safeParse(
      profileFormToObject(form([...valid, ["meatless_weekdays", "9"]])),
    );
    expect(bad.success).toBe(false);

    const tz = profileSchema(TODAY).parse(
      profileFormToObject(form([...valid, ["timezone", "Mars/X"]])),
    );
    expect(tz.timezone).toBe("America/Argentina/Cordoba");
  });

  it.each([
    ["62,5", 62.5],
    ["62.5", 62.5],
    [" 62 ", 62],
  ])("accepts weight %s (decimal comma or dot)", (input, expected) => {
    const entries = valid.map(([k, v]): [string, string] => [k, k === "weight_kg" ? input : v]);
    expect(profileSchema(TODAY).parse(profileFormToObject(form(entries))).weight_kg).toBe(expected);
  });

  it.each(["", "abc", "29", "1e9"])("rejects weight %j", (input) => {
    const entries = valid.map(([k, v]): [string, string] => [k, k === "weight_kg" ? input : v]);
    const r = profileSchema(TODAY).safeParse(profileFormToObject(form(entries)));
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toMatch(/peso/);
  });
});
