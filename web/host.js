// Nutri on its own site. Provides the same `window.claude.use(...)` API the page uses inside
// claude.ai, backed by Supabase: sign-in with a code sent by email, data in `user_docs` (RLS:
// each person only reaches their own rows). Runs before the page's own script.

import { createClient } from "@supabase/supabase-js";
import { createCloudDb } from "../claude-app/cloud.js";

const cfg = window.NUTRI_CONFIG ?? {};
const supabase = createClient(cfg.supabaseUrl, cfg.supabaseKey, {
  // PKCE: the Google sign-in comes back with a one-time code that is exchanged here.
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    flowType: "pkce",
  },
});

const host = { kind: "web", email: null, signOut };
window.nutriHost = host;

let ready;
const session = new Promise((resolve) => (ready = resolve));

async function signOut() {
  await supabase.auth.signOut().catch(() => {});
  location.hash = "";
  location.reload();
}

// ------------------------------------------------------------------ sign-in screen
function el(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else if (k === "class") n.className = v;
    else if (k === "value") n.value = v;
    else n.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of children.flat()) if (c != null) n.append(c);
  return n;
}

function showSignIn(state = {}) {
  const app = document.getElementById("app");
  const tabs = document.getElementById("tabs");
  if (tabs) tabs.hidden = true;
  const error = state.error
    ? el("div", { class: "alert error", role: "alert" }, state.error)
    : null;
  if (!state.email) {
    const form = el(
      "form",
      { class: "stack", onsubmit: (e) => (e.preventDefault(), sendCode(form.email.value)) },
      el(
        "div",
        { class: "field" },
        el("label", { for: "email" }, "Tu correo"),
        el("input", {
          id: "email",
          name: "email",
          type: "email",
          autocomplete: "email",
          inputmode: "email",
          required: true,
          value: state.typed ?? "",
          "aria-describedby": "email-hint",
        }),
        el(
          "p",
          { class: "hint", id: "email-hint" },
          "Te mandamos un código para entrar. No hace falta contraseña.",
        ),
      ),
      error,
      el(
        "button",
        { class: "primary", type: "submit" },
        state.busy ? "Enviando…" : "Mandame el código",
      ),
    );
    const google = cfg.google
      ? [
          el(
            "button",
            { class: "primary", type: "button", onclick: signInWithGoogle },
            "Continuar con Google",
          ),
          el("p", { class: "muted" }, "O entrá con tu correo:"),
        ]
      : [];
    app.replaceChildren(
      el(
        "section",
        { class: "card stack" },
        el("h1", {}, "Entrá a Nutri"),
        el("p", {}, "Con tu cuenta ves tus datos desde cualquier teléfono o computadora."),
        google,
        form,
      ),
    );
    document.getElementById("email")?.focus();
    return;
  }
  const form = el(
    "form",
    { class: "stack", onsubmit: (e) => (e.preventDefault(), verify(state.email, form.code.value)) },
    el(
      "div",
      { class: "field" },
      el("label", { for: "code" }, "Código de 6 números"),
      el("input", {
        id: "code",
        name: "code",
        inputmode: "numeric",
        autocomplete: "one-time-code",
        maxlength: 6,
        required: true,
        "aria-describedby": "code-hint",
      }),
      el(
        "p",
        { class: "hint", id: "code-hint" },
        `Lo mandamos a ${state.email}. Si no lo ves, buscalo en correo no deseado.`,
      ),
    ),
    error,
    el("button", { class: "primary", type: "submit" }, "Entrar"),
    el("button", { type: "button", onclick: () => showSignIn() }, "Usar otro correo"),
  );
  app.replaceChildren(
    el("section", { class: "card stack" }, el("h1", {}, "Revisá tu correo"), form),
  );
  document.getElementById("code")?.focus();
}

async function signInWithGoogle() {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${location.origin}${location.pathname}` },
  });
  if (error)
    showSignIn({ error: "No pudimos abrir Google. Probá de nuevo o entrá con tu correo." });
}

async function sendCode(raw) {
  const email = String(raw ?? "")
    .trim()
    .toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return showSignIn({ typed: email, error: "Revisá el correo: parece que le falta algo." });
  showSignIn({ busy: true, typed: email });
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true },
  });
  if (error) {
    return showSignIn({
      typed: email,
      error:
        error.status === 429
          ? "Pediste muchos códigos seguidos. Esperá un minuto y probá de nuevo."
          : "No pudimos mandar el código. Probá de nuevo en un rato.",
    });
  }
  showSignIn({ email });
}

async function verify(email, raw) {
  const token = String(raw ?? "").replace(/\D/g, "");
  if (token.length !== 6) return showSignIn({ email, error: "El código tiene 6 números." });
  const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error || !data.session)
    return showSignIn({
      email,
      error: "El código no es correcto o venció. Revisalo o pedí uno nuevo.",
    });
  start(data.session);
}

// ------------------------------------------------------------------ capabilities
function start(s) {
  host.email = s.user.email ?? null;
  const loading = el("section", { class: "card" }, el("h1", {}, "Cargando tus datos…"));
  document.getElementById("app")?.replaceChildren(loading);
  ready(s);
}

const uidOf = async () => (await session).user.id;

const remote = {
  async list() {
    const uid = await uidOf();
    const rows = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from("user_docs")
        .select("path, body")
        .eq("user_id", uid)
        .order("path")
        .range(from, from + 999);
      if (error) throw error;
      rows.push(...data);
      if (data.length < 1000) return rows;
    }
  },
  async save(path, body) {
    const { error } = await supabase
      .from("user_docs")
      .upsert({ user_id: await uidOf(), path, body });
    if (error) throw error;
  },
  async remove(path) {
    const { error } = await supabase
      .from("user_docs")
      .delete()
      .eq("user_id", await uidOf())
      .eq("path", path);
    if (error) throw error;
  },
};

let dbPromise;
const caps = {
  async db() {
    dbPromise ??= (async () => {
      const db = await createCloudDb(remote, await uidOf());
      // Changes made on another phone or computer show up when coming back to this tab.
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") db.reload().catch(() => {});
      });
      return db;
    })();
    return dbPromise;
  },
  async user() {
    const s = await session;
    return Object.freeze({
      id: async () => s.user.id,
      isOwner: async () => true,
      canEdit: async () => true,
      me: async () => ({ id: s.user.id, name: s.user.email ?? "", email: s.user.email ?? null }),
    });
  },
  async sample() {
    return null; // AI is off until the server-side function is configured (see docs/web.md).
  },
  async downloads() {
    return Object.freeze({
      async save({ filename, data }) {
        const url = URL.createObjectURL(new Blob([data], { type: "application/octet-stream" }));
        const a = el("a", { href: url, download: filename });
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
      },
    });
  },
};

window.claude = Object.freeze({
  use: async (name) => {
    await session;
    return caps[name] ? caps[name]() : null;
  },
});

supabase.auth.getSession().then(({ data }) => (data.session ? start(data.session) : showSignIn()));
