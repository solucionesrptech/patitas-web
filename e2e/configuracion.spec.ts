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

    await page.getByRole("main").getByRole("link", { name: "Volver a Configuración", exact: true }).click();
    await expect(page).toHaveURL(/\/configuracion$/);
    await page.getByRole("main").getByRole("link", { name: /Doctores/ }).click();
    await expect(page).toHaveURL(/\/configuracion\/doctores$/);
    await expect(page.getByRole("heading", { level: 1, name: "Doctores" })).toBeVisible();

    expect(errores, "sin errores de consola").toEqual([]);
  });

  for (const { ruta, titulo } of [
    { ruta: "/configuracion/sedes", titulo: "Sedes" },
    { ruta: "/configuracion/doctores", titulo: "Doctores" },
    { ruta: "/configuracion/jornadas", titulo: "Jornadas" },
  ]) {
    test(`desde ${titulo}, "← Volver a Configuración" es visible, mide al menos 44 px y vuelve al panel`, async ({ page }) => {
      const errores = vigilarConsola(page);
      await page.goto(ruta);
      await expect(page.getByRole("heading", { level: 1, name: titulo })).toBeVisible();

      // La ruta de migas "Configuración / X" fue reemplazada por el botón-enlace.
      await expect(page.getByRole("navigation", { name: "Ruta" })).toHaveCount(0);

      const volver = page.getByRole("main").getByRole("link", { name: "Volver a Configuración", exact: true });
      await expect(volver).toBeVisible();
      await expect(volver).toHaveAttribute("href", "/configuracion");
      await expect(volver).toContainText("←");

      // Área táctil mínima (skill diseno-patitas): 44 px de alto.
      const caja = await volver.boundingBox();
      expect(caja, "el enlace tiene caja visible").not.toBeNull();
      expect(caja!.height, "alto del enlace ≥ 44 px").toBeGreaterThanOrEqual(44);
      // Debe caber en el ancho de la ventana (móvil incluido).
      const ancho = page.viewportSize()!.width;
      expect(caja!.x).toBeGreaterThanOrEqual(0);
      expect(caja!.x + caja!.width).toBeLessThanOrEqual(ancho);

      await volver.click();
      await expect(page).toHaveURL(/\/configuracion$/);
      await expect(page.getByRole("heading", { level: 1, name: "Configuración" })).toBeVisible();

      expect(errores, "sin errores de consola").toEqual([]);
    });
  }
});
