import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

const newEmail = (label: string) => `${label}-${randomUUID().slice(0, 8)}@nutri.test`;

async function codeFromEmail(to: string, after: number): Promise<string> {
  for (let i = 0; i < 40; i++) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
    const { messages } = (await res.json()) as { messages: Array<{ ID: string; Created: string }> };
    const fresh = messages?.find((m) => Date.parse(m.Created) >= after - 1000);
    if (fresh) {
      const msg = (await (await fetch(`${MAILPIT}/api/v1/message/${fresh.ID}`)).json()) as {
        Text: string;
        HTML: string;
      };
      const code = (msg.Text || msg.HTML).match(/\b(\d{6})\b/)?.[1];
      if (code) return code;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No code email for ${to}`);
}

async function accessible(page: Page) {
  const r = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
}

async function signIn(page: Page, email: string) {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Entrá a Nutri" })).toBeVisible();
  await page.getByLabel("Tu correo").fill(email);
  let sent = Date.now();
  await page.getByRole("button", { name: "Mandame el código" }).click();
  // Like a person told to wait: the server spaces codes for the same email apart.
  const checkEmail = page.getByRole("heading", { name: "Revisá tu correo" });
  const tooSoon = page.getByText("Pediste muchos códigos seguidos.");
  await expect(checkEmail.or(tooSoon)).toBeVisible();
  for (let i = 0; i < 15 && (await tooSoon.isVisible()); i++) {
    await page.waitForTimeout(5000);
    sent = Date.now();
    await page.getByRole("button", { name: "Mandame el código" }).click();
    await expect(checkEmail.or(tooSoon)).toBeVisible();
  }
  await expect(checkEmail).toBeVisible();
  await page.getByLabel("Código de 6 números").fill(await codeFromEmail(email, sent));
  await page.getByRole("button", { name: "Entrar" }).click();
}

async function acceptConsent(page: Page) {
  await expect(page.getByRole("heading", { name: "Antes de empezar" })).toBeVisible();
  for (const box of await page
    .getByRole("group", { name: "Tu consentimiento" })
    .getByRole("checkbox")
    .all())
    await box.check();
  await page.getByRole("button", { name: "Acepto y continúo" }).click();
}

async function onboard(page: Page) {
  await page.getByLabel("¿Cómo querés que te llamemos? (opcional)").fill("Vir");
  await page.getByLabel("Año de nacimiento").fill("1990");
  await page.getByRole("radio", { name: "Femenino" }).check();
  await page.getByLabel("Altura (cm)").fill("177");
  await page.getByLabel("Peso (kg)").fill("62");
  await page.getByRole("button", { name: "Calcular mis objetivos" }).click();
  await expect(page.getByRole("heading", { name: "Tus objetivos diarios" })).toBeVisible();
  await page.getByRole("button", { name: "Listo" }).click();
}

async function otherPhone(browser: Browser) {
  const ctx = await browser.newContext();
  return { ctx, page: await ctx.newPage() };
}

test("WEB-01 sign in with a code, and the data is there on another phone and after signing out", async ({
  page,
  browser,
}) => {
  test.setTimeout(180_000); // a new code for the same email is allowed once a minute
  const email = newEmail("web");
  await signIn(page, email);
  await expect(page.getByRole("heading", { name: "¡Hola! ¿Ya usaste Nutri?" })).toBeVisible();
  await page.getByRole("button", { name: "No, es la primera vez" }).click();
  await acceptConsent(page);
  await onboard(page);
  await page.getByRole("link", { name: "Ajustes" }).click();
  await expect(page.getByText(`Entraste con tu correo: ${email}.`)).toBeVisible();
  await expect(page.locator("#app-version")).toHaveText(/en tu cuenta de Nutri/);
  await accessible(page);

  // Another phone, same email: no sign-up, no "¿Ya usaste Nutri?", straight to the data
  const other = await otherPhone(browser);
  await signIn(other.page, email);
  await expect(other.page.getByRole("heading", { name: "Hola, Vir" })).toBeVisible();
  await other.ctx.close();

  // Reload keeps the session; signing out and back in keeps the data
  await page.reload();
  await page.getByRole("link", { name: "Ajustes" }).click();
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page.getByRole("heading", { name: "Entrá a Nutri" })).toBeVisible();
  await signIn(page, email);
  await expect(page.getByRole("heading", { name: "Hola, Vir" })).toBeVisible();
});

test("WEB-02 a wrong code doesn't get in", async ({ page }) => {
  const email = newEmail("wrong");
  await page.goto("/");
  await page.getByLabel("Tu correo").fill(email);
  await page.getByRole("button", { name: "Mandame el código" }).click();
  await page.getByLabel("Código de 6 números").fill("000000");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("alert")).toContainText("El código no es correcto");
  await accessible(page);
});

test("WEB-03 a meal saved on one phone shows on the other when coming back to it", async ({
  page,
  browser,
}) => {
  test.setTimeout(180_000);
  const email = newEmail("meal");
  await signIn(page, email);
  await page.getByRole("button", { name: "No, es la primera vez" }).click();
  await acceptConsent(page);
  await onboard(page);
  const other = await otherPhone(browser);
  await signIn(other.page, email);
  await expect(other.page.getByRole("heading", { name: "Hola, Vir" })).toBeVisible();

  // Weight saved on the first phone
  await page.getByRole("link", { name: "Progreso" }).click();
  await page.getByLabel("Peso (kg)").fill("61,5");
  await page.getByRole("button", { name: "Guardar medida" }).click();
  await expect(page.getByRole("button", { name: "Listo" })).toBeVisible();
  await page.getByRole("button", { name: "Listo" }).click();

  // The second phone picks it up when the person comes back to it
  await other.page.reload();
  await other.page.getByRole("link", { name: "Progreso" }).click();
  await expect(other.page.getByText("61,5 kg")).toBeVisible();
  await other.ctx.close();
});

test("WEB-04 data from the Claude version comes over once, by copy and paste", async ({ page }) => {
  // A copy made in the Claude version (unencrypted readable export also accepted)
  const r = (min: number, max: number) => ({ min, max });
  const copy = JSON.stringify({
    app: "nutri",
    version: 1,
    exported_at: "2026-11-29T10:00:00Z",
    profile: {
      display_name: "Ana",
      birth_year: 1990,
      sex: "female",
      height_cm: 165,
      weight_kg: 60,
      steps_band: "8k_12k",
      gym_weekdays: [],
      cardio_weekdays: [],
      meatless_weekdays: [],
      targets_source: "computed",
      targets: {
        kcalRest: r(2000, 2200),
        kcalGym: r(2200, 2400),
        protein: r(95, 120),
        carbsRest: r(240, 290),
        carbsGym: r(290, 340),
        fat: r(55, 80),
        fiber: r(25, 35),
        proteinPerMeal: r(25, 35),
      },
    },
    measurements: [],
    days: [{ date: "2026-11-28", meals: [] }],
  });
  await signIn(page, newEmail("import"));
  await page.getByRole("button", { name: "Sí, ya lo usé: traer mis datos" }).click();
  await acceptConsent(page);
  await expect(page.getByText("Abrí Nutri dentro de Claude, donde lo usabas.")).toBeVisible();
  await page.getByLabel("Pegá acá tus datos").fill(copy);
  await page.getByRole("button", { name: "Traer mis datos" }).click();
  await expect(page.getByText(/Trajimos tus datos: 1 días/)).toBeVisible();
  await page.getByRole("button", { name: "Listo" }).click();
  await expect(page.getByRole("heading", { name: "Hola, Ana" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Hola, Ana" })).toBeVisible();
});
