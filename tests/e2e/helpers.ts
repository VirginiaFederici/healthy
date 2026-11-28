import { existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

export const PASSWORD = "nutri1234";

export function testEmail(label: string) {
  return `${label}-${randomUUID().slice(0, 8)}@nutri.test`;
}

/** Waits for the newest email to `to` in the local Mailpit inbox and returns its first link. */
export async function linkFromEmail(to: string, contains: string): Promise<string> {
  for (let i = 0; i < 30; i++) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
    const { messages } = (await res.json()) as { messages: Array<{ ID: string }> };
    if (messages?.length) {
      const msg = (await (await fetch(`${MAILPIT}/api/v1/message/${messages[0].ID}`)).json()) as {
        HTML: string;
      };
      const href = [...msg.HTML.matchAll(/href="([^"]+)"/g)]
        .map((m) => m[1].replaceAll("&amp;", "&"))
        .find((h) => h.includes(contains));
      if (href) return href;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No email with a ${contains} link for ${to}`);
}

export async function signUpAndConfirm(page: Page, email: string) {
  await page.goto("/registro");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Repetí la contraseña").fill(PASSWORD);
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.getByRole("heading", { name: "Revisá tu email" })).toBeVisible();
  await page.goto(await linkFromEmail(email, "/auth/confirm"));
  await expect(page).toHaveURL(/\/onboarding/);
}

/** Fills onboarding with the example profile from the brief (test data). */
export async function completeOnboarding(page: Page) {
  await page.getByLabel(/Cómo querés que te llamemos/).fill("Vir");
  await page.getByLabel("Año de nacimiento").fill("1990");
  await page.getByRole("radio", { name: "Femenino" }).check();
  await page.getByLabel("Altura (cm)").fill("177");
  await page.getByLabel("Peso (kg)").fill("62");
  const gym = page.getByRole("group", { name: "¿Qué días vas al gimnasio?" });
  for (const day of ["Lun", "Mar", "Jue", "Vie"]) await gym.getByText(day, { exact: true }).click();
  await page.getByRole("radio", { name: "8.000 a 12.000" }).check();
  await page.getByRole("button", { name: "Calcular mis objetivos" }).click();
  await expect(page).toHaveURL(/\/objetivos\?bienvenida=1/);
}

/** App alerts, excluding Next.js's hidden route announcer (also role=alert). */
export const appAlert = (page: Page) =>
  page.locator('[role="alert"]:not(#__next-route-announcer__)');

/** Fails on any WCAG 2.2 A/AA violation detected by axe. */
export async function expectAccessible(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
}
