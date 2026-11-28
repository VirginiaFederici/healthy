import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { admin, anon, createTestUser, DB_URL, deleteTestUser, type TestUser } from "./helpers";

/**
 * Security tests (QA plan SEC-01..SEC-09): a user can never read or write another user's rows
 * or photos. Runs against the local Supabase stack with two real users.
 */

let a: TestUser;
let b: TestUser;
const ids: { meal?: string; measurement?: string; photoPath?: string } = {};

const today = "2026-11-28";

beforeAll(async () => {
  a = await createTestUser("rls-a");
  b = await createTestUser("rls-b");

  // User A creates one row in every user-writable table.
  const { error: pErr } = await a.client
    .from("profiles")
    .insert({ user_id: a.id, display_name: "A" });
  expect(pErr).toBeNull();
  const { error: tErr } = await a.client.from("targets").insert({
    user_id: a.id,
    kcal_rest_min: 2000,
    kcal_rest_max: 2200,
    kcal_gym_min: 2200,
    kcal_gym_max: 2400,
    protein_g_min: 100,
    protein_g_max: 125,
    carbs_rest_g_min: 200,
    carbs_rest_g_max: 250,
    carbs_gym_g_min: 250,
    carbs_gym_g_max: 300,
    fat_g_min: 60,
    fat_g_max: 80,
  });
  expect(tErr).toBeNull();
  const { data: meal, error: mErr } = await a.client
    .from("meals")
    .insert({ user_id: a.id, meal_type: "almuerzo", local_date: today })
    .select("id")
    .single();
  expect(mErr).toBeNull();
  ids.meal = meal!.id;
  const { error: iErr } = await a.client.from("meal_items").insert({
    meal_id: ids.meal,
    user_id: a.id,
    name: "pollo",
    portion_amount: 1,
    portion_unit: "palm",
    kcal_low: 150,
    kcal_high: 200,
    protein_g_low: 28,
    protein_g_high: 35,
    carbs_g_low: 0,
    carbs_g_high: 0,
    fat_g_low: 3,
    fat_g_high: 6,
    fiber_g_low: 0,
    fiber_g_high: 0,
    source: "user",
  });
  expect(iErr).toBeNull();
  const { data: m, error: bmErr } = await a.client
    .from("body_measurements")
    .insert({
      user_id: a.id,
      kind: "waist_cm",
      value: 74,
      measured_at: new Date().toISOString(),
      local_date: today,
    })
    .select("id")
    .single();
  expect(bmErr).toBeNull();
  ids.measurement = m!.id;

  ids.photoPath = `${a.id}/${randomUUID()}.jpg`;
  const { error: upErr } = await a.client.storage
    .from("meal-photos")
    .upload(
      ids.photoPath,
      new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: "image/jpeg" }),
    );
  expect(upErr).toBeNull();
});

afterAll(async () => {
  if (ids.photoPath) await admin().storage.from("meal-photos").remove([ids.photoPath]);
  await deleteTestUser(a);
  await deleteTestUser(b);
});

const OWNED_TABLES = ["profiles", "targets", "meals", "meal_items", "body_measurements"] as const;

describe("SEC-01 other users' rows are invisible", () => {
  it.each(OWNED_TABLES)("B cannot read A's %s", async (table) => {
    const { data, error } = await b.client.from(table).select("*").eq("user_id", a.id);
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it("A can read their own rows", async () => {
    const { data } = await a.client.from("meals").select("id");
    expect(data?.map((r) => r.id)).toContain(ids.meal);
  });
});

describe("SEC-02 other users' rows cannot be changed", () => {
  it("B's update of A's meal affects nothing", async () => {
    const { data } = await b.client
      .from("meals")
      .update({ note: "hacked" })
      .eq("id", ids.meal!)
      .select();
    expect(data).toEqual([]);
    const { data: still } = await a.client
      .from("meals")
      .select("note")
      .eq("id", ids.meal!)
      .single();
    expect(still?.note).toBeNull();
  });

  it("B's delete of A's measurement affects nothing", async () => {
    await b.client.from("body_measurements").delete().eq("id", ids.measurement!);
    const { data } = await a.client
      .from("body_measurements")
      .select("id")
      .eq("id", ids.measurement!);
    expect(data).toHaveLength(1);
  });

  it("B cannot insert rows owned by A", async () => {
    const { error } = await b.client
      .from("meals")
      .insert({ user_id: a.id, meal_type: "cena", local_date: today });
    expect(error).not.toBeNull();
  });

  it("B cannot attach an item to A's meal", async () => {
    const { error } = await b.client.from("meal_items").insert({
      meal_id: ids.meal!,
      user_id: b.id,
      name: "x",
      portion_amount: 1,
      portion_unit: "unit",
      kcal_low: 1,
      kcal_high: 1,
      protein_g_low: 0,
      protein_g_high: 0,
      carbs_g_low: 0,
      carbs_g_high: 0,
      fat_g_low: 0,
      fat_g_high: 0,
      fiber_g_low: 0,
      fiber_g_high: 0,
      source: "user",
    });
    expect(error).not.toBeNull();
  });

  it("B cannot move their row to A by updating user_id", async () => {
    await b.client.from("profiles").insert({ user_id: b.id });
    const { error } = await b.client.from("profiles").update({ user_id: a.id }).eq("user_id", b.id);
    expect(error).not.toBeNull();
  });
});

describe("SEC-03 photos are private", () => {
  it("B cannot download A's photo", async () => {
    const { data, error } = await b.client.storage.from("meal-photos").download(ids.photoPath!);
    expect(data).toBeNull();
    expect(error).not.toBeNull();
  });

  it("B cannot list A's folder", async () => {
    const { data } = await b.client.storage.from("meal-photos").list(a.id);
    expect(data ?? []).toEqual([]);
  });

  it("B cannot upload into A's folder", async () => {
    const { error } = await b.client.storage
      .from("meal-photos")
      .upload(
        `${a.id}/${randomUUID()}.jpg`,
        new Blob([new Uint8Array([1])], { type: "image/jpeg" }),
      );
    expect(error).not.toBeNull();
  });

  it("B cannot delete A's photo", async () => {
    await b.client.storage.from("meal-photos").remove([ids.photoPath!]);
    const { data } = await a.client.storage.from("meal-photos").download(ids.photoPath!);
    expect(data).not.toBeNull();
  });

  it("the bucket is not public", async () => {
    const { data } = await admin().storage.getBucket("meal-photos");
    expect(data?.public).toBe(false);
  });

  it("rejects non-image uploads (SEC-07 type limit)", async () => {
    const { error } = await a.client.storage
      .from("meal-photos")
      .upload(`${a.id}/${randomUUID()}.jpg`, new Blob(["<html>"], { type: "text/html" }));
    expect(error).not.toBeNull();
  });

  it("rejects uploads over 5 MB (SEC-07 size limit)", async () => {
    const big = new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], { type: "image/jpeg" });
    const { error } = await a.client.storage
      .from("meal-photos")
      .upload(`${a.id}/${randomUUID()}.jpg`, big);
    expect(error).not.toBeNull();
  });
});

describe("SEC-04 server-only tables cannot be written by users", () => {
  it.each(["ai_usage", "ai_estimates", "imports"] as const)(
    "A cannot insert into %s",
    async (table) => {
      const row =
        table === "ai_usage"
          ? { user_id: a.id, feature: "photo_estimate" as const, model: "x", local_date: today }
          : table === "ai_estimates"
            ? { user_id: a.id, model: "x", status: "ok" as const }
            : { user_id: a.id, kind: "apple_health" as const };
      // @ts-expect-error -- row shape differs per table; we only care that it is rejected
      const { error } = await a.client.from(table).insert(row);
      expect(error).not.toBeNull();
    },
  );

  it("A cannot delete their own ai_usage rows (would reset the rate limit)", async () => {
    await admin()
      .from("ai_usage")
      .insert({ user_id: a.id, feature: "photo_estimate", model: "test", local_date: today });
    await a.client.from("ai_usage").delete().eq("user_id", a.id);
    const { data } = await a.client.from("ai_usage").select("id").eq("user_id", a.id);
    expect(data).toHaveLength(1);
  });

  it("A cannot add built-in ideas", async () => {
    const { error } = await a.client.from("ideas").insert({
      slug: "x",
      name: "x",
      ingredients: [],
      kcal: 1,
      protein_g: 1,
      carbs_g: 1,
      fat_g: 1,
    });
    expect(error).not.toBeNull();
  });
});

describe("SEC-05 signed-out visitors get nothing", () => {
  it.each([...OWNED_TABLES, "ideas", "ai_usage"] as const)("anon cannot read %s", async (table) => {
    const { data } = await anon().from(table).select("*");
    expect(data ?? []).toEqual([]);
  });

  it("anon cannot call the allowlist check", async () => {
    const { error } = await anon().rpc("is_signup_allowed", { p_email: "x@nutri.test" });
    expect(error).not.toBeNull();
  });
});

describe("SEC-06 invite-only sign-up is enforced by the database", () => {
  it("rejects sign-up for an email not on the allowlist", async () => {
    const { error } = await anon().auth.signUp({
      email: `stranger-${randomUUID().slice(0, 8)}@gmail.com`,
      password: "abc12345",
    });
    expect(error).not.toBeNull();
  });

  it("the server check agrees", async () => {
    const yes = await admin().rpc("is_signup_allowed", { p_email: "someone@nutri.test" });
    const no = await admin().rpc("is_signup_allowed", { p_email: "someone@gmail.com" });
    expect([yes.data, no.data]).toEqual([true, false]);
  });
});

describe("SEC-08 every table has RLS on", () => {
  it("no table in public is missing row level security", async () => {
    const sql = postgres(DB_URL, { max: 1 });
    try {
      const rows = await sql<{ tablename: string }[]>`
        select tablename from pg_tables where schemaname = 'public' and not rowsecurity`;
      expect(rows.map((r) => r.tablename)).toEqual([]);
    } finally {
      await sql.end();
    }
  });
});

describe("SEC-09 deleting a user removes all their rows", () => {
  it("cascades from auth.users", async () => {
    const c = await createTestUser("rls-c");
    await c.client.from("profiles").insert({ user_id: c.id });
    await c.client.from("meals").insert({ user_id: c.id, meal_type: "cena", local_date: today });
    await deleteTestUser(c);
    const { data: p } = await admin().from("profiles").select("user_id").eq("user_id", c.id);
    const { data: m } = await admin().from("meals").select("id").eq("user_id", c.id);
    expect([p, m]).toEqual([[], []]);
  });
});
