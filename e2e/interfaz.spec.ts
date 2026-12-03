import { expect, test, type Page } from "@playwright/test";
import { vigilarConsola } from "./helpers/catalogo";
import { ESTADO_SUPER } from "./helpers/sesion";

const pantallas = ["/configuracion", "/configuracion/sedes", "/configuracion/doctores"];

/** Elementos interactivos visibles cuya caja mide menos de 44 px de alto o de ancho. */
async function areasPequenas(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const sel = "a[href], button, input, select, textarea, [role=button]";
    const malos: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(sel))) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.height < 44 || r.width < 44) {
        const nombre = (el.getAttribute("aria-label") || el.textContent || el.getAttribute("name") || "").trim().slice(0, 40);
        malos.push(`<${el.tagName.toLowerCase()}> "${nombre}" ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
    }
    return malos;
  });
}

test.describe("Interfaz de configuración", () => {
  test.use({ storageState: ESTADO_SUPER });

  for (const ruta of pantallas) {
    test(`${ruta}: sin errores de consola, en español y sin desborde horizontal`, async ({ page }) => {
      const errores = vigilarConsola(page);
      await page.goto(ruta);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page.waitForLoadState("networkidle");
      expect(errores).toEqual([]);
      await expect(page.locator("html")).toHaveAttribute("lang", /^es/);
      const desborde = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(desborde, "no debe haber scroll horizontal").toBeLessThanOrEqual(0);
    });
  }

  for (const ruta of ["/configuracion/sedes", "/configuracion/doctores"]) {
    test(`${ruta}: todos los campos tienen una etiqueta asociada`, async ({ page }) => {
      await page.goto(ruta);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      // Abrir también un formulario de edición para revisarlo.
      await page.getByRole("button", { name: /^Editar / }).first().click();
      const sinEtiqueta = await page.evaluate(() =>
        Array.from(document.querySelectorAll<HTMLInputElement>("input:not([type=hidden]), select, textarea"))
          .filter((el) => !(el.labels && el.labels.length > 0) && !el.getAttribute("aria-label"))
          .map((el) => el.name || el.id),
      );
      expect(sinEtiqueta).toEqual([]);
      expect(await page.locator("main input").count()).toBeGreaterThan(0);
    });

    test(`${ruta}: el foco del teclado es visible en el botón de crear`, async ({ page }) => {
      await page.goto(ruta);
      const form = page.getByRole("region", { name: /Nuev[ao]/ });
      await form.getByLabel("Nombre").focus();
      const n = ruta.endsWith("sedes") ? 2 : 1;
      for (let i = 0; i < n; i++) await page.keyboard.press("Tab");
      const boton = form.getByRole("button", { name: /^Agregar/ });
      await expect(boton).toBeFocused();
      const outline = await boton.evaluate((el) => getComputedStyle(el).outlineStyle);
      expect(outline).not.toBe("none");
    });
  }

  test("las pantallas de configuración usan la paleta de la skill (marino, celeste)", async ({ page }) => {
    await page.goto("/configuracion/sedes");
    const colores = await page.evaluate(() => ({
      texto: getComputedStyle(document.body).color,
      fondo: getComputedStyle(document.body).backgroundColor,
      boton: getComputedStyle([...document.querySelectorAll("main form button[type=submit]")][0]!).backgroundColor,
    }));
    expect(colores.texto).toBe("rgb(20, 33, 90)"); // marino #14215A
    expect(colores.fondo).toBe("rgb(234, 246, 249)"); // celeste #EAF6F9
    expect(colores.boton).toBe("rgb(20, 33, 90)"); // botón primario marino
  });

  test("en móvil, las áreas táctiles miden al menos 44 px", async ({ page }, info) => {
    test.skip(info.project.name !== "movil", "Regla de áreas táctiles: solo aplica al proyecto móvil");
    const resultado: Record<string, string[]> = {};
    for (const ruta of pantallas) {
      await page.goto(ruta);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const malos = await areasPequenas(page);
      if (malos.length) resultado[ruta] = malos;
    }
    expect(resultado, "elementos interactivos con menos de 44 px").toEqual({});
  });
});
