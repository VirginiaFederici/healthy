import { expect, test, type Page } from "@playwright/test";
import {
  appAlert,
  completeOnboarding,
  expectAccessible,
  signUpAndConfirm,
  testEmail,
} from "./helpers";

// AI_PROVIDER=mock: deterministic estimates, the real API is never called.

/** Makes a real JPEG in the browser (800x600) and injects an EXIF block with GPS data. */
async function jpegWithGps(page: Page): Promise<Buffer> {
  const b64 = await page.evaluate(async () => {
    const c = document.createElement("canvas");
    c.width = 3000;
    c.height = 2000;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#c96";
    ctx.fillRect(0, 0, 3000, 2000);
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(1500, 1000, 700, 0, Math.PI * 2);
    ctx.fill();
    const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), "image/jpeg", 0.9));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let s = "";
    for (const x of bytes) s += String.fromCharCode(x);
    return btoa(s);
  });
  const jpeg = Buffer.from(b64, "base64");
  // APP1 "Exif" segment containing a recognisable GPS marker string.
  const payload = Buffer.concat([
    Buffer.from("Exif\0\0"),
    Buffer.from("GPSLatitude-31.4201;GPSLongitude-64.1888"),
  ]);
  const app1 = Buffer.concat([
    Buffer.from([0xff, 0xe1]),
    Buffer.from([(payload.length + 2) >> 8, (payload.length + 2) & 0xff]),
    payload,
  ]);
  return Buffer.concat([jpeg.subarray(0, 2), app1, jpeg.subarray(2)]);
}

/** Records the bytes of the photo the app sends to the server (fetch is wrapped in the page). */
async function recordUploads(page: Page) {
  await page.addInitScript(() => {
    const original = window.fetch;
    window.fetch = async (input, init) => {
      if (String(input).includes("/api/meals/estimate") && init?.body instanceof FormData) {
        const photo = init.body.get("photo");
        if (photo instanceof Blob) {
          const bytes = new Uint8Array(await photo.arrayBuffer());
          let s = "";
          for (const x of bytes) s += String.fromCharCode(x);
          (window as unknown as { __upload: unknown }).__upload = {
            b64: btoa(s),
            width: init.body.get("width"),
          };
        }
      }
      return original(input, init);
    };
  });
}

async function newOnboardedUser(page: Page) {
  await signUpAndConfirm(page, testEmail("meal"));
  await completeOnboarding(page);
}

test.describe("Meals (E2E-MEAL)", () => {
  test("E2E-MEAL-01 photo → estimate → edit → save → today's totals", async ({ page }) => {
    await recordUploads(page);
    await newOnboardedUser(page);
    await page.getByRole("link", { name: "Hoy", exact: true }).click();
    await page.getByRole("link", { name: "Subí una foto de tu comida" }).click();
    await expect(page.getByText("Te quedan 30 análisis hoy.")).toBeVisible();

    await page.getByLabel("Foto de tu comida").setInputFiles({
      name: "IMG_0001.jpg",
      mimeType: "image/jpeg",
      buffer: await jpegWithGps(page),
    });
    await expect(page.getByAltText("Vista previa de tu foto")).toBeVisible();
    await page.getByLabel(/Nota/).fill("tiene aceite");
    await page.getByRole("button", { name: "Analizar foto" }).click();

    await expect(page.getByRole("heading", { name: "Revisá y corregí" })).toBeVisible();
    // EXIF/GPS stripped and resized to 1568 px before upload
    const upload = await page.evaluate(
      () => (window as unknown as { __upload: { b64: string; width: string } }).__upload,
    );
    const sent = Buffer.from(upload.b64, "base64");
    expect(sent.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));
    expect(sent.includes(Buffer.from("GPSLatitude"))).toBe(false);
    expect(sent.includes(Buffer.from("Exif\0\0"))).toBe(false);
    expect(upload.width).toBe("1568");

    await expect(page.getByRole("heading", { name: "Revisá y corregí" })).toBeVisible();
    await expect(page.getByText("Confianza: media")).toBeVisible();
    await expect(page.getByText("¿El pollo tenía aceite o manteca?")).toBeVisible();
    await expectAccessible(page);

    // Edit: half portion of rice, remove the salad, add a manual item
    await page.getByLabel("Cantidad").nth(1).fill("0,5");
    await page.getByRole("button", { name: "Borrar ensalada de lechuga y tomate" }).click();
    await page.getByRole("button", { name: "+ Agregar alimento" }).click();
    await page.getByLabel("Alimento 3", { exact: true }).fill("huevo duro");
    const egg = page
      .getByRole("listitem")
      .filter({ has: page.getByLabel("Alimento 3", { exact: true }) });
    await egg.getByLabel("Proteína (g)").fill("6");
    await egg.getByLabel("Proteína (g)").blur();
    await egg.getByLabel("Es carne, pescado, huevo o lácteo").check();
    await page.getByLabel("¿Qué comida es?").selectOption("almuerzo");
    await page.getByRole("button", { name: "Guardar comida" }).click();

    await expect(page).toHaveURL(/\/hoy\?guardado=1/);
    await expect(page.getByText("Guardamos tu comida.")).toBeVisible();
    const meal = page
      .getByRole("listitem")
      .filter({ has: page.getByRole("heading", { name: "Almuerzo" }) });
    await expect(meal.getByText("arroz blanco · ½ puño")).toBeVisible();
    await expect(meal.getByText("huevo duro · 1 unidad")).toBeVisible();
    await expect(meal.getByText("ensalada")).toHaveCount(0);
    // Protein: chicken 35.5 + rice 2.2 + egg 6 ≈ 44 g → shown on the bar label
    await expect(page.getByRole("img", { name: /^Proteína: 44 de/ })).toBeVisible();
    await expect(page.getByText(/Esta semana: 2 porciones ricas en B12/)).toBeVisible();
    await expectAccessible(page);

    // Delete the meal
    await meal.getByRole("button", { name: "Borrar Almuerzo" }).click();
    await expect(page.getByText("Todavía no cargaste comidas hoy.")).toBeVisible();
  });

  test("E2E-MEAL-02 non-food photo → friendly message and manual entry; low-protein flag", async ({
    page,
  }) => {
    await newOnboardedUser(page);
    await page.goto("/comida/nueva");
    await page.getByLabel("Foto de tu comida").setInputFiles({
      name: "auto.jpg",
      mimeType: "image/jpeg",
      buffer: await jpegWithGps(page),
    });
    await page.getByLabel(/Nota/).fill("no-comida");
    await page.getByRole("button", { name: "Analizar foto" }).click();
    await expect(appAlert(page)).toContainText("No encontré comida en esta foto");
    await expect(page.getByRole("heading", { name: "Cargá la comida a mano" })).toBeVisible();
    await expect(page.getByText("Te quedan 29 análisis hoy.")).toHaveCount(0); // manual view

    await page.getByLabel("Alimento 1", { exact: true }).fill("fideos con tuco");
    await page.getByLabel("Medida").selectOption("fist");
    await page.getByLabel("Calorías").fill("400");
    await page.getByLabel("Calorías").blur();
    await page.getByLabel("Proteína (g)").fill("12");
    await page.getByLabel("Proteína (g)").blur();
    await page.getByLabel("¿Qué comida es?").selectOption("cena");
    await page.getByRole("button", { name: "Guardar comida" }).click();
    await expect(page.getByText("Esta comida tiene poca proteína (menos de 20 g).")).toBeVisible();
  });

  test("E2E-MEAL-03 AI failure and bad files are handled", async ({ page }) => {
    await newOnboardedUser(page);
    await page.goto("/comida/nueva");
    await page.getByLabel("Foto de tu comida").setInputFiles({
      name: "x.jpg",
      mimeType: "image/jpeg",
      buffer: await jpegWithGps(page),
    });
    await page.getByLabel(/Nota/).fill("falla");
    await page.getByRole("button", { name: "Analizar foto" }).click();
    await expect(appAlert(page)).toContainText("El análisis falló");

    // A non-image renamed .jpg cannot be opened on the device
    await page.goto("/comida/nueva");
    await page.getByLabel("Foto de tu comida").setInputFiles("tests/fixtures/not-an-image.jpg");
    await expect(appAlert(page)).toContainText("No pudimos abrir esa foto");
  });

  test("E2E-MEAL-04 offline shows a clear message", async ({ page, context }) => {
    await newOnboardedUser(page);
    await page.goto("/comida/nueva");
    await page.getByLabel("Foto de tu comida").setInputFiles({
      name: "x.jpg",
      mimeType: "image/jpeg",
      buffer: await jpegWithGps(page),
    });
    await context.setOffline(true);
    await page.getByRole("button", { name: "Analizar foto" }).click();
    await expect(appAlert(page)).toContainText("No hay conexión");
    await context.setOffline(false);
  });

  test("E2E-MEAL-05 API: auth required, real type checked, size limited", async ({
    request,
    page,
  }) => {
    const anon = await request.post("/api/meals/estimate", { multipart: { note: "x" } });
    expect(anon.status()).toBe(401);

    await newOnboardedUser(page);
    const cookies = page.context().request;
    const fake = await cookies.post("/api/meals/estimate", {
      multipart: {
        photo: {
          name: "x.jpg",
          mimeType: "image/jpeg",
          buffer: Buffer.from("<html>not a jpeg</html>"),
        },
        note: "",
      },
    });
    expect(fake.status()).toBe(415);
    const huge = await cookies.post("/api/meals/estimate", {
      multipart: {
        photo: {
          name: "x.jpg",
          mimeType: "image/jpeg",
          buffer: Buffer.alloc(5 * 1024 * 1024 + 10, 0xff),
        },
        note: "",
      },
    });
    expect(huge.status()).toBe(413);
  });
});

test.describe("Meals limits and sessions (E2E-MEAL)", () => {
  test("E2E-MEAL-06 daily limit: 30 analyses, then manual only", async ({ page }) => {
    const email = testEmail("limit");
    await signUpAndConfirm(page, email);
    await completeOnboarding(page);

    // Use up today's quota directly in the database (secret key, local stack only).
    const { createClient } = await import("@supabase/supabase-js");
    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SECRET_KEY!,
      { auth: { persistSession: false } },
    );
    const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
    const userId = data.users.find((u) => u.email === email)!.id;
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Argentina/Cordoba",
    }).format(new Date());
    const rows = Array.from({ length: 30 }, () => ({
      user_id: userId,
      feature: "photo_estimate" as const,
      model: "test",
      local_date: today,
    }));
    await admin.from("ai_usage").insert(rows);

    await page.goto("/comida/nueva");
    await expect(page.getByText("Ya usaste todos los análisis de hoy")).toBeVisible();
    await expect(page.getByRole("button", { name: "Analizar foto" })).toBeDisabled();

    const res = await page.context().request.post("/api/meals/estimate", {
      multipart: {
        photo: {
          name: "x.jpg",
          mimeType: "image/jpeg",
          buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]),
        },
        note: "",
      },
    });
    expect(res.status()).toBe(429);
  });

  test("E2E-MEAL-07 session expired mid-upload asks to log in again", async ({ page, context }) => {
    await newOnboardedUser(page);
    await page.goto("/comida/nueva");
    await page.getByLabel("Foto de tu comida").setInputFiles({
      name: "x.jpg",
      mimeType: "image/jpeg",
      buffer: await jpegWithGps(page),
    });
    await expect(page.getByAltText("Vista previa de tu foto")).toBeVisible();
    await context.clearCookies();
    await page.getByRole("button", { name: "Analizar foto" }).click();
    await expect(appAlert(page)).toContainText("Tu sesión venció");
    await expect(appAlert(page).getByRole("link", { name: "Ingresar" })).toBeVisible();
  });
});
