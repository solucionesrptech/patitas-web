import fs from "node:fs";
import { test as setup, expect } from "@playwright/test";
import { credenciales, type RolPrueba } from "./helpers/credenciales";
import { API_URL, DIR_AUTH, ESTADO_ADMIN, ESTADO_SUPER, TOKENS } from "./helpers/sesion";

/**
 * Inicia sesión una sola vez por rol (el login de la API limita a 10 intentos por minuto)
 * y guarda la sesión del navegador y el token de la API para el resto de las pruebas.
 */
setup.use({ trace: "off", video: "off", screenshot: "off" }); // no grabar el ingreso de claves

async function ingresarPorUI(page: import("@playwright/test").Page, rol: RolPrueba, destino: RegExp, archivo: string) {
  const { usuario, password } = credenciales(rol);
  await page.goto("/login");
  await page.getByLabel("Usuario").fill(usuario);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL(destino);
  await page.context().storageState({ path: archivo });
}

setup("sesiones de superusuario y administradora", async ({ browser, request }) => {
  fs.mkdirSync(DIR_AUTH, { recursive: true });

  const ctxSuper = await browser.newContext();
  await ingresarPorUI(await ctxSuper.newPage(), "superusuario", /\/configuracion$/, ESTADO_SUPER);
  await ctxSuper.close();

  const ctxAdmin = await browser.newContext();
  await ingresarPorUI(await ctxAdmin.newPage(), "administradora", /\/reservas$/, ESTADO_ADMIN);
  await ctxAdmin.close();

  const tokens: Record<string, string> = {};
  for (const rol of ["superusuario", "administradora"] as const) {
    const res = await request.post(`${API_URL}/auth/login`, { data: credenciales(rol) });
    expect(res.status(), `login API ${rol}`).toBe(200);
    tokens[rol] = ((await res.json()) as { accessToken: string }).accessToken;
  }
  fs.writeFileSync(TOKENS, JSON.stringify(tokens));
});
