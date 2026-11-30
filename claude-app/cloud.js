// The web version's store: the same small document API the page already uses, backed by a
// server (Supabase `user_docs`). Everything is loaded once at sign-in (a person's data is small)
// and kept in memory; every write goes to the server first and only then shows on screen, so
// nothing is shown as saved unless it really was.

import { createDeviceDb } from "./storage.js";

function memoryStorage() {
  const m = new Map();
  return {
    get length() {
      return m.size;
    },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
    clear: () => m.clear(),
  };
}

const unavailable = (cause) =>
  Object.assign(new Error("server unavailable"), { code: "unavailable", cause });

/**
 * @param remote {{ list(): Promise<{path: string, body: unknown}[]>,
 *                  save(path: string, body: unknown): Promise<void>,
 *                  remove(path: string): Promise<void> }}
 */
export async function createCloudDb(remote, uid) {
  const mem = memoryStorage();
  const key = (path) => `nutri:v1:${uid}:${path}`;
  const load = async () => {
    const rows = await remote.list();
    mem.clear();
    for (const r of rows) mem.setItem(key(r.path), JSON.stringify(r.body));
  };
  await load();
  const local = createDeviceDb(mem, uid);

  const wrapDoc = (d) => ({
    ...d,
    async set(body) {
      const plain = JSON.parse(JSON.stringify(body));
      try {
        await remote.save(d.path, plain);
      } catch (e) {
        throw e?.code === "quota_exceeded" ? e : unavailable(e);
      }
      await d.set(plain);
    },
    async delete() {
      try {
        await remote.remove(d.path);
      } catch (e) {
        throw unavailable(e);
      }
      await d.delete();
    },
    collection: (sub) => wrapCollection(d.collection(sub)),
  });
  const wrapCollection = (c) => ({
    ...c,
    doc: (id) => wrapDoc(c.doc(id)),
    where: (...args) => wrapCollection(c.where(...args)),
  });

  return {
    doc: (path) => wrapDoc(local.doc(path)),
    collection: (path) => wrapCollection(local.collection(path)),
    /** Re-reads everything from the server (e.g. when coming back to the tab). */
    async reload() {
      await load();
      local.refresh();
    },
    hasData: () => local.hasData(),
    refresh: () => local.refresh(),
  };
}
