import { expect, request as pwRequest, test, type APIRequestContext, type Page } from "@playwright/test";
import { vigilarConsola } from "./helpers/catalogo";
import {
  abrirDia,
  authAdmin,
  authSuper,
  aviso,
  casilla,
  crearDoctor,
  crearSede,
  desactivar,
  dia,
  elegirSede,
  erroresOverlayNext,
  fechaLarga,
  hoySantiago,
  irAlMes,
  jornadasDe,
  leyenda,
  limpiarFecha,
  mesLejano,
  modal,
  nombreMes,
  putJornada,
  siglaSede,
  sumarDias,
  sumarMeses,
} from "./helpers/jornadas";
import { API_URL, ESTADO_ADMIN, ESTADO_SUPER, unico } from "./helpers/sesion";

/**
 * Fase 2: calendario de jornadas (fecha + sede + doctores), solo superusuario.
 * Cada ejecución usa un mes lejano y aleatorio; cada prueba un día distinto de ese mes,
 * que se limpia antes y después vía API.
 */

type Sede = { id: string; nombre: string; direccion: string };
type Doctor = { id: string; nombre: string };

// Se elige en beforeAll un mes sin reservas activas (los días con reservas no se pueden limpiar).
let MES = mesLejano();
const fecha = (dia: number) => `${MES}-${String(dia).padStart(2, "0")}`;
const usadas: string[] = [];
function reservarFecha(n: number) {
  const f = fecha(n);
  usadas.push(f);
  return f;
}

let api: APIRequestContext;
let sedeA: Sede;
let sedeB: Sede;
let docs: Doctor[];

test.beforeAll(async ({}, info) => {
  api = await pwRequest.newContext();
  for (let i = 0; i < 20; i++) {
    const conReservas = (await jornadasDe(api, `${MES}-01`, `${MES}-28`)).some(
      (j) => ((j as unknown as { reservasActivas?: number }).reservasActivas ?? 0) > 0,
    );
    if (!conReservas) break;
    MES = mesLejano();
  }
  const u = unico(info.project.name);
  // Nombres de varias palabras para que la sigla sea predecible (QSA, QSB).
  sedeA = await crearSede(api, `Qa Sede Alfa ${u}`);
  sedeB = await crearSede(api, `Qa Sede Beta ${u}`);
  docs = [];
  for (const n of ["Ana", "Bruno", "Carla"]) docs.push(await crearDoctor(api, `QA Dra ${n} ${u}`));
});

test.afterAll(async () => {
  for (const f of usadas) await limpiarFecha(api, f).catch(() => undefined);
  await api.dispose();
});

// =====================================================================
// Interfaz (superusuario)
// =====================================================================
test.describe("Calendario de jornadas (superusuario)", () => {
  test.use({ storageState: ESTADO_SUPER });

  let errores: string[];
  test.beforeEach(async ({ page }) => {
    errores = vigilarConsola(page);
  });
  test.afterEach(async ({ page }) => {
    expect(errores, "la pantalla no debe registrar errores en la consola").toEqual([]);
    expect(await erroresOverlayNext(page), "el overlay de Next no debe mostrar errores").toEqual([]);
  });

  test("la tarjeta Jornadas de Configuración lleva al calendario", async ({ page }) => {
    await page.goto("/configuracion");
    const enlace = page.getByRole("main").getByRole("link", { name: /Jornadas/ });
    await expect(enlace).toHaveAttribute("href", "/configuracion/jornadas");
    await enlace.click();
    await expect(page).toHaveURL(/\/configuracion\/jornadas$/);
    await expect(page.getByRole("heading", { level: 1, name: "Jornadas" })).toBeVisible();
  });

  test("muestra 12 meses desde el actual y navega a los 12 siguientes y de vuelta", async ({ page }) => {
    const actual = hoySantiago().slice(0, 7);
    await page.goto("/configuracion/jornadas");
    const meses = page.getByRole("main").locator("section[aria-label]");
    await expect(meses).toHaveCount(12);
    await expect(meses.first()).toHaveAttribute("aria-label", nombreMes(actual));
    await expect(meses.last()).toHaveAttribute("aria-label", nombreMes(sumarMeses(actual, 11)));
    // Los títulos se ven con mayúscula inicial ("Diciembre de 2026").
    const titulo = meses.first().getByRole("heading", { level: 2 });
    await expect(titulo).toHaveText(nombreMes(actual));
    expect(await titulo.evaluate((el) => getComputedStyle(el, "::first-letter").textTransform)).toBe("uppercase");
    await expect(page.getByRole("link", { name: "← 12 meses anteriores" })).toHaveCount(0);

    await page.getByRole("link", { name: "12 meses siguientes →" }).click();
    const siguiente = sumarMeses(actual, 12);
    await expect(page).toHaveURL(new RegExp(`\\?desde=${siguiente}$`));
    await expect(meses.first()).toHaveAttribute("aria-label", nombreMes(siguiente));
    await expect(meses).toHaveCount(12);

    await page.getByRole("link", { name: "← 12 meses anteriores" }).click();
    await expect(page).toHaveURL(/\/configuracion\/jornadas$/);
    await expect(meses.first()).toHaveAttribute("aria-label", nombreMes(actual));
  });

  for (const desde of ["2020-01", "abc", "2026-13"]) {
    test(`?desde=${desde} (anterior o inválido) muestra igual desde el mes actual`, async ({ page }) => {
      const actual = hoySantiago().slice(0, 7);
      await page.goto(`/configuracion/jornadas?desde=${desde}`);
      const meses = page.getByRole("main").locator("section[aria-label]");
      await expect(meses).toHaveCount(12);
      await expect(meses.first()).toHaveAttribute("aria-label", nombreMes(actual));
      await expect(page.getByRole("link", { name: "← 12 meses anteriores" })).toHaveCount(0);
    });
  }

  test("los días pasados están deshabilitados y hoy se resalta y se puede abrir", async ({ page }) => {
    const hoy = hoySantiago();
    await page.goto("/configuracion/jornadas");
    const botonHoy = dia(page, hoy);
    await expect(botonHoy).toHaveAttribute("aria-label", new RegExp(`^${fechaLarga(hoy)} \\(hoy\\)`));
    await expect(botonHoy).toBeEnabled();
    const anillo = await botonHoy.evaluate((el) => getComputedStyle(el).boxShadow);
    expect(anillo, "hoy debe tener borde (anillo)").not.toBe("none");

    if (hoy.endsWith("-01")) {
      test.info().annotations.push({ type: "nota", description: "Hoy es día 1: no hay días pasados en la vista" });
    } else {
      const ayer = sumarDias(hoy, -1);
      await expect(dia(page, ayer)).toBeDisabled();
      const label = await dia(page, ayer).getAttribute("aria-label");
      expect(label).toMatch(new RegExp(`^${fechaLarga(ayer)}: (día pasado|jornada en .+)$`));
      await dia(page, ayer).click({ force: true });
      await expect(modal(page)).toHaveCount(0);
    }

    // Hoy abre el modal; Cancelar lo cierra sin cambios.
    await botonHoy.click();
    await expect(modal(page)).toBeVisible();
    await modal(page).getByRole("button", { name: "Cancelar" }).click();
    await expect(modal(page)).toHaveCount(0);
  });

  test("crear una jornada con sede y 2 doctores muestra el aviso, la sigla·2, el aria-label y la leyenda", async ({ page }) => {
    const f = reservarFecha(3);
    await limpiarFecha(api, f);
    await irAlMes(page, f);
    await expect(dia(page, f)).toHaveAttribute("aria-label", `${fechaLarga(f)}: sin jornada`);

    await abrirDia(page, f);
    await expect(modal(page).getByText("Nueva jornada")).toBeVisible();
    await elegirSede(page, sedeA);
    await casilla(page, docs[0].nombre).check();
    await casilla(page, docs[1].nombre).check();
    await expect(modal(page).getByText("(2 elegidos)")).toBeVisible();
    await modal(page).getByRole("button", { name: "Guardar jornada" }).click();

    await expect(modal(page)).toHaveCount(0);
    await expect(aviso(page)).toHaveText(`Jornada del ${fechaLarga(f)} guardada.`);
    await expect(dia(page, f)).toHaveAttribute("aria-label", `${fechaLarga(f)}: jornada en ${sedeA.nombre} con 2 doctores`);
    await expect(dia(page, f)).toContainText(`${siglaSede(sedeA.nombre)}·2`);
    await expect(leyenda(page)).toContainText(sedeA.nombre);
    await expect(leyenda(page)).toContainText(siglaSede(sedeA.nombre));

    // Persiste tras recargar y la API lo confirma.
    await page.reload();
    await expect(dia(page, f)).toContainText(`${siglaSede(sedeA.nombre)}·2`);
    const [j] = await jornadasDe(api, f);
    expect(j.sede.id).toBe(sedeA.id);
    expect(j.doctores.map((d) => d.id).sort()).toEqual([docs[0].id, docs[1].id].sort());
  });

  test("editar una jornada precarga sus datos y reemplaza sede y doctores", async ({ page }) => {
    const f = reservarFecha(4);
    await limpiarFecha(api, f);
    expect((await putJornada(api, f, sedeA.id, [docs[0].id, docs[1].id])).status()).toBe(200);
    await irAlMes(page, f);

    await abrirDia(page, f);
    await expect(modal(page).getByText("Editar jornada")).toBeVisible();
    await expect(modal(page).getByLabel("Sede")).toHaveValue(sedeA.id);
    await expect(casilla(page, docs[0].nombre)).toBeChecked();
    await expect(casilla(page, docs[1].nombre)).toBeChecked();
    await expect(casilla(page, docs[2].nombre)).not.toBeChecked();

    await elegirSede(page, sedeB);
    await casilla(page, docs[0].nombre).uncheck();
    await casilla(page, docs[1].nombre).uncheck();
    await casilla(page, docs[2].nombre).check();
    await modal(page).getByRole("button", { name: "Guardar jornada" }).click();

    await expect(aviso(page)).toHaveText(`Jornada del ${fechaLarga(f)} guardada.`);
    await expect(dia(page, f)).toHaveAttribute("aria-label", `${fechaLarga(f)}: jornada en ${sedeB.nombre} con 1 doctor`);
    await expect(dia(page, f)).toContainText(`${siglaSede(sedeB.nombre)}·1`);
    const lista = await jornadasDe(api, f);
    expect(lista).toHaveLength(1);
    expect(lista[0].sede.id).toBe(sedeB.id);
    expect(lista[0].doctores.map((d) => d.id)).toEqual([docs[2].id]);
  });

  test('el modal valida "Elige una sede." y "Elige al menos un doctor." sin guardar', async ({ page }) => {
    const f = reservarFecha(5);
    await limpiarFecha(api, f);
    await irAlMes(page, f);
    await abrirDia(page, f);

    await casilla(page, docs[0].nombre).check();
    await modal(page).getByRole("button", { name: "Guardar jornada" }).click();
    await expect(modal(page).getByRole("alert")).toHaveText("Elige una sede.");

    await elegirSede(page, sedeA);
    await casilla(page, docs[0].nombre).uncheck();
    await modal(page).getByRole("button", { name: "Guardar jornada" }).click();
    await expect(modal(page).getByRole("alert")).toHaveText("Elige al menos un doctor.");

    await expect(modal(page)).toBeVisible();
    expect(await jornadasDe(api, f)).toHaveLength(0);
  });

  test("Cancelar y Escape cierran el modal sin guardar", async ({ page }) => {
    const f = reservarFecha(6);
    await limpiarFecha(api, f);
    await irAlMes(page, f);

    for (const cerrar of ["Cancelar", "Escape"] as const) {
      await abrirDia(page, f);
      await elegirSede(page, sedeA);
      await casilla(page, docs[0].nombre).check();
      if (cerrar === "Cancelar") await modal(page).getByRole("button", { name: "Cancelar" }).click();
      else await page.keyboard.press("Escape");
      await expect(modal(page), `${cerrar} cierra el modal`).toHaveCount(0);
      await expect(aviso(page)).toHaveCount(0);
      await expect(dia(page, f)).toHaveAttribute("aria-label", `${fechaLarga(f)}: sin jornada`);
    }
    // Al reabrir, no quedó nada elegido.
    await abrirDia(page, f);
    await expect(modal(page).getByLabel("Sede")).toHaveValue("");
    await expect(casilla(page, docs[0].nombre)).not.toBeChecked();
    await page.keyboard.press("Escape");
    expect(await jornadasDe(api, f)).toHaveLength(0);
  });

  test('quitar pide confirmación: "No, volver" no quita y "Sí, quitar jornada" la quita', async ({ page }) => {
    const f = reservarFecha(7);
    await limpiarFecha(api, f);
    expect((await putJornada(api, f, sedeA.id, [docs[0].id])).status()).toBe(200);
    await irAlMes(page, f);

    await abrirDia(page, f);
    await modal(page).getByRole("button", { name: "Quitar jornada" }).click();
    await expect(modal(page).getByText("¿Quitar la jornada de este día?")).toBeVisible();
    await modal(page).getByRole("button", { name: "No, volver" }).click();
    await expect(modal(page).getByRole("button", { name: "Guardar jornada" })).toBeVisible();
    expect(await jornadasDe(api, f)).toHaveLength(1);

    await modal(page).getByRole("button", { name: "Quitar jornada" }).click();
    await modal(page).getByRole("button", { name: "Sí, quitar jornada" }).click();
    await expect(modal(page)).toHaveCount(0);
    await expect(aviso(page)).toHaveText(`Jornada del ${fechaLarga(f)} quitada.`);
    await expect(dia(page, f)).toHaveAttribute("aria-label", `${fechaLarga(f)}: sin jornada`);
    expect(await jornadasDe(api, f)).toHaveLength(0);
  });

  test("guardar dos veces el mismo día por la interfaz deja una sola jornada", async ({ page }) => {
    const f = reservarFecha(8);
    await limpiarFecha(api, f);
    await irAlMes(page, f);
    for (const sede of [sedeA, sedeB]) {
      await abrirDia(page, f);
      await elegirSede(page, sede);
      await casilla(page, docs[1].nombre).check();
      await modal(page).getByRole("button", { name: "Guardar jornada" }).click();
      await expect(aviso(page)).toBeVisible();
      await expect(dia(page, f)).toHaveAttribute("aria-label", new RegExp(`jornada en ${sede.nombre}`));
    }
    const lista = await jornadasDe(api, f);
    expect(lista).toHaveLength(1);
    expect(lista[0].sede.id).toBe(sedeB.id);
  });

  test("una sede o un doctor desactivado no aparece en el modal", async ({ page }, info) => {
    const u = unico(info.project.name);
    const sedeOff = await crearSede(api, `Qa Sede Off ${u}`);
    const docOff = await crearDoctor(api, `QA Dr Off ${u}`);
    await desactivar(api, "sedes", sedeOff.id);
    await desactivar(api, "doctores", docOff.id);

    const f = reservarFecha(9);
    await irAlMes(page, f);
    await abrirDia(page, f);
    await expect(modal(page).getByLabel("Sede").locator("option", { hasText: sedeOff.nombre })).toHaveCount(0);
    await expect(modal(page).getByLabel("Sede").locator("option", { hasText: sedeA.nombre })).toHaveCount(1);
    await expect(modal(page).getByRole("checkbox", { name: docOff.nombre })).toHaveCount(0);
    await expect(casilla(page, docs[0].nombre)).toBeVisible();
  });

  test("una jornada cuya sede y doctor se desactivaron avisa y pide reemplazos", async ({ page }, info) => {
    const u = unico(info.project.name);
    const sede = await crearSede(api, `Qa Sede Temporal ${u}`);
    const doc = await crearDoctor(api, `QA Dr Temporal ${u}`);
    const f = reservarFecha(10);
    await limpiarFecha(api, f);
    expect((await putJornada(api, f, sede.id, [doc.id, docs[0].id])).status()).toBe(200);
    await desactivar(api, "sedes", sede.id);
    await desactivar(api, "doctores", doc.id);

    await irAlMes(page, f);
    await abrirDia(page, f);
    await expect(modal(page).getByText(/Esta jornada tenía .*ya no están activos/)).toBeVisible();
    await expect(modal(page).getByLabel("Sede")).toHaveValue("");
    await expect(casilla(page, docs[0].nombre)).toBeChecked();
    await modal(page).getByRole("button", { name: "Guardar jornada" }).click();
    await expect(modal(page).getByRole("alert")).toHaveText("Elige una sede.");
    await elegirSede(page, sedeA);
    await modal(page).getByRole("button", { name: "Guardar jornada" }).click();
    await expect(aviso(page)).toBeVisible();
    const [j] = await jornadasDe(api, f);
    expect(j.sede.id).toBe(sedeA.id);
    expect(j.doctores.map((d) => d.id)).toEqual([docs[0].id]);
  });

  test("accesibilidad del modal: campos con etiqueta y el foco queda dentro del diálogo", async ({ page }) => {
    const f = reservarFecha(11);
    await irAlMes(page, f);
    await abrirDia(page, f);
    const dlg = modal(page);
    await expect(dlg).toHaveAttribute("aria-labelledby", /.+/);

    const sinEtiqueta = await dlg.evaluate((d) =>
      Array.from(d.querySelectorAll<HTMLInputElement>("input, select, textarea"))
        .filter((el) => !(el.labels && el.labels.length > 0) && !el.getAttribute("aria-label"))
        .map((el) => el.outerHTML.slice(0, 80)),
    );
    expect(sinEtiqueta).toEqual([]);

    const focoDentro = () =>
      page.evaluate(() => {
        const a = document.activeElement;
        if (!a || a === document.body) return "fuera-del-documento";
        return a.closest("dialog") ? "dialogo" : `afuera: ${a.outerHTML.slice(0, 60)}`;
      });
    expect(await focoDentro(), "al abrir, el foco entra al diálogo").toBe("dialogo");
    // Hacia atrás y hacia adelante el foco nunca llega al calendario de fondo.
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press("Shift+Tab");
      expect(await focoDentro()).not.toMatch(/^afuera/);
    }
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Tab");
      expect(await focoDentro()).not.toMatch(/^afuera/);
    }
    await page.keyboard.press("Escape");
    await expect(dlg).toHaveCount(0);
  });

  test("con el teclado se abre un día (Enter), se completa y se guarda", async ({ page }) => {
    const f = reservarFecha(12);
    await limpiarFecha(api, f);
    await irAlMes(page, f);

    await dia(page, f).focus();
    await page.keyboard.press("Enter");
    await expect(modal(page)).toBeVisible();
    const sede = modal(page).getByLabel("Sede");
    await expect(sede).toBeFocused();
    await sede.selectOption({ label: `${sedeA.nombre} — ${sedeA.direccion}` });

    // Del select, Tab llega a las casillas; Espacio marca la de un doctor.
    await page.keyboard.press("Tab");
    await expect(modal(page).getByRole("checkbox").first()).toBeFocused();
    await casilla(page, docs[0].nombre).focus();
    await page.keyboard.press("Space");
    await expect(casilla(page, docs[0].nombre)).toBeChecked();

    // Shift+Tab desde Cancelar llega a "Guardar jornada"; Enter guarda.
    await modal(page).getByRole("button", { name: "Cancelar" }).focus();
    await page.keyboard.press("Shift+Tab");
    const guardar = modal(page).getByRole("button", { name: "Guardar jornada" });
    await expect(guardar).toBeFocused();
    const outline = await guardar.evaluate((el) => getComputedStyle(el).outlineStyle);
    expect(outline, "el foco del teclado se ve").not.toBe("none");
    await page.keyboard.press("Enter");

    await expect(aviso(page)).toHaveText(`Jornada del ${fechaLarga(f)} guardada.`);
    expect(await jornadasDe(api, f)).toHaveLength(1);
  });

  test("sin desborde horizontal, en español y con la paleta de la skill", async ({ page }) => {
    await page.goto("/configuracion/jornadas");
    await expect(page.getByRole("heading", { level: 1, name: "Jornadas" })).toBeVisible();
    await page.waitForLoadState("networkidle");
    await expect(page.locator("html")).toHaveAttribute("lang", /^es/);
    const desborde = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(desborde, "no debe haber scroll horizontal").toBeLessThanOrEqual(0);
    const colores = await page.evaluate(() => ({
      texto: getComputedStyle(document.body).color,
      fondo: getComputedStyle(document.body).backgroundColor,
    }));
    expect(colores.texto).toBe("rgb(20, 33, 90)");
    expect(colores.fondo).toBe("rgb(234, 246, 249)");
  });

  test("en móvil, las áreas táctiles del calendario y del modal miden al menos 44 px", async ({ page }, info) => {
    test.skip(info.project.name !== "movil", "Regla de áreas táctiles: solo aplica al proyecto móvil");
    const f = reservarFecha(13);
    await irAlMes(page, f);
    const enPagina = await areasPequenas(page, "main, header");
    await abrirDia(page, f);
    const enModal = await areasPequenas(page, "dialog");
    await page.keyboard.press("Escape");
    expect({ enPagina, enModal }, "elementos interactivos con menos de 44 px").toEqual({ enPagina: [], enModal: [] });
  });
});

/** Elementos interactivos visibles (dentro de `raiz`) con menos de 44 px; una casilla cuenta por su etiqueta. */
async function areasPequenas(page: Page, raiz: string): Promise<string[]> {
  return page.evaluate((raiz) => {
    const malos: string[] = [];
    for (const r of Array.from(document.querySelectorAll(raiz))) {
      for (const el of Array.from(r.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input, select, textarea"))) {
        const objetivo = el instanceof HTMLInputElement && el.type === "checkbox" && el.closest("label") ? el.closest("label")! : el;
        const b = objetivo.getBoundingClientRect();
        if (b.width === 0 || b.height === 0) continue;
        if (b.width < 44 || b.height < 44) {
          const n = (el.getAttribute("aria-label") || objetivo.textContent || "").trim().slice(0, 40);
          malos.push(`<${el.tagName.toLowerCase()}> "${n}" ${Math.round(b.width)}x${Math.round(b.height)}`);
        }
      }
    }
    return malos;
  }, raiz);
}

// =====================================================================
// API /jornadas
// =====================================================================
test.describe("API de jornadas", () => {
  test("GET exige desde y hasta, en orden, y un rango de hasta 400 días", async ({ request }) => {
    const get = (q: string) => request.get(`${API_URL}/jornadas${q}`, { headers: authSuper() });
    expect((await get("")).status(), "sin parámetros").toBe(400);
    expect((await get("?desde=2031-01-01")).status(), "sin hasta").toBe(400);
    expect((await get("?hasta=2031-01-01")).status(), "sin desde").toBe(400);
    expect((await get("?desde=2031-02-01&hasta=2031-01-01")).status(), "invertido").toBe(400);
    expect((await get("?desde=2031-01-01&hasta=2032-02-06")).status(), "401 días").toBe(400);
    expect((await get("?desde=2031-01-01&hasta=2032-02-05")).status(), "400 días").toBe(200);
    expect((await get("?desde=2031-13-01&hasta=2031-12-31")).status(), "fecha inválida").toBe(400);
  });

  test("PUT en un día pasado responde 400 con el mensaje de la regla", async ({ request }) => {
    const ayer = sumarDias(hoySantiago(), -1);
    const res = await putJornada(request, ayer, sedeA.id, [docs[0].id]);
    expect(res.status()).toBe(400);
    expect(JSON.stringify(await res.json())).toContain("No se puede modificar una jornada de un día que ya pasó");
    const del = await request.delete(`${API_URL}/jornadas/${ayer}`, { headers: authSuper() });
    expect(del.status(), "DELETE de un día pasado").toBe(400);
  });

  test("PUT con sede o doctor desactivado, o sin doctores, responde 400", async ({ request }, info) => {
    const u = unico(info.project.name);
    const sedeOff = await crearSede(request, `Qa Sede ApiOff ${u}`);
    const docOff = await crearDoctor(request, `QA Dr ApiOff ${u}`);
    await desactivar(request, "sedes", sedeOff.id);
    await desactivar(request, "doctores", docOff.id);
    const f = reservarFecha(14);
    await limpiarFecha(request, f);

    expect((await putJornada(request, f, sedeOff.id, [docs[0].id])).status(), "sede desactivada").toBe(400);
    expect((await putJornada(request, f, sedeA.id, [docOff.id])).status(), "doctor desactivado").toBe(400);
    expect((await putJornada(request, f, sedeA.id, [])).status(), "sin doctores").toBe(400);
    expect((await putJornada(request, f, sedeA.id, [docs[0].id, docs[0].id])).status(), "doctor repetido").toBe(400);
    expect(
      (await putJornada(request, f, "00000000-0000-4000-8000-000000000000", [docs[0].id])).status(),
      "sede inexistente",
    ).toBe(400);
    expect(await jornadasDe(request, f)).toHaveLength(0);
  });

  test("una sola jornada por fecha: un segundo PUT actualiza y no duplica", async ({ request }) => {
    const f = reservarFecha(15);
    await limpiarFecha(request, f);
    expect((await putJornada(request, f, sedeA.id, [docs[0].id, docs[1].id])).status()).toBe(200);
    const res = await putJornada(request, f, sedeB.id, [docs[2].id]);
    expect(res.status()).toBe(200);
    const lista = await jornadasDe(request, sumarDias(f, -1), sumarDias(f, 1));
    expect(lista.filter((j) => j.fecha === f)).toHaveLength(1);
    expect(lista.find((j) => j.fecha === f)!.sede.id).toBe(sedeB.id);
    expect(lista.find((j) => j.fecha === f)!.doctores.map((d) => d.id)).toEqual([docs[2].id]);
  });

  test("dos PUT simultáneos a la misma fecha no generan dos jornadas", async ({ request }) => {
    const f = reservarFecha(16);
    await limpiarFecha(request, f);
    const [a, b] = await Promise.all([
      putJornada(request, f, sedeA.id, [docs[0].id]),
      putJornada(request, f, sedeB.id, [docs[1].id]),
    ]);
    expect([a.status(), b.status()].some((s) => s === 200)).toBe(true);
    const lista = await jornadasDe(request, f);
    expect(lista).toHaveLength(1);
    expect(lista[0].doctores, "la jornada queda con los doctores de una sola de las solicitudes").toHaveLength(1);
  });

  test("DELETE de una fecha sin jornada responde 404", async ({ request }) => {
    const f = reservarFecha(17);
    await limpiarFecha(request, f);
    const res = await request.delete(`${API_URL}/jornadas/${f}`, { headers: authSuper() });
    expect(res.status()).toBe(404);
  });

  test("la administradora puede listar jornadas pero no crearlas ni quitarlas (403)", async ({ request }) => {
    const f = reservarFecha(18);
    await limpiarFecha(request, f);
    const get = await request.get(`${API_URL}/jornadas?desde=${f}&hasta=${f}`, { headers: authAdmin() });
    expect(get.status()).toBe(200);
    expect((await putJornada(request, f, sedeA.id, [docs[0].id], authAdmin())).status()).toBe(403);
    expect(await jornadasDe(request, f)).toHaveLength(0);

    expect((await putJornada(request, f, sedeA.id, [docs[0].id])).status()).toBe(200);
    const del = await request.delete(`${API_URL}/jornadas/${f}`, { headers: authAdmin() });
    expect(del.status()).toBe(403);
    expect(await jornadasDe(request, f)).toHaveLength(1);
  });

  test("sin token, GET/PUT/DELETE de jornadas responden 401", async ({ request }) => {
    const f = fecha(19);
    expect((await request.get(`${API_URL}/jornadas?desde=${f}&hasta=${f}`)).status()).toBe(401);
    expect((await request.put(`${API_URL}/jornadas/${f}`, { data: { sedeId: sedeA.id, doctorIds: [docs[0].id] } })).status()).toBe(401);
    expect((await request.delete(`${API_URL}/jornadas/${f}`)).status()).toBe(401);
  });
});

// =====================================================================
// Permisos en la web
// =====================================================================
test.describe("Jornadas: acceso en la web", () => {
  test.describe("administradora", () => {
    test.use({ storageState: ESTADO_ADMIN });
    test("al entrar a /configuracion/jornadas es redirigida a /reservas", async ({ page }) => {
      await page.goto("/configuracion/jornadas");
      await expect(page).toHaveURL(/\/reservas$/);
      await expect(page.getByRole("heading", { name: "Jornadas" })).toHaveCount(0);
    });
  });

  test.describe("sin sesión", () => {
    test.use({ storageState: { cookies: [], origins: [] } });
    test("/configuracion/jornadas redirige a /login", async ({ page }) => {
      await page.goto("/configuracion/jornadas?desde=2031-01");
      await expect(page).toHaveURL(/\/login$/);
    });
  });
});
