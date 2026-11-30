// Builds the web version of Nutri (the claude.ai app on its own site) into web-dist/.
//   NUTRI_SUPABASE_URL, NUTRI_SUPABASE_KEY (publishable key: public by design; RLS protects data)
// Falls back to the local stack values in .env.local for development and tests.
import { build } from "esbuild";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, copyFileSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const url = process.env.NUTRI_SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NUTRI_SUPABASE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error("Set NUTRI_SUPABASE_URL and NUTRI_SUPABASE_KEY");
if (key.startsWith("sb_secret_") || /service_role/.test(key))
  throw new Error("Never ship a secret key");

const out = "web-dist";
rmSync(out, { recursive: true, force: true });
mkdirSync(out);

for (const f of ["logic.js", "ideas.js", "storage.js", "health.js", "privacy.js", "cloud.js"])
  copyFileSync(`claude-app/${f}`, `${out}/${f}`);

await build({
  entryPoints: ["web/host.js"],
  bundle: true,
  format: "esm",
  minify: true,
  target: "es2022",
  outfile: `${out}/host.js`,
  // cloud.js and storage.js are shared with the page; bundling a copy is fine (no shared state).
});

const page = readFileSync("claude-app/nutri.html", "utf8");
const m = page.match(/<script type="module">([\s\S]*)<\/script>/);
if (!m) throw new Error("page script not found");
writeFileSync(`${out}/app.js`, m[1]);
const body = page.replace(m[0], '<script type="module" src="app.js"></script>');

const origin = new URL(url).origin;
const csp = [
  "default-src 'self'",
  `connect-src 'self' ${origin}`,
  "script-src 'self' https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src https://fonts.gstatic.com",
  "img-src 'self' blob: data:",
  "base-uri 'none'",
  "object-src 'none'",
].join("; ");

const google = process.env.NUTRI_GOOGLE === "1";
writeFileSync(
  `${out}/config.js`,
  `window.NUTRI_CONFIG = ${JSON.stringify({ supabaseUrl: url, supabaseKey: key, google })};\n`,
);
// Hosting headers (Vercel): no framing, HTTPS only, no sniffing, minimal referrer.
writeFileSync(
  `${out}/vercel.json`,
  JSON.stringify(
    {
      cleanUrls: true,
      headers: [
        {
          source: "/(.*)",
          headers: [
            { key: "Content-Security-Policy", value: `${csp}; frame-ancestors 'none'` },
            { key: "X-Frame-Options", value: "DENY" },
            { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
            { key: "X-Content-Type-Options", value: "nosniff" },
            { key: "Referrer-Policy", value: "no-referrer" },
            { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
          ],
        },
      ],
    },
    null,
    2,
  ),
);
writeFileSync(
  `${out}/index.html`,
  `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="referrer" content="no-referrer">
<meta name="theme-color" content="#4a6b3a">
<script src="config.js"></script>
<script type="module" src="host.js"></script>
</head>
<body>
${body}
</body>
</html>
`,
);
console.log(`Built ${out}/ for ${origin}`);
