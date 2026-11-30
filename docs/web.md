# Nutri web (its own site)

The claude.ai artifact can't keep data for invited people: Claude only lets the owner (or an
Editor) write to the artifact's store, and browser storage inside claude.ai's sandbox is not
reliable (Safari/iOS clear or partition it). The web version runs the **same page** on its own
site with a real database.

## How it works

- `claude-app/nutri.html` and its modules are unchanged in spirit; `web/host.js` provides the same
  `window.claude.use(...)` API the page uses inside claude.ai:
  - `db` → `claude-app/cloud.js` over Supabase table `user_docs` (one row per document path;
    RLS: each person reads and writes only their own rows, only under `data/users/<their id>/`).
    Every write goes to the server first and only then shows on screen.
  - `user` → the Supabase Auth user (sign-in with a 6-digit code by email, or Google).
  - `downloads` → a normal browser download.
  - `sample` (AI) → **off** for now (`null`), so the page hides photo analysis and Claude
    auto-fill; manual entry and the local idea ranking work. See "Turning on AI".
- `npm run build:web` writes `web-dist/` (static files + `vercel.json` with security headers and a
  strict CSP). `npm run test:web` runs it against the local Supabase stack (real sign-in through
  Mailpit, real RLS).
- People who used the Claude version bring their data once: Ajustes → Copia de seguridad →
  "Copiar mis datos" there, then "Sí, ya lo usé: traer mis datos" on the web.

## Production setup (one time, done by the owner)

1. **Supabase** (free plan), region São Paulo. Apply migrations: `npx supabase link` then
   `npx supabase db push`.
2. **Auth → Emails**: copy the subjects and HTML of `supabase/templates/confirmation.html` and
   `magic_link.html`. The built-in email service only reaches the project's team, so for real
   people configure custom SMTP (e.g. Resend or Brevo) — or rely on Google sign-in.
3. **Auth → Providers → Google** (optional, recommended): create an OAuth client in Google Cloud
   (type "Web application"), paste its id/secret in Supabase, add the site URL to Supabase
   "Redirect URLs". Build with `NUTRI_GOOGLE=1`.
4. **Auth → URL configuration**: site URL = the web address.
5. Build and deploy: `NUTRI_SUPABASE_URL=… NUTRI_SUPABASE_KEY=<publishable key> npm run build:web`
   then `vercel deploy web-dist --prod`. Only the publishable key ever goes in the build (the
   script refuses secret keys).

## Turning on AI (needs a decision: it is paid per use)

Add a Supabase Edge Function that verifies the user's session, applies a daily limit and calls the
Claude API with a key stored as a Supabase secret; then make `sample` in `web/host.js` call it.
Not built yet.

## Limits to know

- Supabase free projects pause after a week without any activity (data is kept; resuming is one
  click).
- The same email can request a new code about once a minute; the page tells the person to wait.
