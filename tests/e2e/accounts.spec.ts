import { expect, test } from "@playwright/test";
import {
  appAlert,
  completeOnboarding,
  expectAccessible,
  linkFromEmail,
  PASSWORD,
  signUpAndConfirm,
  testEmail,
} from "./helpers";

test.describe("Accounts (E2E-AUTH)", () => {
  test("E2E-AUTH-01 sign up → confirm → onboarding → targets → today → progress → logout → login", async ({
    page,
  }) => {
    const email = testEmail("e2e");
    await signUpAndConfirm(page, email);
    await expectAccessible(page);
    await completeOnboarding(page);

    // Computed targets for the example profile
    await expect(page.getByText("Recomendados por Nutri")).toBeVisible();
    await expect(
      page.getByRole("group", { name: "Proteína (g)" }).first().getByLabel("mínimo"),
    ).toHaveValue("100");
    await expectAccessible(page);

    // Edit a target
    await page
      .getByRole("group", { name: "Proteína (g)" })
      .first()
      .getByLabel("máximo")
      .fill("130");
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByText("Guardamos tus objetivos.")).toBeVisible();
    await page.reload();
    await expect(page.getByText("Editados por vos")).toBeVisible();

    // Today: toggle gym day changes the calorie range
    await page.getByRole("link", { name: "Hoy" }).click();
    await expect(page.getByRole("heading", { name: "Hola, Vir" })).toBeVisible();
    await page.getByRole("button", { name: "Sí, hoy entreno" }).click();
    await expect(page.getByRole("heading", { name: /Día de gimnasio/ })).toBeVisible();
    await page.getByRole("button", { name: "No, hoy descanso" }).click();
    await expect(page.getByRole("heading", { name: /Día de descanso/ })).toBeVisible();
    await expect(page.getByText(/Nutri da estimaciones orientativas/)).toBeVisible();
    await expectAccessible(page);

    // Progress: add a waist measurement with a decimal comma
    await page.getByRole("link", { name: "Progreso" }).click();
    await page.getByLabel("Cintura (cm)").fill("74,5");
    await page.getByRole("button", { name: "Guardar medida" }).click();
    await expect(page.getByText("Guardamos tu medida.")).toBeVisible();
    await expect(page.getByText("74,5 cm")).toBeVisible();
    await expect(page.getByText("62 kg")).toBeVisible(); // from onboarding
    await expectAccessible(page);

    // Logout and back in
    await page.getByRole("link", { name: "Ajustes" }).click();
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(page).toHaveURL(/\/ingresar/);
    await page.goto("/hoy");
    await expect(page).toHaveURL(/\/ingresar\?next=%2Fhoy/);
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Contraseña").fill(PASSWORD);
    await page.getByRole("button", { name: "Ingresar" }).click();
    await expect(page).toHaveURL(/\/hoy/);
  });

  test("E2E-AUTH-02 wrong password and unconfirmed email show Spanish errors", async ({ page }) => {
    const email = testEmail("unconfirmed");
    await page.goto("/registro");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Contraseña", { exact: true }).fill(PASSWORD);
    await page.getByLabel("Repetí la contraseña").fill(PASSWORD);
    await page.getByRole("button", { name: "Crear cuenta" }).click();
    await expect(page.getByRole("heading", { name: "Revisá tu email" })).toBeVisible();

    await page.goto("/ingresar");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Contraseña").fill(PASSWORD);
    await page.getByRole("button", { name: "Ingresar" }).click();
    await expect(appAlert(page)).toContainText("Todavía no confirmaste tu email");

    await page.getByLabel("Contraseña").fill("otra-clave-1");
    await page.getByRole("button", { name: "Ingresar" }).click();
    await expect(appAlert(page)).toBeVisible();
    await expectAccessible(page);
  });

  test("E2E-AUTH-03 sign-up validation and invite-only message", async ({ page }) => {
    await page.goto("/registro");
    await page.getByLabel("Email").fill("no-es-email");
    await page.getByLabel("Contraseña", { exact: true }).fill("corta");
    await page.getByLabel("Repetí la contraseña").fill("otra");
    await page.getByRole("button", { name: "Crear cuenta" }).click();
    await expect(page.getByText("Escribí un email válido.")).toBeVisible();
    await expect(page.getByText(/al menos 8 caracteres/)).toBeVisible();

    await page.getByLabel("Email").fill("alguien@gmail.com");
    await page.getByLabel("Contraseña", { exact: true }).fill(PASSWORD);
    await page.getByLabel("Repetí la contraseña").fill(PASSWORD);
    await page.getByRole("button", { name: "Crear cuenta" }).click();
    await expect(appAlert(page)).toContainText("solo con invitación");
  });

  test("E2E-AUTH-04 password reset by email", async ({ page }) => {
    const email = testEmail("reset");
    await signUpAndConfirm(page, email);
    await completeOnboarding(page);
    await page.getByRole("link", { name: "Ajustes" }).click();
    await page.getByRole("button", { name: "Cerrar sesión" }).click();

    await page.getByRole("link", { name: "¿Te olvidaste la contraseña?" }).click();
    await expect(page.getByRole("heading", { name: "Recuperá tu contraseña" })).toBeVisible();
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Mandar link" }).click();
    await expect(page.getByRole("status")).toContainText("te llega un link");

    await page.goto(await linkFromEmail(email, "type=recovery"));
    await expect(page.getByRole("heading", { name: "Elegí una nueva contraseña" })).toBeVisible();
    await page.getByLabel("Contraseña", { exact: true }).fill("nueva1234");
    await page.getByLabel("Repetí la contraseña").fill("nueva1234");
    await page.getByRole("button", { name: "Cambiar contraseña" }).click();
    await expect(page).toHaveURL(/\/hoy/);
  });

  test("E2E-AUTH-05 protected pages redirect, bad links are handled", async ({ page }) => {
    for (const path of ["/hoy", "/objetivos", "/progreso", "/ajustes", "/onboarding"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/ingresar/);
    }
    await page.goto("/auth/confirm?token_hash=nope&type=email");
    await expect(appAlert(page)).toContainText("no es válido");
    await page.goto("/ingresar?next=//evil.com");
    await expect(page.locator('input[name="next"]')).toHaveValue("//evil.com"); // ignored server-side
    await expectAccessible(page);
  });
});
