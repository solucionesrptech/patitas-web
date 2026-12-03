import { expect, test, type Locator, type Page } from "@playwright/test";
import { API_URL, ESTADO_SUPER, tokenDe, unico } from "./sesion";

/** Describe un mantenedor de catálogo (sedes o doctores) para reutilizar las mismas pruebas. */
export interface DefCatalogo {
  entidad: "sedes" | "doctores";
  ruta: string;
  tituloNuevo: string; // "Nueva sede"
  textoCrear: string; // "Agregar sede"
  singular: string; // "Sede"
  creado: string; // "Sede creada."
  duplicado: string; // "Ya existe una sede con ese nombre"
  etiquetaInactivo: string; // "Inactiva"
  activos: string; // "activas"
  /** Campos además del nombre (p. ej. dirección) con su etiqueta y mensaje de vacío. */
  extras: { etiqueta: string; vacio: string; valor: (s: string) => string }[];
}

export function formularioNuevo(page: Page, def: DefCatalogo): Locator {
  return page.getByRole("region", { name: def.tituloNuevo });
}

export function fila(page: Page, nombre: string): Locator {
  return page.getByRole("listitem").filter({ hasText: nombre });
}

export async function conteo(page: Page, def: DefCatalogo): Promise<{ activos: number; total: number }> {
  const texto = await page.getByText(new RegExp(`\\(\\d+ ${def.activos} de \\d+\\)`)).textContent();
  const m = texto!.match(/\((\d+) \S+ de (\d+)\)/)!;
  return { activos: Number(m[1]), total: Number(m[2]) };
}

export async function crear(page: Page, def: DefCatalogo, nombre: string, extras?: string[]) {
  const form = formularioNuevo(page, def);
  await form.getByLabel("Nombre").fill(nombre);
  for (const [i, campo] of def.extras.entries()) {
    await form.getByLabel(campo.etiqueta).fill(extras?.[i] ?? campo.valor(nombre));
  }
  await form.getByRole("button", { name: def.textoCrear }).click();
}

/** Registra en la lista los errores de consola y de página. */
export function vigilarConsola(page: Page): string[] {
  const errores: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errores.push(m.text());
  });
  page.on("pageerror", (e) => errores.push(e.message));
  return errores;
}

export function pruebasCatalogo(def: DefCatalogo) {
  test.describe(`Mantenedor de ${def.entidad} (superusuario)`, () => {
    test.use({ storageState: ESTADO_SUPER });

    let errores: string[];
    test.beforeEach(async ({ page }) => {
      errores = vigilarConsola(page);
      await page.goto(def.ruta);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    });
    test.afterEach(() => {
      expect(errores, "la pantalla no debe registrar errores en la consola").toEqual([]);
    });

    test(`crear ${def.singular.toLowerCase()} la agrega a la lista y muestra "${def.creado}"`, async ({ page }, info) => {
      const nombre = `QA ${def.singular} ${unico(info.project.name)}`;
      const antes = await conteo(page, def);
      await crear(page, def, nombre);
      await expect(formularioNuevo(page, def).getByRole("status")).toHaveText(def.creado);
      await expect(fila(page, nombre)).toBeVisible();
      for (const campo of def.extras) await expect(fila(page, nombre)).toContainText(campo.valor(nombre));
      const despues = await conteo(page, def);
      expect(despues).toEqual({ activos: antes.activos + 1, total: antes.total + 1 });
      // El formulario queda limpio para seguir agregando.
      await expect(formularioNuevo(page, def).getByLabel("Nombre")).toHaveValue("");
    });

    test("los acentos y la ñ se guardan y se muestran correctamente", async ({ page, request }, info) => {
      const nombre = `QA Ñuñoa Viña José Pérez ${unico(info.project.name)}`;
      const extras = def.extras.map(() => "Av. Peñablanca 1.234, Quilpué");
      await crear(page, def, nombre, extras);
      await expect(formularioNuevo(page, def).getByRole("status")).toHaveText(def.creado);
      await expect(fila(page, nombre)).toBeVisible();
      for (const e of extras) await expect(fila(page, nombre)).toContainText(e);
      // Tras recargar (dato leído desde la base) sigue igual.
      await page.reload();
      await expect(fila(page, nombre)).toBeVisible();
      // Y la API lo devuelve byte a byte igual.
      const res = await request.get(`${API_URL}/${def.entidad}`, {
        headers: { Authorization: `Bearer ${tokenDe("superusuario")}` },
      });
      const lista = (await res.json()) as { nombre: string; direccion?: string }[];
      const reg = lista.find((r) => r.nombre === nombre);
      expect(reg, "la API devuelve el nombre con acentos intacto").toBeTruthy();
      if (def.extras.length) expect(reg!.direccion).toBe(extras[0]);
    });

    test(`un nombre duplicado muestra "${def.duplicado}"`, async ({ page }, info) => {
      const nombre = `QA Dup ${unico(info.project.name)}`;
      await crear(page, def, nombre);
      await expect(formularioNuevo(page, def).getByRole("status")).toHaveText(def.creado);
      const antes = await conteo(page, def);
      await crear(page, def, nombre);
      await expect(formularioNuevo(page, def).getByRole("alert")).toHaveText(def.duplicado);
      // Conserva lo escrito para corregirlo.
      await expect(formularioNuevo(page, def).getByLabel("Nombre")).toHaveValue(nombre);
      expect(await conteo(page, def)).toEqual(antes);
    });

    test('el nombre vacío muestra "El nombre es obligatorio"', async ({ page }) => {
      const antes = await conteo(page, def);
      const form = formularioNuevo(page, def);
      for (const campo of def.extras) await form.getByLabel(campo.etiqueta).fill("Calle Falsa 123");
      await form.getByRole("button", { name: def.textoCrear }).click();
      await expect(form.getByRole("alert")).toHaveText("El nombre es obligatorio");
      // Un nombre de solo espacios también es vacío.
      await form.getByLabel("Nombre").fill("    ");
      await form.getByRole("button", { name: def.textoCrear }).click();
      await expect(form.getByRole("alert")).toHaveText("El nombre es obligatorio");
      expect(await conteo(page, def)).toEqual(antes);
    });

    for (const campo of def.extras) {
      test(`la ${campo.etiqueta.toLowerCase()} vacía muestra "${campo.vacio}"`, async ({ page }, info) => {
        const form = formularioNuevo(page, def);
        await form.getByLabel("Nombre").fill(`QA SinDir ${unico(info.project.name)}`);
        await form.getByRole("button", { name: def.textoCrear }).click();
        await expect(form.getByRole("alert")).toHaveText(campo.vacio);
      });
    }

    test("editar guarda los cambios y Cancelar no guarda", async ({ page }, info) => {
      const nombre = `QA Edit ${unico(info.project.name)}`;
      await crear(page, def, nombre);
      await expect(fila(page, nombre)).toBeVisible();

      // Cancelar: descarta lo escrito.
      await page.getByRole("button", { name: `Editar ${nombre}` }).click();
      let edicion = page.getByRole("listitem").filter({ hasText: `Editando “${nombre}”` });
      await edicion.getByLabel("Nombre").fill(`${nombre} NO`);
      await edicion.getByRole("button", { name: "Cancelar" }).click();
      await expect(edicion).toHaveCount(0);
      await expect(fila(page, `${nombre} NO`)).toHaveCount(0);
      await expect(fila(page, nombre)).toBeVisible();

      // Guardar cambios: se ven en la lista y persisten.
      const nuevo = `${nombre} Editado`;
      await page.getByRole("button", { name: `Editar ${nombre}` }).click();
      edicion = page.getByRole("listitem").filter({ hasText: `Editando “${nombre}”` });
      await expect(edicion.getByLabel("Nombre")).toHaveValue(nombre);
      await edicion.getByLabel("Nombre").fill(nuevo);
      for (const campo of def.extras) await edicion.getByLabel(campo.etiqueta).fill("Pasaje Editado 99");
      await edicion.getByRole("button", { name: "Guardar cambios" }).click();
      await expect(edicion).toHaveCount(0);
      await expect(fila(page, nuevo)).toBeVisible();
      if (def.extras.length > 0) await expect(fila(page, nuevo)).toContainText("Pasaje Editado 99");
      await page.reload();
      await expect(fila(page, nuevo)).toBeVisible();
      await expect(page.getByRole("button", { name: `Editar ${nombre}`, exact: true })).toHaveCount(0);
    });

    test(`desactivar muestra "${def.etiquetaInactivo}" y cambia el conteo; activar lo revierte`, async ({ page }, info) => {
      const nombre = `QA Estado ${unico(info.project.name)}`;
      await crear(page, def, nombre);
      await expect(fila(page, nombre)).toBeVisible();
      const base = await conteo(page, def);

      await page.getByRole("button", { name: `Desactivar ${nombre}` }).click();
      await expect(page.getByRole("button", { name: `Activar ${nombre}` })).toBeVisible();
      await expect(fila(page, nombre).getByText(def.etiquetaInactivo, { exact: true })).toBeVisible();
      expect(await conteo(page, def)).toEqual({ activos: base.activos - 1, total: base.total });

      await page.getByRole("button", { name: `Activar ${nombre}` }).click();
      await expect(page.getByRole("button", { name: `Desactivar ${nombre}` })).toBeVisible();
      await expect(fila(page, nombre).getByText(def.etiquetaInactivo, { exact: true })).toHaveCount(0);
      expect(await conteo(page, def)).toEqual(base);
    });

    test("se crea usando solo el teclado (Tab hasta el botón y Enter)", async ({ page }, info) => {
      const nombre = `QA Teclado ${unico(info.project.name)}`;
      const form = formularioNuevo(page, def);
      await form.getByLabel("Nombre").focus();
      await page.keyboard.type(nombre);
      for (const campo of def.extras) {
        await page.keyboard.press("Tab");
        await expect(form.getByLabel(campo.etiqueta)).toBeFocused();
        await page.keyboard.type(campo.valor(nombre));
      }
      await page.keyboard.press("Tab");
      await expect(form.getByRole("button", { name: def.textoCrear })).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(form.getByRole("status")).toHaveText(def.creado);
      await expect(fila(page, nombre)).toBeVisible();
    });
  });
}
