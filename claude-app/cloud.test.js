import { describe, expect, it } from "vitest";
import { createCloudDb } from "./cloud.js";

function fakeRemote(rows = []) {
  const server = new Map(rows.map((r) => [r.path, r.body]));
  return {
    server,
    failing: false,
    async list() {
      return [...server].map(([path, body]) => ({ path, body }));
    },
    async save(path, body) {
      if (this.failing) throw new Error("offline");
      server.set(path, body);
    },
    async remove(path) {
      if (this.failing) throw new Error("offline");
      server.delete(path);
    },
  };
}

describe("createCloudDb", () => {
  it("loads what is on the server", async () => {
    const remote = fakeRemote([{ path: "data/users/u/profile", body: { display_name: "Ana" } }]);
    const db = await createCloudDb(remote, "u");
    const snap = await db.doc("data/users/u/profile").get();
    expect(snap.data()).toEqual({ display_name: "Ana" });
  });

  it("saves to the server, including nested days, and queries them", async () => {
    const remote = fakeRemote();
    const db = await createCloudDb(remote, "u");
    const days = db.doc("data/users/u/profile").collection("days");
    await days.doc("2026-11-29").set({ date: "2026-11-29", meals: [] });
    await days.doc("2026-11-30").set({ date: "2026-11-30", meals: [1] });
    expect(remote.server.get("data/users/u/profile/days/2026-11-30")).toEqual({
      date: "2026-11-30",
      meals: [1],
    });
    const recent = await days.where("date", ">=", "2026-11-30").get();
    expect(recent.docs.map((d) => d.id)).toEqual(["2026-11-30"]);
  });

  it("a failed save is not shown as saved", async () => {
    const remote = fakeRemote();
    const db = await createCloudDb(remote, "u");
    remote.failing = true;
    await expect(db.doc("data/users/u/profile").set({ a: 1 })).rejects.toMatchObject({
      code: "unavailable",
    });
    expect((await db.doc("data/users/u/profile").get()).exists).toBe(false);
  });

  it("listeners hear saves, and reload picks up changes from another device", async () => {
    const remote = fakeRemote();
    const db = await createCloudDb(remote, "u");
    const seen = [];
    db.doc("data/users/u/profile").onSnapshot((s) => seen.push(s.data()?.n));
    await db.doc("data/users/u/profile").set({ n: 1 });
    remote.server.set("data/users/u/profile", { n: 2 });
    await db.reload();
    await new Promise((r) => setTimeout(r, 0));
    expect(seen).toEqual([undefined, 1, 2]);
  });

  it("deletes on the server too", async () => {
    const remote = fakeRemote([{ path: "data/users/u/measurements", body: { entries: [] } }]);
    const db = await createCloudDb(remote, "u");
    await db.doc("data/users/u/measurements").delete();
    expect(remote.server.size).toBe(0);
  });
});
