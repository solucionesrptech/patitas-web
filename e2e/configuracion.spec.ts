import { expect, test } from "@playwright/test";
import { vigilarConsola } from "./helpers/catalogo";
import { ESTADO_SUPER } from "./helpers/sesion";

test.describe("Panel de configuración (superusuario)", () => {
  test.use({ storageState: ESTADO_SUPER });

  test("Sedes, Doctores y Jornadas son enlaces; Usuarios figura como Próximamente", async ({ page }) => {
    const errores = vigilarConsola(page);
    await page.goto("/configuracion");
    await expect(page.getByRole("heading", { level: 1, name: "Configuración" })).toBeVisible();

    const main = page.getByRole("main");
    await expect(main.getByRole("link", { name: /Sedes/ })).toHaveAttribute("href", "/configuracion/sedes");
    await expect(main.getByRole("link", { name: /Doctores/ })).toHaveAttribute("href", "/configuracion/doctores");
    // Fase 2: Jornadas ya es un enlace al calendario.
    await expect(main.getByRole("link", { name: /Jornadas/ })).toHaveAttribute("href", "/configuracion/jornadas");

    for (const titulo of ["Usuarios"]) {
      await expect(main.getByRole("link", { name: new RegExp(titulo) })).toHaveCount(0);
      const tarjeta = main.locator("section").filter({ has: page.getByRole("heading", { name: titulo }) });
      await expect(tarjeta.getByText("Próximamente")).toBeVisible();
    }

    await main.getByRole("link", { name: /Sedes/ }).click();
    await expect(page).toHaveURL(/\/configuracion\/sedes$/);
    await expect(page.getByRole("heading", { level: 1, name: "Sedes" })).toBeVisible();

    await page.getByRole("navigation", { name: "Ruta" }).getByRole("link", { name: "Configuración" }).click();
    await expect(page).toHaveURL(/\/configuracion$/);
    await page.getByRole("main").getByRole("link", { name: /Doctores/ }).click();
    await expect(page).toHaveURL(/\/configuracion\/doctores$/);
    await expect(page.getByRole("heading", { level: 1, name: "Doctores" })).toBeVisible();

    expect(errores, "sin errores de consola").toEqual([]);
  });
});
