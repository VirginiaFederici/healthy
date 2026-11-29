// A stand-in for the claude.ai viewer runtime (window.claude.use) for local tests only.
// In-memory db with snapshots, a fixed user id, a scripted photo estimate, captured downloads.
(() => {
  // Test knobs (set before this script runs): isOwner, canWrite, noDownloads.
  const opts = { isOwner: true, canWrite: true, ...(window.__fakeOptions ?? {}) };
  const store = new Map(); // path -> body
  const docListeners = new Map(); // path -> Set(fn)
  const queryListeners = new Set(); // {collection, filter, fn}
  const clone = (v) => JSON.parse(JSON.stringify(v));
  const snapOf = (path) => ({
    id: path.split("/").pop(),
    exists: store.has(path),
    data: () => (store.has(path) ? clone(store.get(path)) : undefined),
    metadata: { fromCache: false, hasPendingWrites: false },
  });
  const querySnap = (q) => {
    const docs = [...store.keys()]
      .filter(
        (p) =>
          p.startsWith(q.collection + "/") &&
          p.split("/").length === q.collection.split("/").length + 1,
      )
      .filter((p) => !q.filter || q.filter(store.get(p)))
      .sort()
      .map(snapOf);
    return {
      docs,
      size: docs.length,
      empty: docs.length === 0,
      docChanges: () => [],
      metadata: { fromCache: false, hasPendingWrites: false },
    };
  };
  const notify = (path) => {
    for (const fn of docListeners.get(path) ?? []) setTimeout(() => fn(snapOf(path)), 0);
    for (const q of queryListeners) setTimeout(() => q.fn(querySnap(q)), 0);
  };
  const OPS = { ">=": (a, b) => a >= b, "==": (a, b) => a === b, "<=": (a, b) => a <= b };
  function collection(path) {
    const make = (filter) => ({
      path,
      doc: (id = crypto.randomUUID()) => doc(`${path}/${id}`),
      where: (field, op, value) =>
        make((b) => (!filter || filter(b)) && OPS[op](b?.[field], value)),
      orderBy() {
        return this;
      },
      limit() {
        return this;
      },
      get: async () => querySnap({ collection: path, filter }),
      onSnapshot(fn) {
        const q = { collection: path, filter, fn };
        queryListeners.add(q);
        setTimeout(() => fn(querySnap(q)), 0);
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
      set: async (body) => {
        // Like claude.ai for viewers outside the owner's organization: writes are refused.
        if (!opts.canWrite) throw { code: "invalid_argument", message: "write not allowed" };
        window.__writes = (window.__writes ?? 0) + 1;
        store.set(path, clone(body));
        notify(path);
      },
      update: async (body) => {
        store.set(path, { ...store.get(path), ...clone(body) });
        notify(path);
      },
      delete: async () => {
        store.delete(path);
        notify(path);
      },
      onSnapshot(fn) {
        if (!docListeners.has(path)) docListeners.set(path, new Set());
        docListeners.get(path).add(fn);
        setTimeout(() => fn(snapOf(path)), 0);
        return () => docListeners.get(path).delete(fn);
      },
      collection: (sub) => collection(`${path}/${sub}`),
    };
  }
  const db = Object.freeze({ doc, collection });
  const user = Object.freeze({
    id: async () => "viewer-1",
    isOwner: async () => opts.isOwner,
    me: async () => ({ id: "viewer-1", name: "Vir de Prueba", email: null }),
  });
  const estimate = {
    is_food: true,
    confidence: "media",
    message: "Pollo con arroz y ensalada.",
    questions: ["¿El pollo tenía aceite?"],
    items: [
      {
        name: "pechuga de pollo grillada",
        amount: 1,
        unit: "palm",
        kcal: [165, 215],
        protein: [31, 40],
        carbs: [0, 0],
        fat: [4, 6],
        fiber: [0, 0],
        b12: true,
      },
      {
        name: "arroz blanco",
        amount: 1,
        unit: "fist",
        kcal: [180, 235],
        protein: [4, 5],
        carbs: [39, 51],
        fat: [0, 1],
        fiber: [1, 1],
        b12: false,
      },
      {
        name: "ensalada de lechuga y tomate",
        amount: 1,
        unit: "fist",
        kcal: [15, 25],
        protein: [1, 1],
        carbs: [3, 5],
        fat: [0, 0],
        fiber: [1, 2],
        b12: false,
      },
    ],
  };
  const sample = Object.assign(async () => ({ text: "", truncated: false }), {
    limits: async () => ({
      maxPromptBytes: 262144,
      images: { maxCount: 5, maxInputBytes: 20e6, mediaTypes: ["image/jpeg", "image/png"] },
    }),
    json: async (prompt, opts) => {
      window.__lastPrompt = prompt;
      window.__lastImages = opts?.images;
      await new Promise((r) => setTimeout(r, 50));
      if (prompt.includes('"picks"')) {
        window.__ideaPrompts = [...(window.__ideaPrompts ?? []), prompt];
        const ids = [...prompt.matchAll(/"id":"([^"]+)"/g)].map((m) => m[1]);
        return {
          picks: [
            { id: ids[1], why: "Te suma proteína sin cocinar.", tip: "Sumale un tomate." },
            { id: "inventada", why: "x" },
            { id: ids[0], why: "Rápida y liviana." },
          ],
        };
      }
      if (prompt.includes("<food>")) {
        window.__itemPrompts = [...(window.__itemPrompts ?? []), prompt];
        if (prompt.includes("<food>piedra</food>")) return { is_food: false };
        return {
          is_food: true,
          kcal: [45, 55],
          protein: [0.5, 0.7],
          carbs: [11, 14],
          fat: [0.1, 0.3],
          fiber: [1.2, 1.6],
          b12: false,
        };
      }
      if (prompt.includes("xss-test")) {
        const evil = '<img src=x onerror="window.__pwned=1"><script>window.__pwned=1</script>';
        return {
          is_food: true,
          confidence: "media",
          message: evil,
          questions: [evil],
          items: [
            {
              name: evil,
              amount: 1,
              unit: "unit",
              kcal: [100, 120],
              protein: [5, 6],
              carbs: [10, 12],
              fat: [2, 3],
              fiber: [0, 0],
              b12: false,
            },
          ],
        };
      }
      if (prompt.includes("no-comida"))
        return { is_food: false, message: "No encontré comida en esta foto." };
      if (prompt.includes("texto-plano")) throw { code: "invalid_json", message: "x", text: "OK" };
      if (prompt.includes("sin-permiso")) throw { code: "not_granted", message: "x" };
      return clone(estimate);
    },
  });
  const downloads = Object.freeze({
    save: async (req) => {
      window.__downloads = [...(window.__downloads ?? []), req];
      return { status: "saved" };
    },
  });
  const caps = { db, user, sample, downloads: opts.noDownloads ? null : downloads };
  window.__store = store;
  window.claude = Object.freeze({ use: async (name) => caps[name] ?? null });
})();
