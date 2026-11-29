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
    /** Re-reads everything for current listeners (after data was moved in from elsewhere). */
    refresh() {
      for (const [path, fns] of docListeners)
        for (const fn of fns) queueMicrotask(() => fn(snapOf(path)));
      for (const q of queryListeners) queueMicrotask(() => q.fn(querySnap(q)));
    },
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
 * account → account. Otherwise one probe write to their private path tells us whether Claude
 * lets them save there (the page then offers to move any data left on this device).
 */
export async function chooseMode({ db, uid, isOwner, timeoutMs = 8000 }) {
  if (!db || !uid) return "device";
  if (isOwner) return "account";
  try {
    const profile = await withTimeout(db.doc(`data/users/${uid}/profile`).get(), timeoutMs);
    if (profile.exists) return "account";
  } catch {
    // unreadable: fall through to the probe
  }
  // Always probe, even with data on this device: if Claude now lets this person save in their
  // account (for example after being invited as an editor), the page offers to move it there.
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

// ---------------------------------------------------------------------------
// Password-protected backups (Web Crypto: PBKDF2-SHA-256 → AES-256-GCM)
// The password never leaves the device and is never stored. Without it the file is unreadable,
// and any change to the file makes decryption fail (GCM authentication).
// ---------------------------------------------------------------------------

export const BACKUP_FORMAT = "nutri-backup-encrypted";
const PBKDF2_ITERATIONS = 600_000; // OWASP 2023 recommendation for PBKDF2-HMAC-SHA256
export const MIN_BACKUP_PASSWORD = 8;

const b64 = {
  enc(bytes) {
    let s = "";
    for (let i = 0; i < bytes.length; i += 0x8000)
      s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(s);
  },
  dec(text) {
    const s = atob(text);
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  },
};

async function deriveKey(password, salt, iterations) {
  const subtle = globalThis.crypto.subtle;
  const base = await subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, [
    "deriveKey",
  ]);
  return subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptBackup(plainText, password, { iterations = PBKDF2_ITERATIONS } = {}) {
  if (typeof password !== "string" || password.length < MIN_BACKUP_PASSWORD) {
    throw Object.assign(new Error("weak password"), { code: "weak_password" });
  }
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, iterations);
  const data = new Uint8Array(
    await globalThis.crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      new TextEncoder().encode(plainText),
    ),
  );
  return JSON.stringify({
    app: "nutri",
    format: BACKUP_FORMAT,
    version: 1,
    kdf: { name: "PBKDF2", hash: "SHA-256", iterations, salt: b64.enc(salt) },
    cipher: { name: "AES-GCM", iv: b64.enc(iv) },
    data: b64.enc(data),
  });
}

export function isEncryptedBackup(text) {
  try {
    const o = JSON.parse(text);
    return o?.format === BACKUP_FORMAT;
  } catch {
    return false;
  }
}

/** Returns the plain backup text, or throws {code: "bad_password" | "corrupt"}. */
export async function decryptBackup(text, password) {
  let o;
  try {
    o = JSON.parse(text);
  } catch {
    throw Object.assign(new Error("corrupt"), { code: "corrupt" });
  }
  const it = Number(o?.kdf?.iterations);
  if (
    o?.format !== BACKUP_FORMAT ||
    o.kdf?.name !== "PBKDF2" ||
    o.cipher?.name !== "AES-GCM" ||
    !(it >= 100_000 && it <= 5_000_000)
  ) {
    throw Object.assign(new Error("corrupt"), { code: "corrupt" });
  }
  let salt, iv, data;
  try {
    salt = b64.dec(o.kdf.salt);
    iv = b64.dec(o.cipher.iv);
    data = b64.dec(o.data);
  } catch {
    throw Object.assign(new Error("corrupt"), { code: "corrupt" });
  }
  const key = await deriveKey(String(password ?? ""), salt, it);
  try {
    const plain = await globalThis.crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, data);
    return new TextDecoder().decode(plain);
  } catch {
    // Wrong password and a tampered file look the same to AES-GCM: both fail authentication.
    throw Object.assign(new Error("bad password"), { code: "bad_password" });
  }
}

// ---------------------------------------------------------------------------
// Finding device data saved under another id
// Device data is namespaced by the Claude viewer id. If Claude hands the same person a different
// id later (e.g. after the app is updated), their data is still in this browser under the old
// one. These helpers find it and move it to the current id, only when the person confirms.
// ---------------------------------------------------------------------------

const PROFILE_KEY = /^nutri:v1:(.+):data\/users\/[^/]+\/profile$/;

/** Other namespaces on this device that hold a Nutri profile: [{ns, name, updatedAt}]. */
export function otherDeviceProfiles(storage, currentNs) {
  const found = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    const m = key && PROFILE_KEY.exec(key);
    if (!m || m[1] === currentNs) continue;
    let p = {};
    try {
      p = JSON.parse(storage.getItem(key)) ?? {};
    } catch {
      continue;
    }
    found.push({
      ns: m[1],
      name: typeof p.display_name === "string" ? p.display_name : "",
      updatedAt: p.updated_at ?? p.created_at ?? null,
    });
  }
  return found.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}

/** Moves every key of `fromNs` to `toNs` (paths included). Returns how many records moved. */
export function adoptDeviceData(storage, fromNs, toNs) {
  const from = `${PREFIX}${fromNs}:`;
  const keys = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k?.startsWith(from)) keys.push(k);
  }
  for (const k of keys) {
    const rest = k.slice(from.length).replace(`data/users/${fromNs}/`, `data/users/${toNs}/`);
    storage.setItem(`${PREFIX}${toNs}:${rest}`, storage.getItem(k));
  }
  for (const k of keys) storage.removeItem(k);
  return keys.length;
}

/**
 * Copies one person's Nutri data (profile, measurements, every day) between stores with the same
 * API, e.g. from this device into the Claude account. The profile is written last, so an
 * interrupted copy is retried on the next visit. Returns how many days were copied.
 */
export async function copyUserData(from, to, uid) {
  const profileRef = (db) => db.doc(`data/users/${uid}/profile`);
  const profile = await profileRef(from).get();
  if (!profile.exists) return 0;
  const days = await profileRef(from).collection("days").get();
  for (const d of days.docs) await profileRef(to).collection("days").doc(d.id).set(d.data());
  const m = await from.doc(`data/users/${uid}/measurements`).get();
  if (m.exists) await to.doc(`data/users/${uid}/measurements`).set(m.data());
  await profileRef(to).set(profile.data());
  return days.docs.length;
}

/** Removes one person's Nutri records from this device (not their backup date). */
export function removeDeviceData(storage, ns) {
  const from = `${PREFIX}${ns}:data/`;
  const keys = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k?.startsWith(from)) keys.push(k);
  }
  for (const k of keys) storage.removeItem(k);
  return keys.length;
}
