import { expect, test } from "@playwright/test";
import { API_URL } from "./helpers/sesion";

test.describe("Sin sesión", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  for (const ruta of ["/", "/configuracion", "/configuracion/sedes", "/configuracion/doctores", "/reservas"]) {
    test(`${ruta} redirige a /login`, async ({ page }) => {
      await page.goto(ruta);
      await expect(page).toHaveURL(/\/login$/);
      await expect(page.getByRole("button", { name: "Ingresar" })).toBeVisible();
    });
  }

  test("una cookie de sesión inválida no da acceso a configuración", async ({ page, context }) => {
    await context.addCookies([{ name: "patitas_token", value: "token-falso", url: "http://localhost:3000" }]);
    await page.goto("/configuracion/sedes");
    await expect(page).toHaveURL(/\/login$/);
  });

  for (const [metodo, ruta] of [
    ["GET", "/sedes"],
    ["GET", "/doctores"],
    ["POST", "/sedes"],
    ["POST", "/doctores"],
    ["PATCH", "/sedes/00000000-0000-4000-8000-000000000000"],
    ["PATCH", "/doctores/00000000-0000-4000-8000-000000000000"],
    ["GET", "/auth/me"],
  ] as const) {
    test(`${metodo} ${ruta} sin token responde 401`, async ({ request }) => {
      const res = await request.fetch(`${API_URL}${ruta}`, { method: metodo, data: metodo === "GET" ? undefined : {} });
      expect(res.status()).toBe(401);
    });
  }

  test("GET /sedes con un token inválido responde 401", async ({ request }) => {
    const res = await request.get(`${API_URL}/sedes`, { headers: { Authorization: "Bearer no-es-un-jwt" } });
    expect(res.status()).toBe(401);
  });
});
