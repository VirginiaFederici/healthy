// Where a viewer's data lives.
// - "account": the artifact's own store (claude.ai db), private per Claude account, synced across
//   devices. Claude lets the owner (and people in the owner's organization) write there.
// - "device": this browser's localStorage, for viewers Claude doesn't let write to the store.
// The device store implements the small slice of the db API the page uses, so the rest of the
// page doesn't care which one it talks to.

const PREFIX = "nutri:v1:";

/** A db-like store over a Web Storage object (localStorage). `ns` keeps accounts apart. */
export function createDeviceDb(storage, ns = "anon") {
  const base = `${PREFIX}${ns}:`;
  const docListeners = new Map();
  const queryListeners = new Set();
  const clone = (v) => JSON.parse(JSON.stringify(v));

  const read = (path) => {
    try {
      const raw = storage.getItem(base + path);
      return raw === null ? undefined : JSON.parse(raw);
    } catch {
      return undefined;
    }
  };
  const snapOf = (path) => {
    const body = read(path);
    return {
      id: path.split("/").pop(),
      exists: body !== undefined,
      data: () => (body === undefined ? undefined : clone(body)),
      metadata: { fromCache: false, hasPendingWrites: false },
    };
  };
  const childPaths = (collection) => {
    const depth = collection.split("/").length + 1;
    const out = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (!key?.startsWith(base + collection + "/")) continue;
      const path = key.slice(base.length);
      if (path.split("/").length === depth) out.push(path);
    }
    return out.sort();
  };
  const querySnap = (q) => {
    const docs = childPaths(q.collection)
      .map(snapOf)
      .filter((s) => s.exists && (!q.filter || q.filter(s.data())));
    return {
      docs,
      size: docs.length,
      empty: docs.length === 0,
      docChanges: () => [],
      metadata: { fromCache: false, hasPendingWrites: false },
    };
  };
  const notify = (path) => {
    for (const fn of docListeners.get(path) ?? []) queueMicrotask(() => fn(snapOf(path)));
    for (const q of queryListeners)
      if (path.startsWith(q.collection + "/")) queueMicrotask(() => q.fn(querySnap(q)));
  };
  const fail = (code, message) => Object.assign(new Error(message), { code });

  const OPS = {
    "==": (a, b) => a === b,
    ">=": (a, b) => a >= b,
    "<=": (a, b) => a <= b,
    ">": (a, b) => a > b,
    "<": (a, b) => a < b,
  };

  function collection(path) {
    const make = (filter) => ({
      path,
      doc: (id) => doc(`${path}/${id ?? Math.random().toString(36).slice(2)}`),
      where: (field, op, value) =>
        make((b) => (!filter || filter(b)) && OPS[op]?.(b?.[field], value)),
      get: async () => querySnap({ collection: path, filter }),
      onSnapshot(fn) {
        const q = { collection: path, filter, fn };
        queryListeners.add(q);
        queueMicrotask(() => fn(querySnap(q)));
        return () => queryListeners.delete(q);
      },
    });
    return make(null);
  }

  function doc(path) {
    return {
      id: path.split("/").pop(),
      path,
      get: async () => snapOf(path),
      async set(body) {
        try {
          storage.setItem(base + path, JSON.stringify(body));
        } catch {
          // Browser storage is full (a few MB). Same code as the account store's cap.
          throw fail("quota_exceeded", "device storage full");
        }
        notify(path);
      },
      async delete() {
        storage.removeItem(base + path);
        notify(path);
      },
      onSnapshot(fn) {
        if (!docListeners.has(path)) docListeners.set(path, new Set());
        docListeners.get(path).add(fn);
        queueMicrotask(() => fn(snapOf(path)));
        return () => docListeners.get(path)?.delete(fn);
      },
      collection: (sub) => collection(`${path}/${sub}`),
    };
  }

  return {
    doc,
    collection,
    /** True when this account already has anything saved on this device. */
    hasData() {
      for (let i = 0; i < storage.length; i++) if (storage.key(i)?.startsWith(base)) return true;
      return false;
    },
  };
}

/** Browser storage if this view allows it, else null (private window, blocked site data). */
export function deviceStorage() {
  try {
    const s = globalThis.localStorage;
    const k = `${PREFIX}probe`;
    s.setItem(k, "1");
    s.removeItem(k);
    return s;
  } catch {
    return null;
  }
}

const withTimeout = (p, ms) =>
  Promise.race([
    p,
    new Promise((_, reject) =>
      setTimeout(() => reject(Object.assign(new Error("timeout"), { code: "timeout" })), ms),
    ),
  ]);

/**
 * Picks where this viewer's data lives. Owner → account. Someone who already saved in their
 * account → account. Someone who already has data on this device → device. Otherwise one probe
 * write to their private path tells us whether Claude lets them save there.
 */
export async function chooseMode({ db, uid, isOwner, device, timeoutMs = 8000 }) {
  if (!db || !uid) return "device";
  if (isOwner) return "account";
  try {
    const profile = await withTimeout(db.doc(`data/users/${uid}/profile`).get(), timeoutMs);
    if (profile.exists) return "account";
  } catch {
    // unreadable: fall through to the probe
  }
  if (device?.hasData()) return "device";
  try {
    const probe = db.doc(`data/users/${uid}/probe`);
    await withTimeout(probe.set({ at: new Date().toISOString() }), timeoutMs);
    await probe.delete().catch(() => {});
    return "account";
  } catch {
    return "device";
  }
}

// ---------------------------------------------------------------------------
// Backup files
// ---------------------------------------------------------------------------

const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isDate = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isRange = (r) =>
  isObj(r) && Number.isFinite(r.min) && Number.isFinite(r.max) && r.min >= 0 && r.min <= r.max;

/** Checks a backup made by "Hacer copia de seguridad". Returns {ok, data} or {ok: false, reason}. */
export function parseBackup(text) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, reason: "not_json" };
  }
  if (!isObj(raw) || !isObj(raw.profile)) return { ok: false, reason: "no_profile" };
  const t = raw.profile.targets;
  const keys = ["kcalRest", "kcalGym", "protein", "carbsRest", "carbsGym", "fat", "fiber"];
  if (!isObj(t) || !keys.every((k) => isRange(t[k]))) return { ok: false, reason: "bad_targets" };
  const days = Array.isArray(raw.days) ? raw.days : [];
  if (
    days.length > 5000 ||
    !days.every((d) => isObj(d) && isDate(d.date) && Array.isArray(d.meals ?? []))
  ) {
    return { ok: false, reason: "bad_days" };
  }
  const measurements = Array.isArray(raw.measurements) ? raw.measurements : [];
  if (
    !measurements.every(
      (m) =>
        isObj(m) &&
        isDate(m.date) &&
        ["weight", "waist"].includes(m.kind) &&
        Number.isFinite(m.value),
    )
  ) {
    return { ok: false, reason: "bad_measurements" };
  }
  return { ok: true, data: { profile: raw.profile, days, measurements } };
}
