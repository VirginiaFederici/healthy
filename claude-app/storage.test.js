import { describe, expect, it } from "vitest";
import {
  chooseMode,
  copyUserData,
  createDeviceDb,
  parseBackup,
  removeDeviceData,
} from "./storage.js";

class MemoryStorage {
  #m = new Map();
  get length() {
    return this.#m.size;
  }
  key(i) {
    return [...this.#m.keys()][i] ?? null;
  }
  getItem(k) {
    return this.#m.has(k) ? this.#m.get(k) : null;
  }
  setItem(k, v) {
    this.#m.set(k, String(v));
  }
  removeItem(k) {
    this.#m.delete(k);
  }
}
const tick = () => new Promise((r) => setTimeout(r, 0));

describe("device store", () => {
  it("reads, writes, queries by date and deletes, like the account store", async () => {
    const db = createDeviceDb(new MemoryStorage(), "u1");
    const days = db.doc("data/users/u1/profile").collection("days");
    await days.doc("2026-11-20").set({ date: "2026-11-20", meals: [] });
    await days.doc("2026-11-28").set({ date: "2026-11-28", meals: [{ id: "m" }] });
    const week = await days.where("date", ">=", "2026-11-23").get();
    expect(week.docs.map((d) => d.id)).toEqual(["2026-11-28"]);
    await days.doc("2026-11-28").delete();
    expect((await days.doc("2026-11-28").get()).exists).toBe(false);
  });

  it("notifies listeners on change", async () => {
    const db = createDeviceDb(new MemoryStorage(), "u1");
    const seen = [];
    db.doc("data/users/u1/profile").onSnapshot((s) => seen.push(s.exists));
    await tick();
    await db.doc("data/users/u1/profile").set({ a: 1 });
    await tick();
    expect(seen).toEqual([false, true]);
  });

  it("keeps two accounts on the same device apart", async () => {
    const storage = new MemoryStorage();
    await createDeviceDb(storage, "ana").doc("data/users/ana/profile").set({ n: "Ana" });
    expect((await createDeviceDb(storage, "beto").doc("data/users/ana/profile").get()).exists).toBe(
      false,
    );
    expect(createDeviceDb(storage, "beto").hasData()).toBe(false);
    expect(createDeviceDb(storage, "ana").hasData()).toBe(true);
  });

  it("reports a full browser storage as quota_exceeded", async () => {
    const full = new MemoryStorage();
    full.setItem = () => {
      throw new Error("QuotaExceededError");
    };
    await expect(createDeviceDb(full).doc("data/users/x/profile").set({})).rejects.toMatchObject({
      code: "quota_exceeded",
    });
  });
});

describe("chooseMode", () => {
  const accountDb = ({ profile = false, canWrite = true, hang = false } = {}) => ({
    doc: () => ({
      get: async () => (hang ? new Promise(() => {}) : { exists: profile }),
      set: async () => {
        if (hang) return new Promise(() => {});
        if (!canWrite) throw { code: "invalid_argument" };
      },
      delete: async () => {},
    }),
  });
  const device = (has = false) => ({ hasData: () => has });

  it("owner always uses the account", async () => {
    expect(
      await chooseMode({
        db: accountDb({ canWrite: false }),
        uid: "u",
        isOwner: true,
        device: device(),
      }),
    ).toBe("account");
  });
  it("no store or no id → device", async () => {
    expect(await chooseMode({ db: null, uid: "u", device: device() })).toBe("device");
    expect(await chooseMode({ db: accountDb(), uid: null, device: device() })).toBe("device");
  });
  it("someone who already saved in their account keeps using it", async () => {
    expect(
      await chooseMode({
        db: accountDb({ profile: true, canWrite: false }),
        uid: "u",
        device: device(true),
      }),
    ).toBe("account");
  });
  it("someone with data on this device moves to the account once Claude lets them save there", async () => {
    expect(
      await chooseMode({ db: accountDb({ canWrite: true }), uid: "u", device: device(true) }),
    ).toBe("account");
    expect(
      await chooseMode({ db: accountDb({ canWrite: false }), uid: "u", device: device(true) }),
    ).toBe("device");
  });
  it("new person: the probe decides", async () => {
    expect(
      await chooseMode({ db: accountDb({ canWrite: true }), uid: "u", device: device() }),
    ).toBe("account");
    expect(
      await chooseMode({ db: accountDb({ canWrite: false }), uid: "u", device: device() }),
    ).toBe("device");
  });
  it("a store that never answers falls back to the device", async () => {
    expect(
      await chooseMode({
        db: accountDb({ hang: true }),
        uid: "u",
        device: device(),
        timeoutMs: 20,
      }),
    ).toBe("device");
  });
});

describe("backup files", () => {
  const r = { min: 1, max: 2 };
  const good = {
    profile: {
      targets: { kcalRest: r, kcalGym: r, protein: r, carbsRest: r, carbsGym: r, fat: r, fiber: r },
    },
    days: [{ date: "2026-11-28", meals: [] }],
    measurements: [{ date: "2026-11-28", kind: "waist", value: 74 }],
  };
  it("accepts a Nutri backup", () => {
    expect(parseBackup(JSON.stringify(good)).ok).toBe(true);
  });
  it.each([
    ["not JSON", "hola"],
    ["no profile", JSON.stringify({ days: [] })],
    [
      "broken targets",
      JSON.stringify({
        ...good,
        profile: { targets: { ...good.profile.targets, protein: { min: 5, max: 1 } } },
      }),
    ],
    ["bad day", JSON.stringify({ ...good, days: [{ date: "ayer" }] })],
    [
      "bad measurement",
      JSON.stringify({ ...good, measurements: [{ date: "2026-11-28", kind: "altura", value: 1 }] }),
    ],
  ])("rejects %s", (_l, text) => {
    expect(parseBackup(text).ok).toBe(false);
  });
});

describe("password-protected backups", async () => {
  const { encryptBackup, decryptBackup, isEncryptedBackup } = await import("./storage.js");
  const fast = { iterations: 100_000 };
  const secret = JSON.stringify({ profile: { display_name: "Vir", weight_kg: 62 } });

  it("round-trips with the right password and hides the content", async () => {
    const file = await encryptBackup(secret, "contraseña-segura", fast);
    expect(isEncryptedBackup(file)).toBe(true);
    expect(file).not.toContain("Vir");
    expect(file).not.toContain("62");
    expect(await decryptBackup(file, "contraseña-segura")).toBe(secret);
  });

  it("each backup is different even with the same password (random salt and IV)", async () => {
    const a = await encryptBackup(secret, "contraseña-segura", fast);
    const b = await encryptBackup(secret, "contraseña-segura", fast);
    expect(JSON.parse(a).data).not.toBe(JSON.parse(b).data);
  });

  it("rejects a wrong password, a tampered file and garbage", async () => {
    const file = await encryptBackup(secret, "contraseña-segura", fast);
    await expect(decryptBackup(file, "otra-contraseña")).rejects.toMatchObject({
      code: "bad_password",
    });
    const o = JSON.parse(file);
    const bytes = atob(o.data).split("");
    bytes[5] = String.fromCharCode(bytes[5].charCodeAt(0) ^ 1);
    o.data = btoa(bytes.join(""));
    await expect(decryptBackup(JSON.stringify(o), "contraseña-segura")).rejects.toMatchObject({
      code: "bad_password",
    });
    await expect(decryptBackup("hola", "x")).rejects.toMatchObject({ code: "corrupt" });
    await expect(
      decryptBackup(JSON.stringify({ ...o, kdf: { ...o.kdf, iterations: 1 } }), "x"),
    ).rejects.toMatchObject({ code: "corrupt" });
  });

  it("refuses short passwords", async () => {
    await expect(encryptBackup(secret, "1234567")).rejects.toMatchObject({ code: "weak_password" });
  });

  it("the real setting uses 600.000 iterations", async () => {
    const file = await encryptBackup("x", "contraseña-segura");
    expect(JSON.parse(file).kdf.iterations).toBe(600_000);
  });
});

describe("device data saved under another id", async () => {
  const { otherDeviceProfiles, adoptDeviceData } = await import("./storage.js");
  it("finds it and moves it, paths included", async () => {
    const storage = new MemoryStorage();
    const old = createDeviceDb(storage, "old-id");
    await old
      .doc("data/users/old-id/profile")
      .set({ display_name: "Ana", updated_at: "2026-11-20" });
    await old
      .doc("data/users/old-id/profile")
      .collection("days")
      .doc("2026-11-20")
      .set({ date: "2026-11-20", meals: [{ id: "m" }] });
    expect(otherDeviceProfiles(storage, "new-id")).toEqual([
      { ns: "old-id", name: "Ana", updatedAt: "2026-11-20" },
    ]);
    expect(otherDeviceProfiles(storage, "old-id")).toEqual([]);
    expect(adoptDeviceData(storage, "old-id", "new-id")).toBe(2);
    const now = createDeviceDb(storage, "new-id");
    expect((await now.doc("data/users/new-id/profile").get()).data().display_name).toBe("Ana");
    const days = await now.doc("data/users/new-id/profile").collection("days").get();
    expect(days.docs.map((d) => d.id)).toEqual(["2026-11-20"]);
    expect(createDeviceDb(storage, "old-id").hasData()).toBe(false);
  });
  it("ids with colons are handled", async () => {
    const storage = new MemoryStorage();
    await createDeviceDb(storage, "a:b").doc("data/users/a:b/profile").set({ display_name: "X" });
    expect(otherDeviceProfiles(storage, "c")[0].ns).toBe("a:b");
  });
});

describe("moving device data to the account", () => {
  const memory = () => {
    const m = new Map();
    return {
      get length() {
        return m.size;
      },
      key: (i) => [...m.keys()][i] ?? null,
      getItem: (k) => (m.has(k) ? m.get(k) : null),
      setItem: (k, v) => m.set(k, String(v)),
      removeItem: (k) => m.delete(k),
    };
  };
  it("copies profile, measurements and every day, then the device copy can be removed", async () => {
    const local = memory();
    const from = createDeviceDb(local, "u");
    const to = createDeviceDb(memory(), "u");
    await from.doc("data/users/u/profile/days/2026-11-28").set({ date: "2026-11-28", meals: [1] });
    await from.doc("data/users/u/profile/days/2026-11-29").set({ date: "2026-11-29", meals: [] });
    await from.doc("data/users/u/measurements").set({ entries: [{ weight_kg: 60 }] });
    await from.doc("data/users/u/profile").set({ display_name: "Ana" });
    local.setItem("nutri:v1:u:last-backup", "1");

    expect(await copyUserData(from, to, "u")).toBe(2);
    expect((await to.doc("data/users/u/profile").get()).data()).toEqual({ display_name: "Ana" });
    expect((await to.doc("data/users/u/measurements").get()).data().entries).toHaveLength(1);
    expect((await to.doc("data/users/u/profile/days/2026-11-28").get()).data().meals).toEqual([1]);

    expect(removeDeviceData(local, "u")).toBe(4);
    expect(local.getItem("nutri:v1:u:last-backup")).toBe("1");
  });
  it("nothing to copy without a profile", async () => {
    expect(
      await copyUserData(createDeviceDb(memory(), "u"), createDeviceDb(memory(), "u"), "u"),
    ).toBe(0);
  });
});
