import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { anon, createTestUser, deleteTestUser, type TestUser } from "./helpers";

/** Nutri web (SEC-W1..W5): each person's documents are private and only under their own path. */

let a: TestUser;
let b: TestUser;

beforeAll(async () => {
  a = await createTestUser("docs-a");
  b = await createTestUser("docs-b");
  const { error } = await a.client
    .from("user_docs")
    .insert({ user_id: a.id, path: `data/users/${a.id}/profile`, body: { display_name: "A" } });
  expect(error).toBeNull();
});
afterAll(async () => {
  await deleteTestUser(a);
  await deleteTestUser(b);
});

describe("user_docs", () => {
  it("SEC-W1 the owner reads and updates their own documents", async () => {
    const path = `data/users/${a.id}/profile`;
    const { error } = await a.client
      .from("user_docs")
      .upsert({ user_id: a.id, path, body: { display_name: "A2" } });
    expect(error).toBeNull();
    const { data } = await a.client.from("user_docs").select("path, body");
    expect(data).toEqual([{ path, body: { display_name: "A2" } }]);
  });

  it("SEC-W2 another person sees nothing and can't change or delete it", async () => {
    const { data } = await b.client.from("user_docs").select("*");
    expect(data).toEqual([]);
    await b.client
      .from("user_docs")
      .update({ body: { hacked: true } })
      .eq("user_id", a.id);
    await b.client.from("user_docs").delete().eq("user_id", a.id);
    const { data: still } = await a.client.from("user_docs").select("body");
    expect(still).toEqual([{ body: { display_name: "A2" } }]);
  });

  it("SEC-W3 nobody can write rows in someone else's name or under their path", async () => {
    const asA = await b.client
      .from("user_docs")
      .insert({ user_id: a.id, path: `data/users/${a.id}/x`, body: {} });
    expect(asA.error).not.toBeNull();
    const underA = await b.client
      .from("user_docs")
      .insert({ user_id: b.id, path: `data/users/${a.id}/x`, body: {} });
    expect(underA.error).not.toBeNull();
    const odd = await b.client
      .from("user_docs")
      .insert({ user_id: b.id, path: `data/users/${b.id}/../../x`, body: {} });
    expect(odd.error).not.toBeNull();
    const { data } = await a.client.from("user_docs").select("path");
    expect(data!.map((r) => r.path)).toEqual([`data/users/${a.id}/profile`]);
  });

  it("SEC-W4 signed-out visitors get nothing", async () => {
    const { data } = await anon().from("user_docs").select("*");
    expect(data ?? []).toEqual([]);
    const { error } = await anon()
      .from("user_docs")
      .insert({ user_id: a.id, path: `data/users/${a.id}/y`, body: {} });
    expect(error).not.toBeNull();
  });

  it("SEC-W5 documents over 256 KB are refused", async () => {
    const { error } = await a.client.from("user_docs").insert({
      user_id: a.id,
      path: `data/users/${a.id}/big`,
      body: { s: "x".repeat(300_000) },
    });
    expect(error).not.toBeNull();
  });
});
